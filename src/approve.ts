import { readFileSync, writeFileSync } from "node:fs";
import { searchKey } from "./search.js";
import { checkCatalog, InvalidIngredient, parseIngredient, serialize, type Ingredient } from "./ingredient.ts";

/** Labels in .github/ISSUE_TEMPLATE/ingredient.yml and the fields they fill. */
const FIELDS: Record<string, string> = {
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

/** Accepts "40", "40 %" and "37,5". Anything else fails validation as NaN. */
function toNumber(text: string | undefined) {
    if (!text) return null;
    return Number(/^(\d+(?:[.,]\d+)?)\s*(?:%.*|g.*)?$/i.exec(text)?.[1].replace(",", ".") ?? NaN);
}

/** Turns the text GitHub writes for a filled-in issue form into a new catalogue entry. */
export function ingredientFromIssue(body: string, entries: Ingredient[]): Ingredient {
    // GitHub hides comments and some tags, so an admin could approve values they never saw.
    if (body.includes("<")) throw new InvalidIngredient({ Request: "Must be plain text without the < sign." });
    const form: Record<string, string> = {};
    for (const section of `\n${body.replaceAll("\r", "")}`.split("\n### ").slice(1)) {
        const [label, ...rest] = section.split("\n");
        const field = FIELDS[label.trim()];
        const value = rest.join("\n").trim();
        if (field && !(field in form)) form[field] = value === "_No response_" ? "" : value;
    }

    const parentKey = searchKey(form.parent ?? "");
    const parent = entries.find((entry) => entry.kind === "type" && [entry.name, ...entry.aliases].some((name) => searchKey(name) === parentKey));
    if (form.parent && !parent) throw new InvalidIngredient({ "Belongs to": "Must be the name of a generic type in the catalogue, or empty." });

    const ingredient = parseIngredient({
        ...form,
        kind: form.kind === "Generic type" ? "type" : "product",
        parent_id: parent?.id,
        abv: toNumber(form.abv),
        sugar_g_per_l: toNumber(form.sugar_g_per_l),
        aliases: form.aliases?.split(","),
        flavors: form.flavors?.split(","),
    });
    const id = searchKey(ingredient.name).replaceAll(" ", "-");
    if (!/^[a-z0-9-]+$/.test(id)) throw new InvalidIngredient({ name: "Must use Latin letters. Put other spellings in Other names." });
    if (entries.some((entry) => entry.id === id)) throw new InvalidIngredient({ name: "Already in the catalogue." });
    return { id, ...ingredient };
}

if (import.meta.main) {
    const file = new URL("../data/ingredients.json", import.meta.url);
    const entries = JSON.parse(readFileSync(file, "utf8")) as Ingredient[];
    const { issue } = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH!, "utf8"));
    const reply = process.argv[2];
    try {
        const ingredient = ingredientFromIssue(issue.body ?? "", entries);
        const updated = [...entries, ingredient];
        checkCatalog(updated);
        writeFileSync(file, serialize(updated));
        writeFileSync(reply, `Approved and added as \`${ingredient.id}\`. It will be live in a few minutes.\n\n\`\`\`json\n${JSON.stringify(ingredient, null, 2)}\n\`\`\`\n`);
    } catch (error) {
        if (!(error instanceof InvalidIngredient)) throw error;
        const problems = Object.entries(error.fields).map(([field, problem]) => `- **${Object.keys(FIELDS).find((label) => FIELDS[label] === field) ?? field}:** ${problem}`);
        writeFileSync(reply, `Not added yet. Edit the request, then set the \`approved\` label again.\n\n${problems.join("\n")}\n`);
        process.exitCode = 1;
    }
}
