import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname } from "node:path";
import { Catalog, type RequestStatus } from "./catalog.ts";
import { HttpError } from "./ingredient.ts";

export interface Config {
    dbPath: string;
    adminUsername: string;
    adminPassword: string;
    trustProxy?: boolean;
}

const HOUR = 3_600_000;
const SESSION_LIFETIME = 12 * HOUR;
const PAGES: Record<string, [file: string, type: string]> = {
    "/": ["index.html", "text/html"],
    "/admin": ["admin.html", "text/html"],
    "/style.css": ["style.css", "text/css"],
    "/shared.js": ["shared.js", "text/javascript"],
    "/site.js": ["site.js", "text/javascript"],
    "/admin.js": ["admin.js", "text/javascript"],
    "/inter400.woff2": ["inter400.woff2", "font/woff2"],
    "/inter700.woff2": ["inter700.woff2", "font/woff2"],
    "/openapi.json": ["openapi.json", "application/json"],
};

/** Counts hits per key in a fixed window. */
class RateLimit {
    private hits = new Map<string, { count: number; resetAt: number }>();
    private max: number;
    private windowMs: number;

    constructor(max: number, windowMs: number) {
        this.max = max;
        this.windowMs = windowMs;
    }

    check(key: string, response: ServerResponse) {
        const now = Date.now();
        if (this.hits.size > 10_000) {
            for (const [other, hit] of this.hits) if (hit.resetAt <= now) this.hits.delete(other);
        }
        let hit = this.hits.get(key);
        if (!hit || hit.resetAt <= now) this.hits.set(key, (hit = { count: 0, resetAt: now + this.windowMs }));
        if (++hit.count > this.max) {
            response.setHeader("Retry-After", Math.ceil((hit.resetAt - now) / 1000));
            throw new HttpError(429, "Too many attempts. Try again later.");
        }
    }
}

export function createApp(config: Config) {
    if (config.adminPassword.length < 12) throw new Error("ADMIN_PASSWORD must have at least 12 characters.");
    if (config.dbPath !== ":memory:") mkdirSync(dirname(config.dbPath), { recursive: true });
    const catalog = new Catalog(config.dbPath);
    catalog.seed(JSON.parse(readFileSync(new URL("../data/ingredients.json", import.meta.url), "utf8")));

    // shortcut: sessions and rate limits live in memory, move them to SQLite when running more than one process
    const sessions = new Map<string, number>();
    const loginLimit = new RateLimit(10, HOUR / 4);
    const requestLimit = new RateLimit(10, HOUR);

    async function route(request: IncomingMessage, response: ServerResponse) {
        const url = new URL(request.url ?? "/", "http://localhost");
        const { pathname, searchParams } = url;
        const method = request.method === "HEAD" ? "GET" : (request.method ?? "GET");

        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("Referrer-Policy", "no-referrer");
        response.setHeader("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");

        if (!pathname.startsWith("/api/")) {
            const page = PAGES[pathname];
            if (!page || method !== "GET") throw new HttpError(404, "Not found.");
            if (page[0] === "openapi.json") response.setHeader("Access-Control-Allow-Origin", "*");
            response.setHeader("Content-Type", page[1].startsWith("font/") ? page[1] : `${page[1]}; charset=utf-8`);
            response.end(readFileSync(new URL(`../public/${page[0]}`, import.meta.url)));
            return;
        }

        if (pathname.startsWith("/api/v1/admin/")) return admin(method, pathname, searchParams, request, response);

        // Any website or app may call the public API. No cookies are involved.
        response.setHeader("Access-Control-Allow-Origin", "*");
        if (method === "OPTIONS") {
            response.setHeader("Access-Control-Allow-Methods", "GET, POST");
            response.setHeader("Access-Control-Allow-Headers", "Content-Type");
            response.setHeader("Access-Control-Max-Age", "86400");
            return send(response, 204);
        }
        if (method === "GET" && pathname === "/api/v1/ingredients") {
            const kind = searchParams.get("kind") ?? undefined;
            if (kind && kind !== "type" && kind !== "product") throw new HttpError(422, 'kind must be "type" or "product".');
            const limit = integer(searchParams, "limit", 20, 1, 500);
            const offset = integer(searchParams, "offset", 0, 0, 1_000_000);
            const q = (searchParams.get("q") ?? "").slice(0, 100);
            return send(response, 200, catalog.search({ q, kind, parentId: searchParams.get("parent_id") ?? undefined, limit, offset }));
        }
        const match = pathname.match(/^\/api\/v1\/ingredients\/([^/]+)$/);
        if (method === "GET" && match) return send(response, 200, { data: catalog.find(decode(match[1])) });
        if (method === "POST" && pathname === "/api/v1/requests") {
            const body = await readJson(request);
            requestLimit.check(clientIp(request), response);
            return send(response, 201, { data: catalog.addRequest(body) });
        }
        throw new HttpError(404, "Endpoint not found.");
    }

    async function admin(method: string, pathname: string, query: URLSearchParams, request: IncomingMessage, response: ServerResponse) {
        const path = pathname.slice("/api/v1/admin".length);
        response.setHeader("Cache-Control", "no-store");

        if (method === "POST" && path === "/login") {
            const body = await readJson(request);
            loginLimit.check(clientIp(request), response);
            const validName = sameText(String(body.username ?? ""), config.adminUsername);
            const validPassword = sameText(String(body.password ?? ""), config.adminPassword);
            if (!validName || !validPassword) throw new HttpError(401, "Wrong username or password.");
            for (const [old, expires] of sessions) if (expires <= Date.now()) sessions.delete(old);
            const token = randomBytes(32).toString("base64url");
            sessions.set(token, Date.now() + SESSION_LIFETIME);
            response.setHeader("Set-Cookie", sessionCookie(request, token, SESSION_LIFETIME / 1000));
            return send(response, 204);
        }

        const token = request.headers.cookie?.match(/(?:^|;\s*)session=([\w-]+)/)?.[1] ?? "";
        if ((sessions.get(token) ?? 0) <= Date.now()) throw new HttpError(401, "Sign in first.");

        if (method === "POST" && path === "/logout") {
            sessions.delete(token);
            response.setHeader("Set-Cookie", sessionCookie(request, "", 0));
            return send(response, 204);
        }
        if (method === "GET" && path === "/requests") {
            const status = query.get("status") ?? "pending";
            if (!["pending", "approved", "rejected"].includes(status)) throw new HttpError(422, "Unknown status.");
            return send(response, 200, { data: catalog.requests(status as RequestStatus) });
        }
        const decision = path.match(/^\/requests\/([\w-]+)\/(approve|reject)$/);
        if (method === "POST" && decision) {
            const body = await readJson(request);
            if (decision[2] === "approve") return send(response, 201, { data: catalog.approve(decision[1], body) });
            catalog.reject(decision[1]);
            return send(response, 204);
        }
        if (method === "POST" && path === "/ingredients") return send(response, 201, { data: catalog.create(await readJson(request)) });
        const item = path.match(/^\/ingredients\/([^/]+)$/);
        if (method === "PUT" && item) return send(response, 200, { data: catalog.update(decode(item[1]), await readJson(request)) });
        if (method === "DELETE" && item) {
            catalog.delete(decode(item[1]));
            return send(response, 204);
        }
        throw new HttpError(404, "Endpoint not found.");
    }

    function clientIp(request: IncomingMessage) {
        // The last entry is the one our own proxy added; earlier ones can be forged by the client.
        const forwarded = config.trustProxy ? String(request.headers["x-forwarded-for"] ?? "").split(",").at(-1)?.trim() : "";
        return forwarded || request.socket.remoteAddress || "unknown";
    }

    function sessionCookie(request: IncomingMessage, token: string, maxAge: number) {
        const secure = config.trustProxy && request.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
        return `session=${token}; Path=/api/v1/admin; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
    }

    const server = createServer((request, response) => {
        route(request, response).catch((error: unknown) => {
            const known = error instanceof HttpError;
            if (!known) console.error(error);
            const message = known ? error.message : "Something went wrong on the server.";
            send(response, known ? error.status : 500, { error: { message, ...(known && error.fields ? { fields: error.fields } : {}) } });
        });
    });
    server.on("close", () => catalog.close());
    return server;
}

function send(response: ServerResponse, status: number, body?: unknown) {
    response.statusCode = status;
    if (body === undefined) return void response.end();
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.end(JSON.stringify(body));
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
    // Requiring JSON also stops other sites from posting plain HTML forms to the admin API.
    if (!request.headers["content-type"]?.startsWith("application/json")) throw new HttpError(415, "Send Content-Type: application/json.");
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of request) {
        size += chunk.length;
        if (size > 65_536) throw new HttpError(413, "The request is too large.");
        chunks.push(chunk);
    }
    let body: unknown;
    try {
        body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
        throw new HttpError(400, "The body is not valid JSON.");
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) throw new HttpError(422, "Send a JSON object.");
    return body as Record<string, unknown>;
}

function integer(query: URLSearchParams, name: string, fallback: number, min: number, max: number) {
    const value = query.get(name);
    if (value === null) return fallback;
    if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max) throw new HttpError(422, `${name} must be from ${min} to ${max}.`);
    return Number(value);
}

function decode(value: string) {
    try {
        return decodeURIComponent(value);
    } catch {
        throw new HttpError(400, "Malformed address.");
    }
}

function sameText(a: string, b: string) {
    const hash = (text: string) => createHash("sha256").update(text).digest();
    return timingSafeEqual(hash(a), hash(b));
}

if (import.meta.main) {
    const port = Number(process.env.PORT ?? 4000);
    const server = createApp({
        dbPath: process.env.DB_PATH ?? "storage/catalog.sqlite",
        adminUsername: process.env.ADMIN_USERNAME || "admin",
        adminPassword: process.env.ADMIN_PASSWORD ?? "",
        trustProxy: process.env.TRUST_PROXY === "true",
    });
    server.listen(port, () => console.log(`Ingredient catalogue: http://localhost:${port}`));
    for (const signal of ["SIGINT", "SIGTERM"] as const) {
        process.on(signal, () => {
            server.close(() => process.exit(0));
            server.closeAllConnections();
        });
    }
}
