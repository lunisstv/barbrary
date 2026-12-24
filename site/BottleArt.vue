<script setup lang="ts">
import { computed } from "vue";
import { labelOf, paint, shapeOf, type Entry } from "./catalog.ts";

const props = defineProps<{ entry: Entry; shape?: string; named?: boolean }>();
const look = computed(() => props.shape ?? shapeOf(props.entry));
const label = computed(() => (props.named ? labelOf(look.value) : undefined));
/** Small enough for the longest word and for all lines to fit on the label. */
const size = computed(() => {
    const [half, , height] = label.value ?? [0, 0, 0];
    const words = props.entry.name.split(/[\s-]+/);
    return Math.min(8, (half * 2 - 3) / (Math.max(...words.map((word) => word.length)) * 0.62), height / (words.length * 1.15));
});
</script>

<template>
    <svg class="bottle" viewBox="0 0 120 320" aria-hidden="true" :style="{ '--liquid': paint(entry) }">
        <use :href="`#bottle-${look}`" />
        <foreignObject v-if="label" :x="60 - label[0]" :y="label[1]" :width="label[0] * 2" :height="label[2]">
            <div class="label" :style="{ fontSize: `${size.toFixed(1)}px` }">{{ entry.name }}</div>
        </foreignObject>
    </svg>
</template>
