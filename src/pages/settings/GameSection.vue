<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import TaskPanel from '../../components/ui/TaskPanel.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import Check from '../../shell/ui/Check.vue'
import GamePicker from '../../components/cross/GamePicker.vue'
import { current } from '../../lib/app/data'
import { gameLabel, gameOf, softwareOf } from '../../lib/app/games'
import { toast } from '../../lib/toast'
import { can, errorText, settingsApi, templateFor } from '../../lib/api/settings'
import { startTask, taskTitle, useTask } from '../../lib/api/tasks'

const srv = computed(() => current())
const now = computed(() => gameOf(srv.value.game)!)

const pick = ref<string | null>(null)
const target = computed(() => (pick.value ? gameOf(pick.value) : undefined))
const sw = ref('')
const ver = ref('')
const wipe = ref(true)
const backup = ref(true)
const asking = ref(false)

const same = computed(() => pick.value === srv.value.game)
watch(target, (g) => {
  if (!g) return
  const first = g.software.find((s) => s.id !== srv.value.loader) ?? g.software[0]
  sw.value = first.id
  ver.value = first.versions[0]
  wipe.value = !same.value
})
const swPick = computed(() => softwareOf(target.value, sw.value))
watch(sw, () => (ver.value = swPick.value?.versions[0] ?? ''))

const swOptions = computed(() => (target.value?.software ?? []).map((s) => ({ value: s.id, label: s.name, hint: s.desc })))
const verOptions = computed(() => (swPick.value?.versions ?? []).map((v) => ({ value: v, label: v })))
const unchanged = computed(() => same.value && sw.value === srv.value.loader)

const note = (id: string) => (id === srv.value.game ? 'Same game, other software' : gameOf(id)!.short)

const liveErr = ref('')
const sending = ref(false)
const { task, busy: held, other, lost } = useTask(['game'], (t) => toast({ title: taskTitle(t), body: t.error ?? 'You can start it now.', tone: t.state === 'done' ? 'good' : 'bad' }, 6000))
const busy = computed(() => sending.value || held.value)
async function startLive() {
  if (!target.value || sending.value) return
  sending.value = true
  liveErr.value = ''
  const server = srv.value.id
  const steps = [...(backup.value ? ['backup'] : []), ...(wipe.value ? ['files'] : []), 'switch', 'install']
  try {
    const t = await templateFor(target.value.id, sw.value)
    const r = await settingsApi.switchGame({ template: t.id, keepFiles: !wipe.value, backupFirst: backup.value, version: ver.value || undefined })
    if (r.task) startTask(server, r.task, { kind: 'game', subject: t.name, steps })
    asking.value = false
    pick.value = null
  } catch (e) {
    liveErr.value = errorText(e)
  } finally {
    sending.value = false
  }
}

function start() {
  startLive()
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <TaskPanel :task="task" :other="other" :lost="lost" />
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Change game</h2>
        <span class="text-[12.5px] text-ink-2">Run something else on this server. Your plan, address and people stay the same.</span>
      </template>
      <div class="flex items-center gap-3 border-b border-line px-4 py-3.5">
        <ServerIcon :game="srv.game" :loader="srv.loader" :size="36" />
        <span class="min-w-0 flex-1">
          <span class="block text-[13px] font-medium">{{ gameLabel(now) }}</span>
          <span class="block truncate text-[12.5px] text-ink-2">{{ srv.version }}</span>
        </span>
        <span class="text-[12.5px] text-ink-2">Runs now</span>
      </div>
      <div class="@container p-4">
        <GamePicker v-model="pick" :current="srv.game" :note="note" />
      </div>
    </Panel>

    <Panel v-if="target" flush>
      <template #head>
        <ServerIcon :game="target.id" :size="20" />
        <h2 class="-ml-1 text-[13.5px] font-semibold tracking-[-0.01em]">{{ gameLabel(target) }}</h2>
      </template>
      <template #actions>
        <button class="icon-btn" title="Close" :disabled="busy" @click="pick = null"><Ico name="close" class="text-[15px]" /></button>
      </template>
      <div class="grid gap-4 p-4 @[640px]:grid-cols-2">
        <label class="block min-w-0">
          <span class="mb-1.5 block text-[12.5px] text-ink-2">Software</span>
          <Select v-model="sw" :options="swOptions" class="w-full" :disabled="busy" />
        </label>
        <label class="block min-w-0">
          <span class="mb-1.5 block text-[12.5px] text-ink-2">Version</span>
          <Select v-model="ver" :options="verOptions" class="w-full" mono :disabled="busy" />
        </label>
      </div>
      <div class="flex flex-col items-start gap-3 border-t border-line px-4 py-3.5">
        <Check v-model="backup" :disabled="busy" label="Back up first" hint="A locked backup of everything, so you can come back to it." />
        <Check v-model="wipe" :disabled="busy" label="Delete my files" :hint="same ? 'Off keeps worlds and configs. Good for moving between Paper and Purpur.' : 'Recommended. Files from another game only get in the way.'" />
      </div>
      <div class="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
        <span class="flex min-w-0 flex-1 items-center gap-2 text-[12.5px] text-ink-2">
          <Ico :name="wipe ? 'warning' : 'info'" class="shrink-0 text-[14px]" :class="wipe ? 'text-warn' : 'text-ink-2'" />
          {{ unchanged ? 'This is what the server runs now.' : wipe ? 'Stop the server first. Every file is moved out of it.' : 'Stop the server first. It reinstalls and files stay.' }}
        </span>
        <button class="btn btn-primary" :disabled="busy || unchanged || !can('settings.game')" @click="((liveErr = ''), (asking = true))">
          <Ico name="swap" class="text-[14px]" />{{ busy ? 'Changing…' : 'Change game' }}
        </button>
      </div>
    </Panel>

    <Modal
      v-if="asking && target"
      :title="`Change ${srv.name} to ${same ? swPick?.name : gameLabel(target)}?`"
      :body="wipe ? 'Every file goes to the trash, or is deleted for good if the node is short on space.' + (backup ? ' A backup is made first, and nothing is removed until it is complete.' : ' There will be no backup.') : 'The server reinstalls with the new software. Worlds and configs stay, but some may not work with it.'"
      @close="asking = false"
    >
      <div class="flex items-center gap-3 rounded-[var(--r-inner)] px-3.5 py-3 shadow-[0_0_0_1px_var(--color-line)]">
        <ServerIcon :game="srv.game" :loader="srv.loader" :size="28" />
        <Ico name="right" class="text-[14px] text-ink-2" />
        <ServerIcon :game="target.id" :loader="swPick?.loader" :size="28" />
        <span class="min-w-0 flex-1 truncate text-[13px]">{{ swPick?.name }} <span class="num font-mono text-[12px] text-ink-2">{{ ver }}</span></span>
      </div>
      <p v-if="liveErr" class="mt-3 flex items-start gap-2 text-[12.5px] leading-[18px] text-ink-2"><Ico name="warning" class="mt-px shrink-0 text-[14px] text-bad" />{{ liveErr }}</p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="asking = false">Cancel</button>
        <button v-if="wipe" class="btn ml-auto h-8 !bg-bad !text-white" :disabled="sending" @click="start"><Ico name="trash" class="text-[14px]" />Delete files and change</button>
        <button v-else class="btn btn-primary ml-auto h-8" :disabled="sending" @click="start"><Ico name="restart" class="text-[14px]" />Change and reinstall</button>
      </template>
    </Modal>
  </div>
</template>
