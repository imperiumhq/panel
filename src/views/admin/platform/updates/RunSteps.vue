<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../../../../components/Ico.vue'
import Spin from '../../../../shell/ui/Spin.vue'
import type { UpdateRun } from '../../../../lib/api/contract'
import { stepsOf } from '../../../../lib/admin/updates'

const props = defineProps<{ run: UpdateRun }>()

type Line = { id: string; text: string; note: string; state: 'done' | 'now' | 'next' | 'failed' }

const nodeState = { waiting: 'next', running: 'now', done: 'done', failed: 'failed', skipped: 'next' } as const

const lines = computed<Line[]>(() =>
  props.run.kind === 'nodes'
    ? props.run.nodes.map((n) => ({ id: n.id, text: n.name, note: n.error ?? (n.state === 'skipped' ? 'Left alone' : n.state === 'running' ? 'Updating and restarting its daemon' : ''), state: nodeState[n.state] }))
    : stepsOf(props.run).map((s) => ({ ...s, note: '' })),
)
</script>

<template>
  <ol class="grid gap-3" aria-live="polite">
    <li v-for="l in lines" :key="l.id" class="flex items-start gap-3 text-[13px] leading-[18px]">
      <span class="grid size-[18px] shrink-0 place-items-center">
        <Spin v-if="l.state === 'now'" class="text-accent" />
        <Ico v-else-if="l.state === 'done'" name="check" class="text-[14px] text-good" />
        <Ico v-else-if="l.state === 'failed'" name="warning" class="text-[14px] text-warn" />
        <span v-else class="size-2.5 rounded-full shadow-[inset_0_0_0_1.5px_var(--color-edge)]" />
      </span>
      <span class="min-w-0">
        <span :class="l.state === 'now' ? 'font-medium text-ink' : l.state === 'next' ? 'text-ink-2' : 'text-ink'">{{ l.text }}</span>
        <span v-if="l.note" class="block break-words text-[12.5px] text-ink-2">{{ l.note }}</span>
      </span>
    </li>
  </ol>
</template>
