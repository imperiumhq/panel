<script setup lang="ts">
import { computed } from 'vue'
import { gameOf, softwareOf } from '../../lib/app/games'
import { loaderIcons } from '../../lib/loader-icons'
import LoaderIcon from './LoaderIcon.vue'

const props = withDefaults(defineProps<{ game?: string; loader?: string; src?: string; size?: number }>(), { size: 36 })

const g = computed(() => gameOf(props.game))
const sw = computed(() => softwareOf(g.value, props.loader))
const loaderSvg = computed(() => (props.loader && loaderIcons[props.loader] ? props.loader : ''))
const img = computed(() => props.src || (!loaderSvg.value && (sw.value?.img || g.value?.img)) || '')
const round = computed(() => !props.src && !sw.value?.img && g.value?.round)
</script>

<template>
  <img
    v-if="img"
    :src="img"
    alt=""
    class="shrink-0 object-cover"
    :class="round ? 'rounded-full' : props.src ? 'rounded-[calc(var(--r-inner)+2px)]' : 'rounded-[4px]'"
    :style="{ width: `${size}px`, height: `${size}px` }"
    draggable="false"
  />
  <LoaderIcon v-else-if="loaderSvg" :name="loaderSvg" :size="size" :tile="false" />
  <LoaderIcon v-else name="" :size="size" />
</template>
