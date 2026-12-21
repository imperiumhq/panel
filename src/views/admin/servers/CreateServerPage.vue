<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Empty from '../../../components/ui/Empty.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import OwnerPick from './OwnerPick.vue'
import VarField from './VarField.vue'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { gameOf, gameLabel } from '../../../lib/app/games'
import { take } from '../../../lib/admin/nav'
import { limitProblems, room, roomText, size, type LimitDraft } from '../../../lib/admin/server-form'
import { message } from '../../../lib/api/client'
import { createServer, errorFor, fieldErrors, loadServers } from '../../../lib/api/admin'
import { serversApi, type FreePort, type NodeOption, type Person, type TemplateDetail, type TemplateOption } from '../../../lib/api/admin-servers'
import { ruleOf, ruleProblem } from '../../../lib/rules'

const state = reactive({ loading: true, error: '', saving: false, tried: false })
const nodeList = ref<NodeOption[]>([])
const templateList = ref<TemplateOption[]>([])
const allocs = ref<FreePort[]>([])
const allocsLoading = ref(false)
const allocsError = ref('')

const lim = reactive<LimitDraft>({ memory: 4096, swap: 0, disk: 10240, cpu: 200, threads: '', ioWeight: 500, oomKiller: true, pids: '', databases: 0, backups: 1, ports: 0 })
const f = reactive({
  name: '',
  description: '',
  externalId: '',
  owner: null as Person | null,
  start: true,
  node: '',
  allocation: '',
  extra: [] as string[],
  game: '',
  template: '',
  image: '',
  startup: '',
  vars: {} as Record<string, string>,
})

const preset = { node: take('node'), owner: take('owner') }

const usable = (n: NodeOption) => n.linked && n.online && !n.maintenance && n.freePorts > 0
const why = (n: NodeOption) => (n.maintenance ? 'In maintenance' : !n.linked ? 'Never connected' : !n.online ? 'Does not answer' : !n.freePorts ? 'No free ports' : '')
const nodeOptions = computed(() =>
  nodeList.value.map((n) => ({
    value: n.id,
    label: n.name,
    hint: why(n) || `${roomText(room(n.memoryMiB, n.memoryOver, n.used.memoryMiB))} memory, ${roomText(room(n.diskMiB, n.diskOver, n.used.diskMiB))} disk, ${n.freePorts} ports free`,
  })),
)
const node = computed(() => nodeList.value.find((n) => n.id === f.node))
const addr = (a: FreePort) => `${a.alias || a.ip}:${a.port}`
const hintOf = (a: FreePort) => [a.dedicated ? 'Dedicated' : '', a.note].filter(Boolean).join(', ') || undefined
const primaryOptions = computed(() => allocs.value.filter((a) => !f.extra.includes(a.id)).map((a) => ({ value: a.id, label: addr(a), hint: hintOf(a) })))
const extraOptions = computed(() => allocs.value.filter((a) => a.id !== f.allocation && !f.extra.includes(a.id)).map((a) => ({ value: a.id, label: addr(a), hint: hintOf(a) })))
const extraPick = ref('')
watch(extraPick, (v) => {
  if (!v) return
  f.extra.push(v)
  extraPick.value = ''
})
const allocOf = (id: string) => allocs.value.find((a) => a.id === id)

let nodeSeq = 0
async function loadPorts() {
  const seq = ++nodeSeq
  f.allocation = ''
  f.extra = []
  allocs.value = []
  allocsError.value = ''
  allocsLoading.value = false
  if (!f.node) return
  allocsLoading.value = true
  try {
    const list = await serversApi.freePorts(f.node)
    if (seq !== nodeSeq) return
    allocs.value = list
    f.allocation = (list.find((a) => !a.dedicated) ?? list[0])?.id ?? ''
  } catch (e) {
    if (seq === nodeSeq) allocsError.value = message(e)
  } finally {
    if (seq === nodeSeq) allocsLoading.value = false
  }
}
watch(() => f.node, loadPorts)

const gameName = (id: string) => {
  const g = gameOf(id)
  return g ? gameLabel(g) : id
}
const gameOptions = computed(() => [...new Set(templateList.value.map((t) => t.game))].map((g) => ({ value: g, label: gameName(g) })).sort((a, b) => a.label.localeCompare(b.label)))
const templateOptions = computed(() => templateList.value.filter((t) => t.game === f.game).map((t) => ({ value: t.id, label: t.name })))
const template = ref<TemplateDetail | null>(null)
const templateLoading = ref(false)
const templateError = ref('')
const imageOptions = computed(() => (template.value?.images ?? []).map((i) => ({ value: i.image, label: i.label || i.image, hint: i.label ? i.image : undefined })))

watch(
  () => f.game,
  () => {
    if (!templateOptions.value.some((o) => o.value === f.template)) f.template = templateOptions.value[0]?.value ?? ''
  },
)
let templateSeq = 0
async function loadTemplate() {
  const seq = ++templateSeq
  template.value = null
  templateError.value = ''
  Object.assign(f, { image: '', startup: '', vars: {} })
  if (!f.template) return
  templateLoading.value = true
  try {
    const t = await serversApi.template(f.template)
    if (seq !== templateSeq) return
    template.value = t
    Object.assign(f, { image: t.images[0]?.image ?? '', startup: t.startup, vars: Object.fromEntries(t.variables.map((v) => [v.env, v.defaultValue])) })
    Object.assign(lim, { memory: t.defaults?.memoryMiB ?? lim.memory, disk: t.defaults?.diskMiB ?? lim.disk, cpu: t.defaults?.cpuPct ?? lim.cpu })
  } catch (e) {
    if (seq === templateSeq) templateError.value = message(e)
  } finally {
    if (seq === templateSeq) templateLoading.value = false
  }
}
watch(() => f.template, loadTemplate)

const needed = (rules: string) => /(^|\|)required(\||$)/.test(rules)
const local = computed(() => {
  const out: Record<string, string> = { ...limitProblems(lim) }
  if (!f.name.trim()) out.name = 'Give the server a name.'
  if (!f.owner) out.owner = 'Pick who owns this server.'
  if (!f.node) out.node = 'Pick a node.'
  else if (!f.allocation) out.allocation = allocsLoading.value ? 'Loading ports.' : allocsError.value || 'This node has no free ports. Add some on the node page.'
  if (!f.template) out.template = 'Pick a template.'
  else if (!template.value) out.template = templateError.value || 'Loading the template.'
  for (const v of template.value?.variables ?? []) {
    const bad = ruleProblem(ruleOf(v.rules, v.defaultValue), f.vars[v.env] ?? '', needed(v.rules))
    if (bad) out[`variables.${v.env}`] = bad
  }
  return out
})
const err = (k: string) => (state.tried ? local.value[k] : '') || errorFor(k)
const showFirst = () => requestAnimationFrame(() => document.querySelector('[data-error]')?.scrollIntoView({ block: 'center' }))
const hint = (v: number | '') => (typeof v === 'number' && v > 0 ? size(v) : v === 0 ? 'No limit' : '')

async function submit() {
  if (state.saving) return
  state.tried = true
  if (Object.keys(local.value).length) return void showFirst()
  state.saving = true
  const card = await createServer({
    name: f.name.trim(),
    description: f.description.trim(),
    externalId: f.externalId.trim() || null,
    owner: f.owner!.id,
    node: f.node,
    allocation: f.allocation,
    allocations: f.extra,
    template: f.template,
    image: f.image || undefined,
    startup: f.startup.trim() || undefined,
    variables: f.vars,
    memory: Number(lim.memory),
    swap: Number(lim.swap),
    disk: Number(lim.disk),
    cpu: Number(lim.cpu),
    threads: lim.threads.trim() || null,
    ioWeight: Number(lim.ioWeight),
    oomKiller: lim.oomKiller,
    pids: lim.pids === '' ? null : lim.pids,
    databases: Number(lim.databases),
    backups: Number(lim.backups),
    ports: Number(lim.ports),
    start: f.start,
  })
  if (!card) {
    state.saving = false
    return void showFirst()
  }
  toast({ title: `${card.name} is installing`, body: f.start ? 'It starts on its own once the install is done.' : 'Start it once the install is done.' })
  loadServers().catch(() => {})
  go(`admin/servers/${card.id}`)
}

async function load() {
  state.loading = true
  state.error = ''
  try {
    const o = await serversApi.options()
    nodeList.value = o.nodes
    templateList.value = o.templates
    f.node = (preset.node && o.nodes.some((x) => x.id === preset.node) ? preset.node : o.nodes.find(usable)?.id) ?? ''
    f.game = gameOptions.value.find((g) => g.value === 'minecraft')?.value ?? gameOptions.value[0]?.value ?? ''
    if (preset.owner) f.owner = (await serversApi.people(preset.owner).catch(() => [])).find((u) => u.id === preset.owner || u.username === preset.owner) ?? null
  } catch (e) {
    state.error = message(e)
  } finally {
    state.loading = false
  }
}
onMounted(() => {
  for (const k of Object.keys(fieldErrors)) delete fieldErrors[k]
  load()
})
</script>

<template>
  <div class="mx-auto max-w-[880px]">
    <PageHead title="Create a server" body="Fill it in top to bottom. Everything can be changed later from the server's admin page." :back="{ n: 'Servers', to: 'admin/servers' }" />

    <div v-if="state.loading" class="sheet flex items-center gap-2.5 px-5 py-4 text-[13px] text-ink-2"><Spin :size="14" />Loading nodes and templates</div>
    <div v-else-if="state.error" class="sheet"><Empty title="Can't load nodes and templates" :body="state.error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty></div>
    <div v-else-if="!nodeList.length || !templateList.length" class="sheet"><Empty :title="nodeList.length ? 'There are no templates yet' : 'There are no nodes yet'" :body="nodeList.length ? 'A server needs a template that says how to install and start it.' : 'A server needs a machine to run on. Connect one first.'"><button class="btn btn-quiet" @click="go(nodeList.length ? 'admin/templates' : 'admin/nodes/new')">{{ nodeList.length ? 'Go to templates' : 'Add a node' }}</button></Empty></div>

    <form v-else class="grid grid-cols-[minmax(0,1fr)] gap-4" novalidate @submit.prevent="submit">
      <section class="sheet">
        <header class="px-5 pt-[18px]">
          <h2 class="text-[14.5px] font-semibold tracking-[-0.015em]">Details</h2>
        </header>
        <div class="grid gap-4 px-5 pb-5 pt-4 sm:grid-cols-2">
          <Field label="Name" :error="err('name')" :data-error="err('name') ? '' : undefined"><input v-model="f.name" class="field h-9" maxlength="64" autocomplete="off" /></Field>
          <Field label="Owner" :error="err('owner')" :data-error="err('owner') ? '' : undefined" hint="They can see and manage it like any server they own.">
            <OwnerPick v-model="f.owner" />
          </Field>
          <Field class="sm:col-span-2" label="Description" :error="err('description')">
            <textarea v-model="f.description" rows="2" maxlength="500" class="field h-auto w-full resize-none py-2 leading-[19px]" />
          </Field>
          <Field class="sm:col-span-2" label="External ID" :error="errorFor('externalId')" hint="Optional. Links it to an order in your billing system.">
            <input v-model="f.externalId" class="field h-9 font-mono text-[12.5px]" maxlength="191" autocomplete="off" spellcheck="false" />
          </Field>
          <div class="flex items-center gap-3 sm:col-span-2">
            <Toggle v-model="f.start" type="button" aria-label="Start when created" />
            <span class="text-[13px]">Start it when the install finishes</span>
          </div>
        </div>
      </section>

      <section class="sheet">
        <header class="px-5 pt-[18px]">
          <h2 class="text-[14.5px] font-semibold tracking-[-0.015em]">Node and ports</h2>
        </header>
        <div class="grid gap-4 px-5 pb-5 pt-4 sm:grid-cols-2">
          <Field class="sm:col-span-2" label="Node" :error="err('node') || (node ? why(node) && `${why(node)}. Pick another one.` : '')" :data-error="err('node') ? '' : undefined">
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
          <p class="mt-1 text-[12.5px] text-ink-2">0 is no limit for memory, disk and CPU.</p>
        </header>
        <div class="grid grid-cols-2 gap-4 px-5 pb-5 pt-4 md:grid-cols-3">
          <Field label="Memory (MB)" :error="err('memory')" :data-error="err('memory') ? '' : undefined" :hint="hint(lim.memory)"><input v-model.number="lim.memory" type="number" min="0" step="256" class="field num h-9" /></Field>
          <Field label="Swap (MB)" :error="err('swap')" :data-error="err('swap') ? '' : undefined" hint="-1 no limit, 0 off"><input v-model.number="lim.swap" type="number" min="-1" step="256" class="field num h-9" /></Field>
          <Field label="Disk (MB)" :error="err('disk')" :data-error="err('disk') ? '' : undefined" :hint="hint(lim.disk)"><input v-model.number="lim.disk" type="number" min="0" step="1024" class="field num h-9" /></Field>
          <Field label="CPU (%)" :error="err('cpu')" :data-error="err('cpu') ? '' : undefined" :hint="lim.cpu === 0 ? 'No limit' : '100 is one thread'"><input v-model.number="lim.cpu" type="number" min="0" step="50" class="field num h-9" /></Field>
          <Field label="CPU threads" :error="err('threads')" :data-error="err('threads') ? '' : undefined" hint="Like 0-3 or 0,2. Empty for all"><input v-model="lim.threads" class="field num h-9 font-mono text-[12.5px]" placeholder="All" spellcheck="false" /></Field>
          <Field label="IO weight" :error="err('ioWeight')" :data-error="err('ioWeight') ? '' : undefined" hint="10 to 1000, 500 is normal"><input v-model.number="lim.ioWeight" type="number" min="10" max="1000" step="10" class="field num h-9" /></Field>
          <Field label="Processes" :error="err('pids')" :data-error="err('pids') ? '' : undefined" hint="Empty uses the node's own limit"><input v-model.number="lim.pids" type="number" min="16" class="field num h-9" placeholder="Node's limit" /></Field>
          <div class="col-span-2 flex items-start gap-3 md:col-span-3">
            <Toggle v-model="lim.oomKiller" type="button" class="mt-px" aria-label="Stop it when it runs out of memory" />
            <span class="min-w-0"><span class="block text-[13px]">Stop it when it runs out of memory</span><span class="block text-[12px] leading-[17px] text-ink-2">Off makes it hang instead until memory is free. Not every machine can do that.</span></span>
          </div>
        </div>
      </section>

      <section class="sheet">
        <header class="px-5 pt-[18px]">
          <h2 class="text-[14.5px] font-semibold tracking-[-0.015em]">Limits</h2>
          <p class="mt-1 text-[12.5px] text-ink-2">How many the owner can make on their own. 0 means none.</p>
        </header>
        <div class="grid grid-cols-2 gap-4 px-5 pb-5 pt-4 md:grid-cols-3">
          <Field label="Databases" :error="err('databases')"><input v-model.number="lim.databases" type="number" min="0" class="field num h-9" /></Field>
          <Field label="Backups" :error="err('backups')"><input v-model.number="lim.backups" type="number" min="0" class="field num h-9" /></Field>
          <Field label="Extra ports" :error="err('ports')"><input v-model.number="lim.ports" type="number" min="0" class="field num h-9" /></Field>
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
        <div v-if="templateLoading || templateError" class="flex items-center gap-2.5 border-t border-line px-5 py-4 text-[13px] text-ink-2">
          <template v-if="templateLoading"><Spin :size="13" />Loading the template</template>
          <template v-else><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ templateError }}</span><button type="button" class="btn btn-quiet h-8" @click="loadTemplate">Try again</button></template>
        </div>
        <div v-if="template?.variables.length" class="border-t border-line">
          <h3 class="px-5 pt-4 text-[13px] font-medium">Variables</h3>
          <div class="grid gap-4 px-5 pb-5 pt-3 sm:grid-cols-2">
            <Field v-for="v in template.variables" :key="v.env" :label="v.name || v.env" :error="err(`variables.${v.env}`)" :data-error="err(`variables.${v.env}`) ? '' : undefined">
              <VarField :model-value="f.vars[v.env] ?? ''" :rules="v.rules" :first="v.defaultValue" :label="v.name || v.env" @update:model-value="(n: string) => (f.vars[v.env] = n)" />
              <template #aside><span class="num truncate font-mono text-[11.5px] text-ink-2">{{ v.env }}</span></template>
              <p v-if="v.description || !v.userEditable" class="text-[12px] leading-[17px] text-ink-2">{{ [v.description, v.userEditable ? '' : 'The owner can not change it.'].filter(Boolean).join(' ') }}</p>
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
