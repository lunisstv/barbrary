import { shallowRef } from "vue";
import type { Ingredient } from "../src/ingredient.ts";
import { FAMOUS, SAME_AS, STANDARD, type Standard } from "./bottles.ts";

export type Entry = Ingredient & { parent_name: string | null };

declare const __REPOSITORY__: string;
export const repository = __REPOSITORY__;
export const repositoryUrl = `https://github.com/${repository}`;
const [owner, project] = repository.split("/");
/** Where the published site lives. Shown in code samples. */
export const siteUrl = `https://${owner.toLowerCase()}.github.io/${project}/`;

export const entries = shallowRef<Entry[]>([]);
let byId = new Map<string, Entry>();
export function setEntries(list: Entry[]) {
    entries.value = list;
    byId = new Map(list.map((entry) => [entry.id, entry]));
}
export const find = (id: string) => byId.get(id);
export const pick = (ids: string[]) => ids.map(find).filter((entry) => entry !== undefined);

/** Way from the current page back to the front page, so the site works under any path. */
let root = "./";
export const setRoot = (path: string) => (root = path);
export const link = (path: string) => root + path;
export const pageOf = (entry: Entry) => link(`ingredients/${entry.id}/`);
export const jsonOf = (entry: Entry) => `api/v1/ingredients/${entry.id}.json`;

export type Page = { name: "home" | "catalogue" | "docs" | "missing" } | { name: "ingredient"; entry: Entry };
export function pageAt(path: string): Page {
    const [first, second, ...rest] = path.replace(/index\.html$/, "").split("/").filter(Boolean);
    if (!first) return { name: "home" };
    if (!second && (first === "catalogue" || first === "docs")) return { name: first };
    const entry = first === "ingredients" && second && rest.length === 0 ? find(second) : undefined;
    return entry ? { name: "ingredient", entry } : { name: "missing" };
}

/** From the broadest type down to the entry itself: Spirits, Gin, London Dry Gin. */
export function lineage(entry: Entry): Entry[] {
    const parent = entry.parent_id && find(entry.parent_id);
    return parent ? [...lineage(parent), entry] : [entry];
}
/** The entries directly below a type. For a bottle, the other ones of its type. */
export function related(entry: Entry) {
    const below = entries.value.filter((other) => other.parent_id === entry.id);
    if (below.length) return { title: `Kinds of ${entry.name}`, items: below };
    const beside = entries.value.filter((other) => entry.parent_id && other.parent_id === entry.parent_id && other !== entry);
    return { title: `More from ${entry.parent_name}`, items: beside };
}

/** The shelves, with an ingredient whose colour stands for the whole group. */
export const GROUPS = {
    gin: ["Gin", "gin"],
    vodka: ["Vodka", "vodka"],
    whiskey: ["Whiskey", "whiskey"],
    rum: ["Rum and cachaça", "dark-rum"],
    agave: ["Tequila and mezcal", "tequila-reposado"],
    brandy: ["Brandy and cognac", "cognac"],
    schnapps: ["Schnapps and korn", "korn"],
    amaro: ["Amaro and herbal", "amaro-averna"],
    liqueur: ["Liqueurs", "creme-de-violette"],
    cream: ["Cream and egg liqueurs", "egg-liqueur"],
    dasher: ["Bitters", "orange-bitters"],
    fortified: ["Vermouth and fortified", "sweet-vermouth"],
    wine: ["Wine and sake", "red-wine"],
    sparkling: ["Sparkling wine", "champagne"],
    soda: ["Beer, sodas and drinks", "orange-soda"],
    juice: ["Juices", "orange-juice"],
    milk: ["Milk and cream", "milk"],
    syrup: ["Syrups and sauces", "grenadine-syrup"],
    jar: ["Sugar, spices and preserves", "honey"],
    bowl: ["Fruit, vegetables and herbs", "lemon"],
} satisfies Partial<Record<Standard, [string, string]>>;
export type Group = keyof typeof GROUPS;

/** The closest listed ancestor decides, so new entries find their shelf by their type. */
const GROUP_OF: Record<string, Group> = {
    spirits: "schnapps", gin: "gin", vodka: "vodka", whiskey: "whiskey", "sugarcane-based-spirits": "rum", tequila: "agave", mezcal: "agave",
    brandy: "brandy", "fruit-brandy": "schnapps", grappa: "schnapps", pisco: "schnapps",
    liqueurs: "liqueur", aperitif: "amaro", amaro: "amaro", "herbal-liqueur": "amaro", "gentian-liqueur": "amaro", genepy: "amaro",
    "green-chartreuse": "amaro", "yellow-chartreuse": "amaro", "elixir-vegetal-de-la-grande-chartreuse": "amaro", benedictine: "amaro", strega: "amaro", galliano: "amaro",
    "egg-liqueur": "cream", "baileys-irish-cream": "cream", amarula: "cream", "pistachio-cream-liqueur": "cream",
    bitters: "dasher", "fortified-wine": "fortified", wines: "wine", "sparkling-wine": "sparkling",
    "beverages-sodas": "soda", beer: "soda", "orange-flower-water": "syrup", juices: "juice", dairy: "milk", milk: "milk", "coconut-milk": "milk", egg: "bowl", "egg-white": "bowl", "ice-cream": "bowl", "crushed-ice": "bowl",
    sweeteners: "syrup", sugar: "jar", honey: "jar",
    "fruits-and-vegetables": "bowl", celery: "bowl", "cocktail-cherry": "jar", "mango-puree": "jar", "passionfruit-puree": "jar", horseradish: "jar",
    "apple-cider-vinegar": "syrup", "balsamic-vinegar": "syrup", "fish-sauce": "syrup", "soy-sauce": "syrup", "worcestershire-sauce": "syrup", "sesame-oil": "syrup",
    "olive-brine": "syrup", "onion-brine": "syrup", "rose-water": "syrup", "saline-solution": "syrup", tabasco: "syrup", "vanilla-extract": "syrup",
};
/** Where the usual bottle of the shelf would look wrong. */
const SHAPE_OF: Record<string, Standard> = {
    beer: "beer", "root-beer": "beer", "ginger-beer": "beer", "apple-cider": "beer", "hot-chocolate": "milk",
    coffee: "juice", water: "juice", "coconut-water": "juice", "clamato-juice": "juice", kuemmerling: "mini", "kleiner-feigling-original": "mini",
};
const nearest = <T,>(entry: Entry, table: Record<string, T>) => lineage(entry).map((item) => table[item.id]).findLast(Boolean);
export const groupOf = (entry: Entry): Group => nearest(entry, GROUP_OF) ?? "jar";
export function shapeOf(entry: Entry): string {
    const own = SAME_AS[entry.id] ?? entry.id;
    return own in FAMOUS ? own : (nearest(entry, SHAPE_OF) ?? groupOf(entry));
}
export const labelOf = (shape: string) => (STANDARD as Record<string, { label?: [number, number, number] }>)[shape]?.label;

export const strength = (entry: Entry) => (entry.abv === null ? "" : entry.abv === 0 ? "No alcohol" : `${entry.abv}%`);

export function requestUrl(name = "") {
    const fields = name ? `&title=${encodeURIComponent(`Add ${name}`)}&ingredient-name=${encodeURIComponent(name)}` : "";
    return `${repositoryUrl}/issues/new?template=ingredient.yml${fields}`;
}

export const correctionUrl = ({ name }: Entry) =>
    `${repositoryUrl}/issues/new?template=correction.yml&title=${encodeURIComponent(`Correct ${name}`)}&ingredient=${encodeURIComponent(name)}`;

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);

const OPAQUE: Group[] = ["cream", "milk", "jar", "bowl"];
/** Clear drinks are stored as white. In the glass they get the faint blue of water. */
export function paint(entry: Entry) {
    if (!entry.color) return "#c9d0d3";
    if (OPAQUE.includes(groupOf(entry))) return entry.color;
    return Math.min(...channels(entry.color)) > 0.94 ? "#d5e6ec" : entry.color;
}

/** Position in a rainbow, light to dark within each hue. Greys and clear drinks come last. */
export function colorOrder(entry: Entry) {
    const [r, g, b] = channels(paint(entry));
    const max = Math.max(r, g, b);
    const range = max - Math.min(r, g, b);
    if (range < 0.12) return 1000 - max * 100 + (entry.color ? 0 : 200);
    const hue = max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
    return Math.round(((hue * 60 + 20) % 360) / 12) * 10 + (1 - max) * 9;
}

/** Title and description for search engines and shared links. */
export function headOf(page: Page) {
    const name = "Barbrary";
    if (page.name === "ingredient") {
        const { entry } = page;
        const text = entry.description ?? `Strength, origin, colour and flavours of ${entry.name}.`;
        return { title: `${entry.name} · ${name}`, description: text.length > 160 ? `${text.slice(0, 157).replace(/\s\S*$/, "")}…` : text };
    }
    const description = `Open catalogue and free JSON API of ${entries.value.length} cocktail ingredients: strength, origin, colour, sugar and flavour.`;
    const title = { home: name, catalogue: `Catalogue · ${name}`, docs: `API documentation · ${name}`, missing: `Page not found · ${name}` }[page.name];
    return { title, description };
}
