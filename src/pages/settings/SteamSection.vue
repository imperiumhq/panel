<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Password from '../../shell/ui/Password.vue'
import { current } from '../../lib/app/data'
import { power } from '../../lib/runtime'
import { gsltShape, steamApps } from '../../lib/steam'
import { toast } from '../../lib/toast'
import { bindState, can, clearSecret, errorText, fail, loadSecrets, secretOf, setSecret } from '../../lib/api/settings'

const game = computed(() => steamApps[current().game] ?? steamApps.gmod!)
const st = reactive({ autoUpdate: true, branch: 'public' })
const hasToken = computed(() => !!secretOf('gslt')?.set)
const tokenVar = computed(() => secretOf('gslt')?.variable ?? 'STEAM_ACC')
const tokenErr = ref('')
const busy = ref(false)
onMounted(() => loadSecrets().catch((e) => (tokenErr.value = errorText(e))))
bindState('steam', 'steam', () => st, ['autoUpdate', 'branch'])

const token = ref('')
const tokenOk = computed(() => gsltShape.test(token.value.trim()))
const clearing = ref(false)

async function saveToken() {
  if (!tokenOk.value || busy.value) return
  busy.value = true
  tokenErr.value = ''
  try {
    const r = await setSecret('gslt', token.value.trim())
    token.value = ''
    toast({ title: 'Login token saved', body: r.variable ? `Saved to ${r.variable}. It is used from the next restart` : 'Saved. This template has no token variable, so set it in the startup command if the game needs it', action: { label: 'Restart', run: () => power('restart') } }, 6000)
  } catch (e) {
    tokenErr.value = errorText(e)
  } finally {
    busy.value = false
  }
}

function clearToken() {
  clearing.value = false
  clearSecret('gslt')
    .then(() => toast({ title: 'Login token removed', body: 'The server drops out of the Steam server list after the next restart' }))
    .catch((e) => fail(e, 'Could not remove the token'))
}

function setAuto(v: boolean) {
  st.autoUpdate = v
  toast({ title: v ? 'Auto update is on' : 'Auto update is off', body: v ? 'SteamCMD checks for an update every time the server starts' : 'The server starts on the build it has' })
}

function setBranch(v: string | undefined) {
  if (!v || v === st.branch) return
  st.branch = v
  toast({ title: `Switched to ${game.value.branches.find((b) => b.value === v)?.label}`, body: 'The next start downloads that branch' })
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


      <div class="divide-y divide-line">
        <label class="flex cursor-pointer items-center gap-4 px-4 py-3.5">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Update on start</span>
            <span class="block text-[12.5px] text-ink-2">Checks Steam every time the server starts, which adds a few seconds</span>
          </span>
          <Toggle :model-value="st.autoUpdate" @update:model-value="setAuto" />
        </label>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5">
          <span class="min-w-[200px] flex-1">
            <span class="block text-[13px] font-medium">Branch</span>
            <span class="block text-[12.5px] text-ink-2">Beta branches get updates early. Players need the same branch</span>
          </span>
          <Select :model-value="st.branch" class="w-full sm:w-[220px]" align="right" :options="game.branches" @update:model-value="setBranch" />
        </div>
        <div class="flex items-center gap-2 px-4 py-3.5 text-[12.5px] text-ink-2"><Ico name="info" class="shrink-0 text-[14px]" />Checking for new builds, updating and validating files from the panel is not available yet.</div>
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
