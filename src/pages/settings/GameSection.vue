<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Bone from '../../components/skel/Bone.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import TaskPanel from '../../components/ui/TaskPanel.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import Check from '../../shell/ui/Check.vue'
import GamePicker from '../../components/cross/GamePicker.vue'
import { current, currentId } from '../../lib/app/data'
import { gameLabel, gameOf } from '../../lib/app/games'
import { limits, power, state } from '../../lib/runtime'
import { onBack } from '../../lib/api/health'
import type { TemplateChoice } from '../../lib/api/contract'
import { toast } from '../../lib/toast'
import { can, errorText, settingsFor, templates } from '../../lib/api/settings'
import { startTask, taskTitle, useTask } from '../../lib/api/tasks'

const settingsApi = settingsFor(currentId.value)

const srv = computed(() => current())
const now = computed(() => gameOf(srv.value.game))

const list = ref<TemplateChoice[] | null>(null)
const listErr = ref('')
async function loadList() {
  listErr.value = ''
  try {
    list.value = await templates()
  } catch (e) {
    listErr.value = errorText(e)
  }
}
onMounted(loadList)
onBack(() => !list.value && loadList())
const only = computed(() => [...new Set((list.value ?? []).map((t) => t.game))])

const pick = ref<string | null>(null)
const target = computed(() => (pick.value ? gameOf(pick.value) : undefined))
const forGame = computed(() => (list.value ?? []).filter((t) => t.game === pick.value))
const tpl = ref('')
const chosen = computed(() => forGame.value.find((t) => t.id === tpl.value))
const wipe = ref(true)
const canBackup = computed(() => limits.backups > 0)
const backup = ref(true)
const asking = ref(false)

const same = computed(() => pick.value === srv.value.game)
watch(pick, () => {
  tpl.value = (forGame.value.find((t) => !same.value || t.software !== srv.value.loader) ?? forGame.value[0])?.id ?? ''
  wipe.value = !same.value
})
const swOptions = computed(() => forGame.value.map((t) => ({ value: t.id, label: t.name, hint: t.description.slice(0, 90) || undefined })))
const unchanged = computed(() => same.value && chosen.value?.software === srv.value.loader)
const off = computed(() => state.power === 'offline')

const note = (id: string) => (id === srv.value.game ? 'Same game, other software' : gameOf(id)!.short)

const liveErr = ref('')
const sending = ref(false)
const { task, busy: held, other, lost } = useTask(['game'], (t) => toast({ title: taskTitle(t), body: t.error ?? 'You can start it now.', tone: t.state === 'done' ? 'good' : 'bad' }, 6000))
const busy = computed(() => sending.value || held.value)
async function start() {
  const t = chosen.value
  if (!t || sending.value) return
  sending.value = true
  liveErr.value = ''
  const server = srv.value.id
  const save = backup.value && canBackup.value
  const steps = [...(save ? ['backup'] : []), ...(wipe.value ? ['files'] : []), 'switch', 'install']
  try {
    const r = await settingsApi.switchGame({ template: t.id, keepFiles: !wipe.value, backupFirst: save })
    if (r.task) startTask(server, r.task, { kind: 'game', subject: t.name, steps })
    asking.value = false
    pick.value = null
  } catch (e) {
    liveErr.value = errorText(e)
  } finally {
    sending.value = false
  }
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
          <span class="block text-[13px] font-medium">{{ now ? gameLabel(now) : srv.game }}</span>
          <span class="block truncate text-[12.5px] text-ink-2">{{ srv.version }}</span>
        </span>
        <span class="text-[12.5px] text-ink-2">Runs now</span>
      </div>
      <div class="@container p-4">
        <p v-if="listErr" class="flex flex-wrap items-center gap-2 text-[13px]" role="alert"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ listErr }}</span><button class="btn btn-quiet h-8" @click="loadList">Try again</button></p>
        <div v-else-if="!list" class="grid grid-cols-2 gap-2 @[560px]:grid-cols-3 @[860px]:grid-cols-4" aria-busy="true"><Bone v-for="i in 6" :key="i" class="h-[52px] !rounded-[var(--r-inner)]" /></div>
        <GamePicker v-else v-model="pick" :current="srv.game" :note="note" :only="only" />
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
      <div class="p-4">
        <label class="block max-w-[420px]">
          <span class="mb-1.5 block text-[12.5px] font-medium">Software</span>
          <Select v-model="tpl" :options="swOptions" class="w-full" :disabled="busy" />
        </label>
        <p class="mt-2 text-[12.5px] leading-[19px] text-ink-2">It installs the version its template picks, usually the newest.{{ target.id === 'minecraft' ? ' You can change that afterwards under Content, Versions.' : '' }}</p>
      </div>
      <div class="flex flex-col items-start gap-3 border-t border-line px-4 py-3.5">
        <Check v-if="canBackup" v-model="backup" :disabled="busy" label="Back up first" hint="A locked backup of everything, so you can come back to it." />
        <p v-else class="text-[12.5px] leading-[19px] text-ink-2">This plan has no backups, so there is no way back once files are deleted.</p>
        <Check v-model="wipe" :disabled="busy" label="Delete my files" :hint="same ? 'Off keeps worlds and configs. Good for moving between Paper and Purpur.' : 'Recommended. Files from another game only get in the way.'" />
      </div>
      <div class="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
        <span class="flex min-w-0 flex-1 items-center gap-2 text-[12.5px] text-ink-2">
          <Ico :name="wipe ? 'warning' : 'info'" class="shrink-0 text-[14px]" :class="wipe ? 'text-warn' : 'text-ink-2'" />
          {{ unchanged ? 'This is what the server runs now.' : !off ? 'Stop the server first.' : wipe ? 'Every file is moved out of it.' : 'It reinstalls and files stay.' }}
        </span>
        <button v-if="!off && !unchanged && can('power.stop')" class="btn btn-quiet" :disabled="state.power === 'stopping'" @click="power('stop')"><Ico name="stop" class="text-[14px]" />{{ state.power === 'stopping' ? 'Stopping' : 'Stop server' }}</button>
        <button class="btn btn-primary" :disabled="busy || unchanged || !chosen || !off || !can('settings.game')" @click="((liveErr = ''), (asking = true))">
          <Ico name="swap" class="text-[14px]" />{{ busy ? 'Changing…' : 'Change game' }}
        </button>
      </div>
    </Panel>

    <Modal
      v-if="asking && target"
      :title="`Change ${srv.name} to ${same ? chosen?.name : gameLabel(target)}?`"
      :body="wipe ? 'Every file goes to the trash, or is deleted for good if the node is short on space.' + (backup && canBackup ? ' A backup is made first, and nothing is removed until it is complete.' : ' There will be no backup.') : 'The server reinstalls with the new software. Worlds and configs stay, but some may not work with it.'"
      @close="asking = false"
    >
      <div class="flex items-center gap-3 rounded-[var(--r-inner)] px-3.5 py-3 shadow-[0_0_0_1px_var(--color-line)]">
        <ServerIcon :game="srv.game" :loader="srv.loader" :size="28" />
        <Ico name="right" class="text-[14px] text-ink-2" />
        <ServerIcon :game="target.id" :loader="chosen?.software" :size="28" />
        <span class="min-w-0 flex-1 truncate text-[13px]">{{ chosen?.name }}</span>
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
