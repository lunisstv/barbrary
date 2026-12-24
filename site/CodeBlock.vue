<script setup lang="ts">
import { computed, ref } from "vue";

const props = defineProps<{ title: string; code: string; copy?: string; href?: string }>();

/** Splits JSON and code into plain text, names and values. */
const parts = computed(() =>
    props.code.split(/("(?:[^"\\]|\\.)*"(?:\s*:)?|\b(?:null|\d+(?:\.\d+)?)\b)/).map((text, at) => ({ text, kind: at % 2 === 0 ? undefined : text.endsWith(":") ? "key" : "value" })),
);

const said = ref("");
async function copyCode() {
    try {
        await navigator.clipboard.writeText(props.copy ?? props.code);
        said.value = "Copied";
    } catch {
        said.value = "Select it to copy";
    }
    setTimeout(() => (said.value = ""), 2000);
}
</script>

<template>
    <figure class="code">
        <figcaption>
            <a v-if="href" :href="href">{{ title }}</a><span v-else>{{ title }}</span>
            <button type="button" @click="copyCode"><span role="status">{{ said || "Copy" }}</span></button>
        </figcaption>
        <pre tabindex="0"><code><span v-for="(part, at) in parts" :key="at" :class="part.kind">{{ part.text }}</span></code></pre>
    </figure>
</template>
