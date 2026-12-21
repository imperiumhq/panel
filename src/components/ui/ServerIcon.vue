<script setup lang="ts">
import { computed } from 'vue'
import { gameOf, softwareOf } from '../../lib/app/games'
import { loaderIcons } from '../../lib/loader-icons'
import Ico from '../Ico.vue'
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
  <span v-else class="grid shrink-0 place-items-center text-ink-2" :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.8)}px` }"><Ico :name="g?.icon ?? 'gamepad'" /></span>
</template>
