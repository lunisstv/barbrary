import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { HttpError, parseIngredient, searchKey, type Ingredient } from "./ingredient.ts";

type Row = Record<string, any>;
export type RequestStatus = "pending" | "approved" | "rejected";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS ingredients (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('type', 'product')),
    parent_id TEXT REFERENCES ingredients (id) DEFERRABLE INITIALLY DEFERRED,
    aliases TEXT NOT NULL,
    producer TEXT,
    abv REAL,
    abv_note TEXT,
    sugar_g_per_l REAL,
    origin TEXT,
    color TEXT,
    flavors TEXT NOT NULL,
    description TEXT,
    source_url TEXT,
    name_key TEXT NOT NULL,
    alias_key TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ingredients_parent ON ingredients (parent_id);
CREATE TABLE IF NOT EXISTS requests (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    ingredient TEXT NOT NULL,
    comment TEXT,
    ingredient_id TEXT,
    created_at TEXT NOT NULL,
    decided_at TEXT
);
CREATE TABLE IF NOT EXISTS seeded (id TEXT PRIMARY KEY);
CREATE INDEX IF NOT EXISTS requests_status ON requests (status, created_at);
`;

const FROM = "FROM ingredients i LEFT JOIN ingredients p ON p.id = i.parent_id";
const MAX_PENDING_REQUESTS = 1000;

export class Catalog {
    private db: DatabaseSync;

    constructor(path: string) {
        this.db = new DatabaseSync(path);
        this.db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
        this.db.exec(SCHEMA);
    }

    close() {
        this.db.close();
    }

    /** Adds seed entries this database has not seen yet, so admin edits and deletions survive updates. */
    seed(entries: Ingredient[]) {
        const exists = this.db.prepare("SELECT 1 FROM ingredients WHERE id = ?");
        const markSeeded = this.db.prepare("INSERT OR IGNORE INTO seeded (id) VALUES (?)");
        this.transaction(() => {
            const added = entries.filter((entry) => markSeeded.run(entry.id).changes > 0 && !exists.get(entry.id));
            added.forEach((entry) => this.write(entry.id, parseIngredient(entry)));
            // An admin may have deleted the type a new entry belongs to.
            this.db.exec("UPDATE ingredients SET parent_id = NULL WHERE parent_id NOT IN (SELECT id FROM ingredients)");
        });
    }

    // shortcut: scans the whole table per search, move to SQLite FTS5 beyond about 50,000 ingredients
    search(options: { q: string; kind?: string; parentId?: string; limit: number; offset: number }) {
        const where: string[] = [];
        const filters: string[] = [];
        const key = searchKey(options.q);
        if (options.q && !key) return { data: [], total: 0 };

        for (const word of key ? key.split(" ") : []) {
            where.push("' ' || i.name_key || ' ' || replace(i.alias_key, '|', ' ') || ' ' || COALESCE(p.name_key, '') LIKE ?");
            filters.push(`% ${word}%`);
        }
        if (options.kind) {
            where.push("i.kind = ?");
            filters.push(options.kind);
        }
        if (options.parentId) {
            where.push("i.parent_id = ?");
            filters.push(options.parentId);
        }
        const condition = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
        const { total } = this.db.prepare(`SELECT count(*) AS total ${FROM} ${condition}`).get(...filters) as Row;
        // Exact names win, so "gin" returns plain Gin before any specific gin.
        const rows = this.db
            .prepare(
                `SELECT i.*, p.name AS parent_name ${FROM} ${condition}
                ORDER BY CASE
                    WHEN i.name_key = ? THEN 0
                    WHEN i.alias_key LIKE ? THEN 1
                    WHEN ' ' || i.name_key || ' ' LIKE ? THEN 2
                    WHEN p.name_key = ? THEN 3
                    ELSE 4 END, i.kind DESC, i.name_key, i.id
                LIMIT ? OFFSET ?`,
            )
            .all(...filters, key, `%|${key}|%`, `% ${key} %`, key, options.limit, options.offset);
        return { data: rows.map(toIngredient), total: total as number };
    }

    find(id: string) {
        const row = this.db.prepare(`SELECT i.*, p.name AS parent_name ${FROM} WHERE i.id = ?`).get(id);
        if (!row) throw new HttpError(404, "Ingredient not found.");
        return toIngredient(row);
    }

    create(input: unknown) {
        const ingredient = parseIngredient(input);
        const id = searchKey(ingredient.name).replaceAll(" ", "-");
        if (this.db.prepare("SELECT 1 FROM ingredients WHERE id = ?").get(id)) {
            throw new HttpError(409, "This ingredient already exists.", { name: "Already in the catalogue." });
        }
        this.checkParent(id, ingredient.parent_id);
        this.write(id, ingredient);
        return this.find(id);
    }

    update(id: string, input: unknown) {
        this.find(id);
        const ingredient = parseIngredient(input);
        this.checkParent(id, ingredient.parent_id);
        if (ingredient.kind === "product" && this.hasChildren(id)) {
            throw new HttpError(422, "Some fields need fixing.", { kind: "Other ingredients belong to this type." });
        }
        this.write(id, ingredient);
        return this.find(id);
    }

    delete(id: string) {
        this.find(id);
        if (this.hasChildren(id)) throw new HttpError(409, "Other ingredients belong to this type. Move or delete them first.");
        this.db.prepare("DELETE FROM ingredients WHERE id = ?").run(id);
    }

    addRequest(input: unknown) {
        const ingredient = parseIngredient(input);
        const comment = (input as Row).comment ?? null;
        if (comment !== null && (typeof comment !== "string" || comment.length > 1000)) {
            throw new HttpError(422, "Some fields need fixing.", { comment: "Must be text of at most 1000 characters." });
        }
        const { pending } = this.db.prepare("SELECT count(*) AS pending FROM requests WHERE status = 'pending'").get() as Row;
        if (pending >= MAX_PENDING_REQUESTS) throw new HttpError(503, "Too many requests are waiting for review. Try again later.");
        const id = randomUUID();
        this.db
            .prepare("INSERT INTO requests (id, ingredient, comment, created_at) VALUES (?, ?, ?, ?)")
            .run(id, JSON.stringify(ingredient), comment?.trim() || null, new Date().toISOString());
        return { id, status: "pending" as RequestStatus };
    }

    requests(status: RequestStatus) {
        const order = status === "pending" ? "created_at" : "decided_at DESC";
        return this.db.prepare(`SELECT * FROM requests WHERE status = ? ORDER BY ${order} LIMIT 1000`).all(status).map(toRequest);
    }

    /** Adds the reviewed ingredient, which may differ from what was requested. */
    approve(id: string, input: unknown) {
        return this.transaction(() => {
            this.pendingRequest(id);
            const ingredient = this.create(input);
            this.decide(id, "approved", ingredient.id);
            return ingredient;
        });
    }

    reject(id: string) {
        this.pendingRequest(id);
        this.decide(id, "rejected", null);
    }

    private pendingRequest(id: string) {
        const row = this.db.prepare("SELECT status FROM requests WHERE id = ?").get(id);
        if (!row) throw new HttpError(404, "Request not found.");
        if (row.status !== "pending") throw new HttpError(409, `This request was already ${row.status}.`);
    }

    private decide(id: string, status: RequestStatus, ingredientId: string | null) {
        this.db
            .prepare("UPDATE requests SET status = ?, ingredient_id = ?, decided_at = ? WHERE id = ?")
            .run(status, ingredientId, new Date().toISOString(), id);
    }

    private hasChildren(id: string) {
        return Boolean(this.db.prepare("SELECT 1 FROM ingredients WHERE parent_id = ? LIMIT 1").get(id));
    }

    private checkParent(id: string, parentId: string | null) {
        const fail = (message: string) => new HttpError(422, "Some fields need fixing.", { parent_id: message });
        const lookup = this.db.prepare("SELECT kind, parent_id FROM ingredients WHERE id = ?");
        for (let current = parentId, first = true; current; first = false) {
            if (current === id) throw fail("An ingredient cannot belong to itself.");
            const row = lookup.get(current) as Row | undefined;
            if (!row) throw fail("This type does not exist.");
            if (first && row.kind !== "type") throw fail("Must be a type, not a product.");
            current = row.parent_id;
        }
    }

    private write(id: string, item: Omit<Ingredient, "id">) {
        this.db
            .prepare(
                `INSERT INTO ingredients (id, name, kind, parent_id, aliases, producer, abv, abv_note, sugar_g_per_l, origin, color,
                    flavors, description, source_url, name_key, alias_key, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (id) DO UPDATE SET name = excluded.name, kind = excluded.kind, parent_id = excluded.parent_id,
                    aliases = excluded.aliases, producer = excluded.producer, abv = excluded.abv, abv_note = excluded.abv_note,
                    sugar_g_per_l = excluded.sugar_g_per_l, origin = excluded.origin, color = excluded.color,
                    flavors = excluded.flavors, description = excluded.description, source_url = excluded.source_url,
                    name_key = excluded.name_key, alias_key = excluded.alias_key, updated_at = excluded.updated_at`,
            )
            .run(
                id,
                item.name,
                item.kind,
                item.parent_id,
                JSON.stringify(item.aliases),
                item.producer,
                item.abv,
                item.abv_note,
                item.sugar_g_per_l,
                item.origin,
                item.color,
                JSON.stringify(item.flavors),
                item.description,
                item.source_url,
                searchKey(item.name),
                `|${item.aliases.map(searchKey).join("|")}|`,
                new Date().toISOString(),
            );
    }

    private transaction<T>(work: () => T): T {
        this.db.exec("BEGIN IMMEDIATE");
        try {
            const result = work();
            this.db.exec("COMMIT");
            return result;
        } catch (error) {
            this.db.exec("ROLLBACK");
            throw error;
        }
    }
}

function toIngredient(row: Row): Ingredient & { parent_name: string | null; updated_at: string } {
    const { name_key, alias_key, ...rest } = row;
    return { ...rest, aliases: JSON.parse(row.aliases), flavors: JSON.parse(row.flavors) } as any;
}

function toRequest(row: Row) {
    return { ...row, ingredient: JSON.parse(row.ingredient) };
}
