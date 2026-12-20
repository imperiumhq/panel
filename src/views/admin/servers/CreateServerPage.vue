<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { gameOf, gameLabel } from '../../../lib/app/games'
import { take } from '../../../lib/admin/nav'
import { message } from '../../../lib/api/client'
import { user as me } from '../../../lib/api/session'
import { adminApi, createServer, errorFor, fieldErrors, loadServers, type ApiAllocation, type ApiNode, type ApiTemplate, type ApiUser } from '../../../lib/api/admin'

const state = reactive({ loading: true, error: '', saving: false, tried: false })
const nodeList = ref<ApiNode[]>([])
const templateList = ref<ApiTemplate[]>([])
const allocs = ref<ApiAllocation[]>([])
const allocsLoading = ref(false)

const f = reactive({
  name: '',
  description: '',
  owner: null as ApiUser | null,
  start: true,
  node: '',
  allocation: '',
  extra: [] as string[],
  memory: 4096,
  swap: 0,
  disk: 10240,
  cpu: 200,
  threads: '',
  ioWeight: 500,
  oomKiller: false,
  databases: 0,
  backups: 1,
  ports: 0,
  game: '',
  template: '',
  image: '',
  startup: '',
  vars: {} as Record<string, string>,
})

const preset = { node: take('node'), owner: take('owner') }

const room = (total: number, over: number, used: number) => (over === -1 ? null : Math.round(total * (1 + over / 100) - used))
const mb = (n: number | null) => (n === null ? 'Unlimited' : `${n.toLocaleString()} MB`)
const freePorts = (n: ApiNode) => n.allocations.total - n.allocations.used

const nodeOptions = computed(() =>
  nodeList.value.map((n) => ({
    value: n.id,
    label: n.maintenance ? `${n.name} (maintenance)` : n.name,
    hint: `${mb(room(n.memoryMiB, n.memoryOver, n.used.memoryMiB))} memory, ${mb(room(n.diskMiB, n.diskOver, n.used.diskMiB))} disk, ${freePorts(n)} ports free`,
  })),
)
const node = computed(() => nodeList.value.find((n) => n.id === f.node))
const addr = (a: ApiAllocation) => `${a.alias || a.ip}:${a.port}`
const freeAllocs = computed(() => allocs.value.filter((a) => !a.server))
const primaryOptions = computed(() => freeAllocs.value.filter((a) => !f.extra.includes(a.id)).map((a) => ({ value: a.id, label: addr(a), hint: a.note || undefined })))
const extraOptions = computed(() => freeAllocs.value.filter((a) => a.id !== f.allocation && !f.extra.includes(a.id)).map((a) => ({ value: a.id, label: addr(a), hint: a.note || undefined })))
const extraPick = ref('')
watch(extraPick, (v) => {
  if (!v) return
  f.extra.push(v)
  extraPick.value = ''
})
const allocOf = (id: string) => allocs.value.find((a) => a.id === id)

let nodeSeq = 0
watch(
  () => f.node,
  async (id) => {
    f.allocation = ''
    f.extra = []
    allocs.value = []
    if (!id) return
    const seq = ++nodeSeq
    allocsLoading.value = true
    try {
      const d = await adminApi.node(id)
      if (seq !== nodeSeq) return
      allocs.value = d.allocationList
      f.allocation = freeAllocs.value[0]?.id ?? ''
    } catch (e) {
      if (seq === nodeSeq) fieldErrors.allocation = message(e)
    } finally {
      if (seq === nodeSeq) allocsLoading.value = false
    }
  },
)

const gameName = (id: string) => {
  const g = gameOf(id)
  return g ? gameLabel(g) : id.charAt(0).toUpperCase() + id.slice(1)
}
const gameOptions = computed(() => [...new Set(templateList.value.map((t) => t.game))].map((g) => ({ value: g, label: gameName(g) })).sort((a, b) => a.label.localeCompare(b.label)))
const templateOptions = computed(() => templateList.value.filter((t) => t.game === f.game).map((t) => ({ value: t.id, label: t.name, hint: t.description || undefined })))
const template = computed(() => templateList.value.find((t) => t.id === f.template))
const imageOptions = computed(() => (template.value?.images ?? []).map((i) => ({ value: i.image, label: i.label || i.image, hint: i.label ? i.image : undefined })))

watch(
  () => f.game,
  () => {
    if (!templateOptions.value.some((o) => o.value === f.template)) f.template = templateOptions.value[0]?.value ?? ''
  },
)
watch(
  () => f.template,
  () => {
    const t = template.value
    f.image = t?.images[0]?.image ?? ''
    f.startup = t?.startup ?? ''
    f.vars = Object.fromEntries((t?.variables ?? []).map((v) => [v.env, v.defaultValue]))
  },
)

const owners = ref<ApiUser[]>([])
const ownerQuery = ref('')
const ownerOpen = ref(false)
const ownerActive = ref(0)
const ownerBox = ref<HTMLElement>()
const ownerInput = ref<HTMLInputElement>()
const ownerSearching = ref(false)
let ownerTimer: ReturnType<typeof setTimeout> | undefined
let ownerSeq = 0

async function searchOwners(q: string) {
  const seq = ++ownerSeq
  ownerSearching.value = true
  try {
    const page = await adminApi.users({ q: q.trim() || undefined, limit: 20 })
    if (seq !== ownerSeq) return
    const mine = me.value
    const list = page.items
    owners.value = !q.trim() && mine && !list.some((u) => u.id === mine.id) ? [{ id: mine.id, username: mine.username, email: mine.email, name: mine.name } as ApiUser, ...list] : list
    ownerActive.value = 0
  } catch {
    if (seq === ownerSeq) owners.value = []
  } finally {
    if (seq === ownerSeq) ownerSearching.value = false
  }
}
watch(ownerQuery, (q) => {
  clearTimeout(ownerTimer)
  if (!ownerOpen.value) return
  ownerTimer = setTimeout(() => searchOwners(q), 180)
})
function openOwners() {
  if (ownerOpen.value) return
  ownerOpen.value = true
  searchOwners(ownerQuery.value)
}
function pickOwner(u: ApiUser) {
  ownerOpen.value = false
  ownerSeq++
  ownerSearching.value = false
  f.owner = u
  ownerQuery.value = ''
  delete fieldErrors.owner
}
function clearOwner() {
  f.owner = null
  setTimeout(() => ownerInput.value?.focus())
}
function ownerKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!ownerOpen.value) return openOwners()
    ownerActive.value = Math.max(0, Math.min(owners.value.length - 1, ownerActive.value + (e.key === 'ArrowDown' ? 1 : -1)))
  } else if (e.key === 'Enter') {
    e.preventDefault()
    const u = owners.value[ownerActive.value]
    if (ownerOpen.value && u) pickOwner(u)
  } else if (e.key === 'Escape') ownerOpen.value = false
}
function outside(e: MouseEvent) {
  if (ownerBox.value && !ownerBox.value.contains(e.target as Node)) ownerOpen.value = false
}
const isMe = (u: ApiUser) => u.id === me.value?.id
const who = (u: ApiUser) => (u.name && u.name !== u.username ? `${u.name} (${u.username})` : u.username)

const local = computed(() => {
  const out: Record<string, string> = {}
  if (!f.name.trim()) out.name = 'Give the server a name.'
  if (!f.owner) out.owner = 'Pick who owns this server.'
  if (!f.node) out.node = 'Pick a node.'
  else if (!f.allocation) out.allocation = allocsLoading.value ? 'Loading ports.' : 'This node has no free ports. Add some on the node page.'
  if (!f.template) out.template = 'Pick a template.'
  if (f.threads.trim() && !/^\d+(-\d+)?(,\d+(-\d+)?)*$/.test(f.threads.trim())) out.threads = 'Use a list like 0-3 or 0,2,4.'
  if (f.ioWeight < 10 || f.ioWeight > 1000) out.ioWeight = 'Pick a number from 10 to 1000.'
  if (f.swap < -1) out.swap = 'Use -1 for unlimited or 0 and up.'
  for (const [k, v] of Object.entries({ memory: f.memory, disk: f.disk, cpu: f.cpu, databases: f.databases, backups: f.backups, ports: f.ports })) if (!Number.isInteger(v) || v < 0) out[k] = 'Use a whole number, 0 or more.'
  return out
})
const err = (k: string) => (state.tried ? local.value[k] : '') || errorFor(k)

async function submit() {
  if (state.saving) return
  state.tried = true
  if (Object.keys(local.value).length) {
    requestAnimationFrame(() => document.querySelector('[data-error]')?.scrollIntoView({ block: 'center' }))
    return
  }
  state.saving = true
  const card = await createServer({
    name: f.name.trim(),
    description: f.description.trim(),
    owner: f.owner!.id,
    node: f.node,
    allocation: f.allocation,
    allocations: f.extra,
    template: f.template,
    image: f.image || undefined,
    startup: f.startup.trim() || undefined,
    variables: f.vars,
    memory: f.memory,
    swap: f.swap,
    disk: f.disk,
    cpu: f.cpu,
    threads: f.threads.trim() || null,
    ioWeight: f.ioWeight,
    oomKiller: f.oomKiller,
    databases: f.databases,
    backups: f.backups,
    ports: f.ports,
    start: f.start,
  })
  if (!card) {
    state.saving = false
    requestAnimationFrame(() => document.querySelector('[data-error]')?.scrollIntoView({ block: 'center' }))
    return
  }
  toast({ title: `${card.name} is installing`, body: f.start ? 'It starts on its own once the install is done.' : 'Start it once the install is done.' })
  await loadServers().catch(() => {})
  go(`admin/servers/${card.id}`)
}

onMounted(async () => {
  document.addEventListener('mousedown', outside)
  for (const k of Object.keys(fieldErrors)) delete fieldErrors[k]
  try {
    const [n, t] = await Promise.all([adminApi.nodes(), adminApi.templates()])
    nodeList.value = n
    templateList.value = t
    const usable = n.filter((x) => !x.maintenance && freePorts(x) > 0)
    f.node = (preset.node && n.some((x) => x.id === preset.node) ? preset.node : usable[0]?.id) ?? ''
    f.game = gameOptions.value.find((g) => g.value === 'minecraft')?.value ?? gameOptions.value[0]?.value ?? ''
    if (preset.owner) {
      const page = await adminApi.users({ q: preset.owner, limit: 5 }).catch(() => null)
      f.owner = page?.items.find((u) => u.id === preset.owner || u.username === preset.owner) ?? null
    }
  } catch (e) {
    state.error = message(e)
  } finally {
    state.loading = false
  }
})
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', outside)
  clearTimeout(ownerTimer)
})
</script>

<template>
  <div class="mx-auto max-w-[880px]">
    <PageHead title="Create a server" body="Fill it in top to bottom. Everything can be changed later from the server's admin page." :back="{ n: 'Servers', to: 'admin/servers' }" />

    <div v-if="state.loading" class="sheet flex items-center gap-2.5 px-5 py-4 text-[13px] text-ink-2"><Spin :size="14" />Loading nodes and templates</div>
    <div v-else-if="state.error" class="sheet flex items-start gap-2.5 px-5 py-4 text-[13px]"><Ico name="info" class="mt-px text-[15px] text-bad" /><span class="text-ink-2">{{ state.error }}</span></div>

    <form v-else class="grid grid-cols-[minmax(0,1fr)] gap-4" novalidate @submit.prevent="submit">
      <section class="sheet">
        <header class="px-5 pt-[18px]">
          <h2 class="text-[14.5px] font-semibold tracking-[-0.015em]">Details</h2>
        </header>
        <div class="grid gap-4 px-5 pb-5 pt-4 sm:grid-cols-2">
          <Field label="Name" :error="err('name')" :data-error="err('name') ? '' : undefined"><input v-model="f.name" class="field h-9" maxlength="64" autocomplete="off" /></Field>
          <Field label="Owner" :error="err('owner')" :data-error="err('owner') ? '' : undefined" hint="They can see and manage it like any server they own.">
            <div ref="ownerBox" class="relative">
              <div v-if="f.owner" class="field flex h-9 items-center gap-2 pr-1.5">
                <span class="min-w-0 flex-1 truncate">{{ who(f.owner) }}<span v-if="isMe(f.owner)" class="text-ink-2"> - you</span><span class="text-ink-2"> · {{ f.owner.email }}</span></span>
                <button type="button" class="icon-btn size-6 shrink-0" title="Pick someone else" @click="clearOwner"><Ico name="close" class="text-[13px]" /></button>
              </div>
              <label v-else class="field flex h-9 items-center gap-2">
                <Ico name="search" class="shrink-0 text-[13px] text-ink-3" />
                <input ref="ownerInput" v-model="ownerQuery" class="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3" placeholder="Search by name, username or email" autocomplete="off" role="combobox" :aria-expanded="ownerOpen" @focus="openOwners" @input="openOwners" @keydown="ownerKey" />
                <Spin v-if="ownerSearching && ownerOpen" :size="12" />
              </label>
              <div v-if="ownerOpen && !f.owner" class="menu absolute inset-x-0 top-[calc(100%+6px)] z-20 overflow-hidden text-[13px]">
                <div role="listbox" class="scroll-thin max-h-[264px] overflow-y-auto p-1">
                  <div v-if="!owners.length" class="px-2.5 py-3 text-center text-ink-2">{{ ownerSearching ? 'Searching' : 'Nobody matches' }}</div>
                  <button
                    v-for="(u, i) in owners"
                    :key="u.id"
                    type="button"
                    role="option"
                    :aria-selected="i === ownerActive"
                    class="flex min-h-9 w-full items-center gap-2.5 rounded-[7px] px-2 py-1 text-left"
                    :class="i === ownerActive && 'bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)]'"
                    @mousemove="ownerActive = i"
                    @click="pickOwner(u)"
                  >
                    <span class="min-w-0 flex-1">
                      <span class="block truncate">{{ who(u) }}<span v-if="isMe(u)" class="text-ink-2"> - you</span></span>
                      <span class="block truncate text-[11.5px] leading-[15px] text-ink-2">{{ u.email }}</span>
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </Field>
          <Field class="sm:col-span-2" label="Description" :error="err('description')">
            <textarea v-model="f.description" rows="2" maxlength="500" class="field h-auto w-full resize-none py-2 leading-[19px]" />
          </Field>
          <div class="flex items-center gap-3 sm:col-span-2">
            <Toggle v-model="f.start" aria-label="Start when created" />
            <span class="text-[13px]">Start it when the install finishes</span>
          </div>
        </div>
      </section>

      <section class="sheet">
        <header class="px-5 pt-[18px]">
          <h2 class="text-[14.5px] font-semibold tracking-[-0.015em]">Node and ports</h2>
        </header>
        <div class="grid gap-4 px-5 pb-5 pt-4 sm:grid-cols-2">
          <Field class="sm:col-span-2" label="Node" :error="err('node')" :data-error="err('node') ? '' : undefined">
            <Select v-model="f.node" class="h-9" :options="nodeOptions" placeholder="Pick a node" />
          </Field>
          <Field label="Main port" :error="err('allocation') || errorFor('port')" :data-error="err('allocation') ? '' : undefined" hint="Players connect here.">
            <div v-if="allocsLoading" class="field flex h-9 items-center gap-2 text-ink-2"><Spin :size="12" />Loading ports</div>
            <Select v-else v-model="f.allocation" class="h-9" mono :options="primaryOptions" :placeholder="f.node ? 'No free ports' : 'Pick a node first'" />
          </Field>
          <Field label="Extra ports" :error="errorFor('allocations')" hint="Optional. For query, RCON or voice ports.">
            <Select v-model="extraPick" class="h-9" mono :options="extraOptions" :placeholder="extraOptions.length ? 'Add a port' : 'No other free ports'" />
          </Field>
          <ul v-if="f.extra.length" class="divide-y divide-line rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)] sm:col-span-2">
            <li v-for="id in f.extra" :key="id" class="flex items-center gap-3 py-1.5 pl-3.5 pr-1.5">
              <span class="num min-w-0 flex-1 truncate font-mono text-[12.5px]">{{ allocOf(id) ? addr(allocOf(id)!) : id }}</span>
              <button type="button" class="icon-btn size-7" title="Remove" @click="f.extra = f.extra.filter((x) => x !== id)"><Ico name="close" class="text-[13px]" /></button>
            </li>
          </ul>
        </div>
      </section>

      <section class="sheet">
        <header class="px-5 pt-[18px]">
          <h2 class="text-[14.5px] font-semibold tracking-[-0.015em]">Resources</h2>
          <p class="mt-1 text-[12.5px] text-ink-2">0 means unlimited for memory, disk and CPU.</p>
        </header>
        <div class="grid grid-cols-2 gap-4 px-5 pb-5 pt-4 md:grid-cols-3">
          <Field label="Memory (MB)" :error="err('memory')" :data-error="err('memory') ? '' : undefined"><input v-model.number="f.memory" type="number" min="0" step="256" class="field num h-9" /></Field>
          <Field label="Swap (MB)" :error="err('swap')" hint="-1 unlimited, 0 off"><input v-model.number="f.swap" type="number" min="-1" step="256" class="field num h-9" /></Field>
          <Field label="Disk (MB)" :error="err('disk')"><input v-model.number="f.disk" type="number" min="0" step="1024" class="field num h-9" /></Field>
          <Field label="CPU (%)" :error="err('cpu')" hint="100 is one thread"><input v-model.number="f.cpu" type="number" min="0" step="50" class="field num h-9" /></Field>
          <Field label="CPU threads" :error="err('threads')" :data-error="err('threads') ? '' : undefined" hint="Optional, like 0-3 or 0,2"><input v-model="f.threads" class="field num h-9 font-mono text-[12.5px]" placeholder="Any" spellcheck="false" /></Field>
          <Field label="IO weight" :error="err('ioWeight')" hint="10 to 1000"><input v-model.number="f.ioWeight" type="number" min="10" max="1000" step="10" class="field num h-9" /></Field>
          <div class="col-span-2 flex items-center gap-3 md:col-span-3">
            <Toggle v-model="f.oomKiller" aria-label="Stop it when it runs out of memory" />
            <span class="text-[13px]">Stop it when it runs out of memory</span>
          </div>
        </div>
      </section>

      <section class="sheet">
        <header class="px-5 pt-[18px]">
          <h2 class="text-[14.5px] font-semibold tracking-[-0.015em]">Limits</h2>
          <p class="mt-1 text-[12.5px] text-ink-2">How many the owner can make on their own. 0 means none.</p>
        </header>
        <div class="grid grid-cols-2 gap-4 px-5 pb-5 pt-4 md:grid-cols-3">
          <Field label="Databases" :error="err('databases')"><input v-model.number="f.databases" type="number" min="0" class="field num h-9" /></Field>
          <Field label="Backups" :error="err('backups')"><input v-model.number="f.backups" type="number" min="0" class="field num h-9" /></Field>
          <Field label="Extra ports" :error="err('ports')"><input v-model.number="f.ports" type="number" min="0" class="field num h-9" /></Field>
        </div>
      </section>

      <section class="sheet">
        <header class="px-5 pt-[18px]">
          <h2 class="text-[14.5px] font-semibold tracking-[-0.015em]">Game and template</h2>
        </header>
        <div class="grid gap-4 px-5 pb-5 pt-4 sm:grid-cols-2">
          <Field label="Game"><Select v-model="f.game" class="h-9" :options="gameOptions" placeholder="No templates yet" /></Field>
          <Field label="Template" :error="err('template')" :data-error="err('template') ? '' : undefined"><Select v-model="f.template" class="h-9" :options="templateOptions" placeholder="Pick a template" /></Field>
          <Field class="sm:col-span-2" label="Docker image" :error="errorFor('image')" hint="The images this template offers.">
            <Select v-model="f.image" class="h-9" mono :options="imageOptions" placeholder="This template has no images" />
          </Field>
          <Field class="sm:col-span-2" label="Startup command" :error="errorFor('startup')" hint="Filled in from the template. Use {{VARIABLE}} for the values below.">
            <textarea v-model="f.startup" rows="2" class="field h-auto min-h-[64px] w-full resize-y py-2.5 font-mono text-[12.5px] leading-[20px]" spellcheck="false" />
          </Field>
        </div>
        <div v-if="template?.variables.length" class="border-t border-line">
          <h3 class="px-5 pt-4 text-[13px] font-medium">Variables</h3>
          <div class="grid gap-4 px-5 pb-5 pt-3 sm:grid-cols-2">
            <Field v-for="v in template.variables" :key="v.env" :label="v.name || v.env" :error="errorFor(`variables.${v.env}`)" :data-error="errorFor(`variables.${v.env}`) ? '' : undefined">
              <input v-model="f.vars[v.env]" class="field h-9" spellcheck="false" autocomplete="off" />
              <template #aside><span class="num truncate font-mono text-[11.5px] text-ink-2">{{ v.env }}</span></template>
              <p v-if="v.description" class="text-[12px] leading-[17px] text-ink-2">{{ v.description }}</p>
              <p v-if="v.rules" class="num break-all font-mono text-[11.5px] leading-[16px] text-ink-2">{{ v.rules }}<span v-if="!v.userEditable" class="font-sans"> · owner cannot change it</span></p>
            </Field>
          </div>
        </div>
      </section>

      <div class="sticky bottom-4 z-20 mt-2">
        <div class="raised flex items-center gap-3 rounded-[var(--r-card)] py-2 pl-4 pr-2">
          <span class="min-w-0 flex-1 truncate text-[13px] text-ink-2">{{ state.tried && Object.keys(local).length ? 'Fix the marked fields to create it' : f.owner ? `For ${f.owner.username}${node ? ` on ${node.name}` : ''}` : 'Pick an owner to create it' }}</span>
          <button type="button" class="btn btn-quiet h-8" @click="go('admin/servers')">Cancel</button>
          <button type="submit" class="btn btn-primary h-8" :disabled="state.saving"><Spin v-if="state.saving" /><Ico v-else name="plus" class="text-[14px]" />Create server</button>
        </div>
      </div>
    </form>
  </div>
</template>
