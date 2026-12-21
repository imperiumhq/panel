<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Panel from '../../../components/ui/Panel.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { canAdmin, errorFor } from '../../../lib/api/admin'
import { changeServer, serversApi, type NodeOption, type ServerDetail } from '../../../lib/api/admin-servers'
import { draftOf, limitChanges, limitProblems, room, roomText, size } from '../../../lib/admin/server-form'

const props = defineProps<{ server: ServerDetail }>()
const emit = defineEmits<{ changed: [] }>()
const s = computed(() => props.server)

const d = reactive(draftOf(props.server))
const reset = () => Object.assign(d, draftOf(props.server))
watch(() => JSON.stringify(draftOf(props.server)), reset)

const changes = computed(() => limitChanges(d, s.value))
const dirty = computed(() => Object.keys(changes.value).length > 0)
const bad = computed(() => limitProblems(d))
const err = (k: keyof typeof d, api: string) => bad.value[k] || errorFor(api)

const node = ref<NodeOption | null>(null)
onMounted(async () => {
  node.value = (await serversApi.options().catch(() => null))?.nodes.find((n) => n.id === props.server.node.id) ?? null
})
const spare = computed(() => {
  const n = node.value
  if (!n) return null
  return {
    memory: room(n.memoryMiB, n.memoryOver, n.used.memoryMiB - s.value.limits.memoryMiB),
    disk: room(n.diskMiB, n.diskOver, n.used.diskMiB - s.value.limits.diskMiB),
  }
})
const tight = computed(() => {
  const r = spare.value
  if (!r) return ''
  if (r.memory !== null && Number(d.memory) > r.memory && Number(d.memory) > s.value.limits.memoryMiB) return `${s.value.node.name} has ${size(Math.max(0, r.memory))} of memory for this server at most.`
  if (r.disk !== null && Number(d.disk) > r.disk && Number(d.disk) > s.value.limits.diskMiB) return `${s.value.node.name} has ${size(Math.max(0, r.disk))} of disk for this server at most.`
  return ''
})
const readable = (v: number | '') => (typeof v === 'number' && v > 0 ? size(v) : v === 0 ? 'No limit' : '')

const saving = ref(false)
async function save() {
  if (saving.value || !dirty.value || Object.keys(bad.value).length) return
  saving.value = true
  const ok = await changeServer(s.value, changes.value, 'Limits saved')
  saving.value = false
  if (ok) emit('changed')
}
</script>

<template>
  <form class="grid grid-cols-[minmax(0,1fr)] gap-4" novalidate @submit.prevent="save">
    <Panel flush :lock="!canAdmin('admin.servers.edit')">
      <template #head><h2 class="h2">Resources</h2></template>
      <template #actions><span v-if="spare" class="num pr-2 text-[12.5px] text-ink-2">Room on {{ s.node.name }}: {{ roomText(spare.memory) }} memory, {{ roomText(spare.disk) }} disk</span></template>
      <div class="grid grid-cols-2 gap-4 px-5 py-5 md:grid-cols-3">
        <Field label="Memory (MB)" :error="err('memory', 'limits.memoryMiB')" :hint="readable(d.memory)"><input v-model.number="d.memory" type="number" min="0" step="256" class="field num h-9 w-full" /></Field>
        <Field label="Swap (MB)" :error="err('swap', 'limits.swapMiB')" hint="-1 no limit, 0 off"><input v-model.number="d.swap" type="number" min="-1" step="256" class="field num h-9 w-full" /></Field>
        <Field label="Disk (MB)" :error="err('disk', 'limits.diskMiB')" :hint="readable(d.disk)"><input v-model.number="d.disk" type="number" min="0" step="1024" class="field num h-9 w-full" /></Field>
        <Field label="CPU (%)" :error="err('cpu', 'limits.cpuPct')" :hint="d.cpu === 0 ? 'No limit' : '100 is one thread'"><input v-model.number="d.cpu" type="number" min="0" step="50" class="field num h-9 w-full" /></Field>
        <Field label="CPU threads" :error="err('threads', 'threads')" hint="Like 0-3 or 0,2. Empty for all"><input v-model="d.threads" class="field num h-9 w-full font-mono text-[12.5px]" placeholder="All" spellcheck="false" /></Field>
        <Field label="IO weight" :error="err('ioWeight', 'ioWeight')" hint="10 to 1000, 500 is normal"><input v-model.number="d.ioWeight" type="number" min="10" max="1000" step="10" class="field num h-9 w-full" /></Field>
        <Field label="Processes" :error="err('pids', 'pids')" hint="Empty uses the node's own limit"><input v-model.number="d.pids" type="number" min="16" class="field num h-9 w-full" placeholder="Node's limit" /></Field>
        <div class="col-span-2 flex items-start gap-3 md:col-span-3">
          <Toggle v-model="d.oomKiller" type="button" class="mt-px" aria-label="Stop it when it runs out of memory" />
          <span class="min-w-0"><span class="block text-[13px]">Stop it when it runs out of memory</span><span class="block text-[12px] leading-[17px] text-ink-2">Off makes it hang instead until memory is free. Not every machine can do that.</span></span>
        </div>
      </div>
    </Panel>

    <Panel flush :lock="!canAdmin('admin.servers.edit')">
      <template #head><h2 class="h2">What the owner can make</h2></template>
      <div class="grid grid-cols-2 gap-4 px-5 py-5 md:grid-cols-3">
        <Field label="Databases" :error="err('databases', 'limits.databases')"><input v-model.number="d.databases" type="number" min="0" class="field num h-9 w-full" /></Field>
        <Field label="Backups" :error="err('backups', 'limits.backups')"><input v-model.number="d.backups" type="number" min="0" class="field num h-9 w-full" /></Field>
        <Field label="Extra ports" :error="err('ports', 'limits.ports')"><input v-model.number="d.ports" type="number" min="0" class="field num h-9 w-full" /></Field>
      </div>
      <template #foot>
        <span class="flex min-w-0 items-center gap-1.5 pl-2 text-[12px] text-ink-2"><Ico v-if="tight" name="warning" class="text-[13px] text-warn" /><span class="min-w-0">{{ tight || (dirty ? 'Not saved yet' : 'Up to date') }}</span></span>
        <button type="button" class="btn btn-quiet ml-auto h-8" :disabled="!dirty || saving" @click="reset">Discard</button>
        <button class="btn btn-primary h-8" :disabled="!dirty || saving || !!Object.keys(bad).length"><Spin v-if="saving" />Save</button>
      </template>
    </Panel>
  </form>
</template>
