<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Rows from '../../../components/skel/Rows.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Modal from '../../../components/ui/Modal.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { canAdmin, errorFor, run } from '../../../lib/api/admin'
import { serversApi, tellSent, type FreePort, type ServerDetail, type ServerPort } from '../../../lib/api/admin-servers'
import { message } from '../../../lib/api/client'
import { go } from '../../../lib/app/route'

const props = defineProps<{ server: ServerDetail }>()
const may = canAdmin('admin.servers.edit')
const emit = defineEmits<{ changed: [] }>()

const items = ref<ServerPort[]>([])
const free = ref<FreePort[]>([])
const ready = ref(false)
const error = ref('')
async function load() {
  error.value = ''
  try {
    const r = await serversApi.ports(props.server.id)
    items.value = r.items
    free.value = r.free
    ready.value = true
  } catch (e) {
    error.value = message(e)
  }
}
onMounted(load)

const cols = 'minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr) 32px'
const text = (p: { ip: string; alias: string | null; port: number }) => `${(p.alias || p.ip).includes(':') ? `[${p.alias || p.ip}]` : p.alias || p.ip}:${p.port}`
const FIRST = ''
const freeOptions = computed(() => [{ value: FIRST, label: 'First free port' }, ...free.value.map((p) => ({ value: p.id, label: text(p), hint: [p.alias ? p.ip : '', p.dedicated ? 'Dedicated' : '', p.note].filter(Boolean).join(', ') || undefined }))])

const form = ref<'add' | ServerPort | null>(null)
const d = reactive({ allocation: FIRST, variable: '', note: '' })
const variableBad = computed(() => (d.variable && !/^[A-Z_][A-Z0-9_]*$/.test(d.variable) ? 'Use capitals, numbers and underscores.' : ''))
const busy = ref(false)

function open(p?: ServerPort) {
  Object.assign(d, { allocation: FIRST, variable: p?.variable ?? '', note: p?.note ?? '' })
  form.value = p ?? 'add'
}
async function change(what: string, work: () => Promise<{ items: ServerPort[]; synced: boolean }>, title: string, body?: string) {
  if (busy.value) return false
  busy.value = true
  const r = await run(what, work)
  busy.value = false
  if (!r) return false
  items.value = r.items
  tellSent(r, title, body)
  load()
  emit('changed')
  return true
}
async function save() {
  if (variableBad.value) return
  const f = form.value
  if (!f) return
  const id = props.server.id
  const ok = f === 'add' ? await change('Could not add the port', () => serversApi.addPort(id, { allocation: d.allocation || undefined, variable: d.variable || undefined, note: d.note.trim() }), 'Port added', 'The server uses it from its next start.') : await change('Could not save the port', () => serversApi.changePort(id, f.id, { note: d.note.trim(), ...(f.primary ? {} : { variable: d.variable || null }) }), 'Port saved')
  if (ok) form.value = null
}

const asking = ref<{ what: 'main' | 'remove'; p: ServerPort } | null>(null)
async function sure() {
  const a = asking.value
  if (!a) return
  const id = props.server.id
  const ok = a.what === 'main' ? await change('Could not change the main port', () => serversApi.changePort(id, a.p.id, { primary: true }), `Players connect on port ${a.p.port} now`, 'It counts from the next start.') : await change('Could not remove the port', () => serversApi.removePort(id, a.p.id), `Removed port ${a.p.port}`)
  if (ok) asking.value = null
}

function menu(p: ServerPort): MenuItem[] {
  return [
    { label: 'Edit', icon: 'edit', run: () => open(p) },
    ...(p.primary ? [] : ([{ label: 'Make it the main port', icon: 'star', run: () => (asking.value = { what: 'main', p }) }, { sep: true, label: '' }, { label: 'Remove', icon: 'trash', danger: true, run: () => (asking.value = { what: 'remove', p }) }] as MenuItem[])),
  ]
}
</script>

<template>
  <Loaded :until="ready || !!error">
    <template #skeleton><Panel title="Ports" flush><Rows :n="3" /></Panel></template>
    <Panel v-if="!ready" title="Ports" flush>
      <Empty title="Can't load the ports" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
    </Panel>
    <Panel v-else flush>
      <template #head><h2 class="h2">Ports</h2><span class="num text-[12.5px] text-ink-2">{{ free.length === 1000 ? 'Over 1000' : free.length }} free on {{ server.node.name }}</span></template>
      <template #actions>
        <button v-if="canAdmin('admin.nodes.read')" class="btn h-8 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="go(`admin/nodes/${server.node.id}/ports`)">Ports of the node<Ico name="right" class="text-[13px]" /></button>
        <button v-if="may" class="btn btn-primary" :disabled="!free.length" @click="open()"><Ico name="plus" class="text-[15px]" />Add port</button>
      </template>
      <Empty v-if="!items.length" title="This server has no port" body="Nobody can join it and it may not start. Give it one." />
      <template v-else>
        <div class="ahead items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-2" :style="{ '--cols': cols }"><span>Address</span><span>Variable</span><span>Note</span><span /></div>
        <div v-for="p in items" :key="p.id" class="arow items-center gap-x-5 gap-y-1 border-b border-line px-4 py-3 text-[12.5px] last:border-b-0" :style="{ '--cols': cols }">
          <div class="min-w-0"><div class="truncate font-mono">{{ text(p) }}</div><div v-if="p.primary" class="text-[12px] text-ink-2">Main port, players connect here</div><div v-else-if="p.alias" class="truncate text-[12px] text-ink-2">{{ p.ip }}</div></div>
          <span class="truncate font-mono text-[12px] text-ink-2 max-md:hidden">{{ p.primary ? 'SERVER_PORT' : p.variable || 'None' }}</span>
          <span class="truncate text-ink-2 max-md:hidden">{{ p.note || 'None' }}</span>
          <span class="flex justify-end"><Menu v-if="may" :items="menu(p)" /></span>
        </div>
      </template>
      <template v-if="may" #foot><span class="pl-2 text-[12px] leading-[17px] text-ink-2">You can add more ports here than the owner's limit allows.</span></template>
    </Panel>

    <Modal v-if="form" :title="form === 'add' ? 'Add a port' : `Edit port ${form.port}`" @close="!busy && (form = null)">
      <form class="grid grid-cols-[minmax(0,1fr)] gap-4" @submit.prevent="save">
        <Field v-if="form === 'add'" label="Port" :error="errorFor('allocation')"><Select v-model="d.allocation" class="h-9 w-full" mono searchable :options="freeOptions" /></Field>
        <Field v-if="form === 'add' || !form.primary" label="Variable" :error="variableBad || errorFor('variable')" hint="Optional. The server gets the port number under this name."><input v-model="d.variable" class="field h-9 w-full font-mono text-[12.5px]" maxlength="64" placeholder="QUERY_PORT" spellcheck="false" @input="d.variable = d.variable.toUpperCase()" /></Field>
        <Field label="Note" :error="errorFor('note')"><input v-model="d.note" class="field h-9 w-full" maxlength="255" placeholder="Voice chat" /></Field>
        <button class="hidden" />
      </form>
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="busy" @click="form = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="busy || !!variableBad" @click="save"><Spin v-if="busy" />{{ form === 'add' ? 'Add port' : 'Save' }}</button>
      </template>
    </Modal>
    <Modal v-if="asking" :title="asking.what === 'main' ? `Make ${asking.p.port} the main port?` : `Remove port ${asking.p.port}?`" :body="asking.what === 'main' ? 'Players have to use the new address after the next start. The old port stays on the server as an extra one.' : 'The server stops using it at its next start, and another server can get it.'" @close="!busy && (asking = null)">
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="busy" @click="asking = null">Cancel</button>
        <button v-if="asking.what === 'main'" class="btn btn-primary ml-auto h-8" :disabled="busy" @click="sure">Make it the main port</button>
        <button v-else class="btn ml-auto h-8 !bg-bad !text-white" :disabled="busy" @click="sure"><Ico name="trash" class="text-[14px]" />Remove</button>
      </template>
    </Modal>
  </Loaded>
</template>
