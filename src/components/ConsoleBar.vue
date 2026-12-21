<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import Console from './Console.vue'
import Ico from './Ico.vue'
import { consoleOpen } from '../lib/consolebar'
import { logs, send } from '../lib/runtime'
import { condition, live } from '../lib/api/health'
import { can } from '../lib/api/settings'
import { lookOf } from '../lib/condition'
import { toast } from '../lib/toast'
import { tweaks } from '../lib/tweaks'

defineProps<{ wide?: boolean }>()

const cmd = ref('')
const last = computed(() => logs.value.at(-1))
const tone = computed(() => (last.value?.level === 'ERROR' ? 'text-bad' : last.value?.level === 'WARN' ? 'text-warn' : 'text-ink-2'))

function run() {
  if (!cmd.value.trim()) return
  send(cmd.value)
  cmd.value = ''
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && consoleOpen.value) consoleOpen.value = false
  if (e.key === '`' && !(e.target as HTMLElement).closest('input, textarea, [contenteditable]')) {
    e.preventDefault()
    consoleOpen.value = !consoleOpen.value
  }
}
function hide() {
  tweaks.consoleBar = false
  toast({ title: 'Console bar hidden', body: 'Press ` to bring it back, or turn it on in Customize.', action: { label: 'Undo', run: () => (tweaks.consoleBar = true) } })
}

onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  consoleOpen.value = false
})
</script>

<template>
  <div class="sticky bottom-0 z-30">
    <Transition name="sheet">
      <div v-if="consoleOpen" class="mx-auto px-3 pb-2 sm:px-6" :class="wide ? 'max-w-[1280px]' : 'max-w-[1180px] sm:px-8'">
        <div class="relative h-[min(56vh,520px)]">
          <Console />
        </div>
      </div>
    </Transition>
    <div class="chrome-bar border-t border-line">
      <div class="mx-auto flex h-11 items-center gap-3" :class="wide ? 'max-w-[1280px] px-4 sm:px-6' : 'max-w-[1180px] px-4 sm:px-8'">
        <button class="group flex min-w-0 flex-1 items-center gap-2.5 text-left" :title="consoleOpen ? 'Hide the console' : 'Show the console'" @click="consoleOpen = !consoleOpen">
          <span class="size-1.5 shrink-0 rounded-full" :class="{ good: 'bg-good', warn: 'bg-warn', bad: 'bg-bad', idle: 'bg-ink-3' }[lookOf(condition()).tone]" />
          <Ico name="console" class="shrink-0 text-[14px] text-ink-3 group-hover:text-ink" />
          <span class="min-w-0 truncate font-mono text-[12px]" :class="tone">
            <template v-if="last?.level === 'CMD'"><span class="text-accent">› </span></template>{{ last?.text ?? 'No output yet' }}
          </span>
        </button>
        <span v-if="consoleOpen" class="text-[12px] text-ink-3">Esc to close</span>
        <form v-else-if="can('console.send')" class="field field-wrap h-7 w-[min(340px,40%)] font-mono text-[12px] text-ink-3" @submit.prevent="run">
          <span>/</span>
          <input v-model="cmd" :disabled="!live()" :placeholder="live() ? 'Run a command' : 'Not running'" aria-label="Run a command" class="text-ink placeholder:font-sans placeholder:text-ink-3" />
          <span class="kbd">↵</span>
        </form>
        <button class="icon-btn size-7" :title="consoleOpen ? 'Hide the console' : 'Show the console'" @click="consoleOpen = !consoleOpen">
          <Ico name="down" class="text-[15px] transition-transform duration-300 ease-[var(--ease-out-soft)]" :class="!consoleOpen && 'rotate-180'" />
        </button>
        <button class="icon-btn -ml-1.5 size-7" title="Hide this bar" aria-label="Hide this bar" @click="hide">
          <Ico name="close" class="text-[14px]" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sheet-enter-active,
.sheet-leave-active {
  transition:
    opacity 0.2s var(--ease-out-soft),
    transform 0.32s var(--ease-out-soft);
}
.sheet-enter-from,
.sheet-leave-to {
  opacity: 0;
  transform: translateY(16px);
}
</style>
