<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Modal from '../../../components/ui/Modal.vue'
import Select from '../../../components/ui/Select.vue'
import Field from '../../../shell/ui/Field.vue'
import { serversApi, type NodeOption } from '../../../lib/api/admin-servers'
import { queueMoves } from '../../../lib/api/admin-moves'
import { message } from '../../../lib/api/client'
import type { AdminServer } from '../../../lib/admin/data'
import { room, roomText, size } from '../../../lib/admin/server-form'

const props = defineProps<{ list: AdminServer[] }>()
const emit = defineEmits<{ close: []; started: [] }>()
const nodes = ref<NodeOption[]>([])
const loading = ref(true)
const error = ref('')
const target = ref('')
async function load() {
  loading.value = true
  error.value = ''
  try {
    nodes.value = (await serversApi.options()).nodes
  } catch (e) {
    error.value = message(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)

const from = computed(() => new Set(props.list.map((s) => s.node)))
const others = computed(() => nodes.value.filter((n) => n.linked && n.online && !n.maintenance && !(from.value.size === 1 && from.value.has(n.id))))
const free = (n: NodeOption) => ({ mem: room(n.memoryMiB, n.memoryOver, n.used.memoryMiB), disk: room(n.diskMiB, n.diskOver, n.used.diskMiB) })
const options = computed(() => others.value.map((n) => ({ value: n.id, label: n.name, hint: `${roomText(free(n).mem)} memory, ${roomText(free(n).disk)} disk, ${n.freePorts} ports free` })))
const going = computed(() => props.list.filter((s) => s.node !== target.value))
const need = computed(() => ({ mem: going.value.reduce((a, s) => a + s.memory * 1024, 0), disk: going.value.reduce((a, s) => a + s.disk * 1024, 0) }))
const tight = computed(() => {
  const n = others.value.find((x) => x.id === target.value)
  if (!n) return ''
  const f = free(n)
  if ((f.mem !== null && need.value.mem > f.mem) || (f.disk !== null && need.value.disk > f.disk) || n.freePorts < going.value.length) return `Not all of them fit. ${n.name} has room for less than ${size(need.value.mem)} of memory, ${size(need.value.disk)} of disk or ${going.value.length} ports. The ones that do not fit stay where they are.`
  return ''
})
function start() {
  const n = others.value.find((x) => x.id === target.value)
  if (!n || !going.value.length) return
  queueMoves(going.value, { id: n.id, name: n.name })
  emit('started')
}
</script>

<template>
  <Modal :title="list.length === 1 ? `Move ${list[0]!.name}?` : `Move ${list.length} servers?`" body="Each one stops, its files are sent over, and it stays off until someone starts it. Its trash is deleted. Two move at a time. Suspended servers and ones that are busy stay where they are." :width="480" @close="emit('close')">
    <div v-if="error" class="flex items-center gap-3 text-[13px]"><span class="min-w-0 flex-1 text-bad">{{ error }}</span><button class="btn btn-quiet h-8" @click="load">Try again</button></div>
    <Field v-else label="To" :error="!loading && !others.length ? 'No other node is online and out of maintenance.' : ''" :hint="tight">
      <Select v-model="target" class="h-9 w-full" :options="options" :placeholder="loading ? 'Loading nodes' : 'Pick a node'" />
    </Field>
    <template #foot>
      <button class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <button class="btn btn-primary ml-auto h-8" :disabled="!target || !going.length" @click="start"><Ico name="swap" class="text-[14px]" />Start moving</button>
    </template>
  </Modal>
</template>
