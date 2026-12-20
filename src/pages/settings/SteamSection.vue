<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Password from '../../shell/ui/Password.vue'
import { current } from '../../lib/app/data'
import { power } from '../../lib/mock'
import { gsltShape, steamApps, steamState } from '../../lib/steam'
import { toast } from '../../lib/toast'
import { bindState, can, clearSecret, errorText, fail, live, loadSecrets, secretOf, setSecret } from '../../lib/api/settings'


const game = computed(() => steamApps[current().game] ?? steamApps.gmod!)
const st = computed(() => steamState[current().game] ?? steamState.gmod!)
const hasToken = computed(() => (live ? !!secretOf('gslt')?.set : !!st.value.token))
const tokenVar = computed(() => secretOf('gslt')?.variable ?? 'STEAM_ACC')
const tokenErr = ref('')
const busy = ref(false)
onMounted(() => live && loadSecrets().catch((e) => (tokenErr.value = errorText(e))))
bindState('steam', 'steam', () => st.value, ['autoUpdate', 'branch'])

const token = ref('')
const tokenOk = computed(() => gsltShape.test(token.value.trim()))
const reveal = ref(false)
const clearing = ref(false)
const masked = computed(() => (reveal.value ? st.value.token : `${'•'.repeat(28)}${st.value.token.slice(-4)}`))

async function saveToken() {
  if (!tokenOk.value || busy.value) return
  if (live) {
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
    return
  }
  st.value.token = token.value.trim().toLowerCase()
  token.value = ''
  reveal.value = false
  toast({ title: 'Login token saved', body: 'Saved to STEAM_ACC. It is used from the next restart', action: { label: 'Restart', run: () => power('restart') } }, 6000)
}

function clearToken() {
  if (live) {
    clearing.value = false
    clearSecret('gslt')
      .then(() => toast({ title: 'Login token removed', body: 'The server drops out of the Steam server list after the next restart' }))
      .catch((e) => fail(e, 'Could not remove the token'))
    return
  }
  st.value.token = ''
  clearing.value = false
  toast({ title: 'Login token removed', body: 'The server drops out of the Steam server list after the next restart' })
}

const outdated = computed(() => st.value.latest > st.value.build)
const updating = ref(false)
const confirming = ref<'update' | 'validate' | null>(null)
const checking = ref(false)

function setAuto(v: boolean) {
  st.value.autoUpdate = v
  toast({ title: v ? 'Auto update is on' : 'Auto update is off', body: v ? 'SteamCMD checks for an update every time the server starts' : 'The server starts on the build it has' })
}

function setBranch(v: string | undefined) {
  if (!v || v === st.value.branch) return
  st.value.branch = v
  st.value.latest = st.value.build + 41_000 + v.length * 1000
  toast({ title: `Switched to ${game.value.branches.find((b) => b.value === v)?.label}`, body: 'Update now to download that build' })
}

function check() {
  if (checking.value) return
  checking.value = true
  setTimeout(() => {
    checking.value = false
    st.value.checked = 0
    toast({ title: outdated.value ? `Build ${st.value.latest} is out` : 'Already on the newest build', body: `Checked Steam for app ${game.value.app}` })
  }, 900)
}

function run() {
  const what = confirming.value
  if (!what || updating.value) return
  updating.value = true
  setTimeout(() => {
    updating.value = false
    confirming.value = null
    if (what === 'update') {
      st.value.build = st.value.latest
      power('restart')
      toast({ title: 'Update finished', body: `Now on build ${st.value.build}. The server is starting` })
    } else toast({ title: 'Files checked', body: 'SteamCMD replaced 3 files that did not match' })
  }, 1800)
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
          <span v-if="live" class="min-w-0 flex-1 truncate text-[13px]">A token is set in <span class="font-mono text-[12.5px]">{{ tokenVar }}</span></span>
          <span v-else class="min-w-0 flex-1 truncate font-mono text-[12.5px]" :class="!reveal && 'tracking-[0.04em]'">{{ masked }}</span>
          <button v-if="!live" class="icon-btn" :title="reveal ? 'Hide token' : 'Show token'" @click="reveal = !reveal"><Ico :name="reveal ? 'eyeoff' : 'eye'" class="text-[15px]" /></button>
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
      <template #actions>
        <button class="btn btn-quiet" :disabled="checking" @click="check">
          <span v-if="checking" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
          <Ico v-else name="restart" class="text-[14px]" />{{ checking ? 'Checking' : 'Check now' }}
        </button>
      </template>

      <div class="flex flex-wrap items-center gap-3 px-4 py-3.5 text-[13px] leading-[19px]">
        <Ico :name="outdated ? 'update' : 'check'" class="shrink-0 text-[14px]" :class="outdated ? 'text-accent' : 'text-good'" />
        <span class="min-w-0 flex-1">
          <template v-if="outdated">Build <span class="num">{{ st.latest }}</span> is out. This server runs <span class="num">{{ st.build }}</span>.</template>
          <template v-else>Up to date on build <span class="num">{{ st.build }}</span>.</template>
          <span class="block text-[12.5px] text-ink-2">Checked {{ st.checked ? `${st.checked} min ago` : 'just now' }}</span>
        </span>
        <button v-if="outdated" class="btn btn-primary" :disabled="updating" @click="confirming = 'update'"><Ico name="download" class="text-[14px]" />Update now</button>
      </div>

      <div class="divide-y divide-line border-t border-line">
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
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5">
          <span class="min-w-[200px] flex-1">
            <span class="block text-[13px] font-medium">Check the game files</span>
            <span class="block text-[12.5px] text-ink-2">Compares every file with Steam and replaces broken ones. Your configs are kept</span>
          </span>
          <button class="btn btn-quiet" :disabled="updating" @click="confirming = 'validate'"><Ico name="check" class="text-[14px]" />Validate files</button>
        </div>
      </div>
    </Panel>

    <Modal
      v-if="confirming"
      :title="confirming === 'update' ? `Update to build ${st.latest}?` : 'Validate the game files?'"
      :body="
        confirming === 'update'
          ? `The server stops, SteamCMD downloads the update, then it starts again. Players are kicked for a minute or two.`
          : 'The server stops while SteamCMD checks every file. This can take a few minutes on a big install.'
      "
      @close="!updating && (confirming = null)"
    >
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="updating" @click="confirming = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="updating" @click="run">
          <span v-if="updating" class="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          {{ updating ? (confirming === 'update' ? 'Updating' : 'Checking') : confirming === 'update' ? 'Update and restart' : 'Validate' }}
        </button>
      </template>
    </Modal>

    <Modal v-if="clearing" title="Remove the login token?" body="The server keeps running. After the next restart it no longer shows in the Steam server browser." @close="clearing = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="clearing = false">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="clearToken"><Ico name="trash" class="text-[14px]" />Remove</button>
      </template>
    </Modal>
  </div>
</template>
