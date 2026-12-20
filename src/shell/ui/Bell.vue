<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import NoteIcon from './NoteIcon.vue'
import { ago, notes } from '../../lib/app/data'
import { go } from '../../lib/app/route'
import { markAllRead, markRead } from '../../lib/api/notifications'

const open = ref(false)
const root = ref<HTMLElement>()
const unread = computed(() => notes.filter((n) => !n.read).length)

function onDoc(e: MouseEvent) {
  if (!root.value?.contains(e.target as Node)) open.value = false
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false
}
onMounted(() => {
  document.addEventListener('mousedown', onDoc)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDoc)
  document.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div ref="root" class="relative">
    <button class="icon-btn relative size-8" :class="open && '!bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)] !text-ink'" title="Notifications" @click="open = !open">
      <Ico name="bell" class="text-[17px]" />
      <span v-if="unread" class="absolute right-[7px] top-[6px] size-[7px] rounded-full bg-accent ring-2 ring-[var(--page)]" />
    </button>
    <Transition name="bell">
      <div v-if="open" class="menu fixed inset-x-3 top-[60px] z-50 overflow-hidden sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1.5 sm:w-[380px] sm:origin-top-right">
        <header class="flex items-center gap-2 px-4 pb-2.5 pt-3.5">
          <h3 class="text-[13.5px] font-semibold tracking-[-0.01em]">Notifications</h3>
          <span v-if="unread" class="num text-[12.5px] text-ink-3">{{ unread }} new</span>
          <button v-if="unread" class="ml-auto text-[12.5px] text-ink-3 hover:text-ink" @click="markAllRead">Mark all read</button>
        </header>
        <div class="scroll-thin max-h-[360px] overflow-y-auto border-y border-line p-1">
          <p v-if="!notes.length" class="px-3 py-6 text-center text-[13px] text-ink-2">Nothing here yet.</p>
          <button v-for="n in notes.slice(0, 5)" :key="n.id" class="flex w-full items-start gap-3 rounded-[8px] px-3 py-2.5 text-left hover:bg-[color-mix(in_srgb,var(--color-ink)_4%,transparent)]" @click="markRead([n])">
            <NoteIcon :kind="n.kind" class="mt-0.5" />
            <span class="min-w-0 flex-1">
              <span class="block text-[13px] leading-[18px]" :class="n.read ? 'text-ink-2' : 'font-medium text-ink'">{{ n.title }}</span>
              <span class="block text-[12px] text-ink-3">{{ ago(n.ago) }}</span>
            </span>
            <span v-if="!n.read" class="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" />
          </button>
        </div>
        <footer class="flex items-center px-1 py-1.5">
          <button class="btn h-8 gap-3 px-3 text-[12.5px] text-ink-2 hover:text-ink" @click="((open = false), go('account/notifications'))"><Ico name="sliders" class="shrink-0 text-[16px]" />Settings</button>
          <button class="btn ml-auto h-8 px-3 text-[12.5px] font-medium text-ink hover:text-accent" @click="((open = false), go('notifications'))">View all<Ico name="arrowright" class="text-[14px]" /></button>
        </footer>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.bell-enter-active,
.bell-leave-active {
  transition:
    opacity 0.16s var(--ease-out-soft),
    filter 0.16s var(--ease-out-soft),
    transform 0.24s var(--ease-out-soft);
}
.bell-enter-from,
.bell-leave-to {
  opacity: 0;
  filter: blur(2px);
  transform: translateY(-4px) scale(0.97);
}
</style>
