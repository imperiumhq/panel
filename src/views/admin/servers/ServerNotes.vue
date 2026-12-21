<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../../../components/Ico.vue'
import { stepText, taskTitle } from '../../../lib/api/tasks'
import type { ServerDetail } from '../../../lib/api/admin-servers'
import { moveSteps } from '../../../lib/admin/move'
import { notesOf, type Note, type NoteAct } from '../../../lib/admin/server-notes'

const props = defineProps<{ server: ServerDetail; lost?: string; busy?: boolean; console?: boolean }>()
const emit = defineEmits<{ act: [a: NoteAct] }>()

const label: Record<NoteAct, string> = { unsuspend: 'Unsuspend', again: 'Install again', installed: 'Mark as installed', send: 'Send now', restart: 'Restart', start: 'Start again', console: 'Open the console' }

const notes = computed<Note[]>(() => {
  const s = props.server
  const out = notesOf(s)
  const t = s.task
  if (s.status === 'transferring') out.unshift({ id: 'moving', tone: 'busy', title: t ? taskTitle(t) : 'Moving to another node', body: `${moveSteps.find((x) => x.id === s.move?.stage)?.busy ?? 'Waiting for the node to say how far it is'}. The server stays off until it is done.`, acts: [] })
  else if (t && s.status !== 'installing' && s.status !== 'restoring') out.unshift({ id: 'task', tone: 'busy', title: taskTitle(t), body: `${t.step ? `${stepText(t.step)}. ` : ''}The server stays off until it is done.`, acts: [] })
  if (props.lost) out.unshift({ id: 'lost', tone: 'warn', title: 'This page is not up to date', body: `${props.lost} It keeps trying.`, acts: [] })
  return out
})
</script>

<template>
  <section v-if="notes.length" class="sheet mb-4 p-1.5">
    <div class="inset divide-y divide-line">
      <div v-for="n in notes" :key="n.id" class="flex flex-wrap items-start gap-x-3 gap-y-3 px-4 py-3.5" :role="n.tone === 'bad' ? 'alert' : 'status'">
        <span v-if="n.tone === 'busy'" class="mt-[3px] size-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
        <Ico v-else name="warning" class="mt-[3px] text-[14px]" :class="n.tone === 'bad' ? 'text-bad' : 'text-warn'" />
        <div class="min-w-0 flex-1 basis-[220px]">
          <h2 class="text-[13.5px] font-medium tracking-[-0.01em]">{{ n.title }}</h2>
          <p class="mt-0.5 break-words text-[13px] leading-[19px] text-ink-2">{{ n.body }}</p>
          <ul v-if="n.list" class="mt-1.5 grid gap-1 text-[12.5px] leading-[18px] text-ink-2">
            <li v-for="l in n.list" :key="l" class="break-words">{{ l }}</li>
          </ul>
        </div>
        <div v-if="n.acts.length" class="flex flex-wrap items-center gap-2">
          <template v-for="a in n.acts" :key="a"><button v-if="a !== 'console' || console" class="btn btn-quiet h-8" :disabled="busy" @click="emit('act', a)">{{ label[a] }}</button></template>
        </div>
      </div>
    </div>
  </section>
</template>
