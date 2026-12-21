<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import { toast } from '../../../lib/toast'
import { locations, type AdminNode } from '../../../lib/admin/data'
import { errorFor, locationIdOf, updateNode } from '../../../lib/api/admin'
import Spin from '../../../shell/ui/Spin.vue'

const props = defineProps<{ node: AdminNode }>()
const keys = ['name', 'location', 'fqdn', 'public', 'overMem', 'overDisk'] as const
type Draft = Pick<AdminNode, (typeof keys)[number]>
const pick = (): Draft => Object.fromEntries(keys.map((k) => [k, props.node[k]])) as Draft
const d = reactive<Draft>(pick())
const cap = reactive({ memory: props.node.memory, disk: props.node.disk, apiUrl: props.node.apiUrl ?? '' })
const capDirty = computed(() => Number(cap.memory !== props.node.memory) + Number(cap.disk !== props.node.disk) + Number(cap.apiUrl !== (props.node.apiUrl ?? '')))
const dirty = computed(() => keys.filter((k) => d[k] !== props.node[k]).length + capDirty.value)
const saving = ref(false)

function discard() {
  Object.assign(d, pick())
  Object.assign(cap, { memory: props.node.memory, disk: props.node.disk, apiUrl: props.node.apiUrl ?? '' })
}

async function save() {
  saving.value = true
  const ok = await updateNode(props.node, {
    name: d.name.trim(),
    fqdn: d.fqdn.trim(),
    locationId: locationIdOf(d.location),
    public: d.public,
    memoryOver: d.overMem,
    diskOver: d.overDisk,
    memoryMiB: Math.round(cap.memory * 1024),
    diskMiB: Math.round(cap.disk * 1024),
    apiUrl: cap.apiUrl.trim() || null,
  })
  saving.value = false
  if (ok) {
    discard()
    toast({ title: 'Saved', body: 'The panel uses the new values straight away.' })
  }
}
</script>

<template>
  <div class="grid gap-4">
    <Panel flush class="h-max">
      <template #head><h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Settings</h2></template>
      <div class="divide-y divide-line">
        <Row label="Name"><input v-model="d.name" class="field h-9 w-full" /><p v-if="errorFor('name')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('name') }}</p></Row>
        <Row label="Location"><Select v-model="d.location" class="h-9 w-full" :options="locations.map((l) => ({ value: l.id, label: l.name, hint: l.country }))" /></Row>
        <Row label="Address" hint="The domain people use for SFTP and game addresses."><input v-model="d.fqdn" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" /><p v-if="errorFor('fqdn')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('fqdn') }}</p></Row>
          <Row label="Room for servers" hint="How much memory and disk the panel can hand out on this node.">
            <div class="grid grid-cols-2 gap-2">
              <label class="field field-wrap h-9"><span class="text-[12px] text-ink-2">Memory</span><input v-model.number="cap.memory" type="number" min="0" class="num text-right" /><span class="text-[12px] text-ink-2">GB</span></label>
              <label class="field field-wrap h-9"><span class="text-[12px] text-ink-2">Disk</span><input v-model.number="cap.disk" type="number" min="0" class="num text-right" /><span class="text-[12px] text-ink-2">GB</span></label>
            </div>
          </Row>
          <Row label="Daemon address" hint="Where the panel reaches the daemon's API. The daemon fills this in when it connects.">
            <input v-model="cap.apiUrl" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" placeholder="https://node1.example.com:8080" />
            <p v-if="errorFor('apiUrl')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('apiUrl') }}</p>
          </Row>
        <Row label="Takes new servers" hint="Off hides it from the create flow. Running servers are not touched.">
          <Toggle v-model="d.public" />
        </Row>
        <Row label="Overallocation" hint="Let servers ask for more than the machine has, as a percentage. 0 is safest.">
          <div class="grid grid-cols-2 gap-2">
            <label class="field field-wrap h-9"><span class="text-[12px] text-ink-3">Memory</span><input v-model.number="d.overMem" type="number" min="0" max="100" class="num text-right" /><span class="text-[12px] text-ink-3">%</span></label>
            <label class="field field-wrap h-9"><span class="text-[12px] text-ink-3">Disk</span><input v-model.number="d.overDisk" type="number" min="0" max="100" class="num text-right" /><span class="text-[12px] text-ink-3">%</span></label>
          </div>
        </Row>
      </div>
      <template #foot>
        <span class="num pl-2 text-[12px] text-ink-3">{{ dirty ? `${dirty} ${dirty === 1 ? 'change' : 'changes'} not saved` : 'Up to date' }}</span>
        <button class="btn btn-quiet ml-auto h-8" :disabled="!dirty" @click="discard">Discard</button>
        <button class="btn btn-primary h-8" :disabled="!dirty || saving" @click="save"><Spin v-if="saving" />Save</button>
      </template>
    </Panel>

  </div>
</template>
