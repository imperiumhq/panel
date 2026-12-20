<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Ico from '../Ico.vue'
import Panel from '../ui/Panel.vue'
import Toggle from '../ui/Toggle.vue'
import Password from '../../shell/ui/Password.vue'
import FrameworkPage from '../../pages/rust/FrameworkPage.vue'
import { go } from '../../lib/nav'
import { rust } from '../../lib/rust'
import { toast } from '../../lib/toast'
import { bindState, can, errorText, loadSecrets, secretOf, setSecret, settingsApi } from '../../lib/api/settings'

const t = reactive({ rcon: { port: 0, passwordSet: false }, rustmaps: { enabled: false } })
const rconErr = ref('')
const keyErr = ref('')
const portVar = ref('')
const port = ref('')
const pass = ref('')
const saving = ref(false)
onMounted(async () => {
  try {
    await loadSecrets()
    t.rcon.passwordSet = !!secretOf('rcon_password')?.set
    const st = await settingsApi.startup()
    const v = st.variables.find((x) => /RCON.*PORT/i.test(x.env))
    if (v) {
      portVar.value = v.env
      t.rcon.port = Number(v.value || v.default) || 0
      port.value = t.rcon.port ? String(t.rcon.port) : ''
    }
  } catch (e) {
    rconErr.value = errorText(e)
  }
})
bindState('rust', 'rustmaps', () => t.rustmaps, ['enabled'])
const mapsKey = computed(() => !!secretOf('rustmaps_key')?.set)
const folder = computed(() => (rust.framework === 'oxide' ? 'oxide/plugins' : 'carbon/plugins'))

const portOk = computed(() => /^\d{2,5}$/.test(port.value) && Number(port.value) < 65536)
const dirty = computed(() => port.value !== String(t.rcon.port) || !!pass.value)

async function saveRcon() {
  if (!portOk.value || saving.value) return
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

const key = ref('')
const keyOk = computed(() => /^[a-f0-9-]{20,}$/i.test(key.value.trim()))
function saveKey() {
  if (!keyOk.value) return
  keyErr.value = ''
  setSecret('rustmaps_key', key.value.trim())
    .then(() => ((key.value = ''), toast({ title: 'RustMaps key saved' })))
    .catch((e) => (keyErr.value = errorText(e)))
}
</script>

<template>
  <div class="grid gap-4">
    <FrameworkPage />

    <div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Panel flush class="h-max">
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Remote console</h2>
        </template>
        <div class="divide-y divide-line">
          <p class="px-4 py-3 text-[12.5px] leading-[19px] text-ink-2">
            The Players page and the live map talk to Rust over WebRCON.
            The port is the {{ portVar || 'RCON port' }} setting in Startup. The password is stored encrypted.
          </p>
          <form class="grid gap-3 px-4 py-3.5 sm:grid-cols-[120px_minmax(0,1fr)]" @submit.prevent="saveRcon">
            <div>
              <label class="mb-1.5 block text-[12.5px] font-medium">Port</label>
              <input v-model="port" class="field w-full font-mono text-[13px]" inputmode="numeric" :class="!portOk && 'text-bad'" :disabled="!portVar" />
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
        </template>
        <div class="flex items-start gap-3 px-4 py-3.5">
          <Ico name="plugins" class="mt-0.5 shrink-0 text-[15px] text-ink-2" />
          <div class="min-w-0 flex-1">
            <div class="text-[13px] font-medium">PanelMap.cs</div>
            <p class="mt-0.5 text-[12.5px] leading-[19px] text-ink-2">A small plugin that tells the panel where players, sleepers and teams are. Installing it from the panel is not available yet. Put it in {{ folder }} yourself.</p>
          </div>
        </div>
      </Panel>
    </div>

    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Map image</h2>
        <span class="text-[12.5px] text-ink-2">From RustMaps</span>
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
            <template v-if="keyErr"><span class="text-bad">{{ keyErr }}</span></template>
            <template v-else-if="mapsKey">A key is set</template>
            <template v-else>Add your RustMaps API key to turn this on.</template>
          </span>
          <input v-model="key" class="field w-full min-w-0 font-mono text-[12.5px] sm:w-[260px]" placeholder="RustMaps API key" autocomplete="off" />
          <button class="btn btn-quiet h-8" :disabled="!keyOk || !can('settings.secrets')">Save key</button>
        </form>
      </div>
    </Panel>


  </div>
</template>
