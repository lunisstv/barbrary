import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { searchIngredients } from "../src/search.js";
import { ingredientFromIssue } from "../src/approve.ts";
import { checkCatalog, InvalidIngredient, serialize, type Ingredient } from "../src/ingredient.ts";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const entries = JSON.parse(read("data/ingredients.json")) as Ingredient[];

execFileSync(process.execPath, ["src/build.ts"], { cwd: root });
const { data, total } = JSON.parse(read("site/public/api/v1/ingredients.json")) as { data: Ingredient[]; total: number };
const first = (query: string) => searchIngredients(data, query)[0]?.id;

test("the site has the whole catalogue and one file per entry", () => {
    assert.equal(total, entries.length);
    const { data: gin } = JSON.parse(read("site/public/api/v1/ingredients/gin.json"));
    assert.equal(gin.parent_name, "Spirits");
    for (const entry of entries) assert.ok(existsSync(new URL(`site/public/api/v1/ingredients/${entry.id}.json`, root)), entry.id);
});

test("search returns the generic type first, then specific bottles", () => {
    assert.equal(first("gin"), "gin");
    assert.equal(first("tanqueray"), "tanqueray-london-dry-gin");
    assert.equal(first("GINSTR"), "ginstr-stuttgart-dry-gin");
    assert.equal(first("berliner luft"), "berliner-luft");
    assert.equal(first("kümmerling"), "kuemmerling");
    assert.equal(first("no such bottle"), undefined);
    assert.equal(first("%%%"), undefined);
});

const issue = (fields: Record<string, string>) =>
    Object.entries(fields)
        .map(([label, value]) => `### ${label}\r\n\r\n${value}`)
        .join("\r\n\r\n");

test("a filled-in request becomes an entry", () => {
    const body = issue({
        Name: "Größter Test Gin",
        Kind: "Specific product",
        "Belongs to": "gin",
        Producer: "_No response_",
        "Strength (% ABV)": "37,5 %",
        Flavours: "juniper, citrus",
        Description: "First line\n\n### Name\n\nInjected",
    });
    const added = ingredientFromIssue(body, entries);
    assert.deepEqual(
        [added.id, added.kind, added.parent_id, added.producer, added.abv, added.flavors],
        ["grosster-test-gin", "product", "gin", null, 37.5, ["juniper", "citrus"]],
    );
    checkCatalog([...entries, added]);
});

test("bad requests are refused", () => {
    const refused = (fields: Record<string, string>) => assert.throws(() => ingredientFromIssue(issue(fields), entries), InvalidIngredient);
    refused({});
    refused({ Name: "Gin" });
    refused({ Name: "Orphan", "Belongs to": "Nothing like this" });
    refused({ Name: "Strong", "Strength (% ABV)": "about 40" });
    refused({ Name: "Strong", "Strength (% ABV)": "140" });
    refused({ Name: "Link", "Source link": "javascript:alert(1)" });
    refused({ Name: "ウイスキー" });
    const hidden = "<!--\n### Source link\n\nhttps://evil.example\n\n### End\n-->\n";
    assert.throws(() => ingredientFromIssue(hidden + issue({ Name: "Hidden", "Source link": "https://honest.example" }), entries), InvalidIngredient);
});

test("form labels match the approval script", () => {
    const labels = [...read(".github/ISSUE_TEMPLATE/ingredient.yml").matchAll(/^ {6}label: (.+)$/gm)].map((match) => match[1]);
    const script = read("src/approve.ts");
    assert.equal(labels.length, 13);
    for (const label of labels) assert.ok(script.includes(`    ${label}: "`) || script.includes(`    "${label}": "`), label);
});

test("every ingredient has a bottle", async () => {
    Object.assign(globalThis, { __REPOSITORY__: "someone/fork" });
    const { FAMOUS, SAME_AS, spriteOf } = await import("../site/bottles.ts");
    const { GROUPS, setEntries, shapeOf, groupOf, find } = await import("../site/catalog.ts");
    const added = { ...data.find((entry) => entry.id === "gin")!, id: "brand-new-gin", kind: "product" as const, parent_id: "london-dry-gin" };
    const list = [...data, added].map((entry) => ({ ...entry, parent_name: null }));
    setEntries(list);

    const shape = (id: string) => shapeOf(find(id)!);
    assert.deepEqual(["brand-new-gin", "pfeffi", "campari", "yellow-chartreuse", "smirnoff-no-21"].map(shape), ["gin", "liqueur", "campari", "chartreuse", "vodka"]);
    const sprite = spriteOf(new Set(list.map(shapeOf)));
    for (const entry of list) assert.ok(sprite.includes(`id="bottle-${shapeOf(entry)}"`), entry.id);
    assert.doesNotMatch(sprite, /NaN|undefined/);
    for (const id of Object.keys(FAMOUS)) assert.ok(find(id) || Object.values(SAME_AS).includes(id), id);
    for (const [group, [, sample]] of Object.entries(GROUPS)) assert.equal(groupOf(find(sample)!), group);
});

test("the data file is in its saved form", () => assert.equal(serialize(entries), read("data/ingredients.json")));
