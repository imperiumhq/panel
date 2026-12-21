<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, reactive, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Modal from '../../../components/ui/Modal.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Check from '../../../shell/ui/Check.vue'
import Field from '../../../shell/ui/Field.vue'
import Password from '../../../shell/ui/Password.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import RemoveDialog from './RemoveDialog.vue'
import { toast } from '../../../lib/toast'
import { canAdmin, errorFor, fieldErrors, run, type ApiDestination } from '../../../lib/api/admin'
import { infraApi, useLoad } from '../../../lib/api/admin-infra'
import { message } from '../../../lib/api/client'
import { withStorage } from '../../../lib/admin/storage-list'
import { cloudConfig, cloudOf, endpointHint, endpointLike, keySaved, kindName, knownRegion, privateHint, usualPathStyle } from '../../../lib/storage-form'

const cols = 'minmax(0, 1.4fr) minmax(0, 0.7fr) minmax(0, 1.1fr) 130px'
const { data, error, load } = useLoad(async () => {
  const [list, options] = await Promise.all([infraApi.storages(), infraApi.options()])
  return { list, nodes: options.nodes }
})
const list = computed(() => data.value?.list ?? [])
const nodes = computed(() => data.value?.nodes ?? [])
const nodeName = (id: string) => nodes.value.find((n) => n.id === id)?.name ?? id

const NEW = 'new'
const sel = ref('')
const saved = computed(() => list.value.find((x) => x.id === sel.value) ?? null)

type Num = number | ''
const num = (v: unknown, or = 0) => (typeof v === 'number' ? v : or)
const from = (d: ApiDestination | null) => {
  const c = cloudOf(d)
  return { name: d?.name ?? 'Backup storage', kind: d?.kind ?? ('s3' as ApiDestination['kind']), isDefault: d ? d.isDefault : !list.value.length, nodes: [...(d?.nodes ?? [])], cloud: { ...c, region: c.region || (d ? '' : 'us-east-1') }, keepDaily: num(d?.config.keepDaily, d ? 0 : 7) as Num, keepWeekly: num(d?.config.keepWeekly, d ? 0 : 4) as Num, keepMonthly: num(d?.config.keepMonthly) as Num, maxPerServer: num(d?.config.maxPerServer) as Num }
}
const s = reactive(from(null))
const start = ref('')
function reset() {
  Object.assign(s, from(saved.value))
  start.value = JSON.stringify(s)
  replacing.value = !keySaved(saved.value)
  for (const k of Object.keys(fieldErrors)) delete fieldErrors[k]
}
const replacing = ref(true)
const dirty = computed(() => sel.value === NEW || JSON.stringify(s) !== start.value)
watch(sel, () => {
  reset()
  test.value = ''
})
watch(data, (d) => {
  if (!d) return
  if (sel.value === NEW || d.list.some((x) => x.id === sel.value)) return
  sel.value = d.list.find((x) => x.failing)?.id ?? d.list[0]?.id ?? ''
}, { immediate: true })

const leaving = ref<string | null>(null)
function choose(id: string) {
  if (id === sel.value) return
  if (dirty.value && sel.value) leaving.value = id
  else sel.value = id
}
function leave() {
  sel.value = leaving.value ?? ''
  leaving.value = null
}
function discard() {
  if (sel.value === NEW) sel.value = list.value[0]?.id ?? ''
  else reset()
}

const test = ref<'' | 'busy' | 'ok' | 'bad'>('')
const said = ref('')

const own = computed(() => list.value.flatMap((x) => (x.isDefault ? [] : (x.nodes ?? []))))
function used(d: ApiDestination) {
  if (d.isDefault) return own.value.length ? 'Every other node' : 'Every node'
  return (d.nodes ?? []).map(nodeName).join(', ') || 'None'
}
const takenBy = (id: string) => list.value.find((x) => x.id !== sel.value && !x.isDefault && (x.nodes ?? []).includes(id))
function pick(id: string, on: boolean) {
  s.nodes = on ? [...s.nodes, id] : s.nodes.filter((n) => n !== id)
}
const when = (t: string) => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
const count = (n: number) => `${n} ${n === 1 ? 'backup' : 'backups'}`

const keepOk = computed(() => [s.keepDaily, s.keepWeekly, s.keepMonthly, s.maxPerServer].every((v) => v === '' || (Number.isInteger(v) && v >= 0)))
const ok = computed(() => !!s.name.trim() && keepOk.value && (s.kind === 'local' || (!!s.cloud.bucket.trim() && !!s.cloud.keyId.trim() && (!!s.cloud.secret.trim() || !replacing.value) && (s.kind === 's3' || !!s.cloud.endpoint.trim()))))
const missing = computed(() => (ok.value ? '' : !s.name.trim() ? 'It needs a name.' : !keepOk.value ? 'Use whole numbers for what to keep.' : 'Fill in the bucket and its key.'))

const saving = ref(false)
async function save(quiet = false) {
  if (saving.value || !ok.value) return false
  saving.value = true
  const keep = { keepDaily: Number(s.keepDaily), keepWeekly: Number(s.keepWeekly), keepMonthly: Number(s.keepMonthly), maxPerServer: Number(s.maxPerServer) }
  const before = new Set(list.value.map((x) => x.id))
  const id = sel.value === NEW ? null : sel.value
  const mine = { id, name: s.name.trim(), kind: s.kind, isDefault: s.isDefault, nodes: s.nodes, config: s.kind === 'local' ? keep : { ...cloudConfig({ ...s.cloud, kind: s.kind }), ...keep } }
  const r = await run('Could not save the storage', async () => {
    const now = await infraApi.storages()
    now.forEach((x) => before.add(x.id))
    return infraApi.saveStorages(withStorage(now, mine))
  })
  saving.value = false
  if (!r) return false
  data.value = { list: r, nodes: nodes.value }
  sel.value = id ?? r.find((x) => !before.has(x.id))?.id ?? r[0]?.id ?? ''
  reset()
  if (!quiet) toast({ title: 'Storage saved', body: 'The next backups follow it.' })
  return true
}
async function check() {
  if (test.value === 'busy') return
  test.value = 'busy'
  if (dirty.value && !(await save(true))) return void (test.value = '')
  test.value = 'busy'
  const id = sel.value
  try {
    const r = await infraApi.testStorage(id)
    if (id !== sel.value) return
    said.value = r.message
    test.value = r.ok ? 'ok' : 'bad'
  } catch (e) {
    said.value = message(e)
    test.value = 'bad'
  }
  load()
}

const removing = ref<ApiDestination | null>(null)
const removeText = computed(() => {
  const d = removing.value
  if (!d) return ''
  if (d.kind !== 'local' && d.backups) return `${count(d.backups)} went to it. The panel only lets go of it when none are left there, so delete them first.`
  const next = d.isDefault ? list.value.find((x) => x.id !== d.id) : null
  return `${next ? `${next.name} becomes the default. ` : list.value.length === 1 ? 'Backups then stay on the disk of each node. ' : 'Its nodes use the default from now on. '}The bucket itself is not touched.`
})
async function remove() {
  const r = await infraApi.removeStorage(removing.value!.id)
  data.value = { list: r, nodes: nodes.value }
}
function removed() {
  toast({ title: `Removed ${removing.value?.name}`, tone: 'info' })
  removing.value = null
}

const retention = computed(() => {
  const [d, w, m] = [Number(s.keepDaily), Number(s.keepWeekly), Number(s.keepMonthly)]
  const parts = [d && `${d} daily`, w && `${w} weekly`, m && `${m} monthly`].filter(Boolean)
  if (!parts.length) return 'Scheduled backups are only removed when a server is over its backup limit.'
  const reach = m ? `${m} months` : w ? `${w} weeks` : `${d} days`
  return `Keeps ${parts.join(', ')}, so about ${reach} back. Only scheduled backups are removed, never locked ones or ones made by hand.`
})
</script>

<template>
  <div>
    <PageHead title="Backup storage" body="Where server backups go. Each node sends its backups to one place. In cloud storage they outlive the node.">
      <button v-if="canAdmin('admin.resources.edit')" class="btn btn-primary" :disabled="!data || sel === NEW" @click="choose(NEW)"><Ico name="plus" class="text-[15px]" />Add storage</button>
    </PageHead>
    <Loaded :until="!!data || !!error">
      <template #skeleton>
        <div class="grid grid-cols-[minmax(0,1fr)] gap-4"><SkelTable :cols="cols" :n="4" :rows="3" :toolbar="false" /><div class="sheet h-[420px]" /></div>
      </template>
      <div v-if="!data" class="sheet"><Empty title="Can't load the backup storage" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty></div>
      <div v-else class="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Panel flush>
          <template #head><h2 class="h2">Storage</h2></template>
          <Empty v-if="!list.length" title="No backup storage yet" body="Backups stay on the disk of each node until you add some. If that machine is lost, they are lost too." />
          <template v-else>
            <div class="ahead items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-2" :style="{ '--cols': cols }"><span>Storage</span><span>Backups</span><span>Nodes</span><span>Status</span></div>
            <button v-for="d in list" :key="d.id" class="arow w-full items-center gap-5 border-b border-line px-4 py-3 text-left last:border-b-0" :class="sel === d.id ? 'bg-[color-mix(in_srgb,var(--color-accent)_5%,transparent)]' : 'hov'" :style="{ '--cols': cols }" :aria-pressed="sel === d.id" @click="choose(d.id)">
              <span class="flex min-w-0 items-center gap-3">
                <Ico :name="d.kind === 'local' ? 'server' : 'cloud'" class="shrink-0 text-[16px] text-ink-3" />
                <span class="min-w-0"><span class="block truncate text-[13px] font-medium">{{ d.name }}</span><span class="block truncate text-[12px] text-ink-2">{{ kindName[d.kind] }}<template v-if="d.config.bucket">, <span class="font-mono text-[11.5px]">{{ d.config.bucket }}</span></template></span></span>
              </span>
              <span class="num truncate text-[12.5px] text-ink-2 max-md:hidden">{{ d.backups }}</span>
              <span class="truncate text-[12.5px] text-ink-2 max-md:hidden">{{ used(d) }}</span>
              <span class="flex items-center gap-2 text-[12.5px]"><Ico v-if="d.failing" name="warning" class="text-[14px] text-bad" /><StateIcon v-else :tone="d.isDefault ? 'bg-good' : 'bg-edge'" />{{ d.failing ? 'Uploads fail' : d.isDefault ? 'Default' : d.nodes?.length ? 'In use' : 'Not used' }}</span>
            </button>
          </template>
        </Panel>

        <Panel v-if="sel" :key="sel" flush :lock="!canAdmin('admin.resources.edit')">
          <template #head><h2 class="h2">{{ sel === NEW ? 'New storage' : saved?.name }}</h2></template>
          <template v-if="saved && canAdmin('admin.resources.delete')" #actions><button class="btn h-8 px-2 text-[12.5px] text-bad" @click="removing = saved"><Ico name="trash" class="text-[14px]" />Remove</button></template>
          <div class="divide-y divide-line">
            <p v-if="saved?.failing" class="flex items-start gap-2 px-5 py-3.5 text-[13px] leading-[19px]" role="alert">
              <Ico name="warning" class="mt-[3px] shrink-0 text-[14px] text-bad" /><span class="min-w-0 break-words">Uploads have failed since {{ when(saved.failing.since) }}. {{ saved.failing.error }} Until this works, backups stay on the nodes, and each server keeps only its newest three unsent scheduled ones.</span>
            </p>
            <Row label="Name"><input v-model="s.name" class="field h-9 w-full" maxlength="64" /></Row>
            <Row label="Kind"><Seg v-model="s.kind" size="md" :options="[{ id: 's3', label: 'S3 compatible' }, { id: 'b2', label: 'Backblaze B2' }, { id: 'local', label: 'Node disk' }]" /></Row>
            <Row label="Used by">
              <div class="grid justify-items-start gap-2.5">
                <Check v-model="s.isDefault" :disabled="!!saved?.isDefault" :hint="saved?.isDefault ? 'Make another one the default to change this.' : undefined">Every node without its own storage</Check>
                <template v-if="!s.isDefault">
                  <Check v-for="n in nodes" :key="n.id" :model-value="s.nodes.includes(n.id)" :hint="takenBy(n.id) ? `Uses ${takenBy(n.id)!.name} now` : undefined" @update:model-value="(v: boolean) => pick(n.id, v)">{{ n.name }}</Check>
                </template>
              </div>
            </Row>
            <template v-if="s.kind !== 'local'">
              <Row label="Bucket">
                <div class="grid gap-3 sm:grid-cols-2">
                  <Field class="sm:col-span-2" label="Endpoint" :hint="endpointHint(s.kind)"><input v-model="s.cloud.endpoint" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" :placeholder="endpointLike(s.kind)" /></Field>
                  <Field label="Bucket name" :error="errorFor('destinations')"><input v-model="s.cloud.bucket" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" placeholder="my-backups" /></Field>
                  <Field label="Region">
                    <input v-if="knownRegion(s.cloud.endpoint)" :value="knownRegion(s.cloud.endpoint)" disabled class="field h-9 w-full font-mono text-[12.5px]" aria-label="Region, taken from the endpoint" />
                    <input v-else v-model="s.cloud.region" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" placeholder="us-east-1" />
                  </Field>
                  <Field class="sm:col-span-2" label="Folder" hint="Optional. Useful when the bucket holds other things too."><input v-model="s.cloud.prefix" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" placeholder="imperium" /></Field>
                  <Check class="sm:col-span-2" :model-value="s.cloud.pathStyle ?? usualPathStyle(s.cloud.endpoint)" hint="Turn it off only if your provider asks for the bucket in the host name." @update:model-value="(v: boolean) => (s.cloud.pathStyle = v)">Put the bucket name in the path</Check>
                  <Check class="sm:col-span-2" :model-value="!!s.cloud.privateNetwork" :hint="privateHint" @update:model-value="(v: boolean) => (s.cloud.privateNetwork = v)">On a private network</Check>
                </div>
              </Row>
              <Row :label="s.kind === 'b2' ? 'Application key' : 'Access key'">
                <div class="grid gap-3">
                  <Field :label="s.kind === 'b2' ? 'Key ID' : 'Access key ID'"><input v-model="s.cloud.keyId" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" autocomplete="off" /></Field>
                  <Field :label="s.kind === 'b2' ? 'Application key' : 'Secret access key'" hint="Kept encrypted. Nobody can read it back, only replace it.">
                    <div v-if="!replacing" class="field flex h-9 items-center gap-2 pr-1"><Ico name="lock" class="text-[13px] text-ink-3" /><span class="min-w-0 flex-1 truncate text-ink-2">Saved</span><button type="button" class="btn h-7 px-2 text-[12px]" @click="replacing = true">Replace</button></div>
                    <div v-else class="flex items-center gap-2">
                      <Password v-model="s.cloud.secret" :tall="false" class="h-9 min-w-0 flex-1" placeholder="Paste it here" autocomplete="off" />
                      <button v-if="keySaved(saved)" type="button" class="btn h-8 px-2 text-[12.5px]" @click="((replacing = false), (s.cloud.secret = ''))">Keep the saved one</button>
                    </div>
                  </Field>
                </div>
              </Row>
              <Row label="Test">
                <button type="button" class="btn btn-quiet h-9" :disabled="saving || test === 'busy' || !ok" @click="check"><Spin v-if="test === 'busy'" /><Ico v-else name="cloud" class="text-[14px]" />{{ dirty ? 'Save and test' : 'Test it' }}</button>
                <p v-if="test === 'ok' || test === 'bad'" class="mt-2.5 flex items-start gap-2 text-[12.5px] leading-[18px]" role="status"><Ico :name="test === 'ok' ? 'check' : 'warning'" class="mt-px text-[14px]" :class="test === 'ok' ? 'text-good' : 'text-bad'" /><span class="min-w-0 break-words">{{ said }}</span></p>
                <p v-else class="mt-2 text-[12px] leading-[17px] text-ink-2">A node writes, reads and deletes a small file.</p>
              </Row>
            </template>
            <Row label="What to keep">
              <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Field label="Daily"><input v-model.number="s.keepDaily" type="number" min="0" class="field num h-9 w-full" /></Field>
                <Field label="Weekly"><input v-model.number="s.keepWeekly" type="number" min="0" class="field num h-9 w-full" /></Field>
                <Field label="Monthly"><input v-model.number="s.keepMonthly" type="number" min="0" class="field num h-9 w-full" /></Field>
                <Field label="Per server"><input v-model.number="s.maxPerServer" type="number" min="0" class="field num h-9 w-full" /></Field>
              </div>
              <p class="mt-2 text-[12px] leading-[17px] text-ink-2">{{ retention }}{{ Number(s.maxPerServer) ? '' : ' 0 per server is no limit.' }}</p>
            </Row>
          </div>
          <template #foot>
            <span class="pl-2 text-[12px] leading-[17px] text-ink-2">{{ missing || (dirty ? 'Not saved yet' : 'Old backups stay where they are') }}</span>
            <button class="btn btn-quiet ml-auto h-8" :disabled="!dirty || saving" @click="discard">Discard</button>
            <button class="btn btn-primary h-8" :disabled="!dirty || saving || !ok" @click="save()"><Spin v-if="saving" />Save</button>
          </template>
        </Panel>
      </div>
    </Loaded>

    <Modal v-if="leaving !== null" title="Leave without saving?" body="What you changed on this storage is lost." @close="leaving = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="leaving = null">Keep editing</button>
        <button class="btn btn-primary ml-auto h-8" @click="leave">Leave</button>
      </template>
    </Modal>
    <RemoveDialog v-if="removing" :title="`Remove ${removing.name}?`" :body="removeText" :work="remove" @close="removing = null" @done="removed" />
  </div>
</template>
