import { searchKey } from "./search.js";

export interface Ingredient {
    id: string;
    name: string;
    kind: "type" | "product";
    parent_id: string | null;
    aliases: string[];
    producer: string | null;
    abv: number | null;
    abv_note: string | null;
    sugar_g_per_l: number | null;
    origin: string | null;
    color: string | null;
    flavors: string[];
    description: string | null;
    source_url: string | null;
}

export type FieldErrors = Record<string, string>;

export class InvalidIngredient extends Error {
    fields: FieldErrors;

    constructor(fields: FieldErrors) {
        super("Some fields need fixing.");
        this.fields = fields;
    }
}

/** Validates untrusted input. Unknown fields are ignored, blank optional fields become null. */
export function parseIngredient(input: unknown): Omit<Ingredient, "id"> {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
        throw new InvalidIngredient({ name: "Must be an object." });
    }
    const source = input as Record<string, unknown>;
    const errors: FieldErrors = {};

    const text = (field: string, max: number): string | null => {
        const value = source[field] ?? null;
        if (value === null) return null;
        if (typeof value !== "string") {
            errors[field] = "Must be text.";
            return null;
        }
        if (value.trim().length > max) errors[field] = `Must be at most ${max} characters.`;
        return value.trim() || null;
    };
    const number = (field: string, max: number): number | null => {
        const value = source[field] ?? null;
        if (value === null) return null;
        if (typeof value !== "number" || !(value >= 0 && value <= max)) {
            errors[field] = `Must be a number from 0 to ${max}.`;
            return null;
        }
        return value;
    };
    const list = (field: string): string[] => {
        const value = source[field] ?? [];
        if (!Array.isArray(value) || value.length > 20 || value.some((item) => typeof item !== "string" || item.length > 100)) {
            errors[field] = "Must be a list of at most 20 short texts.";
            return [];
        }
        return [...new Set(value.map((item: string) => item.trim()).filter(Boolean))];
    };

    const name = text("name", 120);
    if (!errors.name && (!name || !searchKey(name))) errors.name = "Enter a name.";
    const kind = source.kind ?? "product";
    if (kind !== "type" && kind !== "product") errors.kind = 'Must be "type" or "product".';
    const color = text("color", 7)?.toLowerCase() ?? null;
    if (color && !/^#[0-9a-f]{6}$/.test(color)) errors.color = "Must look like #aabbcc.";
    const sourceUrl = text("source_url", 500);
    if (sourceUrl && !(URL.canParse(sourceUrl) && /^https?:$/.test(new URL(sourceUrl).protocol))) {
        errors.source_url = "Must be a full http or https address.";
    }

    const result = {
        name: name ?? "",
        kind: kind as Ingredient["kind"],
        parent_id: text("parent_id", 150),
        aliases: list("aliases"),
        producer: text("producer", 120),
        abv: number("abv", 100),
        abv_note: text("abv_note", 200),
        sugar_g_per_l: number("sugar_g_per_l", 1500),
        origin: text("origin", 120),
        color,
        flavors: list("flavors"),
        description: text("description", 5000),
        source_url: sourceUrl,
    };
    if (Object.keys(errors).length > 0) throw new InvalidIngredient(errors);
    return result;
}

/** Checks rules that involve other entries. */
export function checkCatalog(entries: Ingredient[]) {
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    if (byId.size !== entries.length) throw new Error("Two ingredients share an id.");
    for (const entry of entries) {
        for (let parentId = entry.parent_id, seen = new Set([entry.id]); parentId; parentId = byId.get(parentId)!.parent_id) {
            if (byId.get(parentId)?.kind !== "type") throw new InvalidIngredient({ parent: `${entry.id}: ${parentId} is not a known type.` });
            if (seen.has(parentId)) throw new InvalidIngredient({ parent: `${entry.id}: belongs to itself.` });
            seen.add(parentId);
        }
    }
}

/** One entry per line keeps changes easy to review. */
export function serialize(entries: Ingredient[]) {
    const sorted = [...entries].sort((a, b) => (a.id < b.id ? -1 : 1));
    return `[\n${sorted.map((entry) => JSON.stringify(entry)).join(",\n")}\n]\n`;
}
