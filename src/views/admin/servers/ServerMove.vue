<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Rows from '../../../components/skel/Rows.vue'
import Empty from '../../../components/ui/Empty.vue'
import Modal from '../../../components/ui/Modal.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { errorFor, run } from '../../../lib/api/admin'
import { serversApi, type FreePort, type MovePort, type NodeOption, type ServerDetail } from '../../../lib/api/admin-servers'
import { message } from '../../../lib/api/client'
import { lasted } from '../../../lib/admin/node-history'
import { moveSteps } from '../../../lib/admin/move'
import { room, roomText, size } from '../../../lib/admin/server-form'
import { toast } from '../../../lib/toast'

const props = defineProps<{ server: ServerDetail }>()
const emit = defineEmits<{ changed: [] }>()
const s = computed(() => props.server)

const nodes = ref<NodeOption[]>([])
const ready = ref(false)
const error = ref('')
async function load() {
  error.value = ''
  try {
    nodes.value = (await serversApi.options()).nodes
    ready.value = true
  } catch (e) {
    error.value = message(e)
  }
}
onMounted(load)

const target = ref('')
const SAME = ''
const port = ref(SAME)
const ports = ref<FreePort[]>([])
const others = computed(() => nodes.value.filter((n) => n.id !== s.value.node.id && n.linked && !n.maintenance))
function why(n: NodeOption) {
  const mem = room(n.memoryMiB, n.memoryOver, n.used.memoryMiB)
  const disk = room(n.diskMiB, n.diskOver, n.used.diskMiB)
  if (!n.online) return 'Does not answer right now'
  if (mem !== null && mem < s.value.limits.memoryMiB) return `Not enough memory, ${roomText(mem)} free`
  if (disk !== null && disk < s.value.limits.diskMiB) return `Not enough disk, ${roomText(disk)} free`
  return ''
}
const options = computed(() => others.value.map((n) => ({ value: n.id, label: n.name, hint: why(n) || `${roomText(room(n.memoryMiB, n.memoryOver, n.used.memoryMiB))} memory, ${roomText(room(n.diskMiB, n.diskOver, n.used.diskMiB))} disk` })))
const to = computed(() => others.value.find((n) => n.id === target.value))
const blocked = computed(() => (to.value ? why(to.value) : ''))
const main = computed(() => Number(s.value.address.split(':').pop()) || 0)
const samePort = computed(() => ports.value.some((p) => p.port === main.value))
const loadingPorts = ref(false)
const extra = ref<{ kept: MovePort[]; lost: MovePort[] } | null>(null)
const listed = (l: MovePort[]) => l.map((p) => (p.variable ? `${p.port} (${p.variable})` : p.port)).join(', ')
let turn = 0
watch(target, async (id) => {
  const mine = ++turn
  port.value = SAME
  ports.value = []
  extra.value = null
  if (!id) return
  loadingPorts.value = true
  void serversApi.movePorts(s.value.id, id).then((x) => mine === turn && (extra.value = x), () => {})
  const r = await run('Could not load the free ports', () => serversApi.freePorts(id))
  if (mine !== turn) return
  ports.value = r ?? []
  loadingPorts.value = false
})
const portOptions = computed(() => [{ value: SAME, label: samePort.value ? `Keep ${main.value}` : 'First free port' }, ...ports.value.map((p) => ({ value: p.id, label: `${p.alias || p.ip}:${p.port}`, hint: p.dedicated ? 'Dedicated' : undefined }))])

const moving = computed(() => s.value.status === 'transferring')
const at = computed(() => moveSteps.findIndex((x) => x.id === s.value.move?.stage))
const goal = computed(() => s.value.transfers.find((t) => !t.finishedAt)?.to ?? 'the other node')
const busyNow = computed(() => (s.value.status && !moving.value ? 'Not possible while it is suspended, installing or restoring.' : s.value.task && !moving.value ? 'Wait until its current task is done.' : ''))

const asking = ref(false)
const starting = ref(false)
async function start() {
  if (starting.value) return
  starting.value = true
  const r = await run(`Could not move ${s.value.name}`, () => serversApi.move(s.value.id, target.value, port.value || undefined))
  starting.value = false
  asking.value = false
  if (r) {
    target.value = ''
    toast({ title: `Moving ${s.value.name}`, body: `It goes to ${r.to.name} on port ${r.allocation.port}.`, tone: 'info' })
  }
  emit('changed')
}
const past = computed(() => s.value.transfers.filter((t) => t.finishedAt))
const when = (t: string) => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
    <Panel v-if="moving" flush>
      <template #head><h2 class="h2">Moving to {{ goal }}</h2></template>
      <div class="px-5 py-5" role="status">
        <ol class="grid gap-2.5">
          <li v-for="(x, i) in moveSteps" :key="x.id" class="flex items-center gap-2.5 text-[13px]" :class="i > at && 'text-ink-2'">
            <Ico v-if="i < at" name="check" class="text-[14px] text-good" />
            <span v-else-if="i === at" class="size-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            <span v-else class="grid size-3.5 shrink-0 place-items-center"><span class="size-1.5 rounded-full bg-edge" /></span>
            <span>{{ x.name }}<span v-if="i === at && s.move?.pct !== undefined" class="num text-ink-2">, {{ s.move.pct }}%</span><span v-else-if="x.id === 'sending' && i === at && s.move?.bytes" class="num text-ink-2">, {{ size(s.move.bytes / 1048576) }}</span></span>
          </li>
        </ol>
        <p class="mt-4 text-[12.5px] leading-[19px] text-ink-2">{{ at < 0 ? 'The node has not said how far it is. ' : '' }}You can leave this page. The server stays off until the move is done, and someone has to start it afterwards.</p>
      </div>
    </Panel>

    <Loaded v-else :until="ready || !!error">
      <template #skeleton><Panel title="Move to another node" flush><Rows :n="2" tall /></Panel></template>
      <Panel v-if="!ready" title="Move to another node" flush>
        <Empty title="Can't load the nodes" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
      </Panel>
      <Panel v-else title="Move to another node" flush>
        <Empty v-if="!others.length" title="There is no other node" body="A second node has to be connected and out of maintenance before servers can move." />
        <div v-else class="grid gap-4 px-5 py-5 sm:grid-cols-2">
          <Field label="Node" :error="blocked || errorFor('node')"><Select v-model="target" class="h-9 w-full" :options="options" placeholder="Pick a node" /></Field>
          <Field label="Main port" :error="target && !loadingPorts && !ports.length ? 'This node has no free ports.' : errorFor('allocation')">
            <div v-if="loadingPorts" class="field flex h-9 items-center gap-2 text-ink-2"><Spin :size="12" />Loading ports</div>
            <Select v-else v-model="port" class="h-9 w-full" mono :options="target ? portOptions : []" placeholder="Pick a node first" />
          </Field>
          <p class="text-[12.5px] leading-[19px] text-ink-2 sm:col-span-2">The server stops, its files are packed and sent over, and it stays off until that is done. Extra ports come along when the same number is free on the new node. Backups on the old node's disk stay there, and mounts can differ. The server's trash is deleted.</p>
          <p v-if="extra?.lost.length" class="flex items-start gap-2 text-[13px] leading-[19px] sm:col-span-2"><Ico name="warning" class="mt-[2px] shrink-0 text-[14px] text-warn" /><span class="min-w-0 break-words">{{ extra.lost.length === 1 ? 'This port is' : 'These ports are' }} not free on {{ to?.name }}, so the server loses {{ extra.lost.length === 1 ? 'it' : 'them' }}: {{ listed(extra.lost) }}.</span></p>
        </div>
        <template v-if="others.length" #foot>
          <span class="pl-2 text-[12px] text-ink-2">{{ busyNow }}</span>
          <button class="btn btn-primary ml-auto h-8" :disabled="!target || !!blocked || !ports.length || !!busyNow" @click="asking = true"><Ico name="swap" class="text-[14px]" />Move</button>
        </template>
      </Panel>
    </Loaded>

    <Panel v-if="past.length" title="Earlier moves" flush>
      <div v-for="t in past" :key="t.id" class="flex items-start gap-3 border-b border-line px-4 py-3 last:border-b-0">
        <Ico :name="t.ok ? 'check' : 'warning'" class="mt-0.5 text-[14px]" :class="t.ok ? 'text-good' : 'text-bad'" />
        <div class="min-w-0 flex-1 text-[13px]">
          <div>{{ t.from }} to {{ t.to }}</div>
          <div v-if="t.error" class="mt-0.5 break-words text-[12.5px] leading-[18px] text-ink-2">{{ t.error }}</div>
        </div>
        <div class="num shrink-0 text-right text-[12px] leading-[18px] text-ink-2"><div>{{ when(t.startedAt) }}</div><div>{{ lasted(Date.parse(t.finishedAt!) - Date.parse(t.startedAt)) }}</div></div>
      </div>
    </Panel>

    <Modal v-if="asking" :title="`Move ${s.name} to ${to?.name}?`" :body="`${s.live?.power === 'running' ? 'It stops now and players are disconnected. ' : ''}It can take a while for a big server. If something goes wrong it stays on ${s.node.name}.`" @close="!starting && (asking = false)">
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="starting" @click="asking = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="starting" @click="start"><Spin v-if="starting" /><Ico v-else name="swap" class="text-[14px]" />Move it</button>
      </template>
    </Modal>
  </div>
</template>
