<script setup lang="ts">
import CodeBlock from "./CodeBlock.vue";
import RequestBox from "./RequestBox.vue";
import { entries, find, link, repositoryUrl, siteUrl } from "./catalog.ts";

const SECTIONS = [["start", "Quick start"], ["files", "Files"], ["search", "Search"], ["random", "Random"], ["fields", "Fields"], ["rules", "Good to know"], ["request", "Request an ingredient"]];
const FIELDS = [
    ["id", "text", "Identifier. It never changes, so your app can store it."],
    ["name", "text", "Name as printed on the label."],
    ["aliases", "list", "Other names and spellings."],
    ["kind", "text", "“type” for something generic like gin, “product” for one particular bottle."],
    ["parent_id", "text or null", "The type it belongs to."],
    ["parent_name", "text or null", "The name of that type."],
    ["abv", "number or null", "Alcohol by volume in percent. A typical value for types."],
    ["abv_note", "text or null", "Where the strength differs, for example by country."],
    ["sugar_g_per_l", "number or null", "Sugar in grams per litre."],
    ["producer", "text or null", "Who makes it."],
    ["origin", "text or null", "Where it comes from."],
    ["color", "text or null", "Colour of the drink as a hex value. Clear drinks are #ffffff."],
    ["flavors", "list", "Flavour words, such as Bitter or Citrusy."],
    ["description", "text or null", "A short text in English."],
    ["source_url", "text or null", "A page that backs the values."],
];
const curl = `curl ${siteUrl}api/v1/ingredients/gin.json`;
const answer = JSON.stringify({ data: find("gin") }, null, 2);
const javascript = `import { searchIngredients } from "${siteUrl}search.js";

const response = await fetch("${siteUrl}api/v1/ingredients.json");
const { data } = await response.json();

searchIngredients(data, "gin")[0].name;       // "Gin"
searchIngredients(data, "tanqueray")[0].abv;  // ${find("tanqueray-london-dry-gin")?.abv}`;
const random = `import { randomIngredient } from "${siteUrl}search.js";

const response = await fetch("${siteUrl}api/v1/ingredients.json");
const { data } = await response.json();

randomIngredient(data);  // anything
randomIngredient(data.filter((item) => item.kind === "product"));  // any bottle
randomIngredient(data.filter((item) => item.abv === 0));  // alcohol-free`;
const randomCurl = `curl -s ${siteUrl}api/v1/ingredients.json | jq -c ".data[]" | shuf -n 1 | jq`;
const python = `import json
from urllib.request import urlopen

with urlopen("${siteUrl}api/v1/ingredients.json") as response:
    ingredients = json.load(response)["data"]

gin = next(item for item in ingredients if item["id"] == "gin")
print(gin["abv"])  # ${find("gin")?.abv}`;
</script>

<template>
    <div class="docs">
        <nav aria-label="On this page">
            <ul><li v-for="[id, name] in SECTIONS" :key="id"><a :href="`#${id}`">{{ name }}</a></li></ul>
        </nav>
        <div class="prose">
            <h1>API documentation</h1>
            <p class="lead">The API is a set of JSON files. Any app, script or website may load them, without a key or an account.</p>

            <h2 id="start">Quick start</h2>
            <p>Ask for one ingredient by its id:</p>
            <CodeBlock title="Terminal" :code="curl" />
            <CodeBlock title="Answer" :code="answer" />

            <h2 id="files">Files</h2>
            <div class="table" tabindex="0" role="region" aria-label="Files">
                <table>
                    <thead><tr><th scope="col">Path</th><th scope="col">Contents</th></tr></thead>
                    <tbody>
                        <tr><td><a :href="link('api/v1/ingredients.json')"><code>/api/v1/ingredients.json</code></a></td><td>All {{ entries.length }} ingredients in <code>data</code>, and their number in <code>total</code></td></tr>
                        <tr><td><code>/api/v1/ingredients/{id}.json</code></td><td>One ingredient in <code>data</code></td></tr>
                        <tr><td><a :href="link('search.js')"><code>/search.js</code></a></td><td>The search function of this website, and one that picks a random ingredient</td></tr>
                        <tr><td><a :href="link('openapi.json')"><code>/openapi.json</code></a></td><td>The API as an OpenAPI description</td></tr>
                    </tbody>
                </table>
            </div>

            <h2 id="search">Search</h2>
            <p>Search runs in your app. Load the catalogue once and pass it to <code>searchIngredients</code>. Exact names come first, so “gin” returns plain gin before any particular one. Accents and punctuation don’t matter.</p>
            <CodeBlock title="JavaScript" :code="javascript" />
            <CodeBlock title="Python" :code="python" />

            <h2 id="random">Random</h2>
            <p>The random pick runs in your app too, because every address always answers with the same file. Load the catalogue once and pass it to <code>randomIngredient</code>, as often as you like.</p>
            <CodeBlock title="JavaScript" :code="random" />
            <p>In a terminal, with <code>jq</code> installed:</p>
            <CodeBlock title="Terminal" :code="randomCurl" />

            <h2 id="fields">Fields</h2>
            <p>Every ingredient has all fields. Unknown values are <code>null</code>, unknown lists are empty.</p>
            <div class="table" tabindex="0" role="region" aria-label="Fields">
                <table>
                    <thead><tr><th scope="col">Field</th><th scope="col">Type</th><th scope="col">Meaning</th></tr></thead>
                    <tbody><tr v-for="[name, type, meaning] in FIELDS" :key="name"><td><code>{{ name }}</code></td><td>{{ type }}</td><td>{{ meaning }}</td></tr></tbody>
                </table>
            </div>

            <h2 id="rules">Good to know</h2>
            <ul>
                <li>An unknown id answers with status 404.</li>
                <li>The files only change when an ingredient is added or corrected. Keep a copy for a day instead of loading them on every search.</li>
                <li>Values can differ by country. The label on the bottle is what counts.</li>
                <li>The catalogue is published under the <a :href="`${repositoryUrl}/blob/main/LICENSE`">MIT License</a>.</li>
            </ul>
        </div>
    </div>
    <RequestBox />
</template>
