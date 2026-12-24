<script setup lang="ts">
import { computed, shallowRef } from "vue";
import BottleArt from "./BottleArt.vue";
import CodeBlock from "./CodeBlock.vue";
import RequestBox from "./RequestBox.vue";
import SearchBox from "./SearchBox.vue";
import { entries, find, groupOf, GROUPS, jsonOf, link, pageOf, pick, siteUrl, strength, type Group } from "./catalog.ts";

const LINEUP = ["galliano", "aperol", "hendricks-gin", "green-chartreuse", "campari", "chambord", "jagermeister", "bombay-sapphire", "patron-silver", "st-germain", "malibu", "grand-marnier", "monkey-47-schwarzwald-dry-gin", "angostura-aromatic-bitters"];
const lineup = pick(LINEUP);
const shown = shallowRef(find("campari") ?? entries.value[0]);

const answer = computed(() => JSON.stringify({ data: shown.value }, null, 2));
const facts = computed(() => [
    ["Strength", strength(shown.value) || "Not listed"],
    ["From", shown.value.origin ?? "Not listed"],
    ["Tastes", shown.value.flavors.slice(0, 3).join(", ") || "Not listed"],
]);

const groups = computed(() => {
    const counts = Map.groupBy(entries.value, groupOf);
    return (Object.keys(GROUPS) as Group[]).map((id) => ({ id, name: GROUPS[id][0], sample: find(GROUPS[id][1]) ?? entries.value[0], count: counts.get(id)?.length ?? 0 }));
});

const example = `import { searchIngredients } from "${siteUrl}search.js";

const response = await fetch("${siteUrl}api/v1/ingredients.json");
const { data } = await response.json();

const [gin] = searchIngredients(data, "gin");
gin.abv; // ${find("gin")?.abv}`;
</script>

<template>
    <section class="hero">
        <h1>The open ingredient catalogue for cocktails. <span>Type a name and get its strength, origin, colour and taste.</span></h1>
        <SearchBox large @best="shown = $event" />
        <p>{{ entries.length }} ingredients as plain JSON. No key and no account. <a :href="link('docs/')">Read the docs</a></p>
    </section>

    <ul class="lineup" aria-label="Well-known bottles">
        <li v-for="entry in lineup" :key="entry.id">
            <a :href="pageOf(entry)" :aria-label="entry.name" :class="{ shown: entry === shown }" data-bottle @pointerenter="shown = entry" @focus="shown = entry"><BottleArt :entry="entry" /></a>
        </li>
    </ul>

    <section class="explorer" aria-label="Example answer">
        <div class="explorer-facts">
            <div class="explorer-name">
                <BottleArt :entry="shown" />
                <div>
                    <h2>{{ shown.name }}</h2>
                    <p>{{ shown.kind === "type" ? "Generic type" : shown.parent_name }}</p>
                </div>
            </div>
            <dl>
                <div v-for="[name, value] in facts" :key="name"><dt>{{ name }}</dt><dd>{{ value }}</dd></div>
            </dl>
            <a class="button quiet" :href="pageOf(shown)">Open {{ shown.name }}</a>
        </div>
        <CodeBlock :title="`GET /${jsonOf(shown)}`" :code="answer" :copy="`curl ${siteUrl}${jsonOf(shown)}`" :href="link(jsonOf(shown))" />
    </section>

    <section class="band-top">
        <h2>From gin to grenadine. <span>Every ingredient belongs to a type, so “gin” works as well as one particular gin.</span></h2>
        <ul class="kinds">
            <li v-for="group in groups" :key="group.id">
                <a :href="link(`catalogue/?kind=${group.id}`)">
                    <BottleArt :entry="group.sample" :shape="group.id" />
                    <span>{{ group.name }}</span>
                    <small>{{ group.count }}</small>
                </a>
            </li>
        </ul>
    </section>

    <section class="band">
        <div>
            <h2>Two files and a search function. <span>Load the catalogue once, search it in your app, and fill in the rest by itself.</span></h2>
            <p>Every website may load the files directly. They don’t belong to any particular bar app.</p>
            <p class="row"><a class="button" :href="link('docs/')">Read the docs</a><a class="button quiet" :href="link('openapi.json')">OpenAPI file</a></p>
        </div>
        <CodeBlock title="JavaScript" :code="example" />
    </section>

    <RequestBox />
</template>
