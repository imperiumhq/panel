<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Empty from '../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../components/ui/Menu.vue'
import Panel from '../../components/ui/Panel.vue'
import Rows from '../../components/skel/Rows.vue'
import Modal from '../../components/ui/Modal.vue'
import { onBack } from '../../lib/api/health'
import { size } from '../../lib/data'
import Loaded from '../../components/skel/Loaded.vue'
import Seg from '../../components/ui/Seg.vue'
import Select from '../../components/ui/Select.vue'
import { copy } from '../../lib/server'
import { toast } from '../../lib/toast'
import { current, currentId } from '../../lib/app/data'
import { can, errorText, fail, fieldOf, settingsFor, type Db } from '../../lib/api/settings'

const settingsApi = settingsFor(currentId.value)

type Database = { id: number; name: string; host: string; port: number; user: string; password: string; remote: string; note: string; size: number | null }

const databases = reactive<Database[]>([])
const limit = ref(0)
const prefix = ref('')
const ready = ref(false)
const loadError = ref('')
const canSee = ref(true)
const hosts = reactive<Record<number, string>>({})
const busy = ref(false)
const createErr = ref('')

function toRow(d: Db): Database {
  hosts[Number(d.id)] = d.hostName
  return { id: Number(d.id), name: d.name, host: d.host, port: d.port, user: d.username, password: d.password ?? '', remote: d.remote, note: d.ready === false ? (d.message ?? 'It is not ready yet.') : '', size: d.sizeBytes ?? null }
}

const available = ref(true)
async function load() {
  loadError.value = ''
  try {
    const r = await settingsApi.databases()
    limit.value = r.limit
    prefix.value = r.prefix
    canSee.value = r.canViewPassword
    available.value = r.available !== false
    databases.splice(0, databases.length, ...r.items.map(toRow))
    selId.value = databases[0]?.id ?? 0
    ready.value = true
  } catch (e) {
    loadError.value = errorText(e)
  }
}
onMounted(load)
onBack(() => !ready.value && load())

const serverIp = computed(() => current().address.replace(/:\d+$/, ''))
const remoteOptions = computed(() => [
  { value: '%', label: 'From anywhere', hint: 'Easiest. The password keeps it safe.' },
  ...(serverIp.value ? [{ value: serverIp.value, label: 'Only this server', hint: serverIp.value }] : []),
])
const shown = ref<number[]>([])
const selId = ref(0)
const sel = computed(() => databases.find((d) => d.id === selId.value) ?? databases[0])
const format = ref<'jdbc' | 'yaml' | 'cli'>('jdbc')
const revealSnippet = ref(false)

const creating = ref(false)
const newName = ref('')
const newRemote = ref('%')

const nameOk = computed(() => /^[a-z0-9_]{1,40}$/.test(newName.value) && !databases.some((d) => d.name === prefix.value + newName.value))
const nameErr = computed(() => {
  if (createErr.value) return createErr.value
  if (!newName.value) return ''
  if (!/^[a-z0-9_]+$/.test(newName.value)) return 'Use lowercase letters, numbers and underscores.'
  if (databases.some((d) => d.name === prefix.value + newName.value)) return 'You already have one with this name.'
  return ''
})

const toggle = (id: number) => (shown.value = shown.value.includes(id) ? shown.value.filter((x) => x !== id) : [...shown.value, id])

function snippet(d: Database, real: boolean) {
  const pw = real ? d.password : '••••••••'
  if (format.value === 'jdbc') return `jdbc:mysql://${d.host}:${d.port}/${d.name}?user=${d.user}&password=${pw}`
  if (format.value === 'yaml') return `storage-method: mysql\ndata:\n  address: ${d.host}:${d.port}\n  database: ${d.name}\n  username: ${d.user}\n  password: '${pw}'`
  return `mysql -h ${d.host} -P ${d.port} -u ${d.user} -p'${pw}' ${d.name}`
}

const lines = computed(() =>
  sel.value
    ? snippet(sel.value, revealSnippet.value)
        .split('\n')
        .map((l) => {
          const m = l.match(/^(\s*)([\w-]+:)(.*)$/)
          return format.value === 'yaml' && m ? { pad: m[1], k: m[2], v: m[3] } : { pad: '', k: '', v: l }
        })
    : [],
)

async function createLive() {
  busy.value = true
  createErr.value = ''
  try {
    const row = toRow(await settingsApi.createDb(newName.value, newRemote.value))
    databases.push(row)
    selId.value = row.id
    if (canSee.value) shown.value = [...shown.value, row.id]
    creating.value = false
    toast({ title: `Created ${row.name}`, body: canSee.value ? 'Its password is showing in the list.' : undefined, tone: 'good' })
  } catch (e) {
    if (fieldOf(e) === 'name') createErr.value = errorText(e)
    else fail(e, 'Could not create the database')
  } finally {
    busy.value = false
  }
}

function create() {
  if (!nameOk.value || busy.value) return
  createLive()
}

const asking = ref<{ what: 'rotate' | 'delete'; d: Database } | null>(null)
const working = ref(false)

async function rotate(d: Database) {
  working.value = true
  try {
    Object.assign(d, toRow(await settingsApi.rotateDb(String(d.id))))
    if (canSee.value) shown.value = [...new Set([...shown.value, d.id])]
    toast({ title: `New password for ${d.name}`, body: 'The old one stopped working. Update your plugin configs, then restart.' }, 6000)
  } catch (e) {
    fail(e, `Could not rotate the password for ${d.name}`)
  } finally {
    working.value = false
    asking.value = null
  }
}

async function remove(d: Database) {
  working.value = true
  try {
    await settingsApi.removeDb(String(d.id))
    databases.splice(databases.indexOf(d), 1)
    if (selId.value === d.id) selId.value = databases[0]?.id ?? 0
    toast({ title: `Deleted ${d.name}`, tone: 'info' })
  } catch (e) {
    fail(e, `Could not delete ${d.name}`)
  } finally {
    working.value = false
    asking.value = null
  }
}

function items(d: Database): MenuItem[] {
  if (!can('databases.write')) return canSee.value ? [{ label: 'Copy JDBC URL', icon: 'link', run: () => copy(`jdbc:mysql://${d.host}:${d.port}/${d.name}?user=${d.user}&password=${d.password}`, 'JDBC URL copied', 'It includes the password.') }] : []
  return [
    ...(canSee.value ? [{ label: 'Copy JDBC URL', icon: 'link' as const, run: () => copy(`jdbc:mysql://${d.host}:${d.port}/${d.name}?user=${d.user}&password=${d.password}`, 'JDBC URL copied', 'It includes the password.') }] : []),
    { label: 'Rotate password', icon: 'key', run: () => (asking.value = { what: 'rotate', d }) },
    { sep: true, label: '' },
    { label: 'Delete', icon: 'trash', danger: true, run: () => (asking.value = { what: 'delete', d }) },
  ]
}

const nameInput = ref<HTMLInputElement>()
function openCreate() {
  createErr.value = ''
  newName.value = ''
  newRemote.value = '%'
  creating.value = true
  nextTick(() => nameInput.value?.focus())
}
</script>

<template>
  <Loaded :until="ready || !!loadError">
    <template #skeleton><Panel title="Databases" flush><Rows :n="3" tall /></Panel></template>
  <Panel v-if="!ready" title="Databases" flush>
    <Empty title="Can't load the databases" :body="loadError"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
  </Panel>
  <div v-else class="flex flex-col gap-4">
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Databases</h2>
        <span class="num text-[12.5px] text-ink-3">{{ databases.length }} of {{ limit }} used</span>
      </template>
      <template #actions>
        <button class="btn btn-primary" :disabled="databases.length >= limit || !available || !can('databases.write')" @click="openCreate"><Ico name="plus" class="text-[15px]" />New database</button>
      </template>

      <div v-if="databases.length" class="hidden items-center gap-4 border-b border-line px-4 py-2 text-[12px] text-ink-2 @[760px]:grid @[760px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1.35fr)_minmax(0,0.9fr)_minmax(0,1.3fr)_128px_36px]">
        <span>Name</span>
        <span>Address</span>
        <span>Username</span>
        <span>Password</span>
        <span>Connections from</span>
        <span />
      </div>
      <TransitionGroup name="row" tag="div" class="divide-y divide-line">
        <div
          v-for="d in databases"
          :key="d.id"
          class="group relative grid cursor-pointer items-center gap-x-4 gap-y-1.5 px-4 py-3 text-[13px] transition-colors @[760px]:min-h-[60px] @[760px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1.35fr)_minmax(0,0.9fr)_minmax(0,1.3fr)_128px_36px]"
          :class="selId === d.id ? 'bg-[color-mix(in_srgb,var(--color-accent)_5%,transparent)]' : 'hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]'"
          @click="selId = d.id"
        >
          <span class="flex min-w-0 items-center gap-3">
            <Ico name="databases" class="text-[17px] text-ink-3" />
            <span class="min-w-0">
              <span class="block truncate font-mono text-[12.5px] font-medium">{{ d.name }}</span>
              <span v-if="d.note" class="flex items-start gap-1.5 text-[12px] leading-[17px] text-ink-2"><Ico name="warning" class="mt-[2px] text-[12px] text-warn" />{{ d.note }}</span>
              <span v-else class="num block truncate text-[12px] text-ink-2">On {{ hosts[d.id] }}{{ d.size === null ? '' : `, ${size(d.size)}` }}</span>
            </span>
          </span>
          <button class="group/c flex min-w-0 items-center gap-1.5 text-left font-mono text-[12px] text-ink-2 hover:text-ink" @click.stop="copy(`${d.host}:${d.port}`, 'Address copied')">
            <span class="truncate">{{ d.host }}<span class="text-ink-3">:{{ d.port }}</span></span>
            <Ico name="copy" class="text-[13px] text-ink-3 opacity-0 transition-opacity group-hover/c:opacity-100" />
          </button>
          <button class="group/c flex min-w-0 items-center gap-1.5 text-left font-mono text-[12px] text-ink-2 hover:text-ink" @click.stop="copy(d.user, 'Username copied')">
            <span class="truncate">{{ d.user }}</span>
            <Ico name="copy" class="text-[13px] text-ink-3 opacity-0 transition-opacity group-hover/c:opacity-100" />
          </button>
          <span v-if="!canSee" class="truncate text-[12.5px] text-ink-2">You can't see passwords</span>
          <span v-else class="flex min-w-0 items-center gap-1" @click.stop>
            <span class="w-[128px] min-w-0 truncate font-mono text-[12px]" :class="shown.includes(d.id) ? 'text-ink' : 'tracking-[0.1em] text-ink-3'">{{ shown.includes(d.id) ? d.password : '••••••••••••' }}</span>
            <button class="icon-btn size-7" :title="shown.includes(d.id) ? 'Hide' : 'Show'" @click="toggle(d.id)"><Ico :name="shown.includes(d.id) ? 'eyeoff' : 'eye'" class="text-[15px]" /></button>
            <button class="icon-btn size-7" title="Copy password" @click="copy(d.password, 'Password copied')"><Ico name="copy" class="text-[14px]" /></button>
          </span>
          <span class="hidden truncate text-[12.5px] text-ink-2 @[760px]:block">{{ d.remote === '%' ? 'Anywhere' : d.remote }}</span>
          <span class="absolute right-3 top-3 flex justify-end @[760px]:static" @click.stop><Menu :items="items(d)" /></span>
        </div>
      </TransitionGroup>
      <Transition name="row">
        <form v-if="creating" class="flex flex-wrap items-start gap-2 border-t border-line px-4 py-3" @submit.prevent="create">
          <div class="min-w-[220px] flex-1">
            <label class="field field-wrap font-mono text-[12.5px]" :class="nameErr && '!shadow-[0_0_0_1px_var(--color-bad)]'">
              <span class="text-ink-3">{{ prefix }}</span>
              <input ref="nameInput" v-model="newName" placeholder="luckperms" @input="createErr = ''" @keydown.esc="creating = false" />
            </label>
            <div class="mt-1.5 text-[12px]" :class="nameErr ? 'text-bad' : 'text-ink-3'">{{ nameErr || 'Lowercase letters, numbers and underscores.' }}</div>
          </div>
          <Select
            v-model="newRemote"
            class="w-[190px]"
            :menu-width="280"
            :options="remoteOptions"
          />
          <button type="button" class="btn btn-quiet h-8" @click="creating = false">Cancel</button>
          <button class="btn btn-primary h-8" :disabled="!nameOk || busy">{{ busy ? 'Creating' : 'Create' }}</button>
        </form>
      </Transition>
      <Empty v-if="!databases.length && !creating" :title="!limit ? 'No databases on this plan' : !available ? 'Databases are not set up here' : 'No databases yet'" :body="!limit ? 'Ask your host for a plan with databases.' : !available ? 'An admin has to add a database host for this node first.' : 'Plugins like LuckPerms and CoreProtect work faster with a real database.'">
        <button v-if="limit && available && can('databases.write')" class="btn btn-primary" @click="openCreate"><Ico name="plus" class="text-[15px]" />New database</button>
      </Empty>
    </Panel>

    <div v-if="sel" class="grid grid-cols-1 gap-4 @[1000px]:grid-cols-[minmax(0,1fr)_340px]">
      <Panel flush>
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Connect a plugin</h2>
          <span class="font-mono text-[12px] text-ink-3">{{ sel.name }}</span>
        </template>
        <template #actions>
          <Seg
            v-model="format"
            :options="[
              { id: 'jdbc', label: 'JDBC URL' },
              { id: 'yaml', label: 'Plugin config' },
              { id: 'cli', label: 'Command line' },
            ]"
          />
        </template>
        <div class="p-4">
          <p class="text-[12.5px] leading-[18px] text-ink-2">
            {{ format === 'jdbc' ? 'Most plugins take a single URL. Paste it where the config asks for a JDBC or connection string.' : format === 'yaml' ? 'The storage block for LuckPerms. Other plugins use nearly the same keys.' : 'For a quick look from your own computer. Needs the MySQL client installed.' }}
          </p>
          <div class="mt-3 overflow-hidden rounded-[var(--r-inner)] bg-ground shadow-[0_0_0_1px_var(--color-line)]">
            <div class="flex h-10 items-center gap-2 border-b border-line pl-3.5 pr-1.5">
              <span class="font-mono text-[12px]">{{ format === 'jdbc' ? 'connection-url' : format === 'yaml' ? 'config.yml' : 'terminal' }}</span>
              <span class="num font-mono text-[12px] text-ink-3">{{ lines.length }} {{ lines.length === 1 ? 'line' : 'lines' }}</span>
              <button v-if="canSee" class="icon-btn ml-auto size-7" :title="revealSnippet ? 'Hide password' : 'Show password'" @click="revealSnippet = !revealSnippet"><Ico :name="revealSnippet ? 'eyeoff' : 'eye'" class="text-[15px]" /></button>
              <button class="btn btn-quiet h-7 px-2.5 text-[12px]" :class="!canSee && 'ml-auto'" @click="copy(snippet(sel, canSee), 'Copied', canSee ? 'It includes the password.' : undefined)"><Ico name="copy" class="text-[13px]" />Copy</button>
            </div>
            <pre class="scroll-thin overflow-x-auto whitespace-pre-wrap break-all px-3.5 py-3 font-mono text-[12px] leading-[20px]"><template v-for="(l, i) in lines" :key="i">{{ l.pad }}<span class="text-accent">{{ l.k }}</span>{{ l.v }}{{ i < lines.length - 1 ? '\n' : '' }}</template></pre>
          </div>
          <div class="mt-3 flex items-center gap-2 text-[12px] text-ink-3">
            <Ico name="info" class="text-[14px]" />
            Use this address, not localhost. The database runs on its own machine next to your server.
          </div>
        </div>
      </Panel>

      <Panel title="Database host" flush class="h-max">
        <div class="divide-y divide-line text-[13px]">
          <div class="flex items-center justify-between gap-4 px-4 py-3">
            <span class="text-ink-2">Host</span>
            <span class="truncate">{{ hosts[sel.id] }}</span>
          </div>
          <div class="flex items-center justify-between gap-4 px-4 py-3">
            <span class="text-ink-2">Address</span>
            <span class="truncate font-mono text-[12.5px]">{{ sel.host }}:{{ sel.port }}</span>
          </div>
          <div class="flex items-center justify-between px-4 py-3">
            <span class="text-ink-2">Connections from</span>
            <span>{{ sel.remote === '%' ? 'Anywhere' : sel.remote }}</span>
          </div>
        </div>
      </Panel>
    </div>

    <Modal v-if="asking" :title="asking.what === 'delete' ? `Delete ${asking.d.name}?` : `New password for ${asking.d.name}?`" :body="asking.what === 'delete' ? 'Everything in it is deleted for good. Nothing on the server is backed up with it, so export it first if you need it.' : 'The old password stops working straight away. Update your plugin configs, then restart.'" @close="!working && (asking = null)">
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="working" @click="asking = null">Cancel</button>
        <button v-if="asking.what === 'delete'" class="btn ml-auto h-8 !bg-bad !text-white" :disabled="working" @click="remove(asking.d)"><Ico name="trash" class="text-[14px]" />{{ working ? 'Deleting' : 'Delete' }}</button>
        <button v-else class="btn btn-primary ml-auto h-8" :disabled="working" @click="rotate(asking.d)">{{ working ? 'Changing' : 'Change it' }}</button>
      </template>
    </Modal>
  </div>
  </Loaded>
</template>

<style scoped>
.row-move,
.row-enter-active,
.row-leave-active {
  transition:
    opacity 0.22s var(--ease-out-soft),
    transform 0.3s var(--ease-out-soft);
}
.row-enter-from,
.row-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
