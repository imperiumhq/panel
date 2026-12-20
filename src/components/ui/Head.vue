<script setup lang="ts">
const heads = ['#6b4f3a', '#e0b07a', '#3b6fd8', '#7a9a3c', '#c2543d', '#5b3f8c', '#2f8f83', '#d99a2b', '#2b2b2b', '#b5651d']
const props = withDefaults(defineProps<{ name: string; size?: number }>(), { size: 28 })
const hair = heads[[...props.name].reduce((a, c) => a + c.charCodeAt(0), 0) % heads.length]
</script>

<template>
  <svg :width="size" :height="size" viewBox="0 0 8 8" shape-rendering="crispEdges" class="shrink-0 rounded-[var(--r-sm)]">
    <rect width="8" height="8" fill="#e7b88a" />
    <rect width="8" height="3" :fill="hair" />
    <rect x="0" y="3" width="1" height="2" :fill="hair" />
    <rect x="7" y="3" width="1" height="2" :fill="hair" />
    <rect x="1" y="4" width="2" height="1" fill="#fff" />
    <rect x="5" y="4" width="2" height="1" fill="#fff" />
    <rect x="2" y="4" width="1" height="1" fill="#3a3a7a" />
    <rect x="5" y="4" width="1" height="1" fill="#3a3a7a" />
    <rect x="3" y="6" width="2" height="1" fill="#b07050" />
  </svg>
</template>
