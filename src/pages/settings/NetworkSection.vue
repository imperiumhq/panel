<script setup lang="ts">
import McServerIcon from '../../components/ui/McServerIcon.vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Menu, { type MenuItem } from '../../components/ui/Menu.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Bone from '../../components/skel/Bone.vue'
import Loaded from '../../components/skel/Loaded.vue'
import Seg from '../../components/ui/Seg.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import Copy from '../../components/cross/Copy.vue'
import { limits } from '../../lib/runtime'
import Empty from '../../components/ui/Empty.vue'
import { ApiError } from '../../lib/api/client'
import { health, onBack, playersText, restartNow } from '../../lib/api/health'
import { current, currentId } from '../../lib/app/data'
import { gameOf } from '../../lib/app/games'
import { copy } from '../../lib/server'
import { extraPortsFor, minPort, type CustomDomain, type ExtraPort } from '../../lib/network'
import { toast } from '../../lib/toast'
import { can, errorText, fail, fieldOf, settingsFor, type Network } from '../../lib/api/settings'
import type { CustomDomain as ApiDomain, DnsRecord } from '../../lib/api/contract'

const server = currentId.value
const settingsApi = settingsFor(server)

const srv = computed(() => current())
type Allocation = { id: number; ip: string; port: number; note: string; primary?: boolean }

const ready = ref(false)
const loadError = ref('')
const subdomain = reactive({ name: '', zone: '', on: false })
const net = reactive({ limit: 0, domainLimit: 0, zones: [] as string[], records: {} as Record<number, DnsRecord[]>, subRecords: [] as DnsRecord[], subState: '', subNote: '' })
const busy = ref(false)
const game = computed(() => gameOf(srv.value.game))
const isMc = computed(() => srv.value.game === 'minecraft')
const srvRecord = computed(() => !!game.value?.srv)
const allocations = ref<Allocation[]>([])
const extras = ref<ExtraPort[]>(extraPortsFor(srv.value.game))
const customDomains = ref<CustomDomain[]>([])
const primary = computed(() => allocations.value.find((a) => a.primary) ?? allocations.value[0] ?? { id: 0, ip: '', port: 0, note: '' })
const used = computed(() => allocations.value.map((a) => a.port))
const portCap = computed(() => net.limit + 1)
const domainCap = computed(() => net.domainLimit)

function toDomain(d: ApiDomain): CustomDomain {
  net.records[Number(d.id)] = d.records
  return { id: Number(d.id), domain: d.domain, type: d.kind, port: d.port, status: d.status, error: d.error ?? undefined }
}

function adopt(n: Network) {
  net.limit = n.limit
  net.domainLimit = n.domainLimit
  net.zones = n.zones
  allocations.value.splice(0, allocations.value.length, ...n.allocations.map((a) => ({ id: Number(a.id), ip: a.alias || a.ip, port: a.port, note: a.note, primary: a.primary })))
  for (const e of extras.value) e.port = n.allocations.find((a) => a.variable === e.variable)?.port ?? null
  customDomains.value.splice(0, customDomains.value.length, ...n.domains.map(toDomain))
  subdomain.on = !!n.subdomain
  subdomain.name = n.subdomain?.name ?? ''
  subdomain.zone = n.subdomain?.zone ?? n.zones[0] ?? ''
  net.subRecords = n.subdomain?.records ?? []
  net.subState = n.subdomain?.error ? 'failed' : (n.subdomain?.state ?? '')
  net.subNote = n.subdomain?.error ?? ''
  name.value = subdomain.name
  if (!n.subdomain && via.value === 'sub') via.value = 'ip'
}

async function reload() {
  try {
    adopt(await settingsApi.network())
    loadError.value = ''
    ready.value = true
  } catch (e) {
    loadError.value = errorText(e)
  }
}

onMounted(reload)
onBack(() => !ready.value && reload())

async function run(what: string, f: () => Promise<unknown>, after?: () => void) {
  if (busy.value) return false
  busy.value = true
  try {
    await f()
    await reload()
    after?.()
    return true
  } catch (e) {
    fail(e, what)
    return false
  } finally {
    busy.value = false
  }
}

const recordsOf = (d: CustomDomain) => net.records[d.id] ?? []

function saveNote(a: Allocation) {
  settingsApi.editPort(String(a.id), { note: a.note.trim() }).catch((e) => fail(e, 'Could not save the note'))
}

const adding = ref(false)
const addHow = ref<'auto' | 'pick'>('auto')
const addPort = ref<number | ''>('')
const addNote = ref('')
const pickError = computed(() => {
  if (addHow.value === 'auto') return ''
  const p = Number(addPort.value)
  if (!addPort.value) return ' '
  if (!Number.isInteger(p) || p < minPort || p > 65535) return `Pick a number from ${minPort} to 65535.`
  if (used.value.includes(p)) return 'This server already has that port.'
  return ''
})

function openAdd() {
  if (allocations.value.length >= portCap.value) return
  addHow.value = 'auto'
  addPort.value = ''
  addNote.value = ''
  adding.value = true
}

function add() {
  if (pickError.value) return
  const note = addNote.value.trim()
  run('Could not add the port', () => settingsApi.addPort({ port: addHow.value === 'pick' ? Number(addPort.value) : undefined, note }), () => {
    adding.value = false
    toast({ title: 'Added a port', body: note ? undefined : 'Give it a note so you remember what it is for.' })
  })
}

function makePrimary(a: Allocation) {
  run('Could not change the game port', () => settingsApi.editPort(String(a.id), { primary: true }), () => toast({ title: `${a.port} is now the game port`, body: 'Restart to start using it.', action: restartNow(server) }))
}

const removing = ref<Allocation | null>(null)
function remove(a: Allocation) {
  removing.value = null
  run(`Could not remove port ${a.port}`, () => settingsApi.removePort(String(a.id)), () => toast({ title: `Removed port ${a.port}`, tone: 'info' }))
}

function items(a: Allocation): MenuItem[] {
  return [
    { label: 'Copy address', icon: 'copy', run: () => copy(`${a.ip}:${a.port}`, 'Address copied') },
    ...(a.primary || !can('network.ports') ? [] : [{ label: 'Make game port', icon: 'star' as const, run: () => makePrimary(a) }, { sep: true, label: '' }, { label: 'Remove', icon: 'trash' as const, danger: true, run: () => (removing.value = a) }]),
  ]
}

const claiming = ref<string | null>(null)
const releasing = ref<ExtraPort | null>(null)

function claim(e: ExtraPort) {
  if (claiming.value) return
  if (allocations.value.length >= portCap.value) return void toast({ title: 'No ports left', body: `Your plan has ${portCap.value}. Remove one first.`, tone: 'bad' })
  claiming.value = e.name
  run(`Could not get a port for ${e.name}`, () => settingsApi.addPort({ note: e.name, variable: e.variable }), () =>
    toast({ title: `${e.name} is on port ${e.port}`, body: `We set ${e.variable} for you. Restart to use it.`, action: restartNow(server) }),
  ).finally(() => (claiming.value = null))
}

function release() {
  const e = releasing.value
  if (!e) return
  const a = allocations.value.find((x) => x.port === e.port && !x.primary)
  releasing.value = null
  if (a) run(`Could not remove the ${e.name} port`, () => settingsApi.removePort(String(a.id)), () => toast({ title: `Removed the ${e.name} port`, tone: 'info' }))
}

const name = ref('')
const check = ref<'idle' | 'ok' | 'taken' | 'bad'>('idle')

watch(name, (raw) => {
  const n = raw.trim().toLowerCase()
  if (n === subdomain.name) return void (check.value = 'idle')
  if (!/^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/.test(n)) return void (check.value = n ? 'bad' : 'idle')
  check.value = 'ok'
})

const subError = ref('')
watch(name, () => (subError.value = ''))

async function claimLive() {
  const n = name.value.trim().toLowerCase()
  if (busy.value) return
  busy.value = true
  try {
    await settingsApi.subdomain(n, subdomain.zone || undefined)
    await reload()
    check.value = 'idle'
    toast(net.subState === 'failed' ? { title: 'Saved, but it does not work yet', body: net.subNote || 'The DNS host did not take the record.', tone: 'bad' } : { title: 'Subdomain saved', body: `${subdomain.name}.${subdomain.zone} works in about a minute.` }, 5200)
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) check.value = 'taken'
    else if (fieldOf(e) === 'name') subError.value = errorText(e)
    else fail(e, 'Could not save the subdomain')
  } finally {
    busy.value = false
  }
}

function setSub(on: boolean) {
  if (on) return void (subdomain.on = true)
  if (!subdomain.name) return void (subdomain.on = false)
  run('Could not remove the subdomain', () => settingsApi.subdomain(null), () => toast({ title: 'Subdomain removed', tone: 'info' }))
}

const suggestion = computed(() => `${name.value.trim().toLowerCase()}-${srv.value.name.split(' ')[0].toLowerCase()}`)

function claimSub() {
  if (check.value !== 'ok') return
  claimLive()
}

const domainInput = ref('')
const domainPort = ref<number>(0)
const portOptions = computed(() => allocations.value.map((a) => ({ value: a.port, label: String(a.port), hint: a.note || (a.primary ? 'Game port' : 'Extra') })))
watch(allocations, (l) => (domainPort.value = l.find((a) => a.primary)?.port ?? l[0]?.port ?? 0), { immediate: true })
const ours = (d: string) => net.zones.some((z) => d === z || d.endsWith(`.${z}`))
const domainOk = computed(() => /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(domainInput.value.trim()) && !ours(domainInput.value.trim().toLowerCase()))
const domainErr = ref('')
watch(domainInput, () => (domainErr.value = ''))
const domainHint = computed(() => domainErr.value || (ours(domainInput.value.trim().toLowerCase()) ? 'That is one of ours. Use the free subdomain above.' : ''))
const openDomain = ref<number | null>(null)
const removingDomain = ref<CustomDomain | null>(null)

async function addDomain() {
  if (!domainOk.value) return
  const d = domainInput.value.trim().toLowerCase()
  if (customDomains.value.some((x) => x.domain === d)) return void toast({ title: `${d} is already added`, tone: 'bad' })
  if (busy.value) return
  busy.value = true
  try {
    const made = await settingsApi.addDomain({ domain: d, kind: 'game', port: domainPort.value })
    customDomains.value.push(toDomain(made))
    openDomain.value = Number(made.id)
    domainInput.value = ''
  } catch (e) {
    if (fieldOf(e)) domainErr.value = errorText(e)
    else fail(e, `Could not add ${d}`)
  } finally {
    busy.value = false
  }
}

async function verify(d: CustomDomain) {
  if (d.status === 'checking') return
  d.status = 'checking'
  d.error = undefined
  try {
    const r = toDomain(await settingsApi.verifyDomain(String(d.id)))
    Object.assign(d, r)
    if (r.status === 'active') toast({ title: `${d.domain} is live`, body: d.type === 'web' ? `It points at this server. Open it with port ${d.port} at the end.` : 'Players can join with it now.' })
  } catch (e) {
    d.status = 'failed'
    d.error = errorText(e)
  }
}

function removeDomain() {
  const d = removingDomain.value
  if (!d) return
  removingDomain.value = null
  run(`Could not remove ${d.domain}`, () => settingsApi.removeDomain(String(d.id)), () => toast({ title: `Removed ${d.domain}`, body: 'You can delete its records at your DNS host.', tone: 'info' }))
}

const statusText = { pending: 'Waiting for DNS', checking: 'Checking…', active: 'Live', failed: 'Not found yet' }

const via = ref<'sub' | 'domain' | 'ip'>('sub')
const withPort = (host: string) => (srvRecord.value || (isMc.value && primary.value.port === 25565) ? host : `${host}:${primary.value.port}`)
const firstDomain = computed(() => customDomains.value.find((d) => d.type === 'game')?.domain ?? 'play.yourdomain.com')
const address = computed(() => (via.value === 'sub' && subdomain.name ? withPort(`${subdomain.name}.${subdomain.zone}`) : via.value === 'domain' ? withPort(firstDomain.value) : isMc.value && primary.value.port === 25565 ? primary.value.ip : `${primary.value.ip}:${primary.value.port}`))
const viaHint = computed(() =>
  via.value === 'sub' ? (srvRecord.value ? 'Short, free and no port to type.' : 'Short and free. This game still needs the port.') : via.value === 'domain' ? 'Your own domain. Add it in Custom domains.' : 'Works, but changes if the server ever moves to another node.',
)
const joinSteps = computed(() => {
  const g = srv.value.game
  if (g === 'minecraft') return ['Open Minecraft and pick Multiplayer', 'Click Add Server and paste the address', 'Join. It shows up just like above']
  if (g === 'bedrock') return ['Open Minecraft and pick Play, then Servers', 'Scroll down and pick Add Server', 'Paste the address and the port']
  if (g === 'rust') return ['Open Rust and press F1', 'Type client.connect and the address', 'Press Enter to join']
  if (g === 'fivem') return ['Open FiveM and press F8', 'Type connect and the address', 'Or share your cfx.re link']
  if (g === 'gmod') return ['Open the console with the ~ key', 'Type connect and the address', 'Press Enter to join']
  return ['Open the game and find the server browser', 'Add the address as a favourite', 'Join it from your favourites']
})
const hasJoin = computed(() => srv.value.game !== 'discord')
</script>

<template>
  <Loaded :until="ready || !!loadError">
    <template #skeleton>
      <div class="grid grid-cols-1 gap-4 @[1000px]:grid-cols-[minmax(0,1fr)_380px]">
        <div class="flex min-w-0 flex-col gap-4">
          <Panel flush>
            <template #head>
              <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Ports</h2>
              <Bone class="h-2.5 w-10" />
            </template>
            <template #actions>
              <button class="btn btn-quiet" disabled><Ico name="plus" class="text-[15px]" />Add a port</button>
            </template>
            <div class="divide-y divide-line">
              <div v-for="(a, i) in allocations" :key="a.id" class="flex h-[56px] items-center gap-4 px-4">
                <Bone class="h-2.5 w-32 max-w-full" />
                <Bone class="h-2.5 max-w-full" :class="i % 2 ? 'w-24' : 'w-36'" />
              </div>
            </div>
          </Panel>
          <Panel v-for="t in ['Extra ports', 'Free subdomain', 'Custom domains']" :key="t" :title="t" flush>
            <div class="space-y-2.5 p-4"><Bone class="h-2.5 w-48 max-w-full" /><Bone class="h-2.5 w-32 max-w-full" /></div>
          </Panel>
        </div>
        <Panel v-if="hasJoin" title="How players connect" flush class="h-max">
          <div class="space-y-3 p-4"><Bone class="h-[60px] w-full" /><Bone class="h-2.5 w-44" /><Bone class="h-2 w-3/4" /></div>
        </Panel>
      </div>
    </template>
    <Panel v-if="!ready" title="Network" flush>
      <Empty title="Can't load the network settings" :body="loadError"><button class="btn btn-quiet" @click="reload"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
    </Panel>
    <div v-else class="grid grid-cols-1 gap-4" :class="hasJoin && '@[1000px]:grid-cols-[minmax(0,1fr)_380px]'">
      <div class="flex min-w-0 flex-col gap-4">
        <Panel flush>
          <template #head>
            <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Ports</h2>
            <span class="num text-[12.5px] text-ink-2">{{ allocations.length }} of {{ portCap }}</span>
          </template>
          <template #actions>
            <button class="btn btn-quiet" :disabled="allocations.length >= portCap || busy || !can('network.ports')" @click="openAdd"><Ico name="plus" class="text-[15px]" />Add a port</button>
          </template>

          <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-4 border-b border-line px-4 py-2 text-[12px] text-ink-2 @[620px]:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_120px_36px]">
            <span>Address</span>
            <span>Note</span>
            <span class="hidden @[620px]:block">Used for</span>
            <span />
          </div>
          <TransitionGroup name="row" tag="div" class="divide-y divide-line">
            <div v-for="a in allocations" :key="a.id" class="group grid h-[56px] grid-cols-[minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-4 px-4 text-[13px] @[620px]:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_120px_36px]">
              <button class="group/c flex min-w-0 items-center gap-1.5 text-left font-mono text-[12.5px]" @click="copy(`${a.ip}:${a.port}`, 'Address copied')">
                <span class="truncate text-ink-2">{{ a.ip }}:</span><span class="font-medium" :class="a.primary ? 'text-ink' : 'text-ink-2'">{{ a.port }}</span>
                <Ico name="copy" class="text-[13px] text-ink-2 opacity-0 transition-opacity group-hover/c:opacity-100" />
              </button>
              <input v-model="a.note" placeholder="Add a note" maxlength="100" :disabled="!can('network.ports')" @change="saveNote(a)" class="-ml-2 h-8 min-w-0 rounded-[6px] bg-transparent px-2 text-[13px] outline-none placeholder:text-ink-3 hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)] focus:bg-ground focus:shadow-[0_0_0_1px_var(--color-accent),0_0_0_4px_var(--color-accent-tint)]" />
              <span class="hidden items-center gap-1.5 @[620px]:flex" :class="a.primary ? 'text-ink' : 'text-ink-2'">
                <Ico v-if="a.primary" name="star" class="text-[13px] text-accent" />{{ a.primary ? 'Game port' : 'Extra' }}
              </span>
              <span class="flex justify-end"><Menu :items="items(a)" /></span>
            </div>
          </TransitionGroup>
        </Panel>

        <Panel v-if="extras.length" flush>
          <template #head>
            <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Extra ports</h2>
            <span class="text-[12.5px] text-ink-2">One click gets a port and fills in the setting for you</span>
          </template>
          <div class="divide-y divide-line">
            <div v-for="e in extras" :key="e.name" class="flex items-center gap-4 px-4 py-3">
              <span class="min-w-0 flex-1">
                <span class="flex items-center gap-2">
                  <span class="text-[13px] font-medium">{{ e.name }}</span>
                  <span class="hidden font-mono text-[11.5px] text-ink-2 @[520px]:inline">{{ e.variable }}</span>
                </span>
                <span class="block text-[12.5px] leading-[17px] text-ink-2">{{ e.desc }}</span>
              </span>
              <template v-if="e.port">
                <span class="num font-mono text-[12.5px]">{{ e.port }}</span>
                <button class="icon-btn" title="Remove this port" aria-label="Remove this port" :disabled="!can('network.ports')" @click="releasing = e"><Ico name="close" class="text-[15px]" /></button>
              </template>
              <button v-else class="btn btn-quiet h-8" :disabled="!!claiming || !can('network.ports')" @click="claim(e)">
                <span v-if="claiming === e.name" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
                <Ico v-else name="plus" class="text-[14px]" />Get a port
              </button>
            </div>
          </div>
        </Panel>

        <Panel flush>
          <template #head>
            <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Free subdomain</h2>
            <span class="text-[12.5px] text-ink-2">{{ srvRecord ? 'We add the SRV record, so nobody types a port' : 'An easy name that points at this server' }}</span>
          </template>
          <template #actions><Toggle :model-value="subdomain.on" :disabled="busy || !can('network.domains')" @update:model-value="setSub" /></template>
          <div v-if="!net.zones.length" class="flex items-center gap-2 p-4 text-[12.5px] text-ink-2"><Ico name="info" class="text-[14px]" />Free subdomains are not set up on this panel yet. An admin can add a zone.</div>
          <div v-else class="p-4 transition-opacity" :class="!subdomain.on && 'pointer-events-none opacity-50'">
            <form class="flex gap-2" @submit.prevent="claimSub">
              <label class="field field-wrap min-w-0 flex-1 !gap-0 !pr-0" :class="(check === 'taken' || check === 'bad') && '!shadow-[0_0_0_1px_var(--color-bad)]'">
                <input v-model="name" spellcheck="false" maxlength="32" class="font-mono text-[12.5px] text-ink" />
                <span class="flex h-5 items-center truncate border-l border-edge px-2.5 font-mono text-[12px] text-ink-2">.{{ subdomain.zone }}</span>
              </label>
              <button class="btn btn-primary h-8" :disabled="check !== 'ok' || busy || !can('network.domains')">{{ busy ? 'Saving' : 'Save' }}</button>
            </form>
            <div class="mt-2.5 flex min-h-5 items-center gap-2 text-[12.5px] text-ink-2">
              <template v-if="subError"><Ico name="warning" class="text-[14px] text-bad" />{{ subError }}</template>
              <template v-else-if="check === 'ok'">Save it to take this name, if nobody has it.</template>
              <template v-else-if="check === 'taken'">
                <Ico name="close" class="text-[14px] text-bad" />
                <span>Someone has that one. Try <button type="button" class="font-mono text-accent hover:underline" @click="name = suggestion">{{ suggestion }}</button></span>
              </template>
              <template v-else-if="check === 'bad'"><Ico name="warning" class="text-[14px] text-bad" />Letters, numbers and dashes, at least 3 long.</template>
              <template v-else-if="!subdomain.name"><Ico name="info" class="text-[14px]" />Pick a name to get one.</template>
              <template v-else-if="net.subState === 'failed'"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 break-words">It does not work yet. {{ net.subNote }}</span></template>
              <template v-else-if="net.subState === 'waiting'"><Ico name="clock" class="text-[14px] text-warn" />Being set up. It works in a few minutes.</template>
              <template v-else><Ico name="check" class="text-[14px] text-good" /><span>Points at port <span class="num font-mono">{{ primary.port }}</span></span></template>
            </div>
            <div v-if="check === 'idle' && net.subRecords.length" class="mt-3 grid grid-cols-[56px_minmax(0,1fr)] gap-y-1 font-mono text-[12px] text-ink-2">
              <template v-for="r in net.subRecords" :key="r.type + r.name"><span>{{ r.type }}</span><span class="truncate text-ink">{{ r.name }} → {{ r.value }}</span></template>
            </div>
          </div>
        </Panel>

        <Panel flush>
          <template #head>
            <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Custom domains</h2>
            <span class="num text-[12.5px] text-ink-2">{{ customDomains.length }} of {{ domainCap }}</span>
          </template>
          <div v-if="customDomains.length" class="divide-y divide-line border-b border-line">
            <div v-for="d in customDomains" :key="d.id">
              <div class="flex items-center gap-3 px-4 py-3">
                <button class="flex min-w-0 flex-1 items-center gap-3 text-left" :aria-expanded="openDomain === d.id" @click="openDomain = openDomain === d.id ? null : d.id">
                  <Ico :name="d.type === 'web' ? 'network' : 'gamepad'" class="shrink-0 text-[15px] text-ink-2" />
                  <span class="min-w-0 flex-1">
                    <span class="block truncate font-mono text-[12.5px] font-medium">{{ d.domain }}</span>
                    <span class="flex items-center gap-1.5 text-[12.5px] text-ink-2">
                      <span v-if="d.status === 'checking'" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
                      <Ico v-else :name="d.status === 'active' ? 'check' : d.status === 'failed' ? 'warning' : 'clock'" class="text-[13px]" :class="d.status === 'active' ? 'text-good' : d.status === 'failed' ? 'text-bad' : 'text-warn'" />
                      {{ statusText[d.status] }} · {{ d.type === 'web' ? 'Website' : 'Game address' }} · port {{ d.port }}
                    </span>
                  </span>
                  <Ico name="down" class="shrink-0 text-[14px] text-ink-2 transition-transform duration-200" :class="openDomain === d.id && 'rotate-180'" />
                </button>
                <button v-if="d.status !== 'active'" class="btn btn-quiet h-8" :disabled="d.status === 'checking'" @click="verify(d)">Verify</button>
                <button class="icon-btn" title="Remove" :disabled="!can('network.domains')" @click="removingDomain = d"><Ico name="trash" class="text-[15px]" /></button>
              </div>
              <div v-if="openDomain === d.id" class="border-t border-line px-4 py-3">
                <p class="mb-2.5 text-[12.5px] leading-[18px] text-ink-2">Add these at your DNS host, then press Verify. {{ d.type === 'web' ? `Websites still need the port, so it opens as http://${d.domain}:${d.port}.` : '' }}</p>
                <div v-if="d.error" class="mb-2.5 flex items-center gap-2 text-[12.5px] text-ink-2"><Ico name="warning" class="text-[14px] text-bad" />{{ d.error }}</div>
                <div class="overflow-x-auto">
                  <div class="grid min-w-[440px] grid-cols-[52px_minmax(0,1fr)_minmax(0,1.4fr)_28px] items-center gap-x-3 font-mono text-[12px]">
                    <span class="py-1 text-ink-2">Type</span><span class="py-1 text-ink-2">Name</span><span class="py-1 text-ink-2">Value</span><span />
                    <template v-for="r in recordsOf(d)" :key="r.type + r.name">
                      <span class="py-1">{{ r.type }}</span>
                      <span class="truncate py-1">{{ r.name }}</span>
                      <span class="truncate py-1">{{ r.value }}<span v-if="r.optional" class="font-sans text-ink-2"> · optional</span></span>
                      <Copy :text="r.value" title="Copy the value" />
                    </template>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="flex flex-wrap items-end gap-2 p-4">
            <label class="block min-w-[200px] flex-1">
              <span class="mb-1.5 block text-[12.5px] text-ink-2">Domain</span>
              <input v-model="domainInput" class="field w-full font-mono" placeholder="play.example.com" spellcheck="false" :disabled="customDomains.length >= domainCap || !can('network.domains')" @keydown.enter="addDomain" />
            </label>
            <Select v-model="domainPort" :options="portOptions" mono class="w-[110px]" />
            <button class="btn btn-quiet" :disabled="!domainOk || customDomains.length >= domainCap || busy" @click="addDomain"><Ico name="plus" class="text-[14px]" />Add</button>
            <p v-if="domainHint" class="w-full text-[12.5px] text-bad">{{ domainHint }}</p>
          </div>
        </Panel>
      </div>

      <Panel v-if="hasJoin" title="How players connect" flush class="h-max @[1000px]:sticky @[1000px]:top-[76px]">
        <template #actions>
          <Seg
            v-model="via"
            :options="[
              { id: 'sub', label: 'Subdomain' },
              { id: 'domain', label: 'Domain' },
              { id: 'ip', label: 'IP' },
            ]"
          />
        </template>
        <div class="divide-y divide-line">
          <div class="p-4">
            <div v-if="isMc" class="rounded-[var(--r-inner)] bg-[#101010] p-2">
              <div class="flex gap-2.5 p-1.5">
                <McServerIcon class="size-11" />
                <div class="min-w-0 flex-1 font-mono text-[11.5px] leading-[15px]">
                  <div class="flex items-center gap-2">
                    <span class="truncate text-white">{{ srv.name }}</span>
                    <span class="num ml-auto text-[#a8a8a8]">{{ health.players ?? '?' }}/{{ limits.slots || '?' }}</span>
                    <span class="flex h-2.5 items-end gap-px">
                      <i v-for="b in 5" :key="b" class="w-[2px] bg-[#55ff55]" :style="{ height: `${b * 20}%` }" />
                    </span>
                  </div>
                  <div class="truncate text-[#aaaaaa]">A Minecraft server on Imperium</div>
                  <div class="truncate text-[#55ffff]">{{ srv.version }}</div>
                </div>
              </div>
            </div>
            <div v-else class="flex items-center gap-3">
              <ServerIcon :game="srv.game" :loader="srv.loader" :size="36" />
              <span class="min-w-0">
                <span class="block truncate text-[13px] font-medium">{{ srv.name }}</span>
                <span class="num block truncate text-[12.5px] text-ink-2">{{ playersText(limits.slots) || 'Not running' }} · {{ game?.proto ?? 'TCP' }}</span>
              </span>
            </div>
            <div class="mt-3.5 text-[12px] text-ink-2">Server address</div>
            <div class="mt-1 flex items-center gap-2">
              <span class="min-w-0 flex-1 truncate font-mono text-[13px] font-medium">{{ address }}</span>
              <Copy :text="address" label />
            </div>
            <div class="mt-1 text-[12px] leading-[17px] text-ink-2">{{ viaHint }}</div>
          </div>
          <ol class="space-y-2 px-4 py-3.5 text-[12.5px] text-ink-2">
            <li v-for="(s, i) in joinSteps" :key="i" class="flex gap-3">
              <span class="num w-3 shrink-0 font-mono">{{ i + 1 }}</span>{{ s }}
            </li>
          </ol>
        </div>
      </Panel>
    </div>

    <Modal v-if="adding" title="Add a port" body="Use it for a web map, voice chat or anything else that needs its own port." @close="adding = false">
      <div class="space-y-3.5">
        <div class="flex items-center justify-between gap-3">
          <span class="text-[12.5px] text-ink-2">Port</span>
          <Seg v-model="addHow" :options="[{ id: 'auto', label: 'Next free' }, { id: 'pick', label: 'Pick my own' }]" />
        </div>
        <div v-if="addHow === 'auto'" class="flex items-center gap-2 text-[13px]">
          <Ico name="check" class="text-[14px] text-good" />You get the next free port on this node
        </div>
        <div v-else>
          <input v-model.number="addPort" type="number" :min="minPort" max="65535" class="field num w-full font-mono" placeholder="25580" />
          <p v-if="pickError.trim()" class="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-ink-2"><Ico name="warning" class="text-[13px] text-bad" />{{ pickError }}</p>
        </div>
        <label class="block">
          <span class="mb-1.5 block text-[12.5px] text-ink-2">Note</span>
          <input v-model="addNote" class="field w-full" placeholder="Dynmap" />
        </label>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="adding = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!!pickError || busy" @click="add">Add port</button>
      </template>
    </Modal>

    <Modal v-if="removing" :title="`Remove port ${removing.port}?`" :body="`${removing.note ? `It is noted as ${removing.note}. ` : ''}Anything using it stops working, and another server may get it.`" @close="removing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="remove(removing)"><Ico name="trash" class="text-[14px]" />Remove</button>
      </template>
    </Modal>

    <Modal v-if="releasing" :title="`Remove the ${releasing.name} port?`" :body="`Port ${releasing.port} goes back to the node and ${releasing.variable} is cleared. Anything using it stops working.`" @close="releasing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="releasing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="release">Remove</button>
      </template>
    </Modal>

    <Modal v-if="removingDomain" :title="`Remove ${removingDomain.domain}?`" :body="removingDomain.type === 'web' ? 'The DNS records stay until you delete them.' : 'Players using this address can no longer join with it.'" @close="removingDomain = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removingDomain = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="removeDomain"><Ico name="trash" class="text-[14px]" />Remove</button>
      </template>
    </Modal>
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
