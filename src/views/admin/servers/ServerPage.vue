<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, reactive, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Bone from '../../../components/skel/Bone.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import SkelHead from '../../../shell/admin/ui/SkelHead.vue'
import TypeConfirm from '../../../shell/admin/ui/TypeConfirm.vue'
import { go, openServer } from '../../../lib/app/route'
import { canAdmin, deleteServer, limitsBody, reinstallServer, suspendServer, transferServer, updateServer } from '../../../lib/api/admin'
import { toast } from '../../../lib/toast'
import { nodeOf, nodes, serverOf, servers, templates, userOf, users } from '../../../lib/admin/data'
import { sub } from '../../../lib/admin/nav'
import { days, serverDot, serverText, softwareName } from '../../../lib/admin/ui'

const id = sub.value
const s = computed(() => serverOf(id))

const lim = reactive({ memory: 0, cpu: 0, disk: 0, databases: 0, backups: 0, ports: 0 })
const sync = () => s.value && Object.assign(lim, { memory: s.value.memory, cpu: s.value.cpu, disk: s.value.disk, databases: s.value.databases, backups: s.value.backups, ports: s.value.portLimit ?? 0 })
watch(s, sync, { immediate: true })
const dirty = computed(() => !!s.value && (lim.memory !== s.value.memory || lim.cpu !== s.value.cpu || lim.disk !== s.value.disk || lim.databases !== s.value.databases || lim.backups !== s.value.backups || lim.ports !== (s.value.portLimit ?? 0)))
const free = computed(() => {
  const n = nodeOf(s.value?.node)
  return n ? n.memory - servers.filter((x) => x.node === n.id && x.id !== id).reduce((a, x) => a + x.memory, 0) : 0
})

async function saveLimits() {
  const v = s.value
  if (!v) return
  if (await updateServer(v, { limits: { ...limitsBody(lim.memory, lim.cpu, lim.disk), databases: lim.databases, backups: lim.backups, ports: lim.ports } })) toast({ title: 'Limits saved', body: 'The node applies them on the next restart.' })
  sync()
}

const tplOpts = computed(() => templates.filter((t) => t.game === s.value?.game).map((t) => ({ value: t.id, label: t.name, hint: t.desc })))
const tpl = ref(s.value?.template ?? s.value?.software ?? '')
const template = computed(() => templates.find((t) => t.id === tpl.value))
const image = ref(template.value?.images.find((i) => i.label === s.value?.image)?.image ?? template.value?.images[0]?.image ?? '')
watch(template, (t) => (image.value = t?.images[0]?.image ?? ''))
const vals = reactive<Record<string, string>>({})
watch(template, (t) => t?.vars.forEach((v) => (vals[v.env] ??= v.value)), { immediate: true })
const startup = computed(() => (template.value?.startup ?? '').split(/(\{\{[A-Z_]+\}\})/g))

const owner = ref(String(s.value?.owner ?? ''))
watch(owner, async (o) => {
  const v = s.value
  if (!v || Number(o) === v.owner) return
  const was = userOf(v.owner)?.name
  if (await updateServer(v, { ownerId: o })) toast({ title: `${userOf(v.owner)?.name} owns ${v.name} now`, body: `${was} lost access.` })
  else owner.value = String(v.owner)
})

const target = ref(nodes.find((n) => n.id !== s.value?.node && n.status === 'online')?.id ?? '')
async function startMove() {
  const v = s.value
  if (!v) return
  const r = await transferServer(v, target.value)
  if (r) toast({ title: `Moving ${v.name}`, body: `It goes to ${r.to.name} on port ${r.allocation.port}. This page updates when it finishes.`, tone: 'info' })
}

async function suspend(on: boolean) {
  const v = s.value
  if (!v) return
  if (await suspendServer(v, on)) toast({ title: on ? `Suspended ${v.name}` : `Unsuspended ${v.name}`, body: on ? 'It stopped. The owner can see it but can’t start it.' : 'The owner can start it again.' })
}

const reinstall = ref(false)
async function doReinstall() {
  const v = s.value
  if (!v) return
  reinstall.value = false
  if (await reinstallServer(v)) toast({ title: `Reinstalling ${v.name}`, tone: 'info' })
}

const deleting = ref(false)
async function remove() {
  const v = s.value
  if (!v) return
  deleting.value = false
  if (!(await deleteServer(v))) return
  go('admin/servers')
  toast({ title: `Deleted ${v.name}`, body: 'Its files, backups and databases went with it.' })
}
</script>

<template>
  <div>
    <div v-if="!s" class="sheet mt-9">
      <Empty title="That server is gone" body="It may have been deleted, or the link is wrong."><button class="btn btn-quiet" @click="go('admin/servers')">Back to servers</button></Empty>
    </div>
    <Loaded v-else>
      <template #skeleton>
        <SkelHead back icon :actions="2" />
        <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div class="grid gap-4"><div v-for="i in 3" :key="i" class="sheet p-5"><Bone class="h-3 w-28" /><div class="mt-6 grid gap-5"><Bone v-for="j in 3" :key="j" class="h-8 w-full" /></div></div></div>
          <div class="grid content-start gap-4"><div v-for="i in 3" :key="i" class="sheet h-[180px] p-5"><Bone class="h-3 w-20" /></div></div>
        </div>
      </template>

      <PageHead :title="s.name" :back="{ n: 'Servers', to: 'admin/servers' }">
        <template #icon><ServerIcon :game="s.game" :loader="s.software" :size="30" /></template>
        <template #status>
          <span class="flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium text-ink-2"><StateIcon :tone="serverDot[s.status]" />{{ serverText[s.status] }}</span>
        </template>
        <template #body>{{ softwareName(s.game, s.software) }} {{ s.version }} on {{ nodeOf(s.node)?.name }} · owned by <button class="font-medium text-ink hover:underline" @click="go(`admin/users/${s.owner}`)">{{ userOf(s.owner)?.name }}</button></template>
        <button v-if="s.status === 'suspended'" class="btn btn-quiet" @click="suspend(false)"><Ico name="play" class="text-[14px]" />Unsuspend</button>
        <button v-else class="btn btn-quiet" @click="suspend(true)"><Ico name="ban" class="text-[14px]" />Suspend</button>
        <button v-if="canAdmin('admin')" class="btn btn-primary" @click="openServer('console', s.id)"><Ico name="console" class="text-[15px]" />Open console</button>
      </PageHead>

      <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
          <Panel flush>
            <template #head><h2 class="h2">Resources and limits</h2></template>
            <div class="divide-y divide-line">
              <Row label="Memory" :hint="`${free} GB free on ${nodeOf(s.node)?.name}`">
                <div class="flex items-center gap-3">
                  <input v-model.number="lim.memory" type="range" min="1" max="32" class="range flex-1" :style="{ '--p': `${((lim.memory - 1) / 31) * 100}%` }" />
                  <label class="field field-wrap h-8 w-24"><input v-model.number="lim.memory" type="number" class="num text-right" /><span class="text-[12px] text-ink-3">GB</span></label>
                </div>
                <p v-if="lim.memory > free" class="mt-1.5 flex items-center gap-1.5 text-[12px] text-warn"><Ico name="warning" class="text-[13px]" />More than the node has free. It only works with overallocation turned on.</p>
              </Row>
              <Row label="CPU" hint="100% is one full core.">
                <div class="flex items-center gap-3">
                  <input v-model.number="lim.cpu" type="range" min="50" max="800" step="50" class="range flex-1" :style="{ '--p': `${((lim.cpu - 50) / 750) * 100}%` }" />
                  <label class="field field-wrap h-8 w-24"><input v-model.number="lim.cpu" type="number" step="50" class="num text-right" /><span class="text-[12px] text-ink-3">%</span></label>
                </div>
              </Row>
              <Row label="Disk">
                <label class="field field-wrap h-8 w-32"><input v-model.number="lim.disk" type="number" class="num text-right" /><span class="text-[12px] text-ink-3">GB</span></label>
              </Row>
              <Row label="Extras" hint="How many the owner can make themselves.">
                <div class="grid grid-cols-3 gap-2">
                  <label class="field field-wrap h-8"><span class="text-[12px] text-ink-3">Databases</span><input v-model.number="lim.databases" type="number" class="num text-right" /></label>
                  <label class="field field-wrap h-8"><span class="text-[12px] text-ink-3">Backups</span><input v-model.number="lim.backups" type="number" class="num text-right" /></label>
                  <label class="field field-wrap h-8"><span class="text-[12px] text-ink-3">Ports</span><input v-model.number="lim.ports" type="number" class="num text-right" /></label>
                </div>
              </Row>
              <Row label="Ports">
                <div class="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-[12.5px]">
                  <span v-for="p in s.ports" :key="p" class="flex items-center gap-2"><span class="text-ink-3">{{ nodeOf(s.node)?.ip }}:</span>{{ p }}<span v-if="p === s.port" class="font-sans text-[11.5px] text-ink-3">primary</span></span>
                  <button class="font-sans text-[12.5px] font-medium text-ink-2 hover:text-ink" @click="go(`admin/nodes/${s.node}/ports`)">Node ports</button>
                </div>
              </Row>
            </div>
            <template #foot>
              <span class="pl-2 text-[12px] text-ink-3">{{ dirty ? 'Not saved yet' : 'Up to date' }}</span>
              <button class="btn btn-quiet ml-auto h-8" :disabled="!dirty" @click="sync">Discard</button>
              <button class="btn btn-primary h-8" :disabled="!dirty" @click="saveLimits">Save limits</button>
            </template>
          </Panel>

          <Panel flush>
            <template #head><h2 class="h2">Startup</h2></template>
            <template #actions><button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="go(`admin/templates/${tpl}`)">Template<Ico name="right" class="text-[13px]" /></button></template>
            <div class="divide-y divide-line">
              <Row label="Template"><Select v-model="tpl" class="pointer-events-none h-9 w-full" :options="tplOpts" /></Row>
              <Row label="Image"><Select v-model="image" class="pointer-events-none h-9 w-full" mono :options="(template?.images ?? []).map((i) => ({ value: i.image, label: i.label, hint: i.image }))" /></Row>
              <Row label="Command" hint="Set by the template. Variables fill in on start." stack>
                <div class="rounded-[var(--r-inner)] bg-surface px-3.5 py-3 font-mono text-[12px] leading-[20px] text-ink-2 shadow-[inset_0_0_0_1px_var(--color-line)]">
                  <template v-for="(p, i) in startup" :key="i"><span v-if="p.startsWith('{{')" class="rounded-[3px] bg-accent-tint px-0.5 text-accent-deep" :title="vals[p.slice(2, -2)] ?? 'Set by the panel'">{{ p }}</span><template v-else>{{ p }}</template></template>
                </div>
              </Row>
              <Row v-for="v in template?.vars ?? []" :key="v.env" :label="v.name" :hint="v.desc">
                <input v-model="vals[v.env]" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" readonly />
                <div class="mt-1 font-mono text-[11px] text-ink-3">{{ v.env }}</div>
              </Row>
            </div>
            <template #foot><span class="pl-2 text-[12px] text-ink-2">Change these from the server’s own settings.</span><button v-if="canAdmin('admin')" class="btn btn-quiet ml-auto h-8" @click="openServer('settings', id)">Open server settings</button></template>
          </Panel>

        </div>

        <div class="grid h-max min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:sticky lg:top-[76px]">
          <Panel title="Details" flush>
            <dl class="divide-y divide-line text-[12.5px]">
              <div class="flex h-10 items-center gap-3 px-4"><dt class="w-16 text-ink-3">ID</dt><dd class="min-w-0 truncate font-mono text-[12px]">{{ s.uuid }}</dd></div>
              <div class="flex h-10 items-center gap-3 px-4"><dt class="w-16 text-ink-3">Node</dt><dd><button class="hover:underline" @click="go(`admin/nodes/${s.node}`)">{{ nodeOf(s.node)?.name }}</button></dd></div>
              <div class="flex h-10 items-center gap-3 px-4"><dt class="w-16 text-ink-3">Image</dt><dd class="truncate">{{ s.image }}</dd></div>
              <div class="flex h-10 items-center gap-3 px-4"><dt class="w-16 text-ink-3">Made</dt><dd>{{ days(s.created) }}</dd></div>
              <div class="flex items-center gap-3 px-4 py-2"><dt class="w-16 shrink-0 text-ink-3">Owner</dt><dd class="min-w-0 flex-1"><Select v-model="owner" class="h-8 w-full" searchable :menu-width="260" :options="users.map((u) => ({ value: String(u.id), label: u.name, hint: u.email }))" /></dd></div>
            </dl>
          </Panel>

          <Panel title="Move to another node" flush>
            <div class="grid gap-3 px-4 py-4">
                <Select v-model="target" class="h-9" :options="nodes.filter((n) => n.id !== s!.node && (n.status === 'online' || (n.linked && n.status !== 'maintenance'))).map((n) => ({ value: n.id, label: n.name, hint: `${n.memory - Math.round(n.mem)} GB free` }))" />
                <p class="text-[12px] leading-[17px] text-ink-3">Files copy while it runs. It stops for about a minute at the end.</p>
            </div>
            <template #foot>
              <button class="btn btn-quiet ml-auto h-8" :disabled="!target" @click="startMove"><Ico name="swap" class="text-[14px]" />Move</button>
            </template>
          </Panel>

          <Panel flush>
            <div class="divide-y divide-line">
              <div class="flex items-center gap-3 px-4 py-3.5">
                <div class="min-w-0 flex-1"><div class="text-[13px] font-medium">Reinstall</div><div class="text-[12px] text-ink-3">Runs the install script again</div></div>
                <button class="btn btn-quiet h-8" @click="reinstall = true">Reinstall</button>
              </div>
              <div class="flex items-center gap-3 px-4 py-3.5">
                <div class="min-w-0 flex-1"><div class="text-[13px] font-medium text-bad">Delete</div><div class="text-[12px] text-ink-3">Files and backups go with it</div></div>
                <button class="btn btn-quiet h-8 text-bad" @click="deleting = true"><Ico name="trash" class="text-[14px]" />Delete</button>
              </div>
            </div>
          </Panel>
        </div>
      </div>

      <Dialog v-if="reinstall" :title="`Reinstall ${s.name}?`" body="It stops and runs the template’s install script again. Files stay, but anything the script downloads is replaced." @close="reinstall = false">
        <template #foot>
          <button class="btn btn-quiet h-8" @click="reinstall = false">Cancel</button>
          <button class="btn btn-primary ml-auto h-8" @click="doReinstall"><Ico name="restart" class="text-[14px]" />Reinstall</button>
        </template>
      </Dialog>
      <TypeConfirm v-if="deleting" :title="`Delete ${s.name}?`" :body="`${userOf(s.owner)?.name} loses it, along with its backups and databases.`" :word="s.name" action="Delete server" @close="deleting = false" @confirm="remove" />
    </Loaded>
  </div>
</template>
