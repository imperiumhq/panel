<script setup lang="ts">
import Ico from '../../components/Ico.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import TopDrop from './TopDrop.vue'
import { currentId, servers } from '../../lib/app/data'
import { go, openServer } from '../../lib/app/route'

const props = defineProps<{ inServer?: boolean }>()

const dot = { running: 'bg-good', starting: 'bg-warn', stopping: 'bg-warn', installing: 'bg-warn', offline: 'bg-ink-3' } as const
const label = () => (props.inServer ? (servers.find((s) => s.id === currentId.value) ?? servers[0])?.name : 'Servers')
</script>

<template>
  <TopDrop :width="288">
    <template #trigger="{ open, toggle }">
      <button
        class="flex h-8 min-w-0 items-center gap-1.5 rounded-[var(--r-ctl)] px-2 text-[13px] transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)]"
        :class="open && 'bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)]'"
        :aria-expanded="open"
        @click="toggle"
      >
        <template v-if="inServer">
          <span class="text-ink-3">Servers</span>
          <Ico name="right" class="shrink-0 text-[14px] text-ink-3/60" />
        </template>
        <span class="truncate font-medium">{{ label() }}</span>
        <Ico name="updown" class="shrink-0 text-[14px] text-ink-3" />
      </button>
    </template>
    <div class="scroll-thin max-h-[min(420px,calc(100dvh-120px))] overflow-y-auto">
      <button
        v-for="s in servers"
        :key="s.id"
        class="flex h-10 w-full items-center gap-2.5 rounded-[8px] px-2 text-left text-[13px] transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)]"
        :class="inServer && s.id === currentId && 'bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)] font-medium'"
        @click="openServer(undefined, s.id)"
      >
        <ServerIcon :game="s.game" :loader="s.loader" :src="s.icon" :size="22" />
        <span class="min-w-0 flex-1 truncate">{{ s.name }}</span>
        <span class="size-1.5 shrink-0 rounded-full" :class="dot[s.power]" />
      </button>
      <p v-if="!servers.length" class="px-2 py-3 text-[13px] text-ink-2">No servers yet.</p>
    </div>
    <div class="mx-2 my-1 h-px bg-line" />
    <button class="flex h-8 w-full items-center gap-2.5 rounded-[8px] px-2 text-left text-[13px] text-ink transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)]" @click="go('home')">
      <Ico name="grid" class="text-[15px] text-ink-3" />All servers
    </button>
  </TopDrop>
</template>
