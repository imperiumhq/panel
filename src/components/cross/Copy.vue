<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import Ico from '../Ico.vue'

const props = withDefaults(defineProps<{ text: string; label?: boolean; title?: string }>(), { label: false, title: 'Copy' })
const done = ref(false)
let t: ReturnType<typeof setTimeout> | undefined

function run() {
  done.value = true
  clearTimeout(t)
  t = setTimeout(() => (done.value = false), 1400)
  const p = navigator.clipboard?.writeText(props.text)
  if (!p) return void (done.value = false)
  p.catch(() => (done.value = false))
}
onBeforeUnmount(() => clearTimeout(t))
</script>

<template>
  <button v-if="label" type="button" class="btn btn-quiet h-7 shrink-0 px-2.5 text-[12px]" :title="title" @click="run">
    <Ico :name="done ? 'check' : 'copy'" class="text-[13px]" :class="done && 'text-good'" />
    <span class="inline-grid text-left">
      <span class="[grid-area:1/1] transition-opacity duration-150" :class="done ? 'opacity-0' : ''">Copy</span>
      <span class="[grid-area:1/1] transition-opacity duration-150" :class="done ? '' : 'opacity-0'">Copied</span>
    </span>
  </button>
  <button v-else type="button" class="icon-btn size-7 shrink-0" :title="title" @click="run">
    <Ico :name="done ? 'check' : 'copy'" class="text-[14px]" :class="done && 'text-good'" />
  </button>
</template>
