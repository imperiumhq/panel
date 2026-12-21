<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import TaskPanel from '../../components/ui/TaskPanel.vue'
import { toast } from '../../lib/toast'
import { current, currentId, guest, serverById, servers } from '../../lib/app/data'
import { go } from '../../lib/app/route'
import { can, errorText, fail, isOwner, settingsApi } from '../../lib/api/settings'
import { startTask, useTask } from '../../lib/api/tasks'

const danger = ref<'reinstall' | 'delete' | null>(null)
const typed = ref('')
const serverName = computed(() => current().name)
const matches = computed(() => typed.value.trim() === serverName.value)

function openDanger(k: 'reinstall' | 'delete') {
  typed.value = ''
  err.value = ''
  danger.value = k
}

const { task, busy: held, other, lost } = useTask(['reinstall'])
const busy = ref(false)
const err = ref('')

async function confirmLive(k: 'reinstall' | 'delete') {
  busy.value = true
  err.value = ''
  const name = serverName.value
  try {
    if (k === 'reinstall') {
      const server = currentId.value
      const r = await settingsApi.reinstall()
      if (r.task) startTask(server, r.task, { kind: 'reinstall', subject: name, steps: ['install'] })
      const a = serverById(server)
      if (a) a.power = 'installing'
      danger.value = null
      toast({ title: 'Reinstalling', body: 'The install script is running. Watch it in the console.' })
    } else {
      const id = currentId.value
      await settingsApi.remove(id)
      danger.value = null
      const i = servers.findIndex((x) => x.id === id)
      if (i >= 0) servers.splice(i, 1)
      if (guest.value?.id === id) guest.value = null
      go('home')
      toast({ title: `Deleted ${name}`, body: 'Its files, databases and backups are gone.', tone: 'info' })
    }
  } catch (e) {
    err.value = errorText(e)
    if (k === 'reinstall') fail(e, 'Could not reinstall')
  } finally {
    busy.value = false
  }
}

function confirmDanger() {
  if (!matches.value || busy.value) return
  const k = danger.value
  if (k) confirmLive(k)
}

</script>

<template>
  <div class="flex flex-col gap-4">
      <TaskPanel :task="task" :other="other" :lost="lost" />
      <Panel flush>
        <template #head>
          <Ico name="warning" class="text-[15px] text-bad" />
          <h2 class="-ml-1.5 text-[13.5px] font-semibold tracking-[-0.01em]">Danger zone</h2>
        </template>
        <div class="divide-y divide-line">
          <div class="flex items-center gap-4 px-4 py-3.5">
            <span class="min-w-0 flex-1">
              <span class="block text-[13px] font-medium">Reinstall</span>
              <span class="block text-[12px] leading-[17px] text-ink-3">Runs the install script again. Your files stay.</span>
            </span>
            <button class="btn btn-quiet h-8 !text-bad" :disabled="held || !can('settings.reinstall')" @click="openDanger('reinstall')">Reinstall</button>
          </div>
          <div class="flex items-center gap-4 px-4 py-3.5">
            <span class="min-w-0 flex-1">
              <span class="block text-[13px] font-medium">Delete server</span>
              <span class="block text-[12px] leading-[17px] text-ink-3">Removes everything, backups too. Only the owner can do this, and it cannot be undone.</span>
            </span>
            <button class="btn h-8 !bg-bad !text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.15)]" :disabled="!isOwner()" @click="openDanger('delete')">Delete</button>
          </div>
        </div>
      </Panel>
    <Modal
      v-if="danger"
      :title="danger === 'reinstall' ? `Reinstall ${serverName}?` : `Delete ${serverName}?`"
      :body="danger === 'reinstall' ? 'The install script runs again. Stop the server first.' : 'The server, its files, databases and backups are removed straight away.'"
      @close="danger = null"
    >
      <label class="block text-[13px] text-ink-2">Type <span class="select-all font-medium text-ink">{{ serverName }}</span> to confirm</label>
      <input v-model="typed" spellcheck="false" autocomplete="off" class="field mt-1.5 w-full" @keydown.enter="confirmDanger" />
      <p v-if="err" class="mt-2 flex items-start gap-2 text-[12.5px] leading-[18px] text-ink-2"><Ico name="warning" class="mt-px shrink-0 text-[14px] text-bad" />{{ err }}</p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="danger = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.15)]" :disabled="!matches || busy" @click="confirmDanger">
          <Ico :name="danger === 'reinstall' ? 'restart' : 'trash'" class="text-[14px]" />{{ danger === 'reinstall' ? 'Reinstall' : 'Delete server' }}
        </button>
      </template>
    </Modal>
  </div>
</template>
