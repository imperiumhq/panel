<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Password from '../../shell/ui/Password.vue'
import { currentId } from '../../lib/app/data'
import { state } from '../../lib/runtime'
import { isMissing } from '../../lib/api/files'
import { onBack } from '../../lib/api/health'
import { licenseShape } from '../../lib/fivem'
import { filesApi } from '../../lib/api/server'
import { go } from '../../lib/nav'
import { toast } from '../../lib/toast'
import { can, clearSecret, errorText, fail, loadSecrets, nsOf, savedText, saveState, secretOf, setSecret, settingsFor, startupOf } from '../../lib/api/settings'
import { isOn } from '../../lib/steam-vars'

const keyErr = ref('')
const busy = ref(false)
const fivem = reactive({ txadmin: false, database: null as string | null })
const hasKey = computed(() => !!secretOf('cfx_license')?.set)
const server = currentId.value
const settingsApi = settingsFor(server)
const dbOptions = ref<{ value: string; label: string }[]>([])
const ready = ref(false)
const stateErr = ref('')
async function load() {
  stateErr.value = ''
  loadSecrets().catch((e) => (keyErr.value = errorText(e)))
  if (can('databases.read'))
    settingsApi
      .databases()
      .then((r) => (dbOptions.value = r.items.map((d) => ({ value: d.name, label: d.name }))))
      .catch(() => {})
  try {
    const [v, now] = await Promise.all([nsOf('cfx', 'fivem', server), startupOf('cfx', server)])
    fivem.txadmin = now?.txadmin === undefined ? v.txadmin === true : isOn(now.txadmin)
    fivem.database = typeof v.database === 'string' ? v.database : null
    db.value = fivem.database ?? undefined
    ready.value = true
  } catch (e) {
    stateErr.value = errorText(e)
  }
}
onMounted(load)
onBack(() => !ready.value && load())

const saving = ref(false)
async function put(next: Partial<typeof fivem>, title: string, does: string) {
  if (saving.value) return
  const was = { ...fivem }
  Object.assign(fivem, next)
  saving.value = true
  try {
    const field = Object.keys(next)[0]!
    const r = await saveState('cfx', 'fivem', { [field]: fivem[field as keyof typeof fivem] }, server)
    const none = r.applied?.[field] === null
    toast({ title: none ? 'Saved, but it does nothing yet' : title, body: savedText(r, field, does), tone: none ? 'info' : undefined }, none ? 6000 : 4200)
  } catch (e) {
    Object.assign(fivem, was)
    fail(e, 'Could not save that setting')
  } finally {
    saving.value = false
  }
}

const key = ref('')
const keyOk = computed(() => licenseShape.test(key.value.trim()))
async function saveKey() {
  if (!keyOk.value || busy.value) return
  busy.value = true
  keyErr.value = ''
  try {
    await setSecret('cfx_license', key.value.trim(), server)
    key.value = ''
    toast({ title: 'License key saved', body: 'It is used from the next restart' })
  } catch (e) {
    keyErr.value = errorText(e)
  } finally {
    busy.value = false
  }
}

const setTx = (v: boolean) => put({ txadmin: v }, v ? 'txAdmin is on' : 'txAdmin is off', v ? 'the console shows a PIN on the next start.' : 'the server starts without it next time.')

const db = ref<string | undefined>(undefined)
const link = () => db.value && put({ database: db.value }, `Linked ${db.value}`, 'the server connects to it from the next start.')
const unlink = () => put({ database: null }, 'Database unlinked', 'the server stops using it from the next start. The database itself stays.')

function removeKey() {
  clearSecret('cfx_license', server)
    .then(() => toast({ title: 'License key removed', body: "The server won't start until you add one" }))
    .catch((e) => fail(e, 'Could not remove the key'))
}

const offline = computed(() => state.power === 'offline')
const clearing = ref(false)
function clear() {
  clearing.value = false
  filesApi
    .remove(server, '/', ['cache'])
    .then(() => toast({ title: 'Cache cleared', body: 'Files rebuild on the next start, which takes a little longer' }))
    .catch((e) => (isMissing(e) ? toast({ title: 'The cache is empty already', tone: 'info' }) : fail(e, 'Could not clear the cache')))
}
</script>

<template>
  <div class="grid gap-4">
    <p v-if="stateErr" class="flex flex-wrap items-center gap-2 text-[13px]" role="alert"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ stateErr }}</span><button class="btn btn-quiet h-8" @click="load">Try again</button></p>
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
          <template v-if="hasKey">A key is set</template>
          <template v-else><span class="text-bad">No key is set.</span> The server won't start until you add one.</template>
        </span>
      </div>
      <div class="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3.5">
        <Password v-model="key" class="min-w-[240px] flex-1" placeholder="cfxk_..." autocomplete="off" :tall="false" @keydown.enter="saveKey" />
        <button class="btn btn-primary" :disabled="!keyOk || busy || !can('settings.secrets')" @click="saveKey">{{ hasKey ? 'Replace key' : 'Save key' }}</button>
        <button v-if="hasKey" class="btn btn-quiet" :disabled="!can('settings.secrets')" @click="removeKey">Remove</button>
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
          <Toggle :model-value="fivem.txadmin" :disabled="!ready || saving || !can('settings.game')" @update:model-value="setTx" />
        </label>
      </div>
    </Panel>

    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Database</h2>
        <span class="text-[12.5px] text-ink-3">Frameworks keep players, jobs and money here</span>
      </template>
      <div class="flex flex-wrap items-center gap-2 px-4 py-3.5">
        <Select v-model="db" class="min-w-[240px] flex-1" placeholder="Choose a database" :options="dbOptions" mono />
        <button class="btn btn-quiet" :disabled="!db || db === fivem.database || !ready || saving || !can('settings.game')" @click="link">Link</button>
        <button v-if="fivem.database" class="btn btn-quiet" :disabled="!ready || saving || !can('settings.game')" @click="unlink">Unlink</button>
      </div>
      <p class="border-t border-line px-4 py-3 text-[12.5px] leading-[19px] text-ink-3">
        <template v-if="fivem.database">Linked to <span class="font-mono text-ink-2">{{ fivem.database }}</span>.</template>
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
          <button class="btn btn-quiet text-bad" :disabled="!offline || !can('files.delete')" @click="clearing = true"><Ico name="trash" class="text-[14px]" />Clear</button>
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
