<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Password from '../../shell/ui/Password.vue'
import { current, currentId } from '../../lib/app/data'
import { onBack, restartNow } from '../../lib/api/health'
import { gsltShape, steamApps } from '../../lib/steam'
import { steamNow } from '../../lib/steam-vars'
import { toast } from '../../lib/toast'
import { can, clearSecret, errorText, fail, loadSecrets, nsOf, savedText, saveState, secretOf, setSecret, settingsFor } from '../../lib/api/settings'

const game = computed(() => steamApps[current().game] ?? steamApps.gmod!)
const st = reactive({ autoUpdate: true, branch: 'public' })
const hasToken = computed(() => !!secretOf('gslt')?.set)
const tokenVar = computed(() => secretOf('gslt')?.variable ?? 'STEAM_ACC')
const tokenErr = ref('')
const busy = ref(false)
const server = currentId.value
const ready = ref(false)
const stateErr = ref('')
const branches = computed(() => (game.value.branches.some((b) => b.value === st.branch) ? game.value.branches : [...game.value.branches, { value: st.branch, label: st.branch }]))
const inStartup = () => settingsFor(server).startup().then((r) => steamNow(r.variables), () => ({}) as ReturnType<typeof steamNow>)
async function load() {
  stateErr.value = ''
  loadSecrets().catch((e) => (tokenErr.value = errorText(e)))
  try {
    const [saved, now] = await Promise.all([nsOf('steam', 'steam', server), inStartup()])
    const v = { ...saved, ...now }
    if (typeof v.autoUpdate === 'boolean') st.autoUpdate = v.autoUpdate
    if (typeof v.branch === 'string') st.branch = v.branch || 'public'
    ready.value = true
  } catch (e) {
    stateErr.value = errorText(e)
  }
}
onMounted(load)
onBack(() => !ready.value && load())

const saving = ref(false)
async function put(next: Partial<typeof st>, title: string, does: string) {
  if (saving.value) return
  const was = { ...st }
  Object.assign(st, next)
  saving.value = true
  try {
    const r = await saveState('steam', 'steam', { ...(await inStartup()), ...next }, server)
    const field = Object.keys(next)[0]!
    const none = r.applied?.[field] === null
    toast({ title: none ? 'Saved, but it does nothing yet' : title, body: savedText(r, field, does), tone: none ? 'info' : undefined }, none ? 6000 : 4200)
  } catch (e) {
    Object.assign(st, was)
    fail(e, 'Could not save that setting')
  } finally {
    saving.value = false
  }
}

const token = ref('')
const tokenOk = computed(() => gsltShape.test(token.value.trim()))
const clearing = ref(false)

async function saveToken() {
  if (!tokenOk.value || busy.value) return
  busy.value = true
  tokenErr.value = ''
  try {
    const r = await setSecret('gslt', token.value.trim(), server)
    token.value = ''
    toast({ title: 'Login token saved', body: r.variable ? `Saved to ${r.variable}. It is used from the next restart` : 'Saved. This template has no token variable, so set it in the startup command if the game needs it', action: restartNow(server) }, 6000)
  } catch (e) {
    tokenErr.value = errorText(e)
  } finally {
    busy.value = false
  }
}

function clearToken() {
  clearing.value = false
  clearSecret('gslt', server)
    .then(() => toast({ title: 'Login token removed', body: 'The server drops out of the Steam server list after the next restart' }))
    .catch((e) => fail(e, 'Could not remove the token'))
}

const setAuto = (v: boolean) => put({ autoUpdate: v }, v ? 'Auto update is on' : 'Auto update is off', v ? 'SteamCMD checks for an update every time the server starts.' : 'the server starts on the build it has.')

function setBranch(v: string | undefined) {
  if (!v || v === st.branch) return
  put({ branch: v }, `Switched to ${game.value.branches.find((b) => b.value === v)?.label ?? v}`, 'the next start downloads that branch.')
}
</script>

<template>
  <div class="grid grid-cols-1 gap-4">
    <Panel v-if="game.gslt" flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Game Server Login Token</h2>
        <span class="text-[12.5px] text-ink-2">Lists the server in the Steam server browser</span>
      </template>
      <template #actions>
        <a class="btn btn-quiet" href="https://steamcommunity.com/dev/managegameservers" target="_blank" rel="noopener"><Ico name="popout" class="text-[14px]" />Get a token</a>
      </template>
      <div class="flex flex-wrap items-center gap-3 px-4 py-3.5 text-[13px]">
        <template v-if="hasToken">
          <Ico name="key" class="shrink-0 text-[14px] text-good" />
          <span class="min-w-0 flex-1 truncate text-[13px]">A token is set in <span class="font-mono text-[12.5px]">{{ tokenVar }}</span></span>
          <button class="icon-btn" title="Remove token" :disabled="!can('settings.secrets')" @click="clearing = true"><Ico name="trash" class="text-[15px]" /></button>
        </template>
        <template v-else>
          <Ico name="warning" class="shrink-0 text-[14px] text-warn" />
          <span class="min-w-0 flex-1">No token is set. The server runs, but players can only join by IP.</span>
        </template>
      </div>
      <div class="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3.5">
        <Password v-model="token" class="min-w-[240px] flex-1" placeholder="32 letters and numbers" autocomplete="off" :tall="false" @keydown.enter="saveToken" />
        <button class="btn btn-primary" :disabled="!tokenOk || busy || !can('settings.secrets')" @click="saveToken">{{ hasToken ? 'Replace token' : 'Save token' }}</button>
      </div>
      <p class="px-4 pb-3.5 text-[12.5px] leading-[19px] text-ink-2">
        <template v-if="tokenErr"><span class="text-bad">{{ tokenErr }}</span></template>
        <template v-else-if="token && !tokenOk">A token is 32 characters, 0 to 9 and a to f. Copy it from the Login Token column.</template>
        <template v-else>On Steam, make a token for app ID <span class="num font-mono">{{ game.app === 4020 ? 4000 : game.app }}</span>. Each token works for one server at a time.</template>
      </p>
    </Panel>

    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Game updates</h2>
        <span class="text-[12.5px] text-ink-2">{{ game.name }} through SteamCMD, app {{ game.app }}</span>
      </template>


      <p v-if="stateErr" class="flex flex-wrap items-center gap-2 px-4 py-3.5 text-[13px]" role="alert"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ stateErr }}</span><button class="btn btn-quiet h-8" @click="load">Try again</button></p>
      <div v-else class="divide-y divide-line">
        <label class="flex cursor-pointer items-center gap-4 px-4 py-3.5">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Update on start</span>
            <span class="block text-[12.5px] text-ink-2">Checks Steam every time the server starts, which adds a few seconds</span>
          </span>
          <Toggle :model-value="st.autoUpdate" :disabled="!ready || saving || !can('settings.game')" @update:model-value="setAuto" />
        </label>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5">
          <span class="min-w-[200px] flex-1">
            <span class="block text-[13px] font-medium">Branch</span>
            <span class="block text-[12.5px] text-ink-2">Beta branches get updates early. Players need the same branch</span>
          </span>
          <Select :model-value="st.branch" :disabled="!ready || saving || !can('settings.game')" class="w-full sm:w-[220px]" align="right" :options="branches" @update:model-value="setBranch" />
        </div>
      </div>
    </Panel>


    <Modal v-if="clearing" title="Remove the login token?" body="The server keeps running. After the next restart it no longer shows in the Steam server browser." @close="clearing = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="clearing = false">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="clearToken"><Ico name="trash" class="text-[14px]" />Remove</button>
      </template>
    </Modal>
  </div>
</template>
