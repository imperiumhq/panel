<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Password from '../../shell/ui/Password.vue'
import { current } from '../../lib/app/data'
import { databases, fivem, licenseShape } from '../../lib/fivem'
import { go } from '../../lib/nav'
import { toast } from '../../lib/toast'
import { bindState, can, clearSecret, errorText, fail, live, loadSecrets, secretOf, setSecret, settingsApi } from '../../lib/api/settings'

const keyErr = ref('')
const busy = ref(false)
const hasKey = computed(() => (live ? !!secretOf('cfx_license')?.set : !!fivem.licenseLast4))
const liveDbs = ref<{ value: string; label: string }[]>([])
onMounted(() => {
  if (!live) return
  loadSecrets().catch((e) => (keyErr.value = errorText(e)))
  settingsApi
    .databases()
    .then((r) => (liveDbs.value = r.items.map((d) => ({ value: d.name, label: d.name }))))
    .catch(() => {})
})
bindState('cfx', 'fivem', () => fivem, ['txadmin', 'database'])
const dbOptions = computed(() => (live ? liveDbs.value : databases))

const key = ref('')
const keyOk = computed(() => licenseShape.test(key.value.trim()))
async function saveKey() {
  if (!keyOk.value || busy.value) return
  if (live) {
    busy.value = true
    keyErr.value = ''
    try {
      await setSecret('cfx_license', key.value.trim())
      key.value = ''
      toast({ title: 'License key saved', body: 'It is used from the next restart' })
    } catch (e) {
      keyErr.value = errorText(e)
    } finally {
      busy.value = false
    }
    return
  }
  fivem.licenseLast4 = key.value.trim().slice(-4)
  key.value = ''
  toast({ title: 'License key saved', body: 'It is used from the next restart' })
}

function setTx(v: boolean) {
  fivem.txadmin = v
  toast({ title: v ? 'txAdmin turned on' : 'txAdmin turned off', body: v ? 'The console shows a PIN on the next start' : 'The server starts with plain FXServer' })
}

function copy(t: string) {
  navigator.clipboard?.writeText(t).catch(() => {})
  toast({ title: 'Copied', body: t })
}

const db = ref<string | undefined>(fivem.database ?? undefined)
function link() {
  if (!db.value) return
  fivem.database = db.value
  toast({ title: `Linked ${db.value}`, body: 'Wrote mysql_connection_string to server.cfg' })
}

function removeKey() {
  clearSecret('cfx_license')
    .then(() => toast({ title: 'License key removed', body: "The server won't start until you add one" }))
    .catch((e) => fail(e, 'Could not remove the key'))
}

const offline = computed(() => current().power === 'offline')
const clearing = ref(false)
function clear() {
  clearing.value = false
  toast({ title: 'Cache cleared', body: 'Files rebuild on the next start, which takes a little longer' })
}
</script>

<template>
  <div class="grid gap-4">
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">License key</h2>
        <span class="text-[12.5px] text-ink-3">Every FiveM server needs one</span>
      </template>
      <template #actions>
        <a class="btn btn-quiet" href="https://portal.cfx.re" target="_blank" rel="noopener"><Ico name="popout" class="text-[14px]" />Get a key</a>
      </template>
      <div class="flex flex-wrap items-center gap-3 px-4 py-3.5">
        <span class="min-w-0 flex-1 text-[13px]">
          <template v-if="live && hasKey">A key is set</template>
          <template v-else-if="!live && fivem.licenseLast4">A key is set, ending in <span class="font-mono font-medium">{{ fivem.licenseLast4 }}</span></template>
          <template v-else><span class="text-bad">No key is set.</span> The server won't start until you add one.</template>
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3.5">
        <Password v-model="key" class="min-w-[240px] flex-1" placeholder="cfxk_..." autocomplete="off" :tall="false" @keydown.enter="saveKey" />
        <button class="btn btn-primary" :disabled="!keyOk || busy || !can('settings.secrets')" @click="saveKey">{{ hasKey ? 'Replace key' : 'Save key' }}</button>
        <button v-if="live && hasKey" class="btn btn-quiet" :disabled="!can('settings.secrets')" @click="removeKey">Remove</button>
      </div>
      <p v-if="keyErr" class="px-4 pb-3 text-[12px] text-bad">{{ keyErr }}</p>
      <p v-else-if="key && !keyOk" class="px-4 pb-3 text-[12px] text-ink-3">Keys start with cfxk_ and come from portal.cfx.re.</p>
    </Panel>

    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">txAdmin</h2>
        <span class="text-[12.5px] text-ink-3">A web admin for bans, restarts and recipes</span>
      </template>
      <div class="divide-y divide-line">
        <label class="flex cursor-pointer items-center gap-4 px-4 py-3.5">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Start with txAdmin</span>
            <span class="block text-[12.5px] text-ink-3">The first start prints a PIN in the console to set it up</span>
          </span>
          <Toggle :model-value="fivem.txadmin" @update:model-value="setTx" />
        </label>
        <div v-if="fivem.txadmin && !live" class="flex items-center gap-4 px-4 py-3 text-[13px]">
          <span class="w-24 text-ink-2">Address</span>
          <button class="copyable group flex min-w-0 flex-1 items-center gap-2 text-left font-mono text-[12.5px]" @click="copy(`http://${fivem.txAddress}`)">
            <span class="truncate">http://{{ fivem.txAddress }}</span>
            <Ico name="copy" class="shrink-0 text-[14px] text-ink-3 group-hover:text-ink" />
          </button>
          <a class="btn btn-quiet h-8" :href="`http://${fivem.txAddress}`" target="_blank" rel="noopener"><Ico name="popout" class="text-[14px]" />Open</a>
        </div>
      </div>
    </Panel>

    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Database</h2>
        <span class="text-[12.5px] text-ink-3">Frameworks keep players, jobs and money here</span>
      </template>
      <div class="flex flex-wrap items-center gap-2 px-4 py-3.5">
        <Select v-model="db" class="min-w-[240px] flex-1" placeholder="Choose a database" :options="dbOptions" mono />
        <button class="btn btn-quiet" :disabled="!db" @click="link">{{ fivem.database === db ? 'Link again' : 'Link' }}</button>
      </div>
      <p class="border-t border-line px-4 py-3 text-[12.5px] leading-[19px] text-ink-3">
        <template v-if="fivem.database">server.cfg points at <span class="font-mono text-ink-2">{{ fivem.database }}</span> through mysql_connection_string.</template>
        <template v-else>Nothing is linked. Make a database under Databases, then link it here.</template>
      </p>
    </Panel>

    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Server data</h2>
      </template>
      <div class="divide-y divide-line">
        <div class="flex items-center gap-4 px-4 py-3.5">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">server.cfg</span>
            <span class="block text-[12.5px] text-ink-3">Convars, start lines and your hostname</span>
          </span>
          <button class="btn btn-quiet" @click="go('Files')"><Ico name="edit" class="text-[14px]" />Edit</button>
        </div>
        <div class="flex items-center gap-4 px-4 py-3.5">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Clear the cache</span>
            <span class="block text-[12.5px] text-ink-3">{{ offline ? 'Fixes stale streamed files and odd resource errors' : 'Stop the server first' }}</span>
          </span>
          <button class="btn btn-quiet text-bad" :disabled="!offline" @click="clearing = true"><Ico name="trash" class="text-[14px]" />Clear</button>
        </div>
      </div>
    </Panel>

    <Modal v-if="clearing" title="Clear the cache?" body="Removes the cache folder next to server.cfg. Nothing else is touched, and the next start rebuilds it." @close="clearing = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="clearing = false">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.15)]" @click="clear"><Ico name="trash" class="text-[14px]" />Clear cache</button>
      </template>
    </Modal>
  </div>
</template>
