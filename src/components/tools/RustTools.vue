<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../Ico.vue'
import Modal from '../ui/Modal.vue'
import Panel from '../ui/Panel.vue'
import Toggle from '../ui/Toggle.vue'
import Password from '../../shell/ui/Password.vue'
import FrameworkPage from '../../pages/rust/FrameworkPage.vue'
import { go } from '../../lib/nav'
import { rust, rustTools } from '../../lib/rust'
import { toast } from '../../lib/toast'
import { bindState, can, errorText, live, loadSecrets, secretOf, setSecret, settingsApi } from '../../lib/api/settings'

const t = rustTools
const rconErr = ref('')
const keyErr = ref('')
const portVar = ref('')
onMounted(async () => {
  if (!live) return
  try {
    await loadSecrets()
    t.rcon.passwordSet = !!secretOf('rcon_password')?.set
    t.rcon.connected = false
    const st = await settingsApi.startup()
    const v = st.variables.find((x) => /RCON.*PORT/i.test(x.env))
    if (v) {
      portVar.value = v.env
      t.rcon.port = Number(v.value || v.default) || t.rcon.port
      port.value = String(t.rcon.port)
    }
  } catch (e) {
    rconErr.value = errorText(e)
  }
})
bindState('rust', 'rustmaps', () => t.rustmaps, ['enabled'])
const mapsKey = computed(() => (live ? !!secretOf('rustmaps_key')?.set : !!t.rustmaps.keyLast4))
const ready = computed(() => rust.framework !== 'vanilla')
const folder = computed(() => (rust.framework === 'oxide' ? 'oxide/plugins' : 'carbon/plugins'))

const port = ref(String(t.rcon.port))
const pass = ref('')
const saving = ref(false)
const portOk = computed(() => /^\d{2,5}$/.test(port.value) && Number(port.value) < 65536)
const dirty = computed(() => port.value !== String(t.rcon.port) || !!pass.value)
async function saveRconLive() {
  saving.value = true
  rconErr.value = ''
  try {
    if (port.value !== String(t.rcon.port) && portVar.value) await settingsApi.variables({ [portVar.value]: port.value })
    if (pass.value) await setSecret('rcon_password', pass.value)
    t.rcon.port = Number(port.value)
    if (pass.value) t.rcon.passwordSet = true
    pass.value = ''
    toast({ title: 'Remote console saved', body: 'It is used from the next restart.' })
  } catch (e) {
    rconErr.value = errorText(e)
  } finally {
    saving.value = false
  }
}

function saveRcon() {
  if (!portOk.value || saving.value) return
  if (live) return void saveRconLive()
  saving.value = true
  setTimeout(() => {
    t.rcon.port = Number(port.value)
    if (pass.value) t.rcon.passwordSet = true
    t.rcon.source = 'saved'
    pass.value = ''
    saving.value = false
    toast({ title: 'Remote console saved', body: 'The panel reconnects with the new details.' })
  }, 600)
}

const testing = ref(false)
function test() {
  testing.value = true
  setTimeout(() => {
    testing.value = false
    t.rcon.connected = true
    t.rcon.latency = 3 + Math.floor(Math.random() * 5)
    toast({ title: 'Connected', body: `WebRCON answered in ${t.rcon.latency} ms.`, tone: 'good' })
  }, 900)
}

const installing = ref(false)
const asking = ref(false)
function install() {
  asking.value = false
  installing.value = true
  setTimeout(() => {
    t.companion.installed = t.companion.latest
    installing.value = false
    toast({ title: `PanelMap ${t.companion.latest} installed`, body: 'Oxide loads it on its own. No restart needed.' })
  }, 1300)
}
const removing = ref(false)
function remove() {
  removing.value = false
  t.companion.installed = null
  toast({ title: 'PanelMap removed', body: 'The live map stops showing sleepers and teams.' })
}

const key = ref('')
const keyOk = computed(() => /^[a-f0-9-]{20,}$/i.test(key.value.trim()))
function saveKey() {
  if (!keyOk.value) return
  if (live) {
    keyErr.value = ''
    setSecret('rustmaps_key', key.value.trim())
      .then(() => ((key.value = ''), toast({ title: 'RustMaps key saved' })))
      .catch((e) => (keyErr.value = errorText(e)))
    return
  }
  t.rustmaps.keyLast4 = key.value.trim().slice(-4)
  key.value = ''
  toast({ title: 'RustMaps key saved' })
}
const rendering = ref(false)
function render() {
  rendering.value = true
  setTimeout(() => {
    rendering.value = false
    t.rustmaps.cached = true
    toast({ title: 'Map image ready', body: `Seed ${rust.seed}, size ${rust.size}. It is kept until the next wipe.` })
  }, 1500)
}
</script>

<template>
  <div class="grid gap-4">
    <FrameworkPage />

    <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Panel flush class="h-max">
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Remote console</h2>
          <span v-if="!live" class="flex items-center gap-1.5 text-[12.5px] text-ink-2">
            <span class="size-1.5 rounded-full" :class="t.rcon.connected ? 'bg-good' : 'bg-bad'" />
            {{ t.rcon.connected ? `Connected · ${t.rcon.latency} ms` : 'Not connected' }}
          </span>
        </template>
        <template v-if="!live" #actions>
          <button class="btn btn-quiet h-8" :disabled="testing" @click="test">
            <span v-if="testing" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            <Ico v-else name="restart" class="text-[14px]" />Test
          </button>
        </template>
        <div class="divide-y divide-line">
          <p class="px-4 py-3 text-[12.5px] leading-[19px] text-ink-2">
            The Players page and the live map talk to Rust over WebRCON.
            {{ live ? `The port is the ${portVar || 'RCON port'} setting in Startup. The password is stored encrypted.` : t.rcon.source === 'startup' ? 'Right now the panel reads RCON_PORT and RCON_PASS from Startup.' : 'Right now the panel uses the details saved here.' }}
          </p>
          <form class="grid gap-3 px-4 py-3.5 sm:grid-cols-[120px_minmax(0,1fr)]" @submit.prevent="saveRcon">
            <div>
              <label class="mb-1.5 block text-[12.5px] font-medium">Port</label>
              <input v-model="port" class="field w-full font-mono text-[13px]" inputmode="numeric" :class="!portOk && 'text-bad'" :disabled="live && !portVar" />
            </div>
            <div class="min-w-0">
              <label class="mb-1.5 block text-[12.5px] font-medium">Password</label>
              <Password v-model="pass" :tall="false" autocomplete="off" :placeholder="t.rcon.passwordSet ? 'Saved. Leave empty to keep it' : 'RCON password'" />
            </div>
            <div class="flex items-center gap-3 sm:col-span-2">
              <span class="text-[12px]" :class="rconErr ? 'text-bad' : 'text-ink-2'">{{ rconErr || 'Never share this password. It gives full control of the server.' }}</span>
              <button class="btn btn-primary ml-auto h-8 shrink-0" :disabled="!dirty || !portOk || saving || !can('settings.secrets')">{{ saving ? 'Saving' : 'Save' }}</button>
            </div>
          </form>
        </div>
      </Panel>

      <Panel flush class="h-max">
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Panel companion</h2>
          <span class="text-[12.5px] text-ink-2">
            <template v-if="!t.companion.installed">Not installed</template>
            <template v-else-if="t.companion.installed !== t.companion.latest">{{ t.companion.installed }} · {{ t.companion.latest }} is out</template>
            <template v-else>{{ t.companion.installed }} · up to date</template>
          </span>
        </template>
        <div class="divide-y divide-line">
          <div class="flex items-start gap-3 px-4 py-3.5">
            <Ico name="plugins" class="mt-0.5 shrink-0 text-[15px] text-ink-2" />
            <div class="min-w-0 flex-1">
              <div class="text-[13px] font-medium">PanelMap.cs</div>
              <p class="mt-0.5 text-[12.5px] leading-[19px] text-ink-2">A small plugin that tells the panel where players, sleepers and teams are. The live map and in game actions like heal and freeze need it.</p>
              <p class="mt-1.5 font-mono text-[12px] text-ink-2">{{ folder }}/PanelMap.cs</p>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2 px-4 py-3">
            <span v-if="!ready" class="text-[12.5px] text-ink-2">Needs Oxide or Carbon.</span>
            <span v-else-if="installing" class="flex items-center gap-2 text-[12.5px] text-ink-2">
              <span class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
              Downloading {{ t.companion.latest }}
            </span>
            <button v-if="t.companion.installed" class="btn btn-quiet h-8" :disabled="installing" @click="removing = true">Remove</button>
            <button class="btn btn-primary ml-auto h-8" :disabled="!ready || installing || t.companion.installed === t.companion.latest" @click="t.companion.installed ? install() : (asking = true)">
              {{ !t.companion.installed ? 'Install' : t.companion.installed === t.companion.latest ? 'Up to date' : `Update to ${t.companion.latest}` }}
            </button>
          </div>
        </div>
      </Panel>
    </div>

    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Map image</h2>
        <span class="text-[12.5px] text-ink-2">From RustMaps, for seed {{ rust.seed }}</span>
      </template>
      <template #actions>
        <button class="btn btn-quiet h-8" @click="go('Map')"><Ico name="map" class="text-[14px]" />Open the map</button>
      </template>
      <div class="divide-y divide-line">
        <label class="flex cursor-pointer items-center gap-4 px-4 py-3.5">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Use the RustMaps render</span>
            <span class="block text-[12.5px] text-ink-2">Shows roads, rivers and real monument shapes. Without it the panel draws the map from the heightmap.</span>
          </span>
          <Toggle v-model="t.rustmaps.enabled" :disabled="!mapsKey" />
        </label>
        <form class="flex flex-wrap items-center gap-3 px-4 py-3.5" @submit.prevent="saveKey">
          <span class="min-w-0 flex-1 basis-[220px] text-[13px]">
            <template v-if="live && keyErr"><span class="text-bad">{{ keyErr }}</span></template>
            <template v-else-if="live && mapsKey">A key is set</template>
            <template v-else-if="!live && t.rustmaps.keyLast4">A key is set, ending in <span class="font-mono font-medium">{{ t.rustmaps.keyLast4 }}</span></template>
            <template v-else>Add your RustMaps API key to turn this on.</template>
          </span>
          <input v-model="key" class="field w-full min-w-0 font-mono text-[12.5px] sm:w-[260px]" placeholder="RustMaps API key" autocomplete="off" />
          <button class="btn btn-quiet h-8" :disabled="!keyOk || !can('settings.secrets')">Save key</button>
        </form>
        <div class="flex flex-wrap items-center gap-3 px-4 py-3">
          <Ico :name="t.rustmaps.cached ? 'check' : 'info'" class="shrink-0 text-[14px]" :class="t.rustmaps.cached ? 'text-good' : 'text-ink-2'" />
          <span class="min-w-0 flex-1 text-[12.5px] text-ink-2">{{ t.rustmaps.cached ? 'The image for this wipe is saved on the panel.' : 'No image yet. The first render takes about a minute.' }}</span>
          <button class="btn btn-quiet h-8" :disabled="!t.rustmaps.enabled || rendering" @click="render">
            <span v-if="rendering" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            {{ rendering ? 'Rendering' : t.rustmaps.cached ? 'Render again' : 'Render now' }}
          </button>
        </div>
      </div>
    </Panel>

    <Modal v-if="asking" title="Install PanelMap now?" :body="`Downloads PanelMap ${t.companion.latest} into ${folder}. ${rust.framework === 'oxide' ? 'Oxide' : 'Carbon'} loads it without a restart.`" @close="asking = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="asking = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="install">Install</button>
      </template>
    </Modal>

    <Modal v-if="removing" title="Remove PanelMap?" body="The live map keeps showing online players, but not sleepers or teams. Heal, freeze and clear inventory stop working." @close="removing = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = false">Cancel</button>
        <button class="btn danger ml-auto h-8" @click="remove">Remove</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.danger {
  color: #fff;
  background: var(--color-bad);
}
.danger:hover:not(:disabled) {
  background: color-mix(in srgb, var(--color-bad) 86%, #000);
}
</style>
