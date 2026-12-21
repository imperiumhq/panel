<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { current } from '../../lib/app/data'

const icon = computed(() => current().icon)
const broken = ref(false)
watch(icon, () => (broken.value = false))
</script>

<template>
  <img v-if="icon && !broken" :src="icon" alt="" class="shrink-0 [image-rendering:pixelated]" @error="broken = true" />
  <svg v-else class="shrink-0" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true">
    <rect width="8" height="8" fill="#8b5a32" />
    <rect width="8" height="3" fill="#5aa13c" />
    <rect x="1" y="3" width="1" height="1" fill="#5aa13c" />
    <rect x="4" y="3" width="1" height="2" fill="#5aa13c" />
    <rect x="6" y="3" width="1" height="1" fill="#5aa13c" />
    <rect x="2" y="0" width="1" height="1" fill="#7cc451" />
    <rect x="5" y="1" width="1" height="1" fill="#7cc451" />
    <rect x="0" y="2" width="1" height="1" fill="#3f7f2b" />
    <rect x="2" y="5" width="1" height="1" fill="#6e4526" />
    <rect x="6" y="6" width="1" height="1" fill="#6e4526" />
    <rect x="0" y="7" width="1" height="1" fill="#a26f42" />
    <rect x="4" y="6" width="1" height="1" fill="#a26f42" />
  </svg>
</template>
