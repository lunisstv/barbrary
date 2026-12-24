import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { checkCatalog, parseIngredient, type Ingredient } from "./ingredient.ts";

/** Writes the API files next to the site's static files. Vite then copies them into dist. */
const root = new URL("../", import.meta.url);
const site = new URL("site/public/", root);
const api = new URL("api/v1/", site);

const source = JSON.parse(readFileSync(new URL("data/ingredients.json", root), "utf8")) as Ingredient[];
const entries = source.map((entry) => ({ id: entry.id, ...parseIngredient(entry) }));
checkCatalog(entries);
const names = new Map(entries.map((entry) => [entry.id, entry.name]));
const data = entries.map((entry) => ({ ...entry, parent_name: entry.parent_id ? names.get(entry.parent_id) : null }));

rmSync(api, { recursive: true, force: true });
mkdirSync(new URL("ingredients/", api), { recursive: true });
writeFileSync(new URL("ingredients.json", api), JSON.stringify({ data, total: data.length }));
for (const entry of data) writeFileSync(new URL(`ingredients/${entry.id}.json`, api), JSON.stringify({ data: entry }));

cpSync(new URL("src/search.js", root), new URL("search.js", site));
const licenses = {
    "catalogue.txt": "LICENSE",
    "bar-assistant-data.txt": "data/LICENSE-bar-assistant-data.txt",
    "mona-sans.txt": "node_modules/@fontsource-variable/mona-sans/LICENSE",
};
for (const [name, path] of Object.entries(licenses)) cpSync(new URL(path, root), new URL(`licenses/${name}`, site), { force: true });
console.log(`Built ${data.length} ingredients`);
