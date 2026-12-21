<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../../../components/Ico.vue'
import Panel from '../../../components/ui/Panel.vue'
import { dropMoves, moveCounts, moves, movesBusy, type Queued } from '../../../lib/api/admin-moves'
import { go } from '../../../lib/app/route'

const rank = { moving: 0, failed: 1, waiting: 2, done: 3 }
const list = computed(() => [...moves].sort((a, b) => rank[a.state] - rank[b.state]).slice(0, 12))
const says = (m: Queued) => ({ waiting: `Waits for its turn to ${m.to.name}`, moving: `Moving to ${m.to.name}`, done: `Moved to ${m.to.name}`, failed: m.error })[m.state]
</script>

<template>
  <Panel v-if="moves.length" class="mb-4" flush>
    <template #head><h2 class="h2">{{ movesBusy ? 'Moving servers' : 'Moves are done' }}</h2><span class="num text-[12.5px] text-ink-2">{{ moveCounts.done }} of {{ moves.length }} moved{{ moveCounts.failed ? `, ${moveCounts.failed} failed` : '' }}</span></template>
    <template #actions>
      <button v-if="moveCounts.waiting" class="btn btn-quiet" @click="dropMoves('waiting')">Stop after these</button>
      <button v-else-if="!movesBusy" class="btn btn-quiet" @click="dropMoves('ended')">Close</button>
    </template>
    <button v-for="m in list" :key="m.id" class="hov flex w-full items-start gap-3 border-b border-line px-4 py-2.5 text-left text-[13px] last:border-b-0" @click="go(`admin/servers/${m.id}/move`)">
      <span v-if="m.state === 'moving'" class="mt-[3px] size-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
      <Ico v-else :name="m.state === 'done' ? 'check' : m.state === 'failed' ? 'warning' : 'clock'" class="mt-[3px] text-[14px]" :class="m.state === 'done' ? 'text-good' : m.state === 'failed' ? 'text-bad' : 'text-ink-3'" />
      <span class="min-w-0 flex-1"><span class="block truncate font-medium">{{ m.name }}</span><span class="block break-words text-[12.5px] leading-[18px] text-ink-2">{{ says(m) }}</span></span>
    </button>
    <template #foot><span class="pl-2 text-[12px] leading-[17px] text-ink-2">{{ moves.length > list.length ? `${moves.length - list.length} more are not shown. ` : '' }}{{ moveCounts.waiting ? 'Two move at a time. Keep this tab open until all have started, you can use the rest of the panel meanwhile.' : movesBusy ? 'These finish on their own.' : 'Moved servers are off until someone starts them.' }}</span></template>
  </Panel>
</template>
