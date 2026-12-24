<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from "vue";
import { searchIngredients } from "../src/search.js";
import BottleArt from "./BottleArt.vue";
import { colorOrder, entries, groupOf, GROUPS, pageOf, requestUrl, strength, type Entry, type Group } from "./catalog.ts";

const TASTES = ["Bitter", "Sweet", "Herbal", "Fruity", "Citrusy", "Spicy", "Floral", "Nutty", "Woody"];
const byName = (a: Entry, b: Entry) => a.name.localeCompare(b.name, "en");
const SORTS: Record<string, [string, (a: Entry, b: Entry) => number]> = {
    kind: ["Kind", byName],
    colour: ["Colour", (a, b) => colorOrder(a) - colorOrder(b)],
    strength: ["Strength", (a, b) => (b.abv ?? -1) - (a.abv ?? -1) || byName(a, b)],
    name: ["Name", byName],
};
const KINDS = Object.entries(GROUPS).map(([id, [name]]) => ({ id: id as Group, name }));

const query = ref("");
const kind = ref("");
const taste = ref("");
const sort = ref("kind");

// The address keeps the choice, so a filtered shelf can be shared. Pages are built without it, hence only after mounting.
let ready = false;
onMounted(async () => {
    const wanted = new URLSearchParams(location.search);
    query.value = wanted.get("q")?.slice(0, 100) ?? "";
    kind.value = KINDS.some(({ id }) => id === wanted.get("kind")) ? wanted.get("kind")! : "";
    taste.value = TASTES.find((name) => name === wanted.get("taste")) ?? "";
    sort.value = Object.hasOwn(SORTS, wanted.get("sort") ?? "") ? wanted.get("sort")! : "kind";
    await nextTick();
    ready = true;
    watch([query, kind, taste, sort], () => {
        const chosen = Object.entries({ q: query.value.trim(), kind: kind.value, taste: taste.value, sort: sort.value === "kind" ? "" : sort.value }).filter(([, value]) => value);
        history.replaceState(null, "", `${location.pathname}${chosen.length ? `?${new URLSearchParams(chosen)}` : ""}`);
    });
});

const matching = computed(() => {
    const found = query.value.trim() ? searchIngredients(entries.value, query.value) : entries.value;
    return taste.value ? found.filter((entry) => entry.flavors.includes(taste.value)) : found;
});
const counts = computed(() => Map.groupBy(matching.value, groupOf));
const shown = computed(() => (kind.value ? (counts.value.get(kind.value as Group) ?? []) : [...matching.value]).toSorted(SORTS[sort.value][1]));
const shelves = computed(() => {
    if (sort.value !== "kind") return [{ id: "all", name: "", items: shown.value }];
    const grouped = Map.groupBy(shown.value, groupOf);
    return KINDS.map(({ id, name }) => ({ id: id as string, name, items: grouped.get(id) ?? [] })).filter(({ items }) => items.length);
});

function reset() {
    query.value = kind.value = taste.value = "";
}

// Bottles glide to their new place. Only the ones near the screen, because the rest is never seen.
const shelf = useTemplateRef("shelf");
function positions() {
    const seen = new Map<string, DOMRect>();
    for (const item of shelf.value?.querySelectorAll<HTMLElement>("[data-id]") ?? []) {
        const place = item.getBoundingClientRect();
        if (place.bottom > -innerHeight && place.top < innerHeight * 2) seen.set(item.dataset.id!, place);
    }
    return seen;
}
watch(shown, async () => {
    if (!ready || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const before = positions();
    await nextTick();
    for (const [id, to] of positions()) {
        const from = before.get(id);
        const start = from ? { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` } : { opacity: 0 };
        shelf.value?.querySelector(`[data-id="${CSS.escape(id)}"]`)?.animate([start, {}], { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
    }
});
</script>

<template>
    <div class="catalogue">
        <form class="filters" @submit.prevent>
            <h1>Catalogue</h1>
            <label for="filter">Name</label>
            <input id="filter" v-model="query" type="search" autocomplete="off" spellcheck="false" maxlength="100" placeholder="gin, pfeffi, campari…">
            <label for="kind">Kind</label>
            <select id="kind" v-model="kind">
                <option value="">All kinds ({{ matching.length }})</option>
                <option v-for="item in KINDS" :key="item.id" :value="item.id">{{ item.name }} ({{ counts.get(item.id)?.length ?? 0 }})</option>
            </select>
            <label for="taste">Taste</label>
            <select id="taste" v-model="taste">
                <option value="">Any taste</option>
                <option v-for="name in TASTES" :key="name">{{ name }}</option>
            </select>
            <fieldset>
                <legend>Sort by</legend>
                <label v-for="([name], id) in SORTS" :key="id"><input v-model="sort" type="radio" name="sort" :value="id"><span>{{ name }}</span></label>
            </fieldset>
            <p role="status">{{ shown.length }} {{ shown.length === 1 ? "ingredient" : "ingredients" }}</p>
        </form>

        <div ref="shelf" class="shelves">
            <section v-for="group in shelves" :key="group.id" :aria-label="group.name || 'All ingredients'">
                <h2 v-if="group.name">{{ group.name }} <span>{{ group.items.length }}</span></h2>
                <ul class="shelf">
                    <li v-for="entry in group.items" :key="entry.id" :data-id="entry.id">
                        <a :href="pageOf(entry)" data-bottle>
                            <BottleArt :entry="entry" />
                            <span>{{ entry.name }}</span>
                            <small>{{ strength(entry) }}</small>
                        </a>
                    </li>
                </ul>
            </section>
            <div v-if="shown.length === 0" class="empty">
                <h2>Nothing fits</h2>
                <p>Try fewer filters, or request the ingredient.</p>
                <p class="row"><button type="button" class="button" @click="reset">Clear filters</button><a class="button quiet" :href="requestUrl(query.trim())">Request it</a></p>
            </div>
        </div>
    </div>
</template>
