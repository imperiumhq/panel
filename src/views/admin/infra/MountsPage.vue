<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Copy from '../../../components/cross/Copy.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Modal from '../../../components/ui/Modal.vue'
import Panel from '../../../components/ui/Panel.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Check from '../../../shell/ui/Check.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import RemoveDialog from './RemoveDialog.vue'
import { canAdmin, errorFor, run, type ApiMount } from '../../../lib/api/admin'
import { infraApi, useLoad, type ResourceOptions } from '../../../lib/api/admin-infra'
import { allows } from '../../../lib/admin/mounts'
import { toast } from '../../../lib/toast'

const cols = 'minmax(0,1.1fr) minmax(0,1.4fr) minmax(0,1.1fr) 32px'
const { data, error, load } = useLoad(async () => {
  const [mounts, options] = await Promise.all([infraApi.mounts(), infraApi.options()])
  return { mounts, options }
})
const mounts = computed(() => data.value?.mounts ?? [])
const options = computed<ResourceOptions>(() => data.value?.options ?? { nodes: [], templates: [], locations: [] })
const nodeName = computed(() => new Map(options.value.nodes.map((n) => [n.id, n])))
const tplName = computed(() => new Map(options.value.templates.map((t) => [t.id, t.name])))
const names = (ids: string[], of: (id: string) => string | undefined, none: string) => (ids.length ? ids.map((id) => of(id) ?? id).slice(0, 3).join(', ') + (ids.length > 3 ? ` and ${ids.length - 3} more` : '') : none)
const old = (m: ApiMount) => m.nodes.map((id) => nodeName.value.get(id)).filter((n) => n?.mounts === false).map((n) => n!.name)
const refuses = (n: { mounts: boolean | null; allowed?: string[] | null } | undefined, source: string) => !!n && n.mounts !== false && Array.isArray(n.allowed) && !allows(n.allowed, source)
const closedTo = (m: ApiMount) => m.nodes.map((id) => nodeName.value.get(id)).filter((n) => refuses(n, m.source)).map((n) => n!.name)
const who = (m: ApiMount) => (m.userMountable ? `Owners can turn it on: ${names(m.templates, (id) => tplName.value.get(id), 'no template picked')}` : m.templates.length ? `Every server with ${names(m.templates, (id) => tplName.value.get(id), '')}` : 'Only servers staff give it to')

const form = ref<'add' | ApiMount | null>(null)
const d = reactive({ name: '', description: '', source: '', target: '', readOnly: true, userMountable: false })
const nodeSel = ref<Record<string, boolean>>({})
const tplSel = ref<Record<string, boolean>>({})
const tplFind = ref('')
const clean = (p: string) => p.trim().replace(/\/+$/, '')
const full = (p: string) => /^\/[^\0]+$/.test(p.trim()) && !p.split('/').includes('..')
const closed = ['/etc/imperium', '/var/lib/imperium', '/etc/pterodactyl', '/var/lib/pterodactyl', '/srv/daemon-data', '/proc', '/sys', '/dev', '/boot', '/root', '/etc/ssh', '/var/run/docker.sock', '/run']
const blocked = (p: string) => closed.some((b) => clean(p) === b || clean(p).startsWith(`${b}/`) || b.startsWith(`${clean(p)}/`))
const sourceBad = computed(() => (!d.source.trim() ? '' : !full(d.source) ? 'Use a full path like /srv/shared/maps.' : blocked(d.source) ? 'Servers can not get this folder, it belongs to the system or to Imperium.' : ''))
const targetBad = computed(() => (!d.target.trim() ? '' : !full(d.target) ? 'Use a full path like /home/container/maps.' : clean(d.target) === '/home/container' ? 'Pick a folder inside it, like /home/container/maps.' : ''))
const ok = computed(() => !!d.name.trim() && !!clean(d.source) && !!clean(d.target) && !sourceBad.value && !targetBad.value)
const busy = ref(false)
const chosen = (o: Record<string, boolean>) => Object.keys(o).filter((k) => o[k])
const tpls = computed(() => {
  const t = tplFind.value.trim().toLowerCase()
  return options.value.templates.filter((x) => !t || `${x.name} ${x.game}`.toLowerCase().includes(t) || tplSel.value[x.id])
})
const line = computed(() => `allowed_mounts = ["${clean(d.source) || '/srv/shared/maps'}"]`)

function open(m?: ApiMount) {
  Object.assign(d, m ? { name: m.name, description: m.description, source: m.source, target: m.target, readOnly: m.readOnly, userMountable: m.userMountable } : { name: '', description: '', source: '', target: '', readOnly: true, userMountable: false })
  nodeSel.value = Object.fromEntries((m?.nodes ?? []).map((id) => [id, true]))
  tplSel.value = Object.fromEntries((m?.templates ?? []).map((id) => [id, true]))
  tplFind.value = ''
  form.value = m ?? 'add'
}
async function save() {
  const f = form.value
  if (!f || !ok.value || busy.value) return
  busy.value = true
  const b = { ...d, name: d.name.trim(), description: d.description.trim(), source: clean(d.source), target: clean(d.target), nodes: chosen(nodeSel.value), templates: chosen(tplSel.value) }
  const r = await run('Could not save the mount', () => (f === 'add' ? infraApi.addMount(b) : infraApi.changeMount(f.id, b)))
  busy.value = false
  if (!r) return
  form.value = null
  toast({ title: f === 'add' ? `Added ${r.name}` : `Saved ${r.name}`, body: 'Servers get it at their next start.' })
  load()
}
const removing = ref<ApiMount | null>(null)
const menu = (m: ApiMount): MenuItem[] => [
  ...(canAdmin('admin.resources.edit') ? [{ label: 'Edit', icon: 'edit', run: () => open(m) } as MenuItem] : []),
  { sep: true, label: '' },
  ...(canAdmin('admin.resources.delete') ? [{ label: 'Remove', icon: 'trash', danger: true, run: () => (removing.value = m) } as MenuItem] : []),
]
</script>

<template>
  <div>
    <PageHead title="Mounts" body="Share a folder of a node with its servers, like maps or a mod cache. Only the servers you pick get it.">
      <button v-if="canAdmin('admin.resources.edit')" class="btn btn-primary" :disabled="!data" @click="open()"><Ico name="plus" class="text-[15px]" />Add mount</button>
    </PageHead>
    <Loaded :until="!!data || !!error">
      <template #skeleton><SkelTable :cols="cols" :n="4" :rows="3" :h="76" :toolbar="false" /></template>
      <Panel flush>
        <template #head><h2 class="h2">Mounts</h2><span v-if="data" class="num text-[12.5px] text-ink-2">{{ mounts.length }}</span></template>
        <Empty v-if="!data" title="Can't load the mounts" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
        <Empty v-else-if="!mounts.length" title="No mounts yet" body="Mounts are optional. Most panels never need one." />
        <template v-else>
          <div class="ahead items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-2" :style="{ '--cols': cols }"><span>Mount</span><span>Folder</span><span>Who gets it</span><span /></div>
          <div v-for="m in mounts" :key="m.id" class="arow items-start gap-x-5 gap-y-2 border-b border-line px-4 py-3 text-[12.5px] leading-[18px] last:border-b-0" :style="{ '--cols': cols }">
            <div class="min-w-0"><div class="truncate text-[13px] font-medium">{{ m.name }}</div><div v-if="m.description" class="break-words text-ink-2">{{ m.description }}</div></div>
            <div class="min-w-0 max-md:order-3 max-md:col-span-2">
              <div class="truncate font-mono text-[12px]">{{ m.source }}</div>
              <div class="truncate text-ink-2">as <span class="font-mono text-[12px]">{{ m.target }}</span>, {{ m.readOnly ? 'read only' : 'servers can change it' }}</div>
            </div>
            <div class="min-w-0 max-md:order-4 max-md:col-span-2">
              <div class="break-words">{{ who(m) }}</div>
              <div class="break-words text-ink-2">On {{ names(m.nodes, (id) => nodeName.get(id)?.name, 'no node, so nobody gets it') }}</div>
              <div v-if="old(m).length" class="flex items-start gap-1.5 text-ink-2"><Ico name="warning" class="mt-[3px] text-[12px] text-warn" />{{ old(m).join(', ') }} needs a newer daemon for mounts</div>
              <div v-if="closedTo(m).length" class="flex items-start gap-1.5 text-ink-2"><Ico name="warning" class="mt-[3px] text-[12px] text-warn" />{{ closedTo(m).join(', ') }} {{ closedTo(m).length === 1 ? 'does' : 'do' }} not allow this folder yet</div>
            </div>
            <span class="flex justify-end"><Menu :items="menu(m)" /></span>
          </div>
        </template>
        <template #foot><span class="pl-2 text-[12px] leading-[17px] text-ink-2">Each node also has to allow the folder in its own settings. A change there shows here within a minute.</span></template>
      </Panel>
    </Loaded>

    <Modal v-if="form" :title="form === 'add' ? 'Add a mount' : `Edit ${form.name}`" :width="580" @close="!busy && (form = null)">
      <form class="grid grid-cols-[minmax(0,1fr)] gap-4" @submit.prevent="save">
        <div class="grid gap-3 sm:grid-cols-2">
          <Field label="Name" :error="errorFor('name')"><input v-model="d.name" class="field h-9 w-full" maxlength="64" placeholder="Shared maps" /></Field>
          <Field label="Description" :error="errorFor('description')"><input v-model="d.description" class="field h-9 w-full" maxlength="500" placeholder="What is in it" /></Field>
          <Field label="Folder on the node" :error="sourceBad || errorFor('source')"><input v-model="d.source" class="field h-9 w-full font-mono text-[12px]" placeholder="/srv/shared/maps" spellcheck="false" /></Field>
          <Field label="Where servers see it" :error="targetBad || errorFor('target')"><input v-model="d.target" class="field h-9 w-full font-mono text-[12px]" placeholder="/home/container/maps" spellcheck="false" /></Field>
        </div>
        <div class="grid gap-2">
          <p class="text-[12.5px] leading-[18px] text-ink-2">The folder has to exist on the node, and the node has to allow it. Put it under [servers] in games.toml there, then restart imperiumd:</p>
          <div class="inset flex items-center gap-2 py-1 pl-3.5 pr-1"><code class="scroll-thin min-w-0 flex-1 overflow-x-auto whitespace-nowrap py-1.5 font-mono text-[12px]">{{ line }}</code><Copy :text="line" /></div>
        </div>
        <div class="divide-y divide-line rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
          <div class="flex items-center gap-4 px-3.5 py-3"><span class="min-w-0 flex-1"><span class="block text-[13px]">Read only</span><span class="block text-[12px] leading-[17px] text-ink-2">Servers can read the files but not change them.</span></span><Toggle v-model="d.readOnly" type="button" aria-label="Read only" /></div>
          <div class="flex items-center gap-4 px-3.5 py-3"><span class="min-w-0 flex-1"><span class="block text-[13px]">Owners decide</span><span class="block text-[12px] leading-[17px] text-ink-2">{{ d.userMountable ? 'Owners with a template below can turn it on in their server settings.' : 'Every server with a template below gets it. Staff can give it to others.' }}</span></span><Toggle v-model="d.userMountable" type="button" aria-label="Owners decide" /></div>
        </div>
        <div>
          <div class="mb-2 text-[12.5px] font-medium">Nodes</div>
          <p v-if="!options.nodes.length" class="text-[12.5px] text-ink-2">There are no nodes yet.</p>
          <div v-else class="grid gap-2.5 rounded-[var(--r-inner)] px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--color-line)] sm:grid-cols-2">
            <Check v-for="n in options.nodes" :key="n.id" :model-value="!!nodeSel[n.id]" :hint="n.mounts === false ? 'Needs a newer daemon first' : !n.allowed || !clean(d.source) || sourceBad ? undefined : refuses(n, clean(d.source)) ? 'Does not allow this folder yet' : 'Allows this folder'" @update:model-value="(v: boolean) => (nodeSel[n.id] = v)">{{ n.name }}</Check>
          </div>
        </div>
        <div>
          <div class="mb-2 flex items-center justify-between gap-3"><span class="text-[12.5px] font-medium">Templates</span><label v-if="options.templates.length > 9" class="field field-wrap h-7 w-44"><Ico name="search" class="text-[13px] text-ink-3" /><input v-model="tplFind" placeholder="Search" /></label></div>
          <div class="scroll-thin grid max-h-[220px] gap-2.5 overflow-y-auto rounded-[var(--r-inner)] px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--color-line)] sm:grid-cols-2">
            <p v-if="!tpls.length" class="text-[12.5px] text-ink-2">No template matches.</p>
            <Check v-for="t in tpls" :key="t.id" :model-value="!!tplSel[t.id]" @update:model-value="(v: boolean) => (tplSel[t.id] = v)">{{ t.name }}</Check>
          </div>
        </div>
        <button class="hidden" />
      </form>
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="busy" @click="form = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!ok || busy" @click="save"><Spin v-if="busy" />{{ form === 'add' ? 'Add mount' : 'Save' }}</button>
      </template>
    </Modal>
    <RemoveDialog v-if="removing" :title="`Remove ${removing.name}?`" body="Servers lose the folder at their next start. The files on the node stay where they are." :work="() => infraApi.removeMount(removing!.id)" @close="removing = null" @done="(toast({ title: `Removed ${removing.name}`, tone: 'info' }), (removing = null), load())" />
  </div>
</template>
