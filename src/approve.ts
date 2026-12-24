import { readFileSync, writeFileSync } from "node:fs";
import { searchKey } from "./search.js";
import { checkCatalog, InvalidIngredient, parseIngredient, serialize, type Ingredient } from "./ingredient.ts";

/** Labels in the forms in .github/ISSUE_TEMPLATE and the fields they fill. */
const FIELDS: Record<string, string> = {
    Ingredient: "ingredient",
    Name: "name",
    Kind: "kind",
    "Belongs to": "parent",
    Producer: "producer",
    "Strength (% ABV)": "abv",
    "Strength note": "abv_note",
    "Sugar (g per litre)": "sugar_g_per_l",
    Origin: "origin",
    Colour: "color",
    "Other names": "aliases",
    Flavours: "flavors",
    "Source link": "source_url",
    Description: "description",
};

const KINDS: Record<string, string> = { "Specific product": "product", "Generic type": "type" };

/** Accepts "40", "40 %" and "37,5". Anything else fails validation as NaN. */
function toNumber(text: string | undefined) {
    if (!text) return null;
    return Number(/^(\d+(?:[.,]\d+)?)\s*(?:%.*|g.*)?$/i.exec(text)?.[1].replace(",", ".") ?? NaN);
}

/**
 * Turns the text GitHub writes for a filled-in issue form into a catalogue entry.
 * The correction form starts with "Ingredient" and changes that entry. The request form creates a new one.
 */
export function ingredientFromIssue(body: string, entries: Ingredient[]): Ingredient {
    // GitHub hides comments and some tags, so an admin could approve values they never saw.
    if (body.includes("<")) throw new InvalidIngredient({ Request: "Must be plain text without the < sign." });
    const form: Record<string, string> = {};
    const sections = `\n${body.replaceAll("\r", "")}`.split("\n### ").slice(1);
    for (const section of sections) {
        const [label, ...rest] = section.split("\n");
        const field = FIELDS[label.trim()];
        const value = rest.join("\n").trim();
        if (field && !(field in form)) form[field] = value === "_No response_" ? "" : value;
    }
    const { ingredient: target = "", ...fields } = form;
    const correcting = sections[0]?.startsWith("Ingredient\n");
    const current = correcting ? entries.find((entry) => searchKey(entry.name) === searchKey(target)) : undefined;
    if (correcting && !current) throw new InvalidIngredient({ ingredient: "Must be the name of an ingredient in the catalogue." });

    const parentId = (name: string) => {
        const key = searchKey(name);
        const parent = entries.find((entry) => entry.kind === "type" && [entry.name, ...entry.aliases].some((text) => searchKey(text) === key));
        if (!parent) throw new InvalidIngredient({ parent: "Must be the name of a generic type in the catalogue, or empty." });
        return parent.id;
    };
    const filled: Record<string, unknown> = {};
    for (const [field, text] of Object.entries(fields)) {
        if (!text) continue;
        const value = text === "-" ? "" : text;
        if (field === "parent") filled.parent_id = value && parentId(value);
        else if (field === "kind") filled.kind = KINDS[value] ?? current?.kind;
        else if (field === "abv" || field === "sugar_g_per_l") filled[field] = toNumber(value);
        else if (field === "aliases" || field === "flavors") filled[field] = value.split(",");
        else filled[field] = value;
    }

    const ingredient = parseIngredient({ ...current, ...filled });
    const id = searchKey(ingredient.name).replaceAll(" ", "-");
    if (!/^[a-z0-9-]+$/.test(id)) throw new InvalidIngredient({ name: "Must use Latin letters. Put other spellings in Other names." });
    if (entries.some((entry) => entry !== current && (entry.id === id || searchKey(entry.name) === searchKey(ingredient.name)))) {
        throw new InvalidIngredient({ name: "Already in the catalogue. Use the correction form to change it." });
    }
    // Apps store the id, so it stays even when the name changes.
    const result = { id: current?.id ?? id, ...ingredient };
    if (current && serialize([current]) === serialize([result])) throw new InvalidIngredient({ Request: "Nothing would change. Fill in the values that are wrong." });
    return result;
}

/** What changed, as lines for a diff block. */
export function changes(before: Ingredient, after: Ingredient) {
    const line = (sign: string, entry: Ingredient, field: keyof Ingredient) => `${sign} ${field}: ${JSON.stringify(entry[field])}`;
    return (Object.keys(after) as (keyof Ingredient)[])
        .filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
        .flatMap((field) => [line("-", before, field), line("+", after, field)])
        .join("\n");
}

if (import.meta.main) {
    const file = new URL("../data/ingredients.json", import.meta.url);
    const entries = JSON.parse(readFileSync(file, "utf8")) as Ingredient[];
    const { issue } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH!, "utf8"));
    const reply = process.argv[2];
    try {
        const ingredient = ingredientFromIssue(issue.body ?? "", entries);
        const before = entries.find((entry) => entry.id === ingredient.id);
        const updated = [...entries.filter((entry) => entry !== before), ingredient];
        checkCatalog(updated);
        writeFileSync(file, serialize(updated));
        const [result, details] = before ? ["Approved and corrected", `diff\n${changes(before, ingredient)}`] : ["Approved and added as", `json\n${JSON.stringify(ingredient, null, 2)}`];
        writeFileSync(reply, `${result} \`${ingredient.id}\`. It will be live in a few minutes.\n\n\`\`\`${details}\n\`\`\`\n`);
    } catch (error) {
        if (!(error instanceof InvalidIngredient)) throw error;
        const problems = Object.entries(error.fields).map(([field, problem]) => `- **${Object.keys(FIELDS).find((label) => FIELDS[label] === field) ?? field}:** ${problem}`);
        writeFileSync(reply, `Not applied yet. Edit the request, then set the \`approved\` label again.\n\n${problems.join("\n")}\n`);
        process.exitCode = 1;
    }
}
