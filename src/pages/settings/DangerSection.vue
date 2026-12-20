<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Toggle from '../../components/ui/Toggle.vue'
import { settings } from '../../lib/server'
import { toast } from '../../lib/toast'
import { currentId, servers } from '../../lib/app/data'
import { go } from '../../lib/app/route'
import { can, errorText, fail, isOwner, live, settingsApi } from '../../lib/api/settings'

const danger = ref<'reinstall' | 'delete' | null>(null)
const typed = ref('')
const keepFiles = ref(true)
const matches = computed(() => typed.value.trim() === settings.name)

function openDanger(k: 'reinstall' | 'delete') {
  typed.value = ''
  keepFiles.value = true
  err.value = ''
  danger.value = k
}

const busy = ref(false)
const err = ref('')

async function confirmLive(k: 'reinstall' | 'delete') {
  busy.value = true
  err.value = ''
  const name = settings.name
  try {
    if (k === 'reinstall') {
      await settingsApi.reinstall()
      const a = servers.find((x) => x.id === currentId.value)
      if (a) a.power = 'installing'
      danger.value = null
      toast({ title: 'Reinstalling', body: 'The install script is running. Watch it in the console.' })
    } else {
      const id = currentId.value
      await settingsApi.remove(id)
      danger.value = null
      const i = servers.findIndex((x) => x.id === id)
      if (i >= 0) servers.splice(i, 1)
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
  if (live && k) return void confirmLive(k)
  danger.value = null
  if (k === 'reinstall') toast({ title: 'Reinstalling', body: keepFiles.value ? 'Your worlds and configs stay put.' : 'Starting from a clean folder.' })
  else toast({ title: `${settings.name} is scheduled for deletion`, body: 'It goes in 24 hours. Until then you can bring it back.', tone: 'info', action: { label: 'Undo', run: () => toast({ title: 'Deletion cancelled' }) } }, 8000)
}

</script>

<template>
  <div>
      <Panel flush>
        <template #head>
          <Ico name="warning" class="text-[15px] text-bad" />
          <h2 class="-ml-1.5 text-[13.5px] font-semibold tracking-[-0.01em]">Danger zone</h2>
        </template>
        <div class="divide-y divide-line">
          <div class="flex items-center gap-4 px-4 py-3.5">
            <span class="min-w-0 flex-1">
              <span class="block text-[13px] font-medium">Reinstall</span>
              <span class="block text-[12px] leading-[17px] text-ink-3">{{ live ? 'Runs the install script again. Your files stay.' : 'Runs the Paper install again. Good for fixing a broken jar.' }}</span>
            </span>
            <button class="btn btn-quiet h-8 !text-bad" :disabled="!can('settings.reinstall')" @click="openDanger('reinstall')">Reinstall</button>
          </div>
          <div class="flex items-center gap-4 px-4 py-3.5">
            <span class="min-w-0 flex-1">
              <span class="block text-[13px] font-medium">Delete server</span>
              <span class="block text-[12px] leading-[17px] text-ink-3">{{ live ? 'Removes everything, backups too. Only the owner can do this, and it cannot be undone.' : 'Removes everything, backups too. You get 24 hours to change your mind.' }}</span>
            </span>
            <button class="btn h-8 !bg-bad !text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.15)]" :disabled="!isOwner()" @click="openDanger('delete')">Delete</button>
          </div>
        </div>
      </Panel>
    <Modal
      v-if="danger"
      :title="danger === 'reinstall' ? `Reinstall ${settings.name}?` : `Delete ${settings.name}?`"
      :body="danger === 'reinstall' ? 'The server stops and the install script runs again.' : live ? 'The server, its files, databases and backups are removed straight away.' : 'The server, its files, databases and backups are removed after 24 hours.'"
      @close="danger = null"
    >
      <label v-if="danger === 'reinstall' && !live" class="mb-4 flex cursor-pointer items-center gap-4 rounded-[var(--r-inner)] px-3.5 py-3 shadow-[0_0_0_1px_var(--color-line)]">
        <span class="min-w-0 flex-1">
          <span class="block text-[13px] font-medium">Keep my files</span>
          <span class="block text-[12px] text-ink-3">Off wipes worlds, plugins and configs too</span>
        </span>
        <Toggle v-model="keepFiles" />
      </label>
      <label class="block text-[13px] text-ink-2">Type <span class="select-all font-medium text-ink">{{ settings.name }}</span> to confirm</label>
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
