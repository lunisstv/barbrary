<script setup lang="ts">
import { onMounted, ref } from "vue";
import { FAMOUS, restOf, spriteOf, STANDARD } from "./bottles.ts";
import CataloguePage from "./CataloguePage.vue";
import { link, related, repository, repositoryUrl, shapeOf, type Page } from "./catalog.ts";
import DocsPage from "./DocsPage.vue";
import HomePage from "./HomePage.vue";
import IngredientPage from "./IngredientPage.vue";
import SearchBox from "./SearchBox.vue";

const { page } = defineProps<{ page: Page }>();
const NAVIGATION = [["catalogue", "Catalogue"], ["docs", "Docs"]] as const;

const everything = page.name === "home" || page.name === "catalogue";
const shapes = new Set(everything ? Object.keys({ ...STANDARD, ...FAMOUS }) : page.name === "ingredient" ? [page.entry, ...related(page.entry).items].map(shapeOf) : []);
const mounted = ref(false);

// The bottle you click grows into the one on the next page, in browsers with view transitions.
onMounted(() => {
    mounted.value = true;
    document.addEventListener("click", (event) => {
        const bottle = (event.target as Element).closest("a[data-bottle]")?.querySelector<SVGElement>(".bottle");
        if (!bottle) return;
        document.querySelector<SVGElement>(".stage .bottle")?.style.setProperty("view-transition-name", "none");
        document.querySelectorAll<SVGElement>("a[data-bottle] .bottle").forEach((other) => (other.style.viewTransitionName = other === bottle ? "bottle" : ""));
    });
});
</script>

<template>
    <svg class="sprite" width="0" height="0" aria-hidden="true" v-html="spriteOf(shapes)" />
    <svg v-if="mounted && !everything" class="sprite" width="0" height="0" aria-hidden="true" v-html="restOf(shapes)" />
    <a class="skip" href="#content">Skip to content</a>
    <header class="topbar">
        <a :href="link('')" class="brand">
            <svg viewBox="0 0 32 32" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M13 2h6v8c0 3 5 4 5 9v9a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-9c0-5 5-6 5-9z" /></svg>
            Bar Ingredient Catalogue
        </a>
        <SearchBox v-if="page.name === 'ingredient' || page.name === 'docs'" />
        <nav aria-label="Main">
            <a v-for="[id, name] in NAVIGATION" :key="id" :href="link(`${id}/`)" :aria-current="page.name === id ? 'page' : undefined">{{ name }}</a>
            <a :href="repositoryUrl">
                <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8" /></svg>
                GitHub
            </a>
        </nav>
    </header>
    <main id="content" tabindex="-1">
        <HomePage v-if="page.name === 'home'" />
        <CataloguePage v-else-if="page.name === 'catalogue'" />
        <DocsPage v-else-if="page.name === 'docs'" />
        <IngredientPage v-else-if="page.name === 'ingredient'" :entry="page.entry" />
        <section v-else class="hero">
            <h1>This page doesn’t exist. <span>The ingredient may have a different name.</span></h1>
            <SearchBox large />
            <p><a :href="link('catalogue/')">Browse the catalogue</a></p>
        </section>
    </main>
    <footer>
        <p>Values can differ by country. The label on the bottle is what counts.</p>
        <p>Source code: <a :href="repositoryUrl">{{ repository }}</a><br>Published under the <a :href="`${repositoryUrl}/blob/main/LICENSE`">MIT License</a></p>
    </footer>
</template>
