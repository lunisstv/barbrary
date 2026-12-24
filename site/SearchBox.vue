<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from "vue";
import { searchIngredients } from "../src/search.js";
import BottleArt from "./BottleArt.vue";
import { entries, pageOf, requestUrl, strength, type Entry } from "./catalog.ts";

defineProps<{ large?: boolean }>();
const emit = defineEmits<{ best: [Entry] }>();

const id = useId();
const query = ref("");
const open = ref(false);
const active = ref(0);
const field = useTemplateRef("field");

const found = computed(() => (query.value.trim() ? searchIngredients(entries.value, query.value) : []));
const choices = computed(() => {
    const items = found.value.slice(0, 7).map((entry) => ({ key: entry.id, href: pageOf(entry), entry }));
    return items.length ? items : [{ key: "request", href: requestUrl(query.value.trim()), entry: undefined }];
});
const visible = computed(() => open.value && query.value.trim() !== "");

watch(query, () => {
    active.value = 0;
    open.value = true;
    if (found.value[0]) emit("best", found.value[0]);
});

function onKey(event: KeyboardEvent) {
    if (event.key === "Escape") {
        if (visible.value) event.preventDefault();
        open.value = false;
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!visible.value) return void (open.value = true);
        active.value = (active.value + (event.key === "ArrowDown" ? 1 : -1) + choices.value.length) % choices.value.length;
    } else if (event.key === "Enter" && query.value.trim()) {
        event.preventDefault();
        location.href = choices.value[active.value].href;
    }
}

/** "/" jumps to the search, as on most documentation sites. */
function onSlash(event: KeyboardEvent) {
    if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || (event.target as HTMLElement).closest("input, textarea, select")) return;
    event.preventDefault();
    field.value?.focus();
}
onMounted(() => addEventListener("keydown", onSlash));
onBeforeUnmount(() => removeEventListener("keydown", onSlash));
</script>

<template>
    <div class="search" :class="{ large }" @focusout="open = false" @focusin="open = true">
        <label :for="`${id}-q`" class="visually-hidden">Search ingredients</label>
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="7" cy="7" r="4.500" /><path d="m10.500 10.500 3.500 3.500" /></svg>
        <input
            :id="`${id}-q`" ref="field" v-model="query" type="text" role="combobox" autocomplete="off" spellcheck="false" enterkeyhint="search" maxlength="100"
            :placeholder="large ? `Search ${entries.length} ingredients` : 'Search'"
            aria-autocomplete="list" :aria-expanded="visible" :aria-controls="`${id}-list`" :aria-activedescendant="visible ? `${id}-${active}` : undefined"
            @keydown="onKey"
        >
        <kbd aria-hidden="true">/</kbd>
        <div v-show="visible" :id="`${id}-list`" class="results" role="listbox" aria-label="Ingredients" @mousedown.prevent>
            <a
                v-for="(choice, at) in choices" :id="`${id}-${at}`" :key="choice.key" :href="choice.href" role="option" tabindex="-1" :aria-selected="at === active" @pointermove="active = at"
            >
                <template v-if="choice.entry">
                    <BottleArt :entry="choice.entry" />
                    <span>{{ choice.entry.name }}</span>
                    <small>{{ choice.entry.kind === "type" ? "Type" : choice.entry.parent_name }}</small>
                    <small class="number">{{ strength(choice.entry) }}</small>
                </template>
                <span v-else>Nothing found. Request “{{ query.trim() }}”</span>
            </a>
        </div>
        <span class="visually-hidden" role="status">{{ visible ? `${found.length} found` : "" }}</span>
    </div>
</template>
