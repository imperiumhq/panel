<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Check from '../../../shell/ui/Check.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Field from '../../../shell/ui/Field.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import { toast } from '../../../lib/toast'
import { mounts, nodeOf, nodes, templateOf, templates, type Mount } from '../../../lib/admin/data'

const open = ref(false)
const edit = ref<Mount | null>(null)
const d = ref<Omit<Mount, 'id'>>({ name: '', desc: '', source: '', target: '', readOnly: true, userMountable: false, nodes: [], templates: [] })
const nodeSel = ref<Record<string, boolean>>({})
const tplSel = ref<Record<string, boolean>>({})
const pathOk = (p: string) => /^\/[\w./-]+$/.test(p.trim())
const blocked = (p: string) => ['/etc', '/var/lib/imperium', '/root', '/'].some((b) => p.trim() === b || p.trim().startsWith('/etc/'))
const valid = computed(() => d.value.name.trim() && pathOk(d.value.source) && pathOk(d.value.target) && !blocked(d.value.source))

function start(m?: Mount) {
  edit.value = m ?? null
  d.value = m ? { ...m, nodes: [...m.nodes], templates: [...m.templates] } : { name: '', desc: '', source: '', target: '/home/container/', readOnly: true, userMountable: false, nodes: [], templates: [] }
  nodeSel.value = Object.fromEntries(nodes.map((n) => [n.id, d.value.nodes.includes(n.id)]))
  tplSel.value = Object.fromEntries(templates.map((t) => [t.id, d.value.templates.includes(t.id)]))
  open.value = true
}

function save() {
  if (!valid.value) return
  const v = { ...d.value, nodes: Object.keys(nodeSel.value).filter((k) => nodeSel.value[k]), templates: Object.keys(tplSel.value).filter((k) => tplSel.value[k]) }
  if (edit.value) Object.assign(edit.value, v)
  else {
    const m = { id: Date.now(), ...v }
    mounts.push(m)
    toast({ title: `Added ${m.name}`, body: 'Servers pick it up on their next restart.', action: { label: 'Undo', run: () => mounts.splice(mounts.indexOf(m), 1) } })
  }
  open.value = false
}

function remove(m: Mount) {
  const i = mounts.indexOf(m)
  mounts.splice(i, 1)
  toast({ title: `Removed ${m.name}`, body: 'Servers lose it on their next restart.', tone: 'info', action: { label: 'Undo', run: () => mounts.splice(i, 0, m) } })
}
</script>

<template>
  <div>
    <PageHead title="Mounts" body="Share a folder from the node with servers, like pre-made maps or a modpack cache. Only the nodes and templates you pick get it.">
      <button class="btn btn-primary" @click="start()"><Ico name="plus" class="text-[15px]" />Add mount</button>
    </PageHead>
    <Loaded id="admin-mounts">
      <template #skeleton><SkelTable cols="minmax(0,1fr) minmax(0,1.4fr) minmax(0,1fr) 32px" :n="4" :rows="3" :h="84" :toolbar="false" /></template>
      <Panel flush>
        <template #head><h2 class="h2">Mounts</h2><span class="num text-[12.5px] text-ink-3">{{ mounts.length }}</span></template>
        <Empty v-if="!mounts.length" title="No mounts yet" body="Mounts are optional. Most panels never need one." />
        <TransitionGroup name="arow" tag="div">
          <div v-for="m in mounts" :key="m.id" class="relative grid gap-x-6 gap-y-3 border-b border-line px-4 py-4 last:border-b-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)_32px]">
            <div class="min-w-0 max-md:pr-10">
              <div class="flex items-center gap-2 text-[13px] font-medium">{{ m.name }}<Ico v-if="m.readOnly" name="lock" class="text-[12px] text-ink-3" title="Read only" /></div>
              <div class="mt-0.5 text-[12.5px] leading-[18px] text-ink-3">{{ m.desc }}</div>
            </div>
            <div class="grid min-w-0 content-start gap-1 font-mono text-[12px]">
              <div class="flex min-w-0 items-center gap-2"><span class="w-10 shrink-0 font-sans text-[11.5px] text-ink-3">Node</span><span class="truncate text-ink-2">{{ m.source }}</span></div>
              <div class="flex min-w-0 items-center gap-2"><span class="w-10 shrink-0 font-sans text-[11.5px] text-ink-3">Server</span><span class="truncate text-ink-2">{{ m.target }}</span></div>
            </div>
            <div class="grid min-w-0 content-start gap-1.5 text-[12.5px]">
              <div class="truncate text-ink-2">{{ m.nodes.map((n) => nodeOf(n)?.name).join(', ') }}</div>
              <div class="flex items-center gap-1.5">
                <ServerIcon v-for="t in m.templates.slice(0, 5)" :key="t" :game="templateOf(t)?.game" :loader="templateOf(t)?.software" :size="18" :title="templateOf(t)?.name" />
                <span class="ml-1 text-[12px] text-ink-3">{{ m.templates.length }} templates</span>
              </div>
            </div>
            <div class="flex justify-end max-md:absolute max-md:right-3 max-md:top-3"><Menu :items="[{ label: 'Edit', icon: 'edit', run: () => start(m) }, { sep: true, label: '' }, { label: 'Remove', icon: 'trash', danger: true, run: () => remove(m) }]" /></div>
          </div>
        </TransitionGroup>
      </Panel>
    </Loaded>

    <Dialog v-if="open" :title="edit ? `Edit ${edit.name}` : 'Add a mount'" :width="560" @close="open = false">
      <div class="scroll-thin -mx-5 grid max-h-[62vh] gap-4 overflow-y-auto px-5">
        <Field label="Name"><input v-model="d.name" class="field h-9" placeholder="Shared maps" /></Field>
        <Field label="Description"><input v-model="d.desc" class="field h-9" placeholder="What is in it" /></Field>
        <div class="grid gap-3 sm:grid-cols-2">
          <Field label="Folder on the node" :error="d.source && (!pathOk(d.source) ? 'Use an absolute path.' : blocked(d.source) ? 'System folders can’t be mounted.' : '')"><input v-model="d.source" class="field h-9 font-mono text-[12px]" placeholder="/srv/shared/maps" spellcheck="false" /></Field>
          <Field label="Where servers see it"><input v-model="d.target" class="field h-9 font-mono text-[12px]" spellcheck="false" /></Field>
        </div>
        <div class="divide-y divide-line rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
          <label class="flex cursor-pointer items-center gap-4 px-3.5 py-3"><span class="min-w-0 flex-1"><span class="block text-[13px] font-medium">Read only</span><span class="block text-[12px] text-ink-3">Servers can read but not change files</span></span><Toggle v-model="d.readOnly" /></label>
          <label class="flex cursor-pointer items-center gap-4 px-3.5 py-3"><span class="min-w-0 flex-1"><span class="block text-[13px] font-medium">People can add it themselves</span><span class="block text-[12px] text-ink-3">Shows up in their server settings</span></span><Toggle v-model="d.userMountable" /></label>
        </div>
        <div>
          <div class="mb-2 text-[12.5px] font-medium text-ink-2">Nodes</div>
          <div class="grid gap-2.5 rounded-[var(--r-inner)] px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--color-line)] sm:grid-cols-2">
            <Check v-for="n in nodes" :key="n.id" v-model="nodeSel[n.id]">{{ n.name }}</Check>
          </div>
        </div>
        <div>
          <div class="mb-2 text-[12.5px] font-medium text-ink-2">Templates</div>
          <div class="grid gap-2.5 rounded-[var(--r-inner)] px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--color-line)] sm:grid-cols-3">
            <Check v-for="t in templates" :key="t.id" v-model="tplSel[t.id]">{{ t.name }}</Check>
          </div>
        </div>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="open = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!valid" @click="save">{{ edit ? 'Save' : 'Add mount' }}</button>
      </template>
    </Dialog>
  </div>
</template>
