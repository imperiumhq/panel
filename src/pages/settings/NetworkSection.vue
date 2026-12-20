<script setup lang="ts">
import McServerIcon from '../../components/ui/McServerIcon.vue'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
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
import { limits, power, state } from '../../lib/mock'
import { current } from '../../lib/app/data'
import { gameOf } from '../../lib/app/games'
import { allocLimit, copy, freePorts, subdomain, takenNames, type Allocation } from '../../lib/server'
import { domainsFor, dedicated, domainLimit, extrasFor, minPort, portsFor, recordsFor, type CustomDomain, type ExtraPort } from '../../lib/crossgame'
import { toast } from '../../lib/toast'
import { can, errorText, fail, fieldOf, live, settingsApi, type Network } from '../../lib/api/settings'
import type { CustomDomain as ApiDomain, DnsRecord } from '../../lib/api/contract'

const srv = computed(() => current())
const ready = ref(!live)
const loadError = ref('')
const net = reactive({ limit: 0, domainLimit, zones: [] as string[], records: {} as Record<number, DnsRecord[]>, subRecords: [] as DnsRecord[] })
const busy = ref(false)
const game = computed(() => gameOf(srv.value.game))
const isMc = computed(() => srv.value.game === 'minecraft')
const srvRecord = computed(() => !!game.value?.srv)
const allocations = computed(() => portsFor(srv.value))
const extras = computed(() => extrasFor(srv.value))
const customDomains = computed(() => domainsFor(srv.value))
const primary = computed(() => allocations.value.find((a) => a.primary) ?? allocations.value[0])
const nextId = () => Math.max(0, ...allocations.value.map((a) => a.id)) + 1
const used = computed(() => allocations.value.map((a) => a.port))
const dediUsed = computed(() => allocations.value.filter((a) => a.ip === dedicated.ip).length)
const portCap = computed(() => (live ? net.limit + 1 : allocLimit))
const domainCap = computed(() => (live ? net.domainLimit : domainLimit))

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
  name.value = subdomain.name
  if (!n.subdomain && via.value === 'sub') via.value = 'ip'
}

async function reload() {
  try {
    adopt(await settingsApi.network())
    loadError.value = ''
  } catch (e) {
    loadError.value = errorText(e)
  } finally {
    ready.value = true
  }
}

onMounted(() => live && reload())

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

const recordsOf = (d: CustomDomain) => (live ? (net.records[d.id] ?? []) : recordsFor(d, srv.value.game))

function saveNote(a: Allocation) {
  if (!live) return
  settingsApi.editPort(String(a.id), { note: a.note.trim() }).catch((e) => fail(e, 'Could not save the note'))
}

const adding = ref(false)
const addIp = ref<'shared' | 'dedicated'>('shared')
const addHow = ref<'auto' | 'pick'>('auto')
const addPort = ref<number | ''>('')
const addNote = ref('')
const pool = computed(() => [...freePorts, ...freePorts.map((p) => p + 1000)].filter((p) => !used.value.includes(p)))
const pickError = computed(() => {
  if (addHow.value === 'auto') return ''
  const p = Number(addPort.value)
  if (!addPort.value) return ' '
  if (!Number.isInteger(p) || p < minPort || p > 65535) return `Pick a number from ${minPort} to 65535.`
  if (used.value.includes(p)) return 'This server already has that port.'
  if (live) return ''
  if (addIp.value === 'shared' && [25565, 25566, 25567, 28015, 30120].includes(p) && p !== primary.value.port) return 'Another server on this node uses that one.'
  return ''
})

function openAdd() {
  if (allocations.value.length >= portCap.value) return
  addIp.value = 'shared'
  addHow.value = 'auto'
  addPort.value = ''
  addNote.value = ''
  adding.value = true
}

function add() {
  if (pickError.value) return
  if (live) {
    const note = addNote.value.trim()
    return void run('Could not add the port', () => settingsApi.addPort({ port: addHow.value === 'pick' ? Number(addPort.value) : undefined, note }), () => {
      adding.value = false
      toast({ title: 'Added a port', body: note ? undefined : 'Give it a note so you remember what it is for.' })
    })
  }
  const port = addHow.value === 'auto' ? pool.value[0] : Number(addPort.value)
  if (!port) return
  allocations.value.push({ id: nextId(), ip: addIp.value === 'dedicated' ? dedicated.ip : primary.value.ip, port, note: addNote.value.trim() })
  adding.value = false
  toast({ title: `Added port ${port}`, body: addNote.value.trim() ? undefined : 'Give it a note so you remember what it is for.' })
}

function makePrimary(a: Allocation) {
  if (live) return void run('Could not change the game port', () => settingsApi.editPort(String(a.id), { primary: true }), () => toast({ title: `${a.port} is now the game port`, body: 'Restart to start using it.', action: { label: 'Restart', run: () => power('restart') } }))
  allocations.value.forEach((x) => (x.primary = x === a))
  toast({ title: `${a.port} is now the game port`, body: 'Restart to start using it.', action: { label: 'Restart', run: () => power('restart') } })
}

function remove(a: Allocation) {
  if (live) return void run(`Could not remove port ${a.port}`, () => settingsApi.removePort(String(a.id)), () => toast({ title: `Removed port ${a.port}`, tone: 'info' }))
  const list = allocations.value
  const i = list.indexOf(a)
  list.splice(i, 1)
  toast({ title: `Removed port ${a.port}`, tone: 'info', action: { label: 'Undo', run: () => list.splice(i, 0, a) } })
}

function items(a: Allocation): MenuItem[] {
  return [
    { label: 'Copy address', icon: 'copy', run: () => copy(`${a.ip}:${a.port}`, 'Address copied') },
    ...(a.primary || !can('network.ports') ? [] : [{ label: 'Make game port', icon: 'star' as const, run: () => makePrimary(a) }, { sep: true, label: '' }, { label: 'Remove', icon: 'trash' as const, danger: true, run: () => remove(a) }]),
  ]
}

const claiming = ref<string | null>(null)
const releasing = ref<ExtraPort | null>(null)
let claimTimer: ReturnType<typeof setTimeout> | undefined

function claim(e: ExtraPort) {
  if (claiming.value) return
  if (allocations.value.length >= portCap.value) return void toast({ title: 'No ports left', body: `Your plan has ${portCap.value}. Remove one first.`, tone: 'bad' })
  claiming.value = e.name
  if (live) {
    run(`Could not get a port for ${e.name}`, () => settingsApi.addPort({ note: e.name, variable: e.variable }), () =>
      toast({ title: `${e.name} is on port ${e.port}`, body: `We set ${e.variable} for you. Restart to use it.`, action: { label: 'Restart', run: () => power('restart') } }),
    ).finally(() => (claiming.value = null))
    return
  }
  claimTimer = setTimeout(() => {
    const port = pool.value[0]
    e.port = port
    allocations.value.push({ id: nextId(), ip: primary.value.ip, port, note: e.name })
    claiming.value = null
    toast({ title: `${e.name} is on port ${port}`, body: `We set ${e.variable} for you. Restart to use it.`, action: { label: 'Restart', run: () => power('restart') } })
  }, 700)
}

function release() {
  const e = releasing.value
  if (!e) return
  if (live) {
    const a = allocations.value.find((x) => x.port === e.port && !x.primary)
    releasing.value = null
    if (a) run(`Could not remove the ${e.name} port`, () => settingsApi.removePort(String(a.id)), () => toast({ title: `Removed the ${e.name} port`, tone: 'info' }))
    return
  }
  const list = allocations.value
  const i = list.findIndex((a) => a.port === e.port && !a.primary)
  if (i >= 0) list.splice(i, 1)
  toast({ title: `Removed the ${e.name} port`, tone: 'info' })
  e.port = null
  releasing.value = null
}

const name = ref(subdomain.name)
const check = ref<'idle' | 'checking' | 'free' | 'taken' | 'bad'>('idle')
let timer: ReturnType<typeof setTimeout> | undefined

watch(name, (raw) => {
  clearTimeout(timer)
  const n = raw.trim().toLowerCase()
  if (n === subdomain.name) return void (check.value = 'idle')
  if (!/^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/.test(n)) return void (check.value = n ? 'bad' : 'idle')
  if (live) return void (check.value = 'free')
  check.value = 'checking'
  timer = setTimeout(() => (check.value = takenNames.includes(n) ? 'taken' : 'free'), 650)
})

const subError = ref('')
watch(name, () => (subError.value = ''))

function claimLive() {
  const n = name.value.trim().toLowerCase()
  run('Could not save the subdomain', () => settingsApi.subdomain(n, subdomain.zone || undefined), () => {
    check.value = 'idle'
    toast({ title: 'Subdomain saved', body: `${subdomain.name}.${subdomain.zone} works in about a minute.` })
  }).then((ok) => {
    if (!ok) check.value = 'taken'
  })
}

function setSub(on: boolean) {
  if (!live) return void (subdomain.on = on)
  if (on) return void (subdomain.on = true)
  if (!subdomain.name) return void (subdomain.on = false)
  run('Could not remove the subdomain', () => settingsApi.subdomain(null), () => toast({ title: 'Subdomain removed', tone: 'info' }))
}

const suggestion = computed(() => `${name.value.trim().toLowerCase()}-${srv.value.name.split(' ')[0].toLowerCase()}`)

function claimSub() {
  if (check.value !== 'free') return
  if (live) return claimLive()
  const old = subdomain.name
  subdomain.name = name.value.trim().toLowerCase()
  check.value = 'idle'
  toast({ title: 'Subdomain saved', body: `${subdomain.name}.${subdomain.zone} works in about a minute.`, action: { label: 'Undo', run: () => ((subdomain.name = old), (name.value = old)) } })
}

const domainInput = ref('')
const domainType = ref<'game' | 'web'>('game')
const domainPort = ref<number>(0)
const portOptions = computed(() => allocations.value.map((a) => ({ value: a.port, label: String(a.port), hint: a.note || (a.primary ? 'Game port' : 'Extra') })))
watch(allocations, (l) => (domainPort.value = l.find((a) => a.primary)?.port ?? l[0]?.port ?? 0), { immediate: true })
const ours = (d: string) => (live ? net.zones.some((z) => d === z || d.endsWith(`.${z}`)) : d.includes('imperiumhq.gg'))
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
  if (live) {
    if (busy.value) return
    busy.value = true
    try {
      const made = await settingsApi.addDomain({ domain: d, kind: domainType.value, port: domainPort.value })
      customDomains.value.push(toDomain(made))
      openDomain.value = Number(made.id)
      domainInput.value = ''
    } catch (e) {
      if (fieldOf(e)) domainErr.value = errorText(e)
      else fail(e, `Could not add ${d}`)
    } finally {
      busy.value = false
    }
    return
  }
  const item: CustomDomain = { id: Date.now(), domain: d, type: domainType.value, port: domainPort.value, status: 'pending' }
  customDomains.value.push(item)
  openDomain.value = item.id
  domainInput.value = ''
}

async function verify(d: CustomDomain) {
  if (d.status === 'checking') return
  d.status = 'checking'
  d.error = undefined
  if (live) {
    try {
      const r = toDomain(await settingsApi.verifyDomain(String(d.id)))
      Object.assign(d, r)
      if (r.status === 'active') toast({ title: `${d.domain} is live`, body: d.type === 'web' ? 'It points at this server now.' : 'Players can join with it now.' })
    } catch (e) {
      d.status = 'failed'
      d.error = errorText(e)
    }
    return
  }
  setTimeout(() => {
    if (d.domain.startsWith('test') || Math.random() < 0.25) {
      d.status = 'failed'
      d.error = 'We could not find the TXT record yet. DNS can take up to an hour.'
      return
    }
    d.status = 'active'
    toast({ title: `${d.domain} is live`, body: d.type === 'web' ? 'We added a free certificate, so it works over https.' : 'Players can join with it now.' })
  }, 1400)
}

function removeDomain() {
  const d = removingDomain.value
  if (!d) return
  if (live) {
    removingDomain.value = null
    return void run(`Could not remove ${d.domain}`, () => settingsApi.removeDomain(String(d.id)), () => toast({ title: `Removed ${d.domain}`, body: 'You can delete its records at your DNS host.', tone: 'info' }))
  }
  customDomains.value.splice(customDomains.value.indexOf(d), 1)
  removingDomain.value = null
  toast({ title: `Removed ${d.domain}`, body: 'You can delete its records at your DNS host.', tone: 'info' })
}

onBeforeUnmount(() => (clearTimeout(timer), clearTimeout(claimTimer)))

const statusText = { pending: 'Waiting for DNS', checking: 'Checking…', active: 'Live', failed: 'Not found yet' }

const via = ref<'sub' | 'domain' | 'ip'>('sub')
const withPort = (host: string) => (srvRecord.value || (isMc.value && primary.value.port === 25565) ? host : `${host}:${primary.value.port}`)
const firstDomain = computed(() => customDomains.value.find((d) => d.type === 'game')?.domain ?? 'play.yourdomain.com')
const address = computed(() => (via.value === 'sub' && (!live || subdomain.name) ? withPort(`${subdomain.name}.${subdomain.zone}`) : via.value === 'domain' ? withPort(firstDomain.value) : isMc.value && primary.value.port === 25565 ? primary.value.ip : `${primary.value.ip}:${primary.value.port}`))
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
  <Loaded id="set-network" :until="ready">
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
    <p v-if="loadError" class="mb-4 flex items-center gap-2 text-[12.5px] text-ink-2"><Ico name="warning" class="text-[14px] text-bad" />{{ loadError }}</p>
    <div v-if="primary" class="grid grid-cols-1 gap-4" :class="hasJoin && '@[1000px]:grid-cols-[minmax(0,1fr)_380px]'">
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
                <Ico v-if="a.primary" name="star" class="text-[13px] text-accent" />{{ a.primary ? 'Game port' : a.ip === dedicated.ip ? 'Dedicated' : 'Extra' }}
              </span>
              <span class="flex justify-end"><Menu :items="items(a)" /></span>
            </div>
          </TransitionGroup>
          <div v-if="!live" class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-3 text-[12.5px] text-ink-2">
            <span class="flex items-center gap-2"><Ico name="lock" class="text-[14px]" />Dedicated IP</span>
            <button class="copyable rounded-[6px] font-mono text-[12px] text-ink" title="Click to copy" @click="copy(dedicated.ip, 'IP copied')">{{ dedicated.ip }}</button>
            <span class="truncate font-mono text-[12px]">{{ dedicated.alias }}</span>
            <span class="num ml-auto">{{ dediUsed }} of {{ dedicated.limit }} ports used</span>
          </div>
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
                <button class="icon-btn" title="Remove this port" @click="releasing = e"><Ico name="close" class="text-[15px]" /></button>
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
          <div v-if="live && !net.zones.length" class="flex items-center gap-2 p-4 text-[12.5px] text-ink-2"><Ico name="info" class="text-[14px]" />Free subdomains are not set up on this panel yet. An admin can add a zone.</div>
          <div v-else class="p-4 transition-opacity" :class="!subdomain.on && 'pointer-events-none opacity-50'">
            <form class="flex gap-2" @submit.prevent="claimSub">
              <label class="field field-wrap min-w-0 flex-1 !gap-0 !pr-0" :class="(check === 'taken' || check === 'bad') && '!shadow-[0_0_0_1px_var(--color-bad)]'">
                <input v-model="name" spellcheck="false" maxlength="32" class="font-mono text-[12.5px] text-ink" />
                <span class="flex h-5 items-center truncate border-l border-edge px-2.5 font-mono text-[12px] text-ink-2">.{{ subdomain.zone }}</span>
              </label>
              <button class="btn btn-primary h-8" :disabled="check !== 'free' || busy">Save</button>
            </form>
            <div class="mt-2.5 flex min-h-5 items-center gap-2 text-[12.5px] text-ink-2">
              <template v-if="check === 'checking'"><span class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />Checking…</template>
              <template v-else-if="check === 'free'"><Ico name="check" class="text-[14px] text-good" /><span><span class="font-mono text-ink">{{ name }}</span> is free</span></template>
              <template v-else-if="check === 'taken'">
                <Ico name="close" class="text-[14px] text-bad" />
                <span>Someone has that one. Try <button type="button" class="font-mono text-accent hover:underline" @click="name = suggestion">{{ suggestion }}</button></span>
              </template>
              <template v-else-if="check === 'bad'"><Ico name="warning" class="text-[14px] text-bad" />Letters, numbers and dashes, at least 3 long.</template>
              <template v-else-if="live && !subdomain.name"><Ico name="info" class="text-[14px]" />Pick a name to get one.</template>
              <template v-else><Ico name="check" class="text-[14px] text-good" /><span>Live and pointing at port <span class="num font-mono">{{ primary.port }}</span></span></template>
            </div>
            <div v-if="live && check === 'idle' && net.subRecords.length" class="mt-3 grid grid-cols-[56px_minmax(0,1fr)] gap-y-1 font-mono text-[12px] text-ink-2">
              <template v-for="r in net.subRecords" :key="r.type + r.name"><span>{{ r.type }}</span><span class="truncate text-ink">{{ r.name }} → {{ r.value }}</span></template>
            </div>
            <div v-else-if="!live && srvRecord && check === 'idle'" class="mt-3 grid grid-cols-[56px_minmax(0,1fr)] gap-y-1 font-mono text-[12px] text-ink-2">
              <span>A</span><span class="truncate text-ink">{{ subdomain.name }}.{{ subdomain.zone }} → {{ primary.ip }}</span>
              <span>SRV</span><span class="truncate text-ink">_minecraft._tcp.{{ subdomain.name }} → {{ primary.port }}</span>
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
                <p class="mb-2.5 text-[12.5px] leading-[18px] text-ink-2">Add these at your DNS host, then press Verify. {{ d.type === 'web' ? 'We get a certificate for you once it checks out.' : '' }}</p>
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
            <Seg v-model="domainType" :options="[{ id: 'game', label: 'Game address' }, { id: 'web', label: 'Website' }]" class="mb-0.5" />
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
                    <span class="num ml-auto text-[#a8a8a8]">{{ state.online.length }}/{{ limits.slots }}</span>
                    <span class="flex h-2.5 items-end gap-px" title="24 ms">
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
                <span class="num block truncate text-[12.5px] text-ink-2">{{ srv.players }} of {{ srv.slots }} online · {{ game?.proto ?? 'TCP' }}</span>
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
        <div v-if="!live" class="flex items-center justify-between gap-3">
          <span class="text-[12.5px] text-ink-2">IP address</span>
          <Seg v-model="addIp" :options="[{ id: 'shared', label: primary.ip }, { id: 'dedicated', label: dedicated.ip }]" />
        </div>
        <div class="flex items-center justify-between gap-3">
          <span class="text-[12.5px] text-ink-2">Port</span>
          <Seg v-model="addHow" :options="[{ id: 'auto', label: 'Next free' }, { id: 'pick', label: 'Pick my own' }]" />
        </div>
        <div v-if="addHow === 'auto'" class="flex items-center gap-2 text-[13px]">
          <Ico name="check" class="text-[14px] text-good" /><template v-if="live">You get the next free port on this node</template><template v-else>You get <span class="num font-mono">{{ pool[0] }}</span></template>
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

    <Modal v-if="releasing" :title="`Remove the ${releasing.name} port?`" :body="`Port ${releasing.port} goes back to the node and ${releasing.variable} is cleared. Anything using it stops working.`" @close="releasing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="releasing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="release">Remove</button>
      </template>
    </Modal>

    <Modal v-if="removingDomain" :title="`Remove ${removingDomain.domain}?`" :body="removingDomain.type === 'web' ? 'The site and its certificate are removed. The DNS records stay until you delete them.' : 'Players using this address can no longer join with it.'" @close="removingDomain = null">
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
