import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { AddressInfo } from "node:net";
import { Catalog } from "../src/catalog.ts";
import { parseIngredient } from "../src/ingredient.ts";
import { createApp } from "../src/server.ts";

const credentials = { username: "admin", password: "test-only-password" };
const server = createApp({ dbPath: ":memory:", adminUsername: credentials.username, adminPassword: credentials.password });
let base = "";
let cookie = "";

async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const response = await fetch(`${base}/api/v1${path}`, {
        method,
        headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
}
const asAdmin = (method: string, path: string, body?: unknown) => call(method, path, body, { Cookie: cookie });

before(async () => {
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const login = await call("POST", "/admin/login", credentials);
    assert.equal(login.status, 204);
    cookie = login.headers.get("set-cookie")!.split(";")[0];
});
after(() => server.close());

test("a generic search returns the default first, then specific ones", async () => {
    const { body, headers } = await call("GET", "/ingredients?q=gin&limit=50");
    assert.equal(body.data[0].id, "gin");
    assert.equal(body.data[0].abv, 40);
    const ids = body.data.map((item: { id: string }) => item.id);
    assert.ok(ids.includes("monkey-47-schwarzwald-dry-gin"));
    assert.ok(ids.indexOf("ginger") > ids.indexOf("roku-gin"));
    assert.equal(headers.get("access-control-allow-origin"), "*");
});

test("specific, accented and punctuated names are found", async () => {
    for (const [query, id] of [
        ["tanqueray", "tanqueray-london-dry-gin"],
        ["gordons", "gordons-london-dry-gin"],
        ["creme de violette", "creme-de-violette"],
        ["soda water", "club-soda"],
        ["kahlua", "kahlua"],
        ["ginstr", "ginstr-stuttgart-dry-gin"],
        ["pfeffi", "pfeffi"],
        ["berliner luft", "berliner-luft"],
        ["kümmerling", "kuemmerling"],
    ]) {
        const { body } = await call("GET", `/ingredients?q=${encodeURIComponent(query)}`);
        assert.equal(body.data[0]?.id, id, query);
    }
    assert.equal((await call("GET", "/ingredients?q=%25")).body.total, 0);
});

test("invalid input is explained per field", async () => {
    const { status, body } = await call("POST", "/requests", { name: " ", abv: 140, color: "red", source_url: "javascript:alert(1)" });
    assert.equal(status, 422);
    assert.deepEqual(Object.keys(body.error.fields).sort(), ["abv", "color", "name", "source_url"]);
    assert.equal((await call("GET", "/ingredients?limit=0")).status, 422);
    assert.equal((await call("GET", "/ingredients/%E0%A4%A")).status, 400);
});

test("a request stays hidden until an admin approves it", async () => {
    const created = await call("POST", "/requests", { name: "Test Harbour Gin", abv: 44, comment: "From my shelf" });
    assert.equal(created.status, 201);
    assert.equal((await call("GET", "/ingredients/test-harbour-gin")).status, 404);

    const pending = (await asAdmin("GET", "/admin/requests")).body.data;
    assert.equal(pending[0].comment, "From my shelf");

    const path = `/admin/requests/${created.body.data.id}/approve`;
    assert.equal((await asAdmin("POST", path, { ...pending[0].ingredient, parent_id: "nope" })).status, 422);
    assert.equal((await asAdmin("POST", path, { ...pending[0].ingredient, parent_id: "gin" })).status, 201);
    assert.equal((await call("GET", "/ingredients/test-harbour-gin")).body.data.parent_name, "Gin");
    assert.equal((await asAdmin("POST", path, pending[0].ingredient)).status, 409);
});

test("rejected requests never reach the catalogue", async () => {
    const { body } = await call("POST", "/requests", { name: "Spam" });
    assert.equal((await asAdmin("POST", `/admin/requests/${body.data.id}/reject`, {})).status, 204);
    assert.equal((await call("GET", "/ingredients/spam")).status, 404);
    assert.equal((await asAdmin("GET", "/admin/requests?status=rejected")).body.data.length, 1);
});

test("admin adds, edits and deletes, and cannot break the hierarchy", async () => {
    assert.equal((await asAdmin("POST", "/admin/ingredients", { name: "Gin" })).status, 409);
    assert.equal((await asAdmin("POST", "/admin/ingredients", { name: "House Gin", parent_id: "gin" })).status, 201);
    assert.equal((await asAdmin("PUT", "/admin/ingredients/house-gin", { name: "House Gin", abv: 41 })).body.data.abv, 41);
    assert.equal((await asAdmin("DELETE", "/admin/ingredients/house-gin")).status, 204);
    const gin = (await call("GET", "/ingredients/gin")).body.data;
    assert.equal((await asAdmin("PUT", "/admin/ingredients/gin", { ...gin, parent_id: "london-dry-gin" })).status, 422);
    assert.equal((await asAdmin("PUT", "/admin/ingredients/gin", { ...gin, kind: "product" })).status, 422);
    assert.equal((await asAdmin("DELETE", "/admin/ingredients/gin")).status, 409);
});

test("admin endpoints need a session and are closed to other sites", async () => {
    for (const [method, path] of [["GET", "/admin/requests"], ["POST", "/admin/ingredients"], ["DELETE", "/admin/ingredients/gin"]]) {
        const { status, headers } = await call(method, path, method === "POST" ? { name: "X" } : undefined);
        assert.equal(status, 401);
        assert.equal(headers.get("access-control-allow-origin"), null);
    }
    const form = await fetch(`${base}/api/v1/admin/ingredients`, { method: "POST", headers: { Cookie: cookie }, body: "name=x" });
    assert.equal(form.status, 415);
});

test("repeated requests and sign-in attempts are slowed down", async () => {
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await call("POST", "/requests", { name: "Flood" })).status);
    assert.equal(statuses.at(-1), 429);
    let last;
    for (let i = 0; i < 11; i++) last = await call("POST", "/admin/login", { username: "admin", password: "wrong" });
    assert.equal(last!.status, 429);
});

test("an updated seed adds new entries but keeps admin edits and deletions", () => {
    const entry = (id: string, parent_id: string | null = null) => ({ id, ...parseIngredient({ name: id, kind: "type", parent_id }) });
    const catalog = new Catalog(":memory:");
    catalog.seed([entry("one"), entry("two")]);
    catalog.update("one", { name: "Edited", kind: "type" });
    catalog.delete("two");
    catalog.seed([entry("one"), entry("two"), entry("three", "two")]);

    assert.equal(catalog.find("one").name, "Edited");
    assert.throws(() => catalog.find("two"));
    assert.equal(catalog.find("three").parent_id, null);
    catalog.close();
});
