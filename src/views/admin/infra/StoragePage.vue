<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Check from '../../../shell/ui/Check.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import Sealed from '../../../shell/admin/ui/Sealed.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import { toast } from '../../../lib/toast'
import { nodes, storages, type Storage } from '../../../lib/admin/data'
import { SET, adminApi, errorFor, saveStorages } from '../../../lib/api/admin'
import { message } from '../../../lib/api/client'
import { endpointHint, endpointLike, kindName, knownRegion, privateHint, usualPathStyle } from '../../../lib/storage-form'

const sel = ref(storages[0]?.id ?? '')
const s = computed(() => storages.find((x) => x.id === sel.value))
const secret = ref('')
const sealed = ref(true)

watch(sel, () => ((secret.value = s.value?.sealed ? SET : ''), (sealed.value = !!s.value?.sealed)), { immediate: true })

const test = ref<'' | 'busy' | 'ok' | 'bad'>('')
const said = ref('')
watch(sel, () => (test.value = ''))

const saved = (st: Storage) => /^\d+$/.test(st.id)
const own = computed(() => storages.flatMap((x) => (x.isDefault ? [] : (x.nodes ?? []))))
function used(st: Storage) {
  if (st.isDefault) return own.value.length ? 'Every other node' : 'Every node'
  return (st.nodes ?? []).map((id) => nodes.find((n) => n.id === id)?.name ?? id).join(', ') || 'None'
}
function pick(id: string, on: boolean) {
  for (const x of storages) x.nodes = (x.nodes ?? []).filter((n) => n !== id)
  if (on && s.value) s.value.nodes = [...(s.value.nodes ?? []), id]
}

const when = (t: string) => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })

const saving = ref(false)
async function applyNodes(quiet = false) {
  const st = s.value
  if (!st) return false
  if (secret.value && secret.value !== SET) st.secret = secret.value
  saving.value = true
  const ok = await saveStorages()
  saving.value = false
  if (ok) {
    sel.value = storages.find((x) => x.name === st.name)?.id ?? storages[0]?.id ?? ''
    if (!quiet) toast({ title: 'Saved', body: 'The next backups go to the new settings.' })
  }
  return ok
}

async function check() {
  if (test.value === 'busy') return
  test.value = 'busy'
  if (!(await applyNodes(true))) return (test.value = '')
  try {
    const r = await adminApi.testDestination(sel.value)
    said.value = r.message
    test.value = r.ok ? 'ok' : 'bad'
  } catch (e) {
    said.value = message(e)
    test.value = 'bad'
  }
}

function add() {
  const st: Storage = { id: `s${Date.now()}`, name: 'New storage', kind: 's3', bucket: '', region: 'us-east-1', endpoint: '', keyId: '', sealed: false, keepDaily: 7, keepWeekly: 4, keepMonthly: 0, maxPerServer: 0 }
  storages.push(st)
  sel.value = st.id
}

const retention = computed(() => {
  const st = s.value
  if (!st) return ''
  const parts = [st.keepDaily && `${st.keepDaily} daily`, st.keepWeekly && `${st.keepWeekly} weekly`, st.keepMonthly && `${st.keepMonthly} monthly`].filter(Boolean)
  if (!parts.length) return "Scheduled backups are only removed when a server is over its backup limit."
  const reach = st.keepMonthly ? `${st.keepMonthly} months` : st.keepWeekly ? `${st.keepWeekly} weeks` : `${st.keepDaily} days`
  return `Keeps ${parts.join(', ')}, so about ${reach} back. Only scheduled backups are removed, never locked ones or ones made by hand.`
})
</script>

<template>
  <div>
    <PageHead title="Backup storage" body="Where server backups go. Each node sends its backups to one place. With cloud storage they outlive the node.">
      <button class="btn btn-primary" @click="add"><Ico name="plus" class="text-[15px]" />Add storage</button>
    </PageHead>
    <Loaded>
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
            <span>Storage</span><span>Backups</span><span>Nodes</span><span>Status</span>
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
            <span class="num min-w-0 text-[12.5px] text-ink-2 max-md:hidden">{{ `${st.backups ?? 0} backups` }}</span>
            <span class="truncate text-[12.5px] text-ink-2 max-md:hidden">{{ used(st) }}</span>
            <span class="flex items-center gap-2 text-[12.5px] text-ink-2"><Ico v-if="st.failing" name="warning" class="text-[14px] text-bad" /><StateIcon v-else :tone="st.isDefault ? 'bg-good' : 'bg-edge'" />{{ st.failing ? 'Uploads fail' : st.isDefault ? 'Default' : saved(st) ? 'Saved' : 'Not saved' }}</span>
          </button>
          <div v-if="!storages.length" class="px-4 py-8 text-center text-[12.5px] text-ink-2">No backup storage yet. Backups stay on each node’s disk until you add some.</div>
        </Panel>

        <Transition name="tab" mode="out-in">
          <Panel v-if="s" :key="s.id" flush>
            <template #head><h2 class="h2">{{ s.name }}</h2></template>
            <div class="divide-y divide-line">
              <p v-if="s.failing" class="flex items-start gap-2 px-4 py-3.5 text-[12.5px] leading-[18px]" role="status">
                <Ico name="warning" class="mt-px shrink-0 text-[14px] text-bad" /><span class="min-w-0 break-words">Uploads have failed since {{ when(s.failing.since) }}. {{ s.failing.error }} Until this works, backups stay on the nodes, and each server keeps only its newest three unsent scheduled ones.</span>
              </p>
              <Row label="Name"><input v-model="s.name" class="field h-9 w-full" /></Row>
              <Row label="Default" hint="Servers back up here unless their node says otherwise.">
                <Check :model-value="!!s.isDefault" @update:model-value="(v: boolean) => storages.forEach((x) => (x.isDefault = v && x.id === s!.id))">Use this one by default</Check>
              </Row>
              <Row v-if="!s.isDefault && nodes.length" label="Nodes" hint="These use this storage instead of the default.">
                <div class="grid justify-items-start gap-2.5">
                  <Check v-for="n in nodes" :key="n.id" :model-value="(s.nodes ?? []).includes(n.id)" @update:model-value="(v: boolean) => pick(n.id, v)">{{ n.name }}</Check>
                </div>
              </Row>
              <Row label="Kind">
                <Seg v-model="s.kind" size="md" :options="[{ id: 'local', label: 'Node disk' }, { id: 's3', label: 'S3 compatible' }, { id: 'b2', label: 'Backblaze B2' }]" />
              </Row>
              <template v-if="s.kind !== 'local'">
                <Row label="Bucket">
                  <div class="grid gap-3 sm:grid-cols-2">
                    <Field label="Bucket name" :error="errorFor('destinations')"><input v-model="s.bucket" class="field h-9 font-mono text-[12.5px]" spellcheck="false" placeholder="my-backups" /></Field>
                    <Field label="Region">
                      <input v-if="knownRegion(s.endpoint)" :value="knownRegion(s.endpoint)" disabled class="field h-9 font-mono text-[12.5px]" aria-label="Region, taken from the endpoint" />
                      <input v-else v-model="s.region" class="field h-9 font-mono text-[12.5px]" spellcheck="false" placeholder="us-east-1" />
                    </Field>
                    <Field class="sm:col-span-2" label="Endpoint" :hint="endpointHint(s.kind)"><input v-model="s.endpoint" class="field h-9 font-mono text-[12.5px]" spellcheck="false" :placeholder="endpointLike(s.kind)" /></Field>
                    <Field class="sm:col-span-2" label="Folder" hint="Optional. Useful when the bucket holds other things too."><input v-model="s.prefix" class="field h-9 font-mono text-[12.5px]" spellcheck="false" placeholder="imperium" /></Field>
                    <Check class="sm:col-span-2" :model-value="s.pathStyle ?? usualPathStyle(s.endpoint)" hint="Turn it off only if your provider asks for the bucket in the host name." @update:model-value="(v: boolean) => (s!.pathStyle = v)">Put the bucket name in the path</Check>
                    <Check class="sm:col-span-2" :model-value="!!s.privateNetwork" :hint="privateHint" @update:model-value="(v: boolean) => (s!.privateNetwork = v)">On a private network</Check>
                  </div>
                </Row>
                <Row :label="s.kind === 'b2' ? 'Application key' : 'Access key'" hint="Sealed once saved. Nobody can read it back, only replace it.">
                  <div class="grid gap-3">
                    <Field :label="s.kind === 'b2' ? 'Key ID' : 'Access key ID'"><input v-model="s.keyId" class="field h-9 font-mono text-[12.5px]" spellcheck="false" /></Field>
                    <Field :label="s.kind === 'b2' ? 'Application key' : 'Secret access key'"><Sealed v-model="secret" v-model:sealed="sealed" class="h-9" @save="toast({ title: 'Key sealed' })" /></Field>
                  </div>
                </Row>
                <Row label="Test" hint="Writes, reads and deletes a small file from a node.">
                  <button type="button" class="btn btn-quiet h-9" :disabled="saving || test === 'busy'" @click="check"><Spin v-if="test === 'busy'" /><Ico v-else name="cloud" class="text-[14px]" />Save and test</button>
                  <p v-if="test === 'ok' || test === 'bad'" class="mt-2.5 flex items-start gap-2 text-[12.5px] leading-[18px]" role="status">
                    <Ico :name="test === 'ok' ? 'check' : 'warning'" class="mt-px text-[14px]" :class="test === 'ok' ? 'text-good' : 'text-bad'" /><span class="min-w-0 break-words">{{ said }}</span>
                  </p>
                </Row>
              </template>
              <Row label="Retention" :hint="retention">
                <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Field label="Daily"><input v-model.number="s.keepDaily" type="number" min="0" class="field num h-9" /></Field>
                  <Field label="Weekly"><input v-model.number="s.keepWeekly" type="number" min="0" class="field num h-9" /></Field>
                  <Field label="Monthly"><input v-model.number="s.keepMonthly" type="number" min="0" class="field num h-9" /></Field>
                  <Field label="Per server"><input v-model.number="s.maxPerServer" type="number" min="0" class="field num h-9" /></Field>
                </div>
              </Row>
            </div>
            <template #foot>
              <span class="pl-2 text-[12px] text-ink-3">Changes apply to the next backup. Old backups stay where they are.</span>
              <button class="btn btn-primary ml-auto h-8" :disabled="saving" @click="applyNodes()"><Spin v-if="saving" />Save</button>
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
