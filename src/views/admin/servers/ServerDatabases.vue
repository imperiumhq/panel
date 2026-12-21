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
import { adminApi, canAdmin, errorFor, run, type ApiDbHost } from '../../../lib/api/admin'
import { serversApi, type ServerDatabase, type ServerDetail } from '../../../lib/api/admin-servers'
import { message } from '../../../lib/api/client'
import { size } from '../../../lib/data'
import { toast } from '../../../lib/toast'

const props = defineProps<{ server: ServerDetail }>()
const may = canAdmin('admin.servers.edit')
const list = ref<ServerDatabase[]>([])
const hosts = ref<ApiDbHost[]>([])
const ready = ref(false)
const error = ref('')
async function load() {
  error.value = ''
  try {
    const [d, h] = await Promise.all([serversApi.databases(props.server.id), canAdmin('admin.resources.read') ? adminApi.dbHosts().catch(() => []) : []])
    list.value = d
    hosts.value = h
    ready.value = true
  } catch (e) {
    error.value = message(e)
  }
}
onMounted(load)

const cols = 'minmax(0,1.5fr) minmax(0,1.3fr) minmax(0,1fr) minmax(0,0.8fr) 32px'
const AUTO = ''
const form = ref<'add' | ServerDatabase | null>(null)
const d = reactive({ name: '', remote: '%', host: AUTO, most: 0 as number | '' })
const nameOk = computed(() => /^[a-z0-9_]{1,40}$/.test(d.name))
const ok = computed(() => (form.value !== 'add' || nameOk.value) && !!d.remote.trim() && (d.most === '' || (Number.isInteger(d.most) && d.most >= 0)))
const busy = ref(false)

function open(x?: ServerDatabase) {
  Object.assign(d, { name: '', remote: x?.remote ?? '%', host: AUTO, most: x?.maxConnections ?? 0 })
  form.value = x ?? 'add'
}
const put = (x: ServerDatabase) => (list.value = list.value.some((y) => y.id === x.id) ? list.value.map((y) => (y.id === x.id ? x : y)) : [...list.value, x])

async function save() {
  const f = form.value
  if (!f || busy.value || !ok.value) return
  busy.value = true
  const r = f === 'add' ? await run('Could not make the database', () => serversApi.addDatabase(props.server.id, { name: d.name, remote: d.remote.trim(), hostId: d.host || undefined })) : await run(`Could not save ${f.name}`, () => serversApi.changeDatabase(props.server.id, f.id, { remote: d.remote.trim(), maxConnections: Number(d.most) }))
  busy.value = false
  if (!r) return
  put(r)
  form.value = null
  toast({ title: f === 'add' ? `Made ${r.name}` : `Saved ${r.name}`, body: f === 'add' ? 'The owner sees its password in the server settings.' : undefined })
}

const asking = ref<{ what: 'rotate' | 'delete'; x: ServerDatabase; stuck?: string } | null>(null)
async function rotate() {
  const a = asking.value
  if (!a || busy.value) return
  busy.value = true
  const r = await run(`Could not change the password of ${a.x.name}`, () => serversApi.rotateDatabase(props.server.id, a.x.id))
  busy.value = false
  if (!r) return
  put(r)
  asking.value = null
  toast({ title: `New password for ${r.name}`, body: 'The owner sees it in the server settings.' })
}
async function remove(force: boolean) {
  const a = asking.value
  if (!a || busy.value) return
  busy.value = true
  try {
    const r = await serversApi.removeDatabase(props.server.id, a.x.id, force)
    list.value = list.value.filter((y) => y.id !== a.x.id)
    asking.value = null
    toast({ title: `Deleted ${a.x.name}`, body: r.queued ? 'The panel removes it from the database host as soon as that answers.' : undefined, tone: 'info' })
  } catch (e) {
    asking.value = { ...a, stuck: message(e) }
  } finally {
    busy.value = false
  }
}
function menu(x: ServerDatabase): MenuItem[] {
  return [
    ...(x.ready && may ? ([{ label: 'Edit', icon: 'edit', run: () => open(x) }, { label: 'New password', icon: 'key', run: () => (asking.value = { what: 'rotate', x }) }, { sep: true, label: '' }] as MenuItem[]) : []),
    ...(canAdmin('admin.servers.delete') ? [{ label: 'Delete', icon: 'trash', danger: true, run: () => (asking.value = { what: 'delete', x }) } as MenuItem] : []),
  ]
}
</script>

<template>
  <Loaded :until="ready || !!error">
    <template #skeleton><Panel title="Databases" flush><Rows :n="3" tall /></Panel></template>
    <Panel v-if="!ready" title="Databases" flush>
      <Empty title="Can't load the databases" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
    </Panel>
    <Panel v-else flush>
      <template #head><h2 class="h2">Databases</h2><span class="num text-[12.5px] text-ink-2">{{ list.length }}, the owner can make {{ server.limits.databases }}</span></template>
      <template v-if="may" #actions><button class="btn btn-primary" @click="open()"><Ico name="plus" class="text-[15px]" />New database</button></template>
      <Empty v-if="!list.length" title="No databases" :body="may ? 'You can make one here, also when the owner\'s limit is used up.' : 'The owner has not made one.'" />
      <template v-else>
        <div class="ahead items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-2" :style="{ '--cols': cols }"><span>Name</span><span>Address</span><span>User</span><span>Connections from</span><span /></div>
        <div v-for="x in list" :key="x.id" class="arow items-center gap-x-5 border-b border-line px-4 py-3 text-[12.5px] last:border-b-0" :style="{ '--cols': cols }">
          <div class="min-w-0">
            <div class="truncate font-mono font-medium">{{ x.name }}</div>
            <div v-if="!x.ready" class="flex items-start gap-1.5 text-[12px] leading-[17px] text-ink-2"><Ico name="warning" class="mt-[2px] text-[12px] text-warn" />{{ x.message }}</div>
            <div v-else class="num truncate text-[12px] text-ink-2">On {{ x.hostName }}{{ x.sizeBytes === null ? '' : `, ${size(x.sizeBytes)}` }}</div>
          </div>
          <span class="truncate font-mono text-[12px] text-ink-2 max-md:hidden">{{ x.host }}:{{ x.port }}</span>
          <span class="truncate font-mono text-[12px] text-ink-2 max-md:hidden">{{ x.username }}</span>
          <span class="truncate text-ink-2 max-md:hidden">{{ x.remote === '%' ? 'Anywhere' : x.remote }}</span>
          <span class="flex justify-end"><Menu :items="menu(x)" /></span>
        </div>
      </template>
      <template #foot><span class="pl-2 text-[12px] leading-[17px] text-ink-2">Passwords are not shown here. The owner finds them in the server settings.</span></template>
    </Panel>

    <Modal v-if="form" :title="form === 'add' ? 'New database' : `Edit ${form.name}`" @close="!busy && (form = null)">
      <form class="grid grid-cols-[minmax(0,1fr)] gap-4" @submit.prevent="save">
        <Field v-if="form === 'add'" label="Name" :error="errorFor('name') || (d.name && !nameOk ? 'Use lowercase letters, numbers and underscores.' : '')" hint="The panel puts the server's number in front."><input v-model="d.name" class="field h-9 w-full font-mono text-[12.5px]" maxlength="40" placeholder="luckperms" spellcheck="false" /></Field>
        <Field v-if="form === 'add' && hosts.length" label="Database host" :error="errorFor('hostId')"><Select v-model="d.host" class="h-9 w-full" :options="[{ value: AUTO, label: 'Pick the best one' }, ...hosts.map((h) => ({ value: h.id, label: h.name, hint: `${h.host}:${h.port}` }))]" /></Field>
        <Field label="Connections from" :error="errorFor('remote')" hint="% is anywhere. Or an address like 203.0.113.4."><input v-model="d.remote" class="field h-9 w-full font-mono text-[12.5px]" maxlength="60" spellcheck="false" /></Field>
        <Field v-if="form !== 'add'" label="Connections at the same time" :error="errorFor('maxConnections')" hint="0 is no limit."><input v-model.number="d.most" type="number" min="0" class="field num h-9 w-full" /></Field>
        <button class="hidden" />
      </form>
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="busy" @click="form = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="busy || !ok" @click="save"><Spin v-if="busy" />{{ form === 'add' ? 'Make it' : 'Save' }}</button>
      </template>
    </Modal>
    <Modal v-if="asking?.stuck" :title="`${asking.x.name} was not deleted`" :body="asking.stuck" @close="!busy && (asking = null)">
      <p class="text-[13px] leading-[20px] text-ink-2">{{ asking.x.state === 'conflict' ? 'Deleting it anyway only takes it out of the panel. What is left on the database host stays there.' : 'You can delete it anyway. The panel then keeps trying to remove it from the database host.' }}</p>
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="busy" @click="asking = null">Keep it</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" :disabled="busy" @click="remove(true)"><Ico name="trash" class="text-[14px]" />Delete anyway</button>
      </template>
    </Modal>
    <Modal v-else-if="asking" :title="asking.what === 'delete' ? `Delete ${asking.x.name}?` : `New password for ${asking.x.name}?`" :body="asking.what === 'delete' ? 'Everything in it is deleted for good. Server backups do not hold databases.' : 'The old password stops working right away. Plugins need the new one before they can connect again.'" @close="!busy && (asking = null)">
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="busy" @click="asking = null">Cancel</button>
        <button v-if="asking.what === 'delete'" class="btn ml-auto h-8 !bg-bad !text-white" :disabled="busy" @click="remove(false)"><Ico name="trash" class="text-[14px]" />{{ busy ? 'Deleting' : 'Delete' }}</button>
        <button v-else class="btn btn-primary ml-auto h-8" :disabled="busy" @click="rotate">{{ busy ? 'Changing' : 'Change it' }}</button>
      </template>
    </Modal>
  </Loaded>
</template>
