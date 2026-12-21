<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Bone from '../../../components/skel/Bone.vue'
import Modal from '../../../components/ui/Modal.vue'
import Select from '../../../components/ui/Select.vue'
import Check from '../../../shell/ui/Check.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { loadServers } from '../../../lib/api/admin'
import { attempt, count, refreshShelf, shelf, templatesApi, type UsingServer } from '../../../lib/api/admin-templates'
import { gameLabel, gameOf } from '../../../lib/app/games'
import { toast } from '../../../lib/toast'

const props = defineProps<{ id: string; name: string; game: string }>()
const emit = defineEmits<{ close: []; moved: [] }>()

const list = ref<UsingServer[] | null>(null)
const picked = ref<string[]>([])
const to = ref('')
const keep = ref(true)
const busy = ref(false)

onMounted(async () => {
  const r = await attempt('Could not load the servers', () => templatesApi.servers(props.id))
  if (!r) return emit('close')
  list.value = r
  picked.value = r.filter((s) => !s.busy).map((s) => s.id)
})
const options = computed(() =>
  [...shelf.list]
    .filter((t) => t.id !== props.id)
    .sort((a, b) => Number(b.game === props.game) - Number(a.game === props.game))
    .map((t) => ({ value: t.id, label: t.name, group: gameLabel(gameOf(t.game)!) })),
)
const other = computed(() => {
  const t = shelf.list.find((x) => x.id === to.value)
  return !!t && t.game !== props.game
})
const free = computed(() => (list.value ?? []).filter((s) => !s.busy))
const own = computed(() => (list.value ?? []).some((s) => s.ownStartup && picked.value.includes(s.id)))
const all = computed({ get: () => free.value.length > 0 && picked.value.length === free.value.length, set: (on) => (picked.value = on ? free.value.map((s) => s.id) : []) })
const flip = (id: string) => (picked.value = picked.value.includes(id) ? picked.value.filter((x) => x !== id) : [...picked.value, id])

async function move() {
  if (busy.value || !to.value || !picked.value.length) return
  busy.value = true
  const r = await attempt('Could not move the servers', () => templatesApi.move(props.id, { to: to.value, servers: picked.value, keepStartup: keep.value }))
  busy.value = false
  if (!r) return
  toast({ title: `Moved ${count(r.moved, 'server')}`, body: r.skipped.length ? `Busy, so left alone: ${r.skipped.slice(0, 4).join(', ')}${r.skipped.length > 4 ? ` and ${r.skipped.length - 4} more` : ''}.` : 'They use the new template from the next restart.', tone: 'good' }, 6000)
  void refreshShelf()
  void loadServers()
  emit('moved')
}
</script>

<template>
  <Modal :title="`Move servers away from ${name}`" body="Files stay as they are and nothing is installed again. Settings with the same name come along, the rest start with the default." :width="500" @close="emit('close')">
    <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Field label="Move them to"><Select v-model="to" class="h-9" :options="options" placeholder="Pick a template" searchable /></Field>
      <p v-if="other" class="text-[13px] leading-[19px]">That is a template for another game. The files of these servers will most likely not work with it.</p>
      <div v-if="!list" class="grid gap-3"><Bone v-for="i in 3" :key="i" class="h-4 w-full" /></div>
      <p v-else-if="!list.length" class="text-[13px]">No server uses this template.</p>
      <div v-else class="scroll-thin max-h-[260px] divide-y divide-line overflow-y-auto rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
        <div class="px-3.5 py-2.5"><Check v-model="all" :indeterminate="picked.length > 0" label="All servers" :disabled="!free.length" /></div>
        <div v-for="s in list" :key="s.id" class="px-3.5 py-2.5"><Check :model-value="picked.includes(s.id)" :disabled="s.busy" :label="s.name" :hint="s.busy ? 'Busy right now' : `${s.owner}, on ${s.node}`" @update:model-value="flip(s.id)" /></div>
      </div>
      <Check v-if="own" v-model="keep" label="Keep start commands that were changed by hand" hint="Servers with the usual command get the one of the new template." />
    </div>
    <template #foot>
      <button type="button" class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <button type="button" class="btn btn-primary ml-auto h-8" :disabled="busy || !to || !picked.length" @click="move"><Spin v-if="busy" />{{ picked.length ? `Move ${count(picked.length, 'server')}` : 'Move servers' }}</button>
    </template>
  </Modal>
</template>
