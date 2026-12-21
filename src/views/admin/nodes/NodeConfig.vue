<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Check from '../../../shell/ui/Check.vue'
import Spin from '../../../shell/ui/Spin.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import NodeConnection from './NodeConnection.vue'
import { toast } from '../../../lib/toast'
import { adminApi, canAdmin, errorFor, run, type ApiLocation, type ApiNodeDetail } from '../../../lib/api/admin'
import type { NodeChange } from '../../../lib/api/admin-nodes'
import { size } from '../../../lib/admin/server-form'

const props = defineProps<{ node: ApiNodeDetail }>()
const emit = defineEmits<{ changed: [] }>()

type Num = number | ''
const from = (n: ApiNodeDetail) => ({
  name: n.name,
  location: n.location?.id ?? '',
  fqdn: n.fqdn,
  apiUrl: n.apiUrl ?? '',
  memory: n.memoryMiB as Num,
  disk: n.diskMiB as Num,
  memoryOver: (n.memoryOver === -1 ? 0 : n.memoryOver) as Num,
  memoryOpen: n.memoryOver === -1,
  diskOver: (n.diskOver === -1 ? 0 : n.diskOver) as Num,
  diskOpen: n.diskOver === -1,
  threads: (n.cpuThreads ?? '') as Num,
  sftp: (n.sftpPort ?? '') as Num,
  public: n.public,
})
const d = reactive(from(props.node))
const was = computed(() => from(props.node))
const discard = () => Object.assign(d, was.value)
watch(() => JSON.stringify(was.value), discard)

const locations = ref<ApiLocation[]>([])
onMounted(async () => (locations.value = await adminApi.locations().catch(() => [])))
const locationOptions = computed(() => {
  const own = props.node.location
  const list = locations.value.length || !own ? locations.value : [{ ...own, country: '' }]
  return [{ value: '', label: 'No location' }, ...list.map((l) => ({ value: l.id, label: l.name, hint: l.country || undefined }))]
})

const change = computed<NodeChange>(() => {
  const w = was.value
  const over = (n: Num, open: boolean) => (open ? -1 : Number(n))
  return {
    ...(d.name.trim() !== w.name ? { name: d.name.trim() } : {}),
    ...(d.location !== w.location ? { locationId: d.location || null } : {}),
    ...(d.fqdn.trim() !== w.fqdn ? { fqdn: d.fqdn.trim() } : {}),
    ...(d.apiUrl.trim() !== w.apiUrl ? { apiUrl: d.apiUrl.trim() || null } : {}),
    ...(d.memory !== w.memory ? { memoryMiB: Number(d.memory) } : {}),
    ...(d.disk !== w.disk ? { diskMiB: Number(d.disk) } : {}),
    ...(over(d.memoryOver, d.memoryOpen) !== over(w.memoryOver, w.memoryOpen) ? { memoryOver: over(d.memoryOver, d.memoryOpen) } : {}),
    ...(over(d.diskOver, d.diskOpen) !== over(w.diskOver, w.diskOpen) ? { diskOver: over(d.diskOver, d.diskOpen) } : {}),
    ...(d.threads !== w.threads ? { cpuThreads: d.threads === '' ? null : d.threads } : {}),
    ...(d.sftp !== w.sftp ? { sftpPort: d.sftp === '' ? null : d.sftp } : {}),
    ...(d.public !== w.public ? { public: d.public } : {}),
  }
})
const count = computed(() => Object.keys(change.value).length)
const whole = (v: Num, min: number, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
const bad = computed(() => ({
  name: d.name.trim() ? '' : 'Give it a name.',
  fqdn: d.fqdn.trim() ? '' : 'It needs an address.',
  size: whole(d.memory, 0, 1e9) && whole(d.disk, 0, 1e12) ? '' : 'Use whole numbers, 0 or more.',
  over: (d.memoryOpen || whole(d.memoryOver, 0, 1000)) && (d.diskOpen || whole(d.diskOver, 0, 1000)) ? '' : 'Use 0 to 1000.',
  threads: d.threads === '' || whole(d.threads, 1, 4096) ? '' : 'Use a whole number, or leave it empty.',
  sftp: d.sftp === '' || whole(d.sftp, 1, 65535) ? '' : 'Use a port from 1 to 65535, or leave it empty.',
}))
const wrong = computed(() => Object.values(bad.value).some(Boolean))

const real = computed(() => {
  const n = props.node
  const memory = n.host?.memory?.totalMiB ?? n.reported?.memoryMiB ?? 0
  const disk = n.host?.disk?.totalMiB ?? n.reported?.diskMiB ?? 0
  return memory && disk ? { memory, disk } : null
})

const saving = ref(false)
async function save() {
  if (saving.value || !count.value || wrong.value) return
  saving.value = true
  const r = await run(`Could not save ${props.node.name}`, () => adminApi.updateNode(props.node.id, change.value))
  saving.value = false
  if (!r) return
  toast({ title: 'Saved' })
  emit('changed')
}
</script>

<template>
  <form class="grid grid-cols-[minmax(0,1fr)] gap-4" novalidate @submit.prevent="save">
    <Panel title="Node" flush :lock="!canAdmin('admin.nodes.edit')">
      <div class="divide-y divide-line">
        <Row label="Name"><input v-model="d.name" class="field h-9 w-full" maxlength="64" /><p v-if="bad.name || errorFor('name')" class="mt-1.5 text-[12px] text-bad">{{ bad.name || errorFor('name') }}</p></Row>
        <Row label="Location"><Select v-model="d.location" class="h-9 w-full" :options="locationOptions" /></Row>
        <Row label="Address"><input v-model="d.fqdn" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" /><p class="mt-1.5 text-[12px] leading-[17px]" :class="bad.fqdn || errorFor('fqdn') ? 'text-bad' : 'text-ink-2'">{{ bad.fqdn || errorFor('fqdn') || 'People use it for SFTP, and subdomains can point at it.' }}</p></Row>
        <Row label="SFTP port"><input v-model.number="d.sftp" type="number" min="1" max="65535" class="field num h-9 w-40" :placeholder="String(node.sftp?.port ?? 2022)" /><p class="mt-1.5 text-[12px] leading-[17px]" :class="bad.sftp || errorFor('sftpPort') ? 'text-bad' : 'text-ink-2'">{{ bad.sftp || errorFor('sftpPort') || 'What the panel shows people. Empty shows the port the node uses. It does not change the port on the node.' }}</p></Row>
        <Row label="Daemon address"><input v-model="d.apiUrl" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" placeholder="https://node1.example.com:8090" /><p class="mt-1.5 text-[12px] leading-[17px]" :class="errorFor('apiUrl') ? 'text-bad' : 'text-ink-2'">{{ errorFor('apiUrl') || (node.connection?.state === 'encrypted' ? 'Where the panel reaches the node. At a new address it still has to show the same certificate.' : 'Where the panel reaches the node. The node fills it in when it connects.') }}</p></Row>
      </div>
    </Panel>
    <Panel title="Room for servers" flush :lock="!canAdmin('admin.nodes.edit')">
      <div class="divide-y divide-line">
        <Row label="Memory and disk">
          <div class="grid grid-cols-2 gap-2">
            <label class="field field-wrap h-9"><span class="text-[12px] text-ink-2">Memory</span><input v-model.number="d.memory" type="number" min="0" step="1024" class="num text-right" /><span class="text-[12px] text-ink-2">MB</span></label>
            <label class="field field-wrap h-9"><span class="text-[12px] text-ink-2">Disk</span><input v-model.number="d.disk" type="number" min="0" step="1024" class="num text-right" /><span class="text-[12px] text-ink-2">MB</span></label>
          </div>
          <p class="mt-1.5 text-[12px] leading-[17px]" :class="bad.size || errorFor('memoryMiB', 'diskMiB') ? 'text-bad' : 'text-ink-2'">
            {{ bad.size || errorFor('memoryMiB', 'diskMiB') || `${size(Number(d.memory))} and ${size(Number(d.disk))} to hand out.` }}
            <template v-if="real && !bad.size">The machine has {{ size(real.memory) }} and {{ size(real.disk) }}. <button v-if="d.memory !== real.memory || d.disk !== real.disk" type="button" class="font-medium text-ink hover:underline" @click="((d.memory = real.memory), (d.disk = real.disk))">Use that</button></template>
          </p>
        </Row>
        <Row label="More than it has" hint="Hand out more than the numbers above, because servers rarely use everything.">
          <div class="grid gap-3 sm:grid-cols-2">
            <div><label class="field field-wrap h-9" :class="d.memoryOpen && 'opacity-45'"><span class="text-[12px] text-ink-2">Memory</span><input v-model.number="d.memoryOver" type="number" min="0" max="1000" class="num text-right" :disabled="d.memoryOpen" /><span class="text-[12px] text-ink-2">% more</span></label><Check v-model="d.memoryOpen" class="mt-2">No limit</Check></div>
            <div><label class="field field-wrap h-9" :class="d.diskOpen && 'opacity-45'"><span class="text-[12px] text-ink-2">Disk</span><input v-model.number="d.diskOver" type="number" min="0" max="1000" class="num text-right" :disabled="d.diskOpen" /><span class="text-[12px] text-ink-2">% more</span></label><Check v-model="d.diskOpen" class="mt-2">No limit</Check></div>
          </div>
          <p v-if="bad.over || errorFor('memoryOver', 'diskOver')" class="mt-1.5 text-[12px] text-bad">{{ bad.over || errorFor('memoryOver', 'diskOver') }}</p>
        </Row>
        <Row label="CPU threads"><input v-model.number="d.threads" type="number" min="1" class="field num h-9 w-40" :placeholder="String(node.host?.cpu?.threads ?? '')" /><p class="mt-1.5 text-[12px] leading-[17px]" :class="bad.threads || errorFor('cpuThreads') ? 'text-bad' : 'text-ink-2'">{{ bad.threads || errorFor('cpuThreads') || 'Only shown to staff. It limits nothing.' }}</p></Row>
        <Row label="People can pick it" hint="Off hides it when people make their own servers. Admins can still use it."><Toggle v-model="d.public" type="button" aria-label="People can pick it" /></Row>
      </div>
      <template #foot>
        <span class="num pl-2 text-[12px] text-ink-2">{{ count ? `${count} ${count === 1 ? 'change' : 'changes'} not saved` : 'Up to date' }}</span>
        <button type="button" class="btn btn-quiet ml-auto h-8" :disabled="!count || saving" @click="discard">Discard</button>
        <button class="btn btn-primary h-8" :disabled="!count || saving || wrong"><Spin v-if="saving" />Save</button>
      </template>
    </Panel>
    <NodeConnection :node="node" @changed="emit('changed')" />
  </form>
</template>
