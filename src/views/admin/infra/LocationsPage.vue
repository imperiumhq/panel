<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Modal from '../../../components/ui/Modal.vue'
import Panel from '../../../components/ui/Panel.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import RemoveDialog from './RemoveDialog.vue'
import { toast } from '../../../lib/toast'
import { canAdmin, errorFor, loadLocations, run, type ApiLocation } from '../../../lib/api/admin'
import { hostsTiedTo, infraApi, useLoad } from '../../../lib/api/admin-infra'

const cols = 'minmax(0,1.4fr) 140px minmax(0,1.2fr) 90px 32px'
const { data: list, error, load } = useLoad(infraApi.locations)

async function again() {
  await Promise.all([load(), loadLocations().catch(() => {})])
}

const form = ref<'add' | ApiLocation | null>(null)
const d = reactive({ short: '', name: '', country: '', note: '' })
const shortOk = computed(() => /^[a-z0-9][a-z0-9-]{0,31}$/.test(d.short.trim()))
const ok = computed(() => !!d.name.trim() && shortOk.value)
const busy = ref(false)

function open(l?: ApiLocation) {
  Object.assign(d, l ? { short: l.short, name: l.name, country: l.country, note: l.note } : { short: '', name: '', country: '', note: '' })
  form.value = l ?? 'add'
}
async function save() {
  const f = form.value
  if (!f || !ok.value || busy.value) return
  busy.value = true
  const b = { short: d.short.trim(), name: d.name.trim(), country: d.country.trim(), note: d.note.trim() }
  const r = await run('Could not save the location', () => (f === 'add' ? infraApi.addLocation(b) : infraApi.changeLocation(f.id, b)))
  busy.value = false
  if (!r) return
  form.value = null
  toast({ title: f === 'add' ? `Added ${r.name}` : 'Location saved' })
  again()
}
const removing = ref<ApiLocation | null>(null)
const tied = ref('')
async function askRemove(l: ApiLocation) {
  tied.value = l.nodes ? '' : await hostsTiedTo({ location: l.id })
  removing.value = l
}
const nodes = (n: number) => `${n} ${n === 1 ? 'node' : 'nodes'}`
const menu = (l: ApiLocation): MenuItem[] => [
  ...(canAdmin('admin.nodes.edit') ? [{ label: 'Edit', icon: 'edit', run: () => open(l) } as MenuItem] : []),
  { sep: true, label: '' },
  ...(canAdmin('admin.nodes.delete') ? [{ label: 'Remove', icon: 'trash', danger: true, run: () => void askRemove(l) } as MenuItem] : []),
]
</script>

<template>
  <div>
    <PageHead title="Locations" body="Group nodes by where they are. People pick a location when they make a server, and the panel picks the node with the most room there.">
      <button v-if="canAdmin('admin.nodes.edit')" class="btn btn-primary" @click="open()"><Ico name="plus" class="text-[15px]" />Add location</button>
    </PageHead>
    <Loaded :until="!!list || !!error">
      <template #skeleton><SkelTable :cols="cols" :n="4" :rows="4" :toolbar="false" /></template>
      <Panel flush>
        <template #head><h2 class="h2">Locations</h2><span v-if="list" class="num text-[12.5px] text-ink-2">{{ list.length }}</span></template>
        <Empty v-if="!list" title="Can't load the locations" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
        <Empty v-else-if="!list.length" title="No locations yet" body="Add one, then pick it in the configuration of your nodes." />
        <template v-else>
          <div class="ahead items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-2" :style="{ '--cols': cols }"><span>Location</span><span>Code</span><span>Note</span><span>Nodes</span><span /></div>
          <div v-for="l in list" :key="l.id" class="arow items-center gap-5 border-b border-line px-4 py-3 text-[12.5px] last:border-b-0" :style="{ '--cols': cols }">
            <div class="min-w-0"><div class="truncate text-[13px] font-medium">{{ l.name }}</div><div class="truncate text-[12px] text-ink-2">{{ l.country }}<span class="md:hidden">{{ l.country ? ', ' : '' }}{{ nodes(l.nodes) }}</span></div></div>
            <span class="truncate font-mono text-[12px] text-ink-2 max-md:hidden">{{ l.short }}</span>
            <span class="truncate text-ink-2 max-md:hidden">{{ l.note || 'None' }}</span>
            <span class="num text-ink-2 max-md:hidden">{{ l.nodes }}</span>
            <span class="flex justify-end"><Menu :items="menu(l)" /></span>
          </div>
        </template>
      </Panel>
    </Loaded>

    <Modal v-if="form" :title="form === 'add' ? 'Add a location' : `Edit ${form.name}`" :width="460" @close="!busy && (form = null)">
      <form class="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2" @submit.prevent="save">
        <Field label="Name" :error="errorFor('name')"><input v-model="d.name" class="field h-9 w-full" maxlength="64" placeholder="Frankfurt" /></Field>
        <Field label="Country" :error="errorFor('country')"><input v-model="d.country" class="field h-9 w-full" maxlength="64" placeholder="Germany" /></Field>
        <Field class="sm:col-span-2" label="Code" :error="errorFor('short') || (d.short && !shortOk ? 'Use lowercase letters, numbers and dashes.' : '')" hint="Short name for the API and billing systems."><input v-model="d.short" class="field h-9 w-full font-mono text-[12.5px]" maxlength="32" placeholder="eu-west" spellcheck="false" /></Field>
        <Field class="sm:col-span-2" label="Note" :error="errorFor('note')" hint="Only staff see this."><input v-model="d.note" class="field h-9 w-full" maxlength="255" placeholder="Datacenter or provider" /></Field>
        <button class="hidden" />
      </form>
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="busy" @click="form = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!ok || busy" @click="save"><Spin v-if="busy" />{{ form === 'add' ? 'Add location' : 'Save' }}</button>
      </template>
    </Modal>
    <RemoveDialog
      v-if="removing"
      :title="`Remove ${removing.name}?`"
      :body="removing.nodes ? `${nodes(removing.nodes)} ${removing.nodes === 1 ? 'is' : 'are'} in it. Put ${removing.nodes === 1 ? 'it' : 'them'} in another location first.` : `No node is in it. People can not pick it any more.${tied ? ` ${tied}` : ''}`"
      :work="() => infraApi.removeLocation(removing!.id)"
      @close="removing = null"
      @done="(toast({ title: `Removed ${removing.name}`, tone: 'info' }), (removing = null), again())"
    />
  </div>
</template>
