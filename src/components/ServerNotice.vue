<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Ico from './Ico.vue'
import Modal from './ui/Modal.vue'
import { current, currentId } from '../lib/app/data'
import { go } from '../lib/app/route'
import { condition, health, lookNow } from '../lib/api/health'
import { can, fail, settingsFor } from '../lib/api/settings'
import { startTask, stepText, taskTitle, useTask } from '../lib/api/tasks'
import type { TaskKind } from '../lib/api/contract'
import { noticeOf } from '../lib/condition'
import { consoleOpen } from '../lib/consolebar'
import { go as open, page } from '../lib/nav'
import { toast } from '../lib/toast'
import { tweaks } from '../lib/tweaks'

const settingsApi = settingsFor(currentId.value)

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

const stoppable = computed(() => health.status === 'installing' && condition().reach === 'ok' && can('settings.reinstall'))
const asking = ref(false)
watch(stoppable, (on) => on || (asking.value = false))
const stopping = ref(false)
async function stopInstall() {
  if (stopping.value) return
  stopping.value = true
  const id = currentId.value
  try {
    await settingsApi.stopInstall(id)
    toast({ title: 'Stopping the install', body: 'Files it already made stay on the server.', tone: 'info' })
    if (currentId.value === id) lookNow()
  } catch (e) {
    fail(e, 'Could not stop the install')
  } finally {
    stopping.value = false
    asking.value = false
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
        <button v-if="stoppable" class="btn btn-quiet h-8" :disabled="stopping" @click="asking = true"><Ico name="close" class="text-[14px]" />Stop install</button>
        <button v-if="notice.act === 'again' && can('settings.reinstall')" class="btn btn-primary h-8" :disabled="busy" @click="again"><Ico name="restart" class="text-[14px]" />{{ busy ? 'Starting' : 'Install again' }}</button>
        <button v-if="notice.act === 'check'" class="btn btn-quiet h-8" :disabled="health.looking" @click="lookNow"><Ico name="restart" class="text-[14px]" />Look again</button>
        <button v-if="notice.act === 'home' || health.status === 'suspended'" class="btn btn-quiet h-8" @click="go('home')"><Ico name="home" class="text-[14px]" />My servers</button>
      </div>
    </div>
    <Modal v-if="asking" title="Stop the install?" body="The install script is cut off where it is. Files it already made stay, but the server can't start until it is installed again." @close="asking = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="asking = false">Keep installing</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" :disabled="stopping || !stoppable" @click="stopInstall">{{ stopping ? 'Stopping' : 'Stop install' }}</button>
      </template>
    </Modal>
  </section>
</template>
