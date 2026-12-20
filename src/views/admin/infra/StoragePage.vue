<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, reactive, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Check from '../../../shell/ui/Check.vue'
import Field from '../../../shell/ui/Field.vue'
import Meter from '../../../shell/ui/Meter.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import Sealed from '../../../shell/admin/ui/Sealed.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import { toast } from '../../../lib/toast'
import { nodes, storages, type Storage, type StorageKind } from '../../../lib/admin/data'
import { gb } from '../../../lib/admin/ui'
import { live } from '../../../lib/api/client'
import { SET, errorFor, saveStorages } from '../../../lib/api/admin'

const kindName: Record<StorageKind, string> = { local: 'Node disk', s3: 'S3 compatible', b2: 'Backblaze B2' }
const sel = ref(storages[0]?.id ?? '')
const s = computed(() => storages.find((x) => x.id === sel.value))
const users = (st: Storage) => nodes.filter((n) => n.storage === st.id)
const secret = ref('')
const sealed = ref(true)

const testing = ref(false)
const result = ref<null | { ok: boolean; text: string }>(null)
watch(sel, () => ((secret.value = live ? (s.value?.sealed ? SET : '') : s.value?.kind === 'local' ? '' : 'sealed-secret-value'), (sealed.value = live ? !!s.value?.sealed : true), (result.value = null)), { immediate: true })
function test() {
  const st = s.value
  if (!st) return
  testing.value = true
  result.value = null
  setTimeout(() => {
    testing.value = false
    if (st.id === 's3') {
      result.value = { ok: false, text: 'Wrote a test file, but reading it back took 9.8 s. Backups may time out.' }
      st.ok = false
    } else {
      result.value = { ok: true, text: st.kind === 'local' ? 'The folder is writable on every node that uses it.' : `Wrote, read and deleted a test file in ${st.bucket}. 140 ms round trip.` }
      st.ok = true
      st.tested = 0
    }
  }, 1300)
}

const nodeSel = reactive<Record<string, boolean>>({})
watch(
  sel,
  () => {
    for (const n of nodes) nodeSel[n.id] = n.storage === sel.value
  },
  { immediate: true },
)

const saving = ref(false)
async function applyNodes() {
  const st = s.value
  if (!st) return
  if (live) {
    if (secret.value && secret.value !== SET) st.secret = secret.value
    saving.value = true
    const ok = await saveStorages()
    saving.value = false
    if (ok) {
      sel.value = storages.find((x) => x.name === st.name)?.id ?? storages[0]?.id ?? ''
      toast({ title: 'Saved', body: 'The next backups go to the new settings.' })
    }
    return
  }
  const before = nodes.map((n) => [n, n.storage] as const)
  for (const n of nodes) {
    if (nodeSel[n.id]) n.storage = st.id
    else if (n.storage === st.id) n.storage = 'local'
  }
  toast({ title: 'Saved', body: `${users(st).length} nodes back up to ${st.name}.`, action: { label: 'Undo', run: () => before.forEach(([n, v]) => (n.storage = v)) } })
}

function add() {
  const st: Storage = { id: `s${Date.now()}`, name: 'New storage', kind: 's3', bucket: '', region: 'us-east-1', endpoint: '', keyId: '', sealed: false, used: 0, quota: 0, keepDaily: 7, keepWeekly: 4, keepMonthly: 0, maxPerServer: 10, ok: false, tested: -1 }
  storages.push(st)
  sel.value = st.id
}

const retention = computed(() => {
  const st = s.value
  if (!st) return ''
  const parts = [st.keepDaily && `${st.keepDaily} daily`, st.keepWeekly && `${st.keepWeekly} weekly`, st.keepMonthly && `${st.keepMonthly} monthly`].filter(Boolean)
  const reach = st.keepMonthly ? `${st.keepMonthly} months` : st.keepWeekly ? `${st.keepWeekly} weeks` : `${st.keepDaily} days`
  return `Keeps ${parts.join(', ')}. The oldest backup is about ${reach} old.`
})
</script>

<template>
  <div>
    <PageHead title="Backup storage" body="Where server backups go. Each node sends its backups to one place. Offsite storage means a dead node loses nothing.">
      <button class="btn btn-primary" @click="add"><Ico name="plus" class="text-[15px]" />Add storage</button>
    </PageHead>
    <Loaded id="admin-storage">
      <template #skeleton>
        <div class="grid gap-4">
          <SkelTable cols="minmax(0,1.4fr) minmax(0,1fr) minmax(0,1fr) 110px" :n="4" :rows="3" :toolbar="false" />
          <div class="sheet h-[420px]" />
        </div>
      </template>
      <div class="grid gap-4">
        <Panel flush>
          <template #head><h2 class="h2">Destinations</h2></template>
          <div class="ahead items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-3" style="--cols: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr) 120px">
            <span>Storage</span><span>Used</span><span>Nodes</span><span>Status</span>
          </div>
          <button
            v-for="st in storages"
            :key="st.id"
            class="arow w-full items-center gap-5 border-b border-line px-4 py-3 text-left last:border-b-0"
            :class="sel === st.id ? 'bg-[color-mix(in_srgb,var(--color-accent)_5%,transparent)]' : 'hov'"
            style="--cols: minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr) 120px"
            @click="sel = st.id"
          >
            <span class="flex min-w-0 items-center gap-3">
              <Ico :name="st.kind === 'local' ? 'server' : 'cloud'" class="shrink-0 text-[16px] text-ink-3" />
              <span class="min-w-0">
                <span class="block truncate text-[13px] font-medium">{{ st.name }}</span>
                <span class="block truncate text-[12px] text-ink-3">{{ kindName[st.kind] }}<template v-if="st.bucket"> · <span class="font-mono text-[11.5px]">{{ st.bucket }}</span></template></span>
              </span>
            </span>
            <span class="min-w-0 max-md:hidden">
              <span class="num mb-1.5 block text-[11.5px] text-ink-2">{{ live ? `${st.backups ?? 0} backups` : `${gb(st.used)}${st.quota ? ` of ${gb(st.quota)}` : ''}` }}</span>
              <Meter v-if="st.quota" :value="(st.used / st.quota) * 100" />
              <span v-else class="block h-1 rounded-full well-fill" />
            </span>
            <span class="truncate text-[12.5px] text-ink-2 max-md:hidden">{{ live ? (st.isDefault ? 'Every node' : 'None') : users(st).map((n) => n.name).join(', ') || 'None yet' }}</span>
            <span v-if="live" class="flex items-center gap-2 text-[12.5px] text-ink-2"><StateIcon :tone="st.isDefault ? 'bg-good' : 'bg-edge'" />{{ st.isDefault ? 'Default' : /^\d+$/.test(st.id) ? 'Saved' : 'Not saved' }}</span>
            <span v-else class="flex items-center gap-2 text-[12.5px]" :class="st.ok ? 'text-ink-2' : 'text-warn'">
              <StateIcon :tone="st.tested < 0 ? 'bg-edge' : st.ok ? 'bg-good' : 'bg-warn'" />{{ st.tested < 0 ? 'Not tested' : st.ok ? 'Working' : 'Slow' }}
            </span>
          </button>
          <div v-if="!storages.length" class="px-4 py-8 text-center text-[12.5px] text-ink-2">No backup storage yet. Backups stay on each node’s disk until you add some.</div>
        </Panel>

        <Transition name="tab" mode="out-in">
          <Panel v-if="s" :key="s.id" flush>
            <template #head><h2 class="h2">{{ s.name }}</h2></template>
            <template #actions>
              <button v-if="!live" class="btn btn-quiet" :disabled="testing" @click="test"><Spin v-if="testing" /><Ico v-else name="activity" class="text-[14px]" />Test connection</button>
            </template>
            <Transition name="tab">
              <div v-if="result" class="flex items-start gap-3 border-b border-line px-5 py-3">
                <Ico :name="result.ok ? 'check' : 'warning'" class="mt-px text-[15px]" :class="result.ok ? 'text-good' : 'text-warn'" />
                <div class="text-[13px]"><span class="font-medium">{{ result.ok ? 'It works' : 'It works, but slowly' }}.</span> <span class="text-ink-2">{{ result.text }}</span></div>
              </div>
            </Transition>
            <div class="divide-y divide-line">
              <Row label="Name"><input v-model="s.name" class="field h-9 w-full" /></Row>
              <Row v-if="live" label="Default" hint="Servers back up here unless their node says otherwise.">
                <Check :model-value="!!s.isDefault" @update:model-value="(v: boolean) => storages.forEach((x) => (x.isDefault = v && x.id === s!.id))">Use this one by default</Check>
              </Row>
              <Row label="Kind">
                <Seg v-model="s.kind" size="md" :options="[{ id: 'local', label: 'Node disk' }, { id: 's3', label: 'S3 compatible' }, { id: 'b2', label: 'Backblaze B2' }]" />
              </Row>
              <template v-if="s.kind === 'local'">
                <Row label="Folder" hint="On each node that uses this storage."><input v-model="s.bucket" class="field h-9 w-full font-mono text-[12.5px]" /></Row>
              </template>
              <template v-else>
                <Row label="Bucket">
                  <div class="grid gap-3 sm:grid-cols-2">
                    <Field label="Bucket name" :error="errorFor('destinations')"><input v-model="s.bucket" class="field h-9 font-mono text-[12.5px]" spellcheck="false" placeholder="my-backups" /></Field>
                    <Field label="Region"><input v-model="s.region" class="field h-9 font-mono text-[12.5px]" spellcheck="false" /></Field>
                    <Field class="sm:col-span-2" label="Endpoint" :hint="s.kind === 'b2' ? 'Shown on the bucket page in Backblaze.' : 'Leave empty for AWS. Wasabi, R2 and MinIO need one.'"><input v-model="s.endpoint" class="field h-9 font-mono text-[12.5px]" spellcheck="false" :placeholder="s.kind === 'b2' ? 's3.eu-central-003.backblazeb2.com' : 's3.amazonaws.com'" /></Field>
                  </div>
                </Row>
                <Row :label="s.kind === 'b2' ? 'Application key' : 'Access key'" hint="Sealed once saved. Nobody can read it back, only replace it.">
                  <div class="grid gap-3">
                    <Field :label="s.kind === 'b2' ? 'Key ID' : 'Access key ID'"><input v-model="s.keyId" class="field h-9 font-mono text-[12.5px]" spellcheck="false" /></Field>
                    <Field :label="s.kind === 'b2' ? 'Application key' : 'Secret access key'"><Sealed v-model="secret" v-model:sealed="sealed" class="h-9" @save="toast({ title: 'Key sealed' })" /></Field>
                  </div>
                </Row>
              </template>
              <Row label="Retention" :hint="retention">
                <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Field label="Daily"><input v-model.number="s.keepDaily" type="number" min="0" class="field num h-9" /></Field>
                  <Field label="Weekly"><input v-model.number="s.keepWeekly" type="number" min="0" class="field num h-9" /></Field>
                  <Field label="Monthly"><input v-model.number="s.keepMonthly" type="number" min="0" class="field num h-9" /></Field>
                  <Field label="Per server"><input v-model.number="s.maxPerServer" type="number" min="1" class="field num h-9" /></Field>
                </div>
              </Row>
              <Row v-if="!live" label="Nodes using it" hint="A node can send backups to one place.">
                <div class="grid gap-2.5 sm:grid-cols-2">
                  <Check v-for="n in nodes" :key="n.id" v-model="nodeSel[n.id]" :hint="n.storage !== s.id && n.storage ? `Now: ${storages.find((x) => x.id === n.storage)?.name}` : undefined">{{ n.name }}</Check>
                </div>
              </Row>
            </div>
            <template #foot>
              <span class="pl-2 text-[12px] text-ink-3">Changes apply to the next backup. Old backups stay where they are.</span>
              <button class="btn btn-primary ml-auto h-8" :disabled="saving" @click="applyNodes"><Spin v-if="saving" />Save</button>
            </template>
          </Panel>
        </Transition>
      </div>
    </Loaded>
  </div>
</template>

<style scoped>
.tab-enter-active,
.tab-leave-active {
  transition:
    opacity 0.18s var(--ease-out-soft),
    transform 0.26s var(--ease-out-soft);
}
.tab-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.tab-leave-to {
  opacity: 0;
}
</style>
