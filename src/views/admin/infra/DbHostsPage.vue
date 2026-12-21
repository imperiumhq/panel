<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Modal from '../../../components/ui/Modal.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import Field from '../../../shell/ui/Field.vue'
import Meter from '../../../shell/ui/Meter.vue'
import Password from '../../../shell/ui/Password.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import RemoveDialog from './RemoveDialog.vue'
import { canAdmin, errorFor, run } from '../../../lib/api/admin'
import { infraApi, useLoad, type DbCheck, type DbHost, type DbHostBody } from '../../../lib/api/admin-infra'
import { ApiError } from '../../../lib/api/client'
import { toast } from '../../../lib/toast'

const cols = 'minmax(0,1.3fr) minmax(0,1.2fr) minmax(0,0.9fr) minmax(0,0.8fr) minmax(0,1.1fr) 32px'
const { data, error, load } = useLoad(async () => {
  const [hosts, options] = await Promise.all([infraApi.dbHosts(), infraApi.options()])
  return { hosts, options }
})
const hosts = computed(() => data.value?.hosts ?? [])
const brand = { mysql: 'MySQL', mariadb: 'MariaDB' }
const kind = (h: DbHost) => (h.engine ? `${brand[h.engine]}${h.version ? ` ${/^\d+(\.\d+)*/.exec(h.version)?.[0] ?? ''}` : ''}`.trim() : 'Not checked yet')
const place = (h: DbHost) => h.node ?? h.location ?? 'Every node'

type Num = number | ''
const blank = { name: '', host: '', port: 3306 as Num, username: '', password: '', place: '', publicHost: '', publicPort: '' as Num, tls: 'off' as DbHost['tls'], ca: '', max: '' as Num, conns: '' as Num }
const form = ref<'add' | DbHost | null>(null)
const more = ref(false)
const d = reactive({ ...blank })
const busy = ref<'' | 'save' | 'test'>('')
const said = ref<DbCheck | null>(null)

function open(h?: DbHost) {
  Object.assign(d, blank, h ? { name: h.name, host: h.host, port: h.port, username: h.username, place: h.nodeId ? `n${h.nodeId}` : h.locationId ? `l${h.locationId}` : '', publicHost: h.publicHost ?? '', publicPort: h.publicPort ?? '', tls: h.tls, ca: h.ca ?? '', max: h.maxDatabases ?? '', conns: h.maxConnections || '' } : { username: 'imperium' })
  more.value = !!h && (!!h.publicHost || !!h.publicPort || h.tls !== 'off' || !!h.maxConnections)
  said.value = null
  form.value = h ?? 'add'
}
watch(() => [d.host, d.port, d.username, d.password, d.tls, d.ca], () => (said.value = null))

const moved = computed(() => form.value !== 'add' && !!form.value && (form.value.host !== d.host.trim() || form.value.port !== d.port))
const int = (v: Num, min: number, max: number) => v === '' || (Number.isInteger(v) && v >= min && v <= max)
const problems = computed(() => ({
  port: d.port !== '' && int(d.port, 1, 65535) ? '' : 'Use a port from 1 to 65535.',
  password: moved.value && !d.password ? 'Type the password again, because the address changed.' : '',
  publicPort: int(d.publicPort, 1, 65535) ? '' : 'Use a port from 1 to 65535.',
  max: int(d.max, 0, 100000) ? '' : 'Use a whole number, or leave it empty.',
  conns: int(d.conns, 0, 100000) ? '' : 'Use a whole number, or leave it empty.',
}))
const ok = computed(() => !!d.name.trim() && !!d.host.trim() && !!d.username.trim() && (form.value !== 'add' || !!d.password) && !Object.values(problems.value).some(Boolean))
const canTest = computed(() => !!d.host.trim() && !!d.username.trim() && !problems.value.port && (!!d.password || (form.value !== 'add' && !loginChanged.value)))
const loginChanged = computed(() => {
  const f = form.value
  return !!f && f !== 'add' && (moved.value || f.username !== d.username.trim() || f.tls !== d.tls || (f.ca ?? '') !== d.ca.trim())
})
const body = (): DbHostBody => ({
  name: d.name.trim(),
  host: d.host.trim(),
  port: Number(d.port),
  username: d.username.trim(),
  ...(d.password ? { password: d.password } : {}),
  nodeId: d.place.startsWith('n') ? d.place.slice(1) : null,
  locationId: d.place.startsWith('l') ? d.place.slice(1) : null,
  publicHost: d.publicHost.trim() || null,
  publicPort: d.publicPort === '' ? null : d.publicPort,
  tls: d.tls,
  ca: d.ca.trim() || null,
  maxDatabases: d.max === '' ? null : d.max,
  maxConnections: d.conns === '' ? 0 : d.conns,
})
async function test() {
  const f = form.value
  if (!f || busy.value || !canTest.value) return
  busy.value = 'test'
  const { host, port, username, password, tls, ca } = body()
  said.value = await run('Could not test it', () => (d.password || f === 'add' ? infraApi.tryDbHost({ host, port, username, password, tls, ca }) : infraApi.testDbHost(f.id)))
  busy.value = ''
}
function tell(h: DbHost, title: string) {
  if (h.check && !h.check.ok) toast({ title: `${h.name} is saved, but does not work`, body: h.check.error ?? undefined, tone: 'bad' }, 9000)
  else toast({ title, body: 'The panel can make databases on it.' })
}
async function save() {
  const f = form.value
  if (!f || busy.value || !ok.value) return
  busy.value = 'save'
  const r = await run('Could not save the database host', () => (f === 'add' ? infraApi.addDbHost(body()) : infraApi.changeDbHost(f.id, body())))
  busy.value = ''
  if (!r) return
  form.value = null
  tell(r, f === 'add' ? `Added ${r.name}` : `Saved ${r.name}`)
  load()
}

const testing = ref('')
async function check(h: DbHost) {
  if (testing.value) return
  testing.value = h.id
  const r = await run(`Could not test ${h.name}`, () => infraApi.testDbHost(h.id))
  testing.value = ''
  if (r) toast({ title: r.ok ? `${h.name} works` : `${h.name} does not work`, body: r.ok ? 'The panel made a test database on it and removed it again.' : (r.error ?? undefined), tone: r.ok ? undefined : 'bad' }, r.ok ? undefined : 9000)
  load()
}

const removing = ref<{ h: DbHost; force: boolean } | null>(null)
async function remove() {
  const x = removing.value!
  try {
    await infraApi.removeDbHost(x.h.id, x.force)
  } catch (e) {
    if (e instanceof ApiError && e.status === 409 && !x.h.databases) removing.value = { ...x, force: true }
    throw e
  }
}
const removeText = computed(() => {
  const x = removing.value
  if (!x) return ''
  if (x.h.databases) return `${x.h.databases} ${x.h.databases === 1 ? 'database is' : 'databases are'} on it. Delete them on their servers first.`
  if (x.force) return 'Remove it anyway and the panel stops cleaning up. The deleted databases that are left stay on that database server until you remove them there.'
  return 'No server has a database on it. Nothing on the database server itself changes.'
})
const menu = (h: DbHost): MenuItem[] => [
  ...(canAdmin('admin.resources.edit') ? ([{ label: 'Edit', icon: 'edit', run: () => open(h) }, { label: 'Test the connection', icon: 'link', run: () => void check(h) }] as MenuItem[]) : []),
  { sep: true, label: '' },
  ...(canAdmin('admin.resources.delete') ? [{ label: 'Remove', icon: 'trash', danger: true, run: () => (removing.value = { h, force: false }) } as MenuItem] : []),
]
const placeOptions = computed(() => [{ value: '', label: 'Every node' }, ...(data.value?.options.nodes ?? []).map((n) => ({ value: `n${n.id}`, label: n.name, group: 'One node' })), ...(data.value?.options.locations ?? []).map((l) => ({ value: `l${l.id}`, label: l.name, group: 'Nodes in a location' }))])
</script>

<template>
  <div>
    <PageHead title="Database hosts" body="MySQL and MariaDB servers where people can make databases for plugins like LuckPerms and CoreProtect.">
      <button v-if="canAdmin('admin.resources.edit')" class="btn btn-primary" :disabled="!data" @click="open()"><Ico name="plus" class="text-[15px]" />Add host</button>
    </PageHead>
    <Loaded :until="!!data || !!error">
      <template #skeleton><SkelTable :cols="cols" :n="6" :rows="3" :toolbar="false" /></template>
      <Panel flush>
        <template #head><h2 class="h2">Hosts</h2><span v-if="data" class="num text-[12.5px] text-ink-2">{{ hosts.reduce((a, h) => a + h.databases, 0) }} databases in total</span></template>
        <Empty v-if="!data" title="Can't load the database hosts" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
        <Empty v-else-if="!hosts.length" title="No database hosts" body="Add one so people can make databases in their server settings." />
        <template v-else>
          <div class="ahead items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-2" :style="{ '--cols': cols }"><span>Host</span><span>Address</span><span>For</span><span>Databases</span><span>Connection</span><span /></div>
          <div v-for="h in hosts" :key="h.id" class="arow items-center gap-x-5 gap-y-1.5 border-b border-line px-4 py-3 text-[12.5px] last:border-b-0" :style="{ '--cols': cols }">
            <div class="min-w-0"><div class="truncate text-[13px] font-medium">{{ h.name }}</div><div class="truncate text-[12px] text-ink-2">{{ kind(h) }}</div></div>
            <span class="truncate font-mono text-[12px] text-ink-2 max-md:hidden">{{ h.host }}:{{ h.port }}</span>
            <span class="truncate text-ink-2 max-md:hidden">{{ place(h) }}</span>
            <div class="max-md:hidden"><div class="num text-[12px] text-ink-2">{{ h.maxDatabases === null ? h.databases : `${h.databases} of ${h.maxDatabases}` }}</div><Meter v-if="h.maxDatabases" class="mt-1.5" :value="(h.databases / h.maxDatabases) * 100" /></div>
            <div class="min-w-0 max-md:order-last max-md:col-span-2">
              <span v-if="testing === h.id" class="flex items-center gap-2 text-ink-2"><Spin :size="12" />Testing</span>
              <span v-else-if="!h.check" class="text-ink-2">Not tested yet</span>
              <span v-else class="flex items-start gap-2"><Ico :name="h.check.ok ? 'check' : 'warning'" class="mt-[2px] text-[13px]" :class="h.check.ok ? 'text-good' : 'text-bad'" /><span class="min-w-0 break-words leading-[18px]">{{ h.check.ok ? (h.notReady ? `Works, ${h.notReady} not ready` : 'Works') : h.check.error }}</span></span>
            </div>
            <span class="flex justify-end"><Menu :items="menu(h)" /></span>
          </div>
        </template>
        <template #foot><span class="pl-2 text-[12px] leading-[17px] text-ink-2">The panel keeps the login of each host and the database passwords encrypted.</span></template>
      </Panel>
    </Loaded>

    <Modal v-if="form" :title="form === 'add' ? 'Add a database host' : `Edit ${form.name}`" body="The panel signs in with this user to make databases. It needs the rights to make databases and users, and to grant." :width="520" @close="!busy && (form = null)">
      <form class="grid grid-cols-[minmax(0,1fr)] gap-4" @submit.prevent="save">
        <Field label="Name" :error="errorFor('name')"><input v-model="d.name" class="field h-9 w-full" maxlength="64" placeholder="Falkenstein MariaDB" /></Field>
        <div class="grid grid-cols-[minmax(0,1fr)_104px] gap-3">
          <Field label="Host" :error="errorFor('host')" hint="As the panel reaches it."><input v-model="d.host" class="field h-9 w-full font-mono text-[12.5px]" placeholder="db.example.com" spellcheck="false" /></Field>
          <Field label="Port" :error="problems.port || errorFor('port')"><input v-model.number="d.port" type="number" class="field num h-9 w-full font-mono" /></Field>
        </div>
        <div class="grid gap-3 sm:grid-cols-2">
          <Field label="User" :error="errorFor('username')"><input v-model="d.username" class="field h-9 w-full font-mono text-[12.5px]" maxlength="64" spellcheck="false" autocomplete="off" /></Field>
          <Field label="Password" :error="problems.password || errorFor('password')"><Password v-model="d.password" :tall="false" class="h-9" :placeholder="form === 'add' ? 'Password' : 'Unchanged'" autocomplete="new-password" /></Field>
        </div>
        <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px]">
          <Field label="For servers on" :error="errorFor('nodeId', 'locationId')"><Select v-model="d.place" class="h-9 w-full" :options="placeOptions" /></Field>
          <Field label="Most databases" :error="problems.max || errorFor('maxDatabases')"><input v-model.number="d.max" type="number" min="0" class="field num h-9 w-full" placeholder="No limit" /></Field>
        </div>
        <button type="button" class="flex items-center gap-1.5 justify-self-start text-[13px] font-medium" :aria-expanded="more" @click="more = !more"><Ico name="right" class="text-[13px] transition-transform duration-200" :class="more && 'rotate-90'" />More options</button>
        <template v-if="more">
          <div class="grid grid-cols-[minmax(0,1fr)_104px] gap-3">
            <Field label="Host for servers" :error="errorFor('publicHost')" hint="Only if servers reach it under another address than the panel."><input v-model="d.publicHost" class="field h-9 w-full font-mono text-[12.5px]" placeholder="Same" spellcheck="false" /></Field>
            <Field label="Port" :error="problems.publicPort || errorFor('publicPort')"><input v-model.number="d.publicPort" type="number" class="field num h-9 w-full font-mono" placeholder="Same" /></Field>
          </div>
          <div class="grid gap-3 sm:grid-cols-2">
            <Field label="Encryption" :error="errorFor('tls')"><Select v-model="d.tls" class="h-9 w-full" :options="[{ value: 'off', label: 'Off', hint: 'Fine on a private network' }, { value: 'require', label: 'On', hint: 'Any certificate is fine' }, { value: 'verify', label: 'On, and check it', hint: 'The certificate has to be valid' }]" /></Field>
            <Field label="Connections per database" :error="problems.conns || errorFor('maxConnections')"><input v-model.number="d.conns" type="number" min="0" class="field num h-9 w-full" placeholder="No limit" /></Field>
          </div>
          <Field v-if="d.tls === 'verify'" label="Certificate authority" :error="errorFor('ca')" hint="Optional. Only for a certificate you signed yourself."><textarea v-model="d.ca" rows="4" class="field block h-auto w-full resize-y py-2 font-mono text-[11.5px] leading-[17px]" placeholder="-----BEGIN CERTIFICATE-----" spellcheck="false" /></Field>
        </template>
        <div class="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-4">
          <button type="button" class="btn btn-quiet h-8" :disabled="!!busy || !canTest" @click="test"><Spin v-if="busy === 'test'" /><Ico v-else name="link" class="text-[14px]" />{{ busy === 'test' ? 'Testing' : 'Test it' }}</button>
          <span v-if="said" class="flex min-w-0 flex-1 basis-[240px] items-start gap-2 text-[12.5px] leading-[18px]" role="status"><Ico :name="said.ok ? 'check' : 'warning'" class="mt-[2px] text-[14px]" :class="said.ok ? 'text-good' : 'text-bad'" /><span class="min-w-0 break-words">{{ said.ok ? `Works. ${said.engine ? brand[said.engine] : ''} ${said.version ?? ''}` : said.error }}</span></span>
          <span v-else class="min-w-0 flex-1 basis-[240px] text-[12.5px] leading-[18px] text-ink-2">{{ canTest ? 'Makes a small test database and a user, then removes both.' : 'Type the password to test it.' }}</span>
        </div>
        <button class="hidden" />
      </form>
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="!!busy" @click="form = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!ok || !!busy" @click="save"><Spin v-if="busy === 'save'" />{{ form === 'add' ? 'Add host' : 'Save' }}</button>
      </template>
    </Modal>
    <RemoveDialog v-if="removing" :title="`Remove ${removing.h.name}?`" :body="removeText" :again="removing.force ? 'Remove anyway' : undefined" :work="remove" @close="removing = null" @done="(toast({ title: `Removed ${removing.h.name}`, tone: 'info' }), (removing = null), load())" />
  </div>
</template>
