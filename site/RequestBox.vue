<script setup lang="ts">
import { computed, ref } from "vue";
import { searchKey } from "../src/search.js";
import { entries, pageOf, repositoryUrl, requestUrl } from "./catalog.ts";

const name = ref("");
const existing = computed(() => {
    const key = searchKey(name.value);
    return key ? entries.value.find((entry) => [entry.name, ...entry.aliases].some((text) => searchKey(text) === key)) : undefined;
});
</script>

<template>
    <section id="request" class="request band">
        <div>
            <h2>Something missing? <span>Request it on GitHub. An admin checks it, and it goes live within minutes.</span></h2>
            <p><a :href="`${repositoryUrl}/blob/main/CONTRIBUTING.md`">Read the contribution guide</a></p>
        </div>
        <div>
            <label for="missing">Name on the label</label>
            <div class="row">
                <input id="missing" v-model="name" autocomplete="off" maxlength="100" placeholder="Your favourite bottle">
                <a v-if="existing" class="button" :href="pageOf(existing)">Open it</a>
                <a v-else class="button" :href="requestUrl(name.trim())">Request</a>
            </div>
            <p role="status">{{ existing ? `${existing.name} is already in the catalogue.` : "" }}</p>
        </div>
    </section>
</template>
