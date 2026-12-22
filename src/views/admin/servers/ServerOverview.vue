<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Copy from '../../../components/cross/Copy.vue'
import Panel from '../../../components/ui/Panel.vue'
import Meter from '../../../shell/ui/Meter.vue'
import Spin from '../../../shell/ui/Spin.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import DeleteServer from './DeleteServer.vue'
import OwnerPick from './OwnerPick.vue'
import { canAdmin, errorFor, run } from '../../../lib/api/admin'
import { changeServer, serversApi, type Person, type ServerDetail } from '../../../lib/api/admin-servers'
import { size } from '../../../lib/admin/server-form'
import { days } from '../../../lib/admin/ui'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import Modal from '../../../components/ui/Modal.vue'

const props = defineProps<{ server: ServerDetail }>()
const emit = defineEmits<{ changed: [] }>()
const s = computed(() => props.server)

const d = reactive({ name: '', description: '', externalId: '', owner: null as Person | null })
const was = computed(() => ({ name: s.value.name, description: s.value.description, externalId: s.value.externalId ?? '', owner: s.value.owner.id }))
function reset() {
  Object.assign(d, { ...was.value, owner: { id: s.value.owner.id, username: s.value.owner.username, name: '' } })
}
watch(() => JSON.stringify(was.value), reset, { immediate: true })
const ownerNew = computed(() => !!d.owner && d.owner.id !== was.value.owner)
const dirty = computed(() => d.name !== was.value.name || d.description !== was.value.description || d.externalId !== was.value.externalId || !d.owner || ownerNew.value)
const ok = computed(() => !!d.name.trim() && !!d.owner)
const saving = ref(false)
const handing = ref(false)

async function save() {
  if (!ok.value || saving.value) return
  if (ownerNew.value && !handing.value) return void (handing.value = true)
  handing.value = false
  saving.value = true
  const w = was.value
  const done = await changeServer(
    s.value,
    {
      ...(d.name !== w.name ? { name: d.name.trim() } : {}),
      ...(d.description !== w.description ? { description: d.description.trim() } : {}),
      ...(d.externalId !== w.externalId ? { externalId: d.externalId.trim() || null } : {}),
      ...(ownerNew.value ? { ownerId: d.owner!.id } : {}),
    },
    'Details saved',
    ownerNew.value ? `${d.owner!.username} owns it now.` : undefined,
  )
  saving.value = false
  if (done) emit('changed')
}

const live = computed(() => s.value.live)
const known = computed(() => !!live.value && live.value.power !== 'unknown')
const on = computed(() => known.value && live.value!.power !== 'offline' && live.value!.power !== 'crashed')
const disk = computed(() => s.value.nodeSays?.disk?.usedMiB ?? (known.value ? live.value!.diskMiB : null))
const pct = (v: number, of: number) => (of > 0 ? (v / of) * 100 : 0)
const of = (used: string, most: string) => `${used} ${most ? `of ${most}` : ''}`.trim()
const uses = computed(() => {
  const l = s.value.limits
  return [
    { k: 'Processor', v: on.value ? of(`${Math.round(live.value!.cpuPct)}%`, l.cpuPct ? `${l.cpuPct}%` : '') : '', p: on.value ? pct(live.value!.cpuPct, l.cpuPct) : 0 },
    { k: 'Memory', v: on.value ? of(size(live.value!.memMiB), l.memoryMiB ? size(l.memoryMiB) : '') : '', p: on.value ? pct(live.value!.memMiB, l.memoryMiB) : 0 },
    { k: 'Disk', v: disk.value === null ? '' : of(size(disk.value), l.diskMiB ? size(l.diskMiB) : ''), p: disk.value === null ? 0 : pct(disk.value, l.diskMiB) },
  ]
})
const players = computed(() => (!known.value || live.value!.players === null ? 'Not known' : String(live.value!.players)))

const facts = computed(() => [
  { k: 'ID', v: s.value.id, copy: s.value.id },
  { k: 'Full ID', v: s.value.uuid, copy: s.value.uuid },
  { k: 'Address', v: s.value.address || 'No port', copy: s.value.address },
  { k: 'Node', v: s.value.node.name, to: canAdmin('admin.nodes.read') ? `admin/nodes/${s.value.node.id}` : '' },
  { k: 'Template', v: s.value.template.name, to: canAdmin('admin.templates.read') ? `admin/templates/${s.value.template.id}` : '' },
  { k: 'Made', v: days((Date.now() - Date.parse(s.value.createdAt)) / 864e5) },
  { k: 'Installed', v: s.value.installedAt ? days((Date.now() - Date.parse(s.value.installedAt)) / 864e5) : 'Not yet' },
])

const reinstalling = ref(false)
const working = ref(false)
async function reinstall() {
  if (working.value) return
  working.value = true
  const r = await run(`Could not reinstall ${s.value.name}`, () => serversApi.reinstall(s.value.id))
  working.value = false
  reinstalling.value = false
  if (r) toast({ title: `Reinstalling ${s.value.name}`, tone: 'info' })
  emit('changed')
}
const held = computed(() => ['installing', 'restoring', 'transferring', 'suspended'].includes(s.value.status ?? '') || !!s.value.task)
const deleting = ref(false)
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
    <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
      <Panel title="Right now" flush>
        <div class="grid gap-5 px-4 py-4 sm:grid-cols-3">
          <div v-for="u in uses" :key="u.k" class="min-w-0">
            <div class="mb-2 flex items-baseline justify-between gap-2 text-[12.5px]"><span class="text-ink-2">{{ u.k }}</span><span class="num truncate font-medium">{{ u.v || (known ? 'Off' : 'Not known') }}</span></div>
            <Meter :value="u.p" />
          </div>
        </div>
        <div class="flex items-baseline justify-between gap-3 border-t border-line px-4 py-3 text-[12.5px]"><span class="text-ink-2">Players online</span><span class="num font-medium">{{ players }}</span></div>
      </Panel>

      <Panel title="Details" flush :lock="!canAdmin('admin.servers.edit')">
        <form class="divide-y divide-line" @submit.prevent="save">
          <Row label="Name"><input v-model="d.name" class="field h-9 w-full" maxlength="64" autocomplete="off" /><p v-if="errorFor('name')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('name') }}</p></Row>
          <Row label="Description"><textarea v-model="d.description" rows="2" maxlength="500" class="field block h-auto w-full resize-none py-2 leading-[19px]" /></Row>
          <Row label="Owner"><OwnerPick v-if="canAdmin('admin.servers')" v-model="d.owner" /><span v-else class="flex h-9 items-center text-[13px]">{{ s.owner.username }}</span><p v-if="!d.owner || errorFor('ownerId')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('ownerId') || 'A server needs an owner.' }}</p></Row>
          <Row label="External ID"><input v-model="d.externalId" class="field h-9 w-full font-mono text-[12.5px]" maxlength="191" spellcheck="false" autocomplete="off" /><p class="mt-1.5 text-[12px]" :class="errorFor('externalId') ? 'text-bad' : 'text-ink-2'">{{ errorFor('externalId') || 'Links it to an order in your billing system. Optional.' }}</p></Row>
          <button class="hidden" />
        </form>
        <template #foot>
          <span class="pl-2 text-[12px] text-ink-2">{{ dirty ? 'Not saved yet' : 'Up to date' }}</span>
          <button class="btn btn-quiet ml-auto h-8" :disabled="!dirty || saving" @click="reset">Discard</button>
          <button class="btn btn-primary h-8" :disabled="!dirty || !ok || saving" @click="save"><Spin v-if="saving" />Save</button>
        </template>
      </Panel>
    </div>

    <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
      <Panel title="About" flush>
        <dl class="divide-y divide-line text-[12.5px]">
          <div v-for="f in facts" :key="f.k" class="flex h-10 items-center gap-3 pl-4 pr-2">
            <dt class="w-20 shrink-0 text-ink-2">{{ f.k }}</dt>
            <dd class="min-w-0 flex-1 truncate" :class="f.copy !== undefined && 'font-mono text-[12px]'">
              <button v-if="f.to" class="max-w-full truncate hover:underline" @click="go(f.to)">{{ f.v }}</button>
              <template v-else>{{ f.v }}</template>
            </dd>
            <Copy v-if="f.copy" :text="f.copy" />
          </div>
        </dl>
      </Panel>

      <Panel v-if="canAdmin('admin.servers.delete')" flush>
        <div class="divide-y divide-line">
          <div class="flex items-center gap-3 px-4 py-3.5">
            <div class="min-w-0 flex-1"><div class="text-[13px] font-medium">Reinstall</div><div class="text-[12px] leading-[17px] text-ink-2">{{ on ? 'Stops it and runs the install script again' : 'Runs the install script again' }}</div></div>
            <button class="btn btn-quiet h-8" :disabled="held" @click="reinstalling = true">Reinstall</button>
          </div>
          <div class="flex items-center gap-3 px-4 py-3.5">
            <div class="min-w-0 flex-1"><div class="text-[13px] font-medium text-bad">Delete</div><div class="text-[12px] leading-[17px] text-ink-2">Its files, databases and backups go too</div></div>
            <button class="btn btn-quiet h-8 text-bad" @click="deleting = true"><Ico name="trash" class="text-[14px]" />Delete</button>
          </div>
        </div>
      </Panel>
    </div>

    <Modal v-if="handing && d.owner" :title="`Give ${s.name} to ${d.owner.username}?`" :body="`${s.owner.username} loses access to it. People they invited keep theirs.`" @close="handing = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="handing = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="save">Change the owner</button>
      </template>
    </Modal>
    <Modal v-if="reinstalling" :title="`Reinstall ${s.name}?`" :body="`${on ? 'It stops first, and players are disconnected. ' : ''}The template's install script runs again. Files stay, but the script can replace the ones it downloads. Make a backup first if you are not sure.`" @close="reinstalling = false">
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="working" @click="reinstalling = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="working" @click="reinstall"><Spin v-if="working" /><Ico v-else name="restart" class="text-[14px]" />Reinstall</button>
      </template>
    </Modal>
    <DeleteServer v-if="deleting" :server="s" @close="deleting = false" />
  </div>
</template>
