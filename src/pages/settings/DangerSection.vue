<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Losses from '../../components/cross/Losses.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import TaskPanel from '../../components/ui/TaskPanel.vue'
import { toast } from '../../lib/toast'
import { current, currentId, guest, serverById, servers } from '../../lib/app/data'
import { policy } from '../../lib/app/policy'
import { forgetServer } from '../../lib/docs'
import { state } from '../../lib/runtime'
import { ApiError, nodeDown } from '../../lib/api/client'
import { go } from '../../lib/app/route'
import { can, errorText, isOwner, settingsFor } from '../../lib/api/settings'
import { startTask, useTask } from '../../lib/api/tasks'

const settingsApi = settingsFor(currentId.value)

const danger = ref<'reinstall' | 'delete' | null>(null)
const typed = ref('')
const serverName = computed(() => current().name)
const cleared = computed(() => danger.value !== 'delete' || (looked.value && agreed.value))
const matches = computed(() => typed.value.trim() === serverName.value)

function openDanger(k: 'reinstall' | 'delete') {
  typed.value = ''
  err.value = ''
  away.value = onWings.value = force.value = agreed.value = looked.value = false
  danger.value = k
}

const { task, busy: held, other, lost } = useTask(['reinstall'])
const busy = ref(false)
const err = ref('')
const away = ref(false)
const onWings = ref(false)
const force = ref(false)
const agreed = ref(false)
const looked = ref(false)
const losses = ref<InstanceType<typeof Losses>>()
const off = computed(() => state.power === 'offline')
const stops = computed(() => danger.value === 'reinstall' && !off.value)

async function confirmLive(k: 'reinstall' | 'delete') {
  busy.value = true
  err.value = ''
  const name = serverName.value
  try {
    if (k === 'reinstall') {
      const server = currentId.value
      const stop = stops.value
      const r = await settingsApi.reinstall(stop)
      if (r.task) startTask(server, r.task, { kind: 'reinstall', subject: name, steps: stop ? ['stop', 'install'] : ['install'] })
      const a = serverById(server)
      if (a && !stop) a.power = 'installing'
      danger.value = null
      toast({ title: 'Reinstalling', body: stop ? 'The server stops first, then the install script runs.' : 'The install script is running. Watch it in the console.' })
    } else {
      const id = currentId.value
      const r = await settingsApi.remove(id, { force: force.value, locked: agreed.value })
      danger.value = null
      forgetServer(id)
      const i = servers.findIndex((x) => x.id === id)
      if (i >= 0) servers.splice(i, 1)
      if (guest.value?.id === id) guest.value = null
      go('home')
      toast({ title: `Deleted ${name}`, body: onWings.value ? 'It is only gone from this panel. It still runs on Wings.' : r?.waiting ? 'A node is away. It removes what is on it when it is back.' : 'Its files, databases and backups are gone.', tone: 'info' })
    }
  } catch (e) {
    if (e instanceof ApiError && e.code === 'locked_backups') losses.value?.look()
    onWings.value = k === 'delete' && e instanceof ApiError && e.code === 'still_on_wings'
    away.value = k === 'delete' && (nodeDown(e) || onWings.value) && policy.admin
    err.value = away.value && !onWings.value ? 'The node is not answering. You can delete the server from the panel now, and the node removes its files when it is back.' : errorText(e)
  } finally {
    busy.value = false
  }
}

function confirmDanger() {
  if (!matches.value || busy.value || !cleared.value) return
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
              <span class="block text-[12px] leading-[17px] text-ink-2">Runs the install script again. Your files stay.</span>
            </span>
            <button class="btn btn-quiet h-8 !text-bad" :disabled="held || !can('settings.reinstall')" @click="openDanger('reinstall')">Reinstall</button>
          </div>
          <div class="flex items-center gap-4 px-4 py-3.5">
            <span class="min-w-0 flex-1">
              <span class="block text-[13px] font-medium">Delete server</span>
              <span class="block text-[12px] leading-[17px] text-ink-2">Removes everything, backups on the node and in storage too. Only the owner can do this, and it cannot be undone.</span>
            </span>
            <button class="btn h-8 !bg-bad !text-white " :disabled="!isOwner()" @click="openDanger('delete')">Delete</button>
          </div>
        </div>
      </Panel>
    <Modal
      v-if="danger"
      :title="danger === 'reinstall' ? `Reinstall ${serverName}?` : `Delete ${serverName}?`"
      :body="danger === 'reinstall' ? 'The install script runs again. Your files stay.' : 'It is removed straight away, and nothing brings it back.'"
      @close="danger = null"
    >
      <p v-if="stops" class="flex items-start gap-2 pb-3 text-[13px] leading-[19px]"><Ico name="warning" class="mt-[2px] shrink-0 text-[14px] text-warn" />{{ can('power.stop') ? 'The server is still on. It stops first, and players are disconnected.' : 'The server is still on. Ask someone who may stop it.' }}</p>
      <Losses v-if="danger === 'delete'" ref="losses" v-model="agreed" :load="async () => [await settingsApi.losses()]" @ready="looked = true" />
      <label class="block text-[13px] text-ink-2">Type <span class="select-all font-medium text-ink">{{ serverName }}</span> to confirm</label>
      <input v-model="typed" spellcheck="false" autocomplete="off" class="field mt-1.5 w-full" @keydown.enter="confirmDanger" />
      <p v-if="err" class="mt-2 flex items-start gap-2 text-[12.5px] leading-[18px] text-ink-2"><Ico name="warning" class="mt-px shrink-0 text-[14px] text-bad" />{{ err }}</p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="danger = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white " :disabled="!matches || !cleared || busy || (stops && !can('power.stop'))" @click="((force = away), confirmDanger())">
          <Ico :name="danger === 'reinstall' ? 'restart' : 'trash'" class="text-[14px]" />{{ busy ? 'Working' : danger === 'reinstall' ? 'Reinstall' : onWings && away ? 'Remove from this panel' : away ? 'Delete it anyway' : 'Delete server' }}
        </button>
      </template>
    </Modal>
  </div>
</template>
