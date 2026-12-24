<script setup lang="ts">
import BottleArt from "./BottleArt.vue";
import CodeBlock from "./CodeBlock.vue";
import { groupOf, GROUPS, jsonOf, lineage, link, pageOf, related, repositoryUrl, siteUrl, strength, type Entry } from "./catalog.ts";

const { entry } = defineProps<{ entry: Entry }>();
const { title, items } = related(entry);
const group = groupOf(entry);
const source = entry.source_url && new URL(entry.source_url).hostname.replace(/^www\./, "");
const facts = [
    ["Strength", [strength(entry), entry.abv_note].filter(Boolean).join(". ")],
    ["Sugar", entry.sugar_g_per_l === null ? "" : `${entry.sugar_g_per_l} g per litre`],
    ["Made by", entry.producer],
    ["From", entry.origin],
    ["Tastes", entry.flavors.join(", ")],
    ["Also called", entry.aliases.join(", ")],
].filter(([, value]) => value);
</script>

<template>
    <nav class="trail" aria-label="Breadcrumb">
        <ol>
            <li><a :href="link('catalogue/')">Catalogue</a></li>
            <li v-for="item in lineage(entry).slice(0, -1)" :key="item.id"><a :href="pageOf(item)">{{ item.name }}</a></li>
            <li aria-current="page">{{ entry.name }}</li>
        </ol>
    </nav>
    <article class="ingredient">
        <div class="stage"><BottleArt :entry="entry" named /></div>
        <div class="about">
            <p class="kind">{{ entry.kind === "type" ? "Generic type" : "Product" }}</p>
            <h1>{{ entry.name }}</h1>
            <dl class="facts">
                <div v-for="[name, value] in facts" :key="name!"><dt>{{ name }}</dt><dd>{{ value }}</dd></div>
                <div v-if="entry.color"><dt>Colour</dt><dd><i class="swatch" :style="{ background: entry.color }" />{{ entry.color }}</dd></div>
                <div v-if="source"><dt>Source</dt><dd><a :href="entry.source_url!" rel="noopener nofollow">{{ source }}</a></dd></div>
            </dl>
            <p v-if="entry.description" class="lead">{{ entry.description }}</p>
            <CodeBlock :title="`GET /${jsonOf(entry)}`" :code="JSON.stringify({ data: entry }, null, 2)" :copy="`curl ${siteUrl}${jsonOf(entry)}`" :href="link(jsonOf(entry))" />
            <p class="fix">A value is wrong? <a :href="`${repositoryUrl}/issues/new?title=${encodeURIComponent(`Fix ${entry.name}`)}`">Tell us on GitHub</a></p>
        </div>
    </article>
    <section v-if="items.length" class="band-top">
        <h2>{{ title }}</h2>
        <ul class="shelf">
            <li v-for="item in items.slice(0, 16)" :key="item.id">
                <a :href="pageOf(item)" data-bottle><BottleArt :entry="item" /><span>{{ item.name }}</span><small>{{ strength(item) }}</small></a>
            </li>
        </ul>
        <p><a :href="link(`catalogue/?kind=${group}`)">See the whole shelf: {{ GROUPS[group][0] }}</a></p>
    </section>
</template>
