<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Field from '../../../shell/ui/Field.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { locations, nodes, servers, type Location } from '../../../lib/admin/data'

const cols = 'minmax(0,1.4fr) 120px minmax(0,1fr) 90px 90px 32px'
const nodesIn = (l: Location) => nodes.filter((n) => n.location === l.id)
const serversIn = (l: Location) => servers.filter((s) => nodesIn(l).some((n) => n.id === s.node)).length

const editing = ref<Location | null>(null)
const isNew = ref(false)
const d = ref<Location>({ id: '', name: '', country: '', code: '', note: '' })
const first = ref<HTMLInputElement>()
const idTaken = computed(() => isNew.value && locations.some((l) => l.id === d.value.id.trim()))
const valid = computed(() => d.value.name.trim() && /^[a-z0-9-]{2,24}$/.test(d.value.id.trim()) && !idTaken.value)

function open(l?: Location) {
  isNew.value = !l
  editing.value = l ?? ({} as Location)
  d.value = l ? { ...l } : { id: '', name: '', country: '', code: '', note: '' }
  nextTick(() => first.value?.focus())
}

function save() {
  if (!valid.value) return
  if (isNew.value) {
    const l = { ...d.value, id: d.value.id.trim(), code: d.value.code.toUpperCase().slice(0, 2) }
    locations.push(l)
    toast({ title: `Added ${l.name}`, action: { label: 'Undo', run: () => locations.splice(locations.indexOf(l), 1) } })
  } else if (editing.value) {
    const before = { ...editing.value }
    Object.assign(editing.value, d.value)
    const t = editing.value
    toast({ title: 'Saved', action: { label: 'Undo', run: () => Object.assign(t, before) } })
  }
  editing.value = null
}

function remove(l: Location) {
  if (nodesIn(l).length) return toast({ title: 'Move its nodes first', body: `${nodesIn(l).length} nodes are in ${l.name}.`, tone: 'bad' })
  const i = locations.indexOf(l)
  locations.splice(i, 1)
  toast({ title: `Removed ${l.name}`, tone: 'info', action: { label: 'Undo', run: () => locations.splice(i, 0, l) } })
}
</script>

<template>
  <div>
    <PageHead title="Locations" body="Group nodes by where they are. People pick a location when they make a server, and the panel picks the least busy node in it.">
      <button class="btn btn-primary" @click="open()"><Ico name="plus" class="text-[15px]" />Add location</button>
    </PageHead>
    <Loaded id="admin-locations">
      <template #skeleton><SkelTable :cols="cols" :n="5" :rows="5" :toolbar="false" /></template>
      <Panel flush>
        <template #head><h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">All locations</h2><span class="num text-[12.5px] text-ink-3">{{ locations.length }}</span></template>
        <Empty v-if="!locations.length" title="No locations yet" body="Add one, then put nodes in it." />
        <template v-else>
          <div class="hidden items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-3 md:grid" :style="{ gridTemplateColumns: cols }">
            <span>Location</span><span>Code</span><span>Note</span><span>Nodes</span><span>Servers</span><span />
          </div>
          <TransitionGroup name="row" tag="div">
            <div v-for="l in locations" :key="l.id" class="lrow grid items-center gap-5 border-b border-line px-4 py-3 last:border-b-0" :style="{ '--cols': cols }">
              <div class="flex min-w-0 items-center gap-3">
                <span class="num w-6 shrink-0 font-mono text-[11.5px] font-medium text-ink-3">{{ l.code }}</span>
                <div class="min-w-0">
                  <div class="truncate text-[13px] font-medium">{{ l.name }}</div>
                  <div class="truncate text-[12px] text-ink-3">{{ l.country }}</div>
                </div>
              </div>
              <span class="truncate font-mono text-[12px] text-ink-2 max-md:hidden">{{ l.id }}</span>
              <span class="truncate text-[12.5px] text-ink-2 max-md:hidden">{{ l.note || '–' }}</span>
              <button class="num text-left text-[12.5px] text-ink-2 hover:text-ink max-md:hidden" @click="go('admin/nodes')">{{ nodesIn(l).length }}</button>
              <span class="num text-[12.5px] text-ink-2 max-md:hidden">{{ serversIn(l) }}</span>
              <div class="flex items-center justify-end gap-3">
                <span class="num text-[12px] text-ink-3 md:hidden">{{ nodesIn(l).length }} nodes</span>
                <Menu :items="[{ label: 'Edit', icon: 'edit', run: () => open(l) }, { sep: true, label: '' }, { label: 'Remove', icon: 'trash', danger: true, run: () => remove(l) }]" />
              </div>
            </div>
          </TransitionGroup>
        </template>
      </Panel>
    </Loaded>

    <Dialog v-if="editing" :title="isNew ? 'Add a location' : `Edit ${editing.name}`" :width="460" @close="editing = null">
      <form class="grid gap-4" @submit.prevent="save">
        <div class="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><input ref="first" v-model="d.name" class="field h-9" placeholder="Frankfurt" /></Field>
          <Field label="Country"><input v-model="d.country" class="field h-9" placeholder="Germany" /></Field>
          <Field label="Code" :error="idTaken ? 'Already used.' : ''" hint="Lowercase, used in the API."><input v-model="d.id" class="field h-9 font-mono" placeholder="eu-west" :disabled="!isNew" spellcheck="false" /></Field>
          <Field label="Country code"><input v-model="d.code" maxlength="2" class="field h-9 font-mono uppercase" placeholder="DE" /></Field>
        </div>
        <Field label="Note" hint="Only admins see this."><input v-model="d.note" class="field h-9" placeholder="Datacenter or provider" /></Field>
        <button class="hidden" />
      </form>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="editing = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!valid" @click="save">{{ isNew ? 'Add location' : 'Save' }}</button>
      </template>
    </Dialog>
  </div>
</template>

<style scoped>
.lrow {
  grid-template-columns: minmax(0, 1fr) auto;
}
@media (min-width: 768px) {
  .lrow {
    grid-template-columns: var(--cols);
  }
}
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
