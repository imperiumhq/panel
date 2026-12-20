<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Ico from '../Ico.vue'
import Modal from '../ui/Modal.vue'
import Panel from '../ui/Panel.vue'
import Select from '../ui/Select.vue'
import Toggle from '../ui/Toggle.vue'
import Check from '../../shell/ui/Check.vue'
import { current } from '../../lib/app/data'
import { bedrockOnline, floodgateWorks, geyserFor, geyserLatest, platformNames, platformOf, type GeyserState } from '../../lib/mcextra'
import { power, state } from '../../lib/mock'
import { go } from '../../lib/nav'
import { allocations } from '../../lib/server'
import { toast } from '../../lib/toast'

const bedrock = computed(() => current().loader === 'bedrock')
const platform = computed(() => platformOf(current().loader))
const g = computed(() => geyserFor(current().id))
const canFloodgate = computed(() => !!platform.value && floodgateWorks(platform.value))
const running = computed(() => state.power === 'running')
const host = computed(() => current().address.replace(/:\d+$/, ''))

const portOptions = computed(() =>
  allocations.map((a) => ({
    value: a.port,
    label: String(a.port),
    hint: a.primary ? 'Same as Java. Works, since Bedrock uses UDP' : a.note,
  })),
)

const draft = reactive<GeyserState>({ ...g.value })
watch(
  () => [current().id, g.value.installed],
  () => Object.assign(draft, g.value),
  { immediate: true },
)
const keys = ['port', 'floodgate', 'prefix', 'motd', 'coords', 'netherRoof', 'achievements'] as const
const changed = computed(() => keys.some((k) => draft[k] !== g.value[k]))
const prefixOk = computed(() => /^[^\s]{0,16}$/.test(draft.prefix))

const steps = computed(() => [
  'Download Geyser',
  ...(draft.floodgate && canFloodgate.value ? ['Download Floodgate'] : []),
  ...(platform.value === 'fabric' && !g.value.fabricApi ? ['Download Fabric API'] : []),
  'Write the Geyser config',
])
const step = ref(-1)
const busy = ref<'install' | 'update' | 'save' | 'remove' | null>(null)
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

function restartToast(title: string, gone = false) {
  toast({ title, body: running.value ? (gone ? 'Restart the server to finish' : 'Restart the server to load it') : gone ? 'It is gone after the next start' : 'It loads the next time the server starts', action: running.value ? { label: 'Restart', run: () => power('restart') } : undefined }, 6000)
}

async function install() {
  if (busy.value) return
  busy.value = 'install'
  const list = steps.value
  for (let i = 0; i < list.length; i++) {
    step.value = i
    await wait(i === 0 ? 1100 : 650)
  }
  const s = g.value
  s.installed = true
  s.version = geyserLatest.version
  s.floodgate = draft.floodgate && canFloodgate.value
  s.floodgateVersion = s.floodgate ? geyserLatest.floodgate : ''
  s.port = draft.port
  if (platform.value === 'fabric') s.fabricApi = true
  step.value = -1
  busy.value = null
  restartToast('Geyser installed')
}

async function update() {
  if (busy.value) return
  busy.value = 'update'
  await wait(1200)
  g.value.version = geyserLatest.version
  if (g.value.floodgate) g.value.floodgateVersion = geyserLatest.floodgate
  busy.value = null
  restartToast(`Geyser ${geyserLatest.version} installed`)
}

async function save() {
  if (busy.value || !changed.value || !prefixOk.value) return
  busy.value = 'save'
  await wait(600)
  const addFloodgate = draft.floodgate && !g.value.floodgateVersion
  for (const k of keys) (g.value as Record<string, unknown>)[k] = draft[k]
  if (addFloodgate) g.value.floodgateVersion = geyserLatest.floodgate
  busy.value = null
  restartToast(addFloodgate ? 'Floodgate installed' : 'Geyser settings saved')
}

const removing = ref(false)
async function remove() {
  if (busy.value) return
  busy.value = 'remove'
  await wait(700)
  Object.assign(g.value, { installed: false, version: '', floodgate: false, floodgateVersion: '' })
  removing.value = false
  busy.value = null
  restartToast('Geyser removed', true)
}

const copied = ref<string | null>(null)
let t: ReturnType<typeof setTimeout> | undefined
function copy(text: string) {
  copied.value = text
  clearTimeout(t)
  t = setTimeout(() => (copied.value = null), 1500)
  navigator.clipboard?.writeText(text).catch(() => (copied.value = null))
}

const outdated = computed(() => g.value.installed && g.value.version !== geyserLatest.version)
const online = computed(() => (running.value && g.value.floodgate ? bedrockOnline.length : running.value ? 1 : 0))
const options = [
  { key: 'motd', label: "Show this server's message of the day", hint: 'Bedrock players see the same text as Java players in their server list' },
  { key: 'coords', label: 'Show coordinates', hint: 'Bedrock has its own coordinates display. Turn this off for hardcore-style servers' },
  { key: 'netherRoof', label: 'Allow building on the Nether roof', hint: 'Bedrock normally stops at height 127. This matches Java' },
  { key: 'achievements', label: 'Xbox achievements', hint: 'Lets Bedrock players earn achievements, as if they played alone' },
] as const
</script>

<template>
  <Panel flush>
    <template #head>
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Bedrock players</h2>
      <span class="text-[12.5px] text-ink-2">Phones, consoles and Windows, through Geyser</span>
    </template>

    <p v-if="bedrock" class="px-4 py-3.5 text-[13px] leading-[20px]">This is already a Bedrock server, so Bedrock players can join it directly.</p>
    <p v-else-if="!platform" class="px-4 py-3.5 text-[13px] leading-[20px]">Geyser does not run on {{ current().version }}. It works with Paper, Purpur, Spigot, Velocity, BungeeCord, Fabric and NeoForge.</p>

    <template v-else-if="!g.installed">
      <div class="px-4 py-3.5">
        <p class="text-[13px] leading-[20px] text-pretty">Geyser lets people on Bedrock Edition join this Java server. It installs as a {{ platform === 'fabric' || platform === 'neoforge' ? 'mod' : 'plugin' }} for {{ platformNames[platform] }}.</p>
      </div>
      <div v-if="step >= 0" class="border-t border-line px-4 py-3.5">
        <ol class="grid gap-2.5">
          <li v-for="(s, i) in steps" :key="s" class="flex items-center gap-2.5 text-[13px]" :class="i > step && 'text-ink-2'">
            <Ico v-if="i < step" name="check" class="text-[14px] text-good" />
            <span v-else-if="i === step" class="size-3.5 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            <span v-else class="grid size-3.5 place-items-center"><span class="size-1.5 rounded-full bg-line" /></span>
            {{ s }}
          </li>
        </ol>
      </div>
      <template v-else>
        <div class="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3.5">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Bedrock port (UDP)</span>
            <span class="block text-[12.5px] text-ink-2">Must be one of this server's ports</span>
          </span>
          <Select v-model="draft.port" :options="portOptions" mono :menu-width="300" align="right" class="w-[130px]" />
        </div>
        <div class="border-t border-line px-4 py-3.5">
          <Check v-model="draft.floodgate" :disabled="!canFloodgate" label="Install Floodgate" :hint="canFloodgate ? 'Bedrock players can join without owning Java Edition' : `Floodgate does not run on ${platformNames[platform]}, so Bedrock players sign in with a Java account`" />
        </div>
        <p v-if="platform === 'fabric' && !g.fabricApi" class="flex items-center gap-2 border-t border-line px-4 py-3 text-[12.5px] text-ink-2">
          <Ico name="info" class="shrink-0 text-[14px] text-accent" />Geyser needs Fabric API, so that gets installed too.
        </p>
      </template>
      <div class="flex items-center gap-3 border-t border-line px-4 py-3">
        <span class="min-w-0 flex-1 text-[12.5px] text-ink-2">{{ busy === 'install' ? 'Downloading from GeyserMC' : 'Takes about a minute' }}</span>
        <button class="btn btn-primary h-8" :disabled="!!busy" @click="install"><Ico name="download" class="text-[14px]" />{{ busy === 'install' ? 'Installing…' : 'Install Geyser' }}</button>
      </div>
    </template>

    <template v-else>
      <div class="grid gap-3 px-4 py-3.5 sm:grid-cols-2">
        <div class="min-w-0">
          <div class="text-[12.5px] text-ink-2">Address for Bedrock players</div>
          <button class="copyable mt-0.5 flex max-w-full items-center gap-1.5 text-left font-mono text-[13px]" @click="copy(host)">
            <span class="truncate">{{ host }}</span><Ico :name="copied === host ? 'check' : 'copy'" class="shrink-0 text-[13px] text-ink-2" />
          </button>
        </div>
        <div>
          <div class="text-[12.5px] text-ink-2">Port</div>
          <button class="copyable mt-0.5 flex items-center gap-1.5 font-mono text-[13px]" @click="copy(String(g.port))">
            {{ g.port }}<Ico :name="copied === String(g.port) ? 'check' : 'copy'" class="text-[13px] text-ink-2" />
          </button>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-3 text-[12.5px]">
        <span class="flex items-center gap-1.5">
          <span class="size-1.5 rounded-full" :class="running ? 'bg-good' : 'bg-edge'" />
          {{ running ? `Listening on UDP ${g.port}` : 'Starts with the server' }}
        </span>
        <span v-if="running" class="text-ink-2">{{ online }} Bedrock player{{ online === 1 ? '' : 's' }} online</span>
        <span class="text-ink-2">Geyser <span class="font-mono">{{ g.version }}</span><template v-if="g.floodgate"> · Floodgate <span class="font-mono">{{ g.floodgateVersion }}</span></template></span>
      </div>
      <p v-if="g.port !== 19132" class="border-t border-line px-4 py-3 text-[12.5px] leading-[19px] text-ink-2 text-pretty">Bedrock looks for port 19132 by default, so players type {{ g.port }} in the port box when they add the server.</p>

      <div class="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3.5">
        <span class="min-w-0 flex-1">
          <span class="block text-[13px] font-medium">Bedrock port (UDP)</span>
          <span class="block text-[12.5px] text-ink-2">Must be one of this server's ports</span>
        </span>
        <Select v-model="draft.port" :options="portOptions" mono :menu-width="300" align="right" class="w-[130px]" />
      </div>
      <div class="flex items-center gap-3 border-t border-line px-4 py-3.5">
        <span class="min-w-0 flex-1">
          <span class="block text-[13px] font-medium">{{ g.floodgateVersion ? 'Use Floodgate for sign-in' : 'Install Floodgate' }}</span>
          <span class="block text-[12.5px] text-ink-2">{{ !canFloodgate ? `Not available on ${platformNames[platform]}. ` : '' }}{{ draft.floodgate ? 'No Java account needed' : 'Bedrock players sign in with a Java account' }}</span>
        </span>
        <Toggle v-model="draft.floodgate" :disabled="!canFloodgate" />
      </div>
      <div v-if="draft.floodgate" class="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3.5">
        <span class="min-w-0 flex-1">
          <span class="block text-[13px] font-medium">Name prefix</span>
          <span class="block text-[12.5px] text-ink-2" :class="!prefixOk && '!text-bad'">{{ prefixOk ? 'Bedrock names start with this, so they never clash with Java names' : 'Up to 16 characters, no spaces' }}</span>
        </span>
        <input v-model="draft.prefix" class="field h-8 w-20 text-center font-mono text-[13px]" spellcheck="false" maxlength="16" aria-label="Name prefix" />
      </div>
      <div v-for="o in options" :key="o.key" class="flex items-center gap-3 border-t border-line px-4 py-3.5">
        <span class="min-w-0 flex-1">
          <span class="block text-[13px] font-medium">{{ o.label }}</span>
          <span class="block text-[12.5px] text-ink-2">{{ o.hint }}</span>
        </span>
        <Toggle v-model="draft[o.key]" :aria-label="o.label" />
      </div>

      <div class="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
        <button class="btn btn-quiet h-8 !text-bad" :disabled="!!busy" @click="removing = true"><Ico name="trash" class="text-[14px]" />Remove</button>
        <button v-if="outdated" class="btn btn-quiet h-8" :disabled="!!busy" @click="update"><Ico name="update" class="text-[14px]" :class="busy === 'update' && 'animate-spin'" />{{ busy === 'update' ? 'Updating…' : `Update to ${geyserLatest.version}` }}</button>
        <button v-else class="btn btn-quiet h-8" :disabled="!!busy" @click="update"><Ico name="restart" class="text-[14px]" :class="busy === 'update' && 'animate-spin'" />{{ busy === 'update' ? 'Reinstalling…' : 'Reinstall latest' }}</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!changed || !prefixOk || !!busy" @click="save">{{ busy === 'save' ? 'Saving…' : 'Save' }}</button>
      </div>
      <p v-if="allocations.length < 2" class="border-t border-line px-4 py-3 text-[12.5px] text-ink-2">Want a separate port for Bedrock? <button class="underline underline-offset-2" @click="go('Settings', 'Network')">Add one in Network</button>.</p>
    </template>

    <Modal v-if="removing" title="Remove Geyser?" :body="`Bedrock players can't join until you install it again.${g.floodgate ? ' Floodgate is removed too.' : ''} The Geyser config file stays in case you come back.`" @close="removing = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = false">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white shadow-[0_1px_2px_rgb(0_0_0/0.15)]" :disabled="busy === 'remove'" @click="remove"><Ico name="trash" class="text-[14px]" />{{ busy === 'remove' ? 'Removing…' : 'Remove Geyser' }}</button>
      </template>
    </Modal>
  </Panel>
</template>
