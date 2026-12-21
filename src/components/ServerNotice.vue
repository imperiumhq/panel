<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from './Ico.vue'
import { current, currentId } from '../lib/app/data'
import { go } from '../lib/app/route'
import { condition, health, lookNow } from '../lib/api/health'
import { can, fail, settingsApi } from '../lib/api/settings'
import { startTask, stepText, taskTitle, useTask } from '../lib/api/tasks'
import type { TaskKind } from '../lib/api/contract'
import { noticeOf } from '../lib/condition'
import { consoleOpen } from '../lib/consolebar'
import { go as open, page } from '../lib/nav'
import { tweaks } from '../lib/tweaks'

const every: TaskKind[] = ['game', 'version', 'modpack', 'reinstall', 'restore', 'transfer']
const { task } = useTask(every)

const notice = computed(() => {
  const n = noticeOf(condition(), current().node)
  const t = task.value?.state === 'running' ? task.value : null
  if (!t) return n
  if (n && !['console', null].includes(n.act)) return n
  const step = t.step ? stepText(t.step) : ''
  return { title: taskTitle(t), body: `${step ? `${step}. ` : ''}The server stays off until it is done. You can leave this page.`, busy: true, tone: 'warn' as const, act: t.kind === 'transfer' ? null : ('console' as const) }
})

const showConsole = () => (tweaks.consoleBar ? (consoleOpen.value = true) : open('Console'))

const busy = ref(false)
async function again() {
  if (busy.value) return
  busy.value = true
  const id = currentId.value
  try {
    const r = await settingsApi.reinstall()
    if (r.task) startTask(id, r.task, { kind: 'reinstall', subject: current().name, steps: ['install'] })
    if (currentId.value === id) health.status = 'installing'
  } catch (e) {
    fail(e, 'Could not install it again')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section v-if="notice" class="sheet mb-4 p-1.5" :role="notice.tone === 'bad' ? 'alert' : 'status'">
    <div class="inset flex flex-wrap items-start gap-x-3 gap-y-3 px-4 py-3.5">
      <span v-if="notice.busy" class="mt-[3px] size-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
      <Ico v-else name="warning" class="mt-[3px] text-[14px]" :class="notice.tone === 'bad' ? 'text-bad' : 'text-warn'" />
      <div class="min-w-0 flex-1 basis-[220px]">
        <h2 class="text-[13.5px] font-medium tracking-[-0.01em]">{{ notice.title }}</h2>
        <p class="mt-0.5 text-[13px] leading-[19px] text-ink-2">{{ notice.body }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button v-if="(notice.act === 'console' || notice.act === 'again') && page !== 'Console' && can('console.read')" class="btn btn-quiet h-8" @click="showConsole"><Ico name="console" class="text-[14px]" />Open the console</button>
        <button v-if="notice.act === 'again' && can('settings.reinstall')" class="btn btn-primary h-8" :disabled="busy" @click="again"><Ico name="restart" class="text-[14px]" />{{ busy ? 'Starting' : 'Install again' }}</button>
        <button v-if="notice.act === 'check'" class="btn btn-quiet h-8" :disabled="health.looking" @click="lookNow"><Ico name="restart" class="text-[14px]" />Look again</button>
        <button v-if="notice.act === 'home' || health.status === 'suspended'" class="btn btn-quiet h-8" @click="go('home')"><Ico name="home" class="text-[14px]" />My servers</button>
      </div>
    </div>
  </section>
</template>
