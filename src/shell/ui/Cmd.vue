<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../../components/Ico.vue'

const props = defineProps<{ text: string; prompt?: string }>()
const emit = defineEmits<{ copied: [] }>()
const done = ref(false)

function copy() {
  navigator.clipboard?.writeText(props.text).catch(() => {})
  done.value = true
  emit('copied')
  setTimeout(() => (done.value = false), 1600)
}
</script>

<template>
  <div class="inset flex items-center gap-2 py-1 pl-3.5 pr-1">
    <span class="select-none font-mono text-[12.5px] text-ink-3">{{ prompt ?? '$' }}</span>
    <code class="scroll-thin min-w-0 flex-1 overflow-x-auto whitespace-nowrap py-2 font-mono text-[12.5px] text-ink">{{ text }}</code>
    <button type="button" class="btn btn-quiet h-8 shrink-0 px-2.5 text-[12.5px]" @click="copy">
      <Ico :name="done ? 'check' : 'copy'" class="text-[14px]" :class="done && 'text-good'" />
      <span class="hidden sm:inline">{{ done ? 'Copied' : 'Copy' }}</span>
    </button>
  </div>
</template>
