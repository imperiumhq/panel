<script setup lang="ts">
import Check from '../shell/ui/Check.vue'
import Bone from '../components/skel/Bone.vue'
import Line from '../components/skel/Line.vue'
import Loaded from '../components/skel/Loaded.vue'
import { computed, nextTick, ref, watch } from 'vue'
import Ico, { type IconRole } from '../components/Ico.vue'
import CodeEditor from '../components/code/CodeEditor.vue'
import DiffView from '../components/code/DiffView.vue'
import PropsForm from '../components/code/PropsForm.vue'
import Empty from '../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../components/ui/Menu.vue'
import Modal from '../components/ui/Modal.vue'
import Seg from '../components/ui/Seg.vue'
import { commitProps, docs, langNames, langOf, openDoc } from '../lib/code'
import { ago, plugins, size, tree, type Entry } from '../lib/data'
import { power } from '../lib/mock'
import { go } from '../lib/nav'
import { toast } from '../lib/toast'
import { live } from '../lib/api/client'
import * as lf from '../lib/api/files'

const path = ref<string[]>([])
const query = ref('')
const selected = ref<Set<string>>(new Set())
const dragging = ref(false)
const upload = ref<HTMLInputElement>()

const tabs = ref<string[]>([])
const active = ref('')
const view = ref<'settings' | 'code' | 'changes'>('settings')
const cursor = ref({ line: 1, col: 1, sel: 0 })
const expanded = ref(new Set<string>())
const editor = ref<InstanceType<typeof CodeEditor>>()
const renaming = ref<{ from: string; to: string } | null>(null)

function listAt(p: string[]) {
  let list = live ? lf.files.root : tree
  for (const n of p) list = list.find((e) => e.name === n)?.children ?? []
  return list
}

const folder = computed(() => listAt(path.value))
const sortEntries = (l: Entry[]) => [...l].sort((a, b) => Number(!!b.dir) - Number(!!a.dir) || a.name.localeCompare(b.name))
const entries = computed(() => sortEntries(folder.value).filter((e) => !query.value || e.name.toLowerCase().includes(query.value.toLowerCase())))
const total = computed(() => {
  const walk = (l: Entry[]): number => l.reduce((a, e) => a + (e.size ?? 0) + (e.children ? walk(e.children) : 0), 0)
  return walk(folder.value)
})

watch(path, () => (selected.value = new Set()), { deep: true })
if (live) watch(path, (p) => lf.loadDir(p), { deep: true, immediate: true })

const isBinary = (name: string) => /\.(jar|db|dat|zip|gz|mca)$/.test(name)

function iconFor(e: Entry, open = false): IconRole {
  if (e.dir) return open ? 'folderopen' : 'files'
  if (/\.(jar|zip|gz)$/.test(e.name)) return 'archive'
  if (/\.(yml|yaml|json|properties|sh|toml)$/.test(e.name)) return 'filecode'
  return 'file'
}

function entryAt(full: string) {
  const parts = full.split('/')
  return listAt(parts.slice(0, -1)).find((e) => e.name === parts.at(-1))
}

async function openFile(full: string) {
  const name = full.split('/').at(-1)!
  if (live && !isBinary(name) && !docs[full] && !(await lf.readFile(full))) return
  if (!isBinary(name)) openDoc(full, name)
  if (!tabs.value.includes(full)) tabs.value.push(full)
  active.value = full
  view.value = name === 'server.properties' ? 'settings' : 'code'
  const parts = full.split('/')
  const s = new Set(expanded.value)
  for (let i = 1; i < parts.length; i++) s.add(parts.slice(0, i).join('/'))
  expanded.value = s
}

function openEntry(e: Entry) {
  if (e.dir) path.value = [...path.value, e.name]
  else openFile([...path.value, e.name].join('/'))
}

function closeTab(full: string) {
  const i = tabs.value.indexOf(full)
  tabs.value.splice(i, 1)
  if (active.value === full) active.value = tabs.value[Math.max(0, i - 1)] ?? ''
  if (active.value) view.value = active.value.endsWith('server.properties') ? 'settings' : 'code'
}

const doc = computed(() => (active.value ? docs[active.value] : undefined))
const activeName = computed(() => active.value.split('/').at(-1) ?? '')
const activeEntry = computed(() => (active.value ? entryAt(active.value) : undefined))
const dirty = (full: string) => !!docs[full] && docs[full].text !== docs[full].original
const lang = computed(() => langOf(activeName.value))
const isProps = computed(() => activeName.value === 'server.properties')
const views = computed(() => [
  ...(isProps.value ? [{ id: 'settings' as const, label: 'Settings' }] : []),
  { id: 'code' as const, label: doc.value?.readonly ? 'File' : 'Code' },
  ...(doc.value?.readonly ? [] : [{ id: 'changes' as const, label: 'Changes', count: doc.value && dirty(doc.value.path) ? changeCount.value : undefined }]),
])
const changeCount = computed(() => {
  if (!doc.value) return 0
  const a = new Set(doc.value.original.split('\n'))
  const b = new Set(doc.value.text.split('\n'))
  return [...b].filter((l) => !a.has(l)).length + [...a].filter((l) => !b.has(l)).length
})

async function save() {
  const d = doc.value
  if (!d || d.readonly || d.text === d.original) return
  if (live && !(await lf.writeFile(d.path, d.text))) return
  d.original = d.text
  if (d.name === 'server.properties') commitProps(d.text)
  toast({ title: `Saved ${d.name}`, body: 'The server reads it on the next restart.', action: { label: 'Restart now', run: () => power('restart') } })
}

function discard() {
  if (doc.value) doc.value.text = doc.value.original
}

type Row = { e: Entry; full: string; depth: number }
const treeRows = computed(() => {
  const out: Row[] = []
  const walk = (list: Entry[], base: string[], depth: number) => {
    for (const e of sortEntries(list)) {
      const full = [...base, e.name].join('/')
      out.push({ e, full, depth })
      if (e.dir && expanded.value.has(full)) walk(e.children ?? [], [...base, e.name], depth + 1)
    }
  }
  walk(tree, [], 0)
  return out
})

function toggleDir(full: string) {
  const s = new Set(expanded.value)
  if (s.has(full)) s.delete(full)
  else s.add(full)
  expanded.value = s
}

function toggle(name: string) {
  const s = new Set(selected.value)
  if (s.has(name)) s.delete(name)
  else s.add(name)
  selected.value = s
}
const allOn = computed(() => entries.value.length > 0 && entries.value.every((e) => selected.value.has(e.name)))
function toggleAll() {
  selected.value = allOn.value ? new Set() : new Set(entries.value.map((e) => e.name))
}

async function remove(names: string[]) {
  if (live) {
    if (await lf.removeFiles(path.value, names)) {
      selected.value = new Set()
      toast({ title: names.length === 1 ? `Moved ${names[0]} to the trash` : `Moved ${names.length} items to the trash`, tone: 'info' })
    }
    return
  }
  const list = folder.value
  const gone = names.map((n) => ({ e: list.find((e) => e.name === n)!, i: list.findIndex((e) => e.name === n) })).filter((x) => x.e)
  for (const g of gone) list.splice(list.indexOf(g.e), 1)
  selected.value = new Set()
  toast({
    title: gone.length === 1 ? `Deleted ${gone[0].e.name}` : `Deleted ${gone.length} items`,
    tone: 'info',
    action: { label: 'Undo', run: () => gone.sort((a, b) => a.i - b.i).forEach((g) => list.splice(g.i, 0, g.e)) },
  })
}

function addFiles(files: { name: string; size: number }[]) {
  const list = folder.value
  for (const f of files) {
    const at = list.findIndex((e) => e.name === f.name)
    if (at >= 0) list.splice(at, 1)
    list.push({ name: f.name, size: f.size, ago: 0 })
  }
  toast({ title: files.length === 1 ? `Uploaded ${files[0].name}` : `Uploaded ${files.length} files`, body: `To /${path.value.join('/')}` })
}

async function sendFiles(list: File[]) {
  if (await lf.uploadFiles(path.value, list)) toast({ title: list.length === 1 ? `Uploaded ${list[0].name}` : `Uploaded ${list.length} files`, body: `To /${path.value.join('/')}` })
}

async function rename() {
  const r = renaming.value
  const to = r?.to.trim()
  if (!r || !to || to === r.from || to.includes('/')) return
  renaming.value = null
  if (await lf.renameFile(path.value, r.from, to)) toast({ title: `Renamed to ${to}` })
}

function onDrop(ev: DragEvent) {
  dragging.value = false
  const fl = ev.dataTransfer?.files
  if (live && fl?.length) return void sendFiles([...fl])
  if (fl?.length) addFiles([...fl].map((f) => ({ name: f.name, size: f.size })))
}

function onPick(ev: Event) {
  const fl = (ev.target as HTMLInputElement).files
  if (live && fl?.length) {
    sendFiles([...fl])
    ;(ev.target as HTMLInputElement).value = ''
    return
  }
  if (fl?.length) addFiles([...fl].map((f) => ({ name: f.name, size: f.size })))
  ;(ev.target as HTMLInputElement).value = ''
}

function newFile() {
  let n = 'untitled.yml'
  let i = 2
  while (folder.value.some((e) => e.name === n)) n = `untitled-${i++}.yml`
  folder.value.push({ name: n, size: 0, ago: 0 })
  const full = [...path.value, n].join('/')
  docs[full] = { path: full, name: n, original: '', text: '', readonly: false }
  openFile(full)
  nextTick(() => editor.value?.focus())
}

function newFolder() {
  let n = 'new-folder'
  let i = 2
  while (folder.value.some((e) => e.name === n)) n = `new-folder-${i++}`
  if (live) return void lf.makeFolder(path.value, n).then((ok) => ok && toast({ title: `Made ${n}`, body: `In /${path.value.join('/')}` }))
  folder.value.push({ name: n, dir: true, ago: 0, children: [] })
  toast({ title: `Made ${n}`, body: `In /${path.value.join('/')}` })
}

const newItems: MenuItem[] = [
  { label: 'New file', icon: 'newfile', run: newFile },
  { label: 'New folder', icon: 'newfolder', run: newFolder },
  { sep: true, label: '' },
  { label: 'Upload files', icon: 'upload', run: () => upload.value?.click() },
]

function rowItems(e: Entry): MenuItem[] {
  return [
    ...(e.dir ? [] : [{ label: isBinary(e.name) ? 'Details' : 'Edit', icon: 'edit' as IconRole, kbd: '↵', run: () => openEntry(e) }]),
    ...(live ? [{ label: 'Rename', icon: 'edit' as IconRole, run: () => (renaming.value = { from: e.name, to: e.name }) }] : []),
    { label: 'Download', icon: 'download', run: () => (live && !e.dir ? lf.download([...path.value, e.name].join('/')) : toast({ title: `Downloading ${e.name}`, body: e.dir ? 'Zipped as it goes' : size(e.size ?? 0) })) },
    { label: 'Make an archive', icon: 'archive', run: () => toast({ title: `Archived ${e.name}`, body: `Saved as ${e.name}.tar.gz` }) },
    { label: 'Copy path', icon: 'copy', run: () => navigator.clipboard?.writeText('/' + [...path.value, e.name].join('/')) },
    { sep: true, label: '' },
    { label: 'Delete', icon: 'trash', danger: true, run: () => remove([e.name]) },
  ]
}

const pluginFor = computed(() => {
  const n = activeName.value.toLowerCase()
  return plugins.find((p) => p.installed && n.startsWith(p.name.toLowerCase().replace(/x$/, '')))
})

function onKey(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && doc.value) {
    e.preventDefault()
    save()
  }
}
</script>

<template>
  <div @keydown="onKey">
    <input ref="upload" type="file" multiple class="hidden" @change="onPick" />

    <Transition name="swap" mode="out-in">
      <div v-if="!tabs.length" key="list">
        <section class="sheet relative p-1.5" @dragenter.prevent="dragging = true" @dragover.prevent @dragleave.self="dragging = false" @drop.prevent="onDrop">
          <header class="flex min-h-11 items-center gap-3 py-1.5 pl-2 pr-1.5">
            <nav class="flex min-w-0 items-center gap-0.5 text-[13px]">
              <button class="flex items-center gap-2 rounded-[var(--r-sm)] px-1.5 py-1 font-semibold hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)]" @click="path = []">
                <Ico name="server" class="text-[15px] text-ink-3" />
                Files
              </button>
              <template v-for="(p, i) in path" :key="i">
                <Ico name="right" class="text-[13px] text-ink-3/60" />
                <button class="truncate rounded-[var(--r-sm)] px-1.5 py-1 hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)]" :class="i === path.length - 1 ? 'font-medium' : 'text-ink-2'" @click="path = path.slice(0, i + 1)">{{ p }}</button>
              </template>
            </nav>
            <div class="ml-auto flex items-center gap-1.5">
              <label class="field field-wrap w-52 text-ink-3">
                <Ico name="search" class="text-[14px]" />
                <input v-model="query" placeholder="Filter this folder" class="text-ink placeholder:text-ink-3" />
              </label>
              <Menu :items="newItems" :width="196">
                <template #default="{ toggle: t, open: o }">
                  <button class="btn btn-quiet" :class="o && '!bg-surface'" @click.stop="t"><Ico name="plus" class="text-[15px]" />New<Ico name="down" class="-mr-0.5 text-[13px] text-ink-3" /></button>
                </template>
              </Menu>
              <button class="btn btn-primary" @click="upload?.click()"><Ico name="upload" class="text-[15px]" />Upload</button>
            </div>
          </header>

          <div class="inset relative">
            <div class="grid grid-cols-[40px_minmax(0,1fr)_110px_130px_44px] items-center border-b border-line px-1.5 text-[12px] text-ink-3">
              <span class="grid h-9 place-items-center">
                <Check :model-value="allOn" :indeterminate="selected.size > 0 && !allOn" aria-label="Select all" @update:model-value="toggleAll" />
              </span>
              <span>Name</span>
              <span class="text-right">Size</span>
              <span class="pl-7">Changed</span>
              <span />
            </div>

            <Loaded id="srv-files">
              <template #skeleton>
                <div v-if="path.length" class="h-10" />
                <div v-for="(e, i) in entries" :key="e.name" class="grid h-10 grid-cols-[40px_minmax(0,1fr)_110px_130px_44px] items-center px-1.5 text-[13px]">
                  <span class="grid place-items-center"><Bone class="size-3.5" /></span>
                  <span class="flex min-w-0 items-center gap-2.5">
                    <Bone class="size-4 shrink-0" />
                    <Line :style="{ width: `${22 + ((i * 37) % 30)}%` }" />
                  </span>
                  <span class="flex justify-end"><Line class="w-14" /></span>
                  <span class="pl-7"><Line class="w-16" /></span>
                  <span />
                </div>
              </template>
            <TransitionGroup name="row" tag="div" class="relative">
              <button
                v-if="path.length"
                key=".."
                class="grid h-10 w-full grid-cols-[40px_minmax(0,1fr)] items-center px-1.5 text-left text-[13px] text-ink-2 hover:bg-[color-mix(in_srgb,var(--color-ink)_3.5%,transparent)]"
                @click="path = path.slice(0, -1)"
              >
                <span />
                <span class="flex items-center gap-2.5"><Ico name="undo" class="text-[15px] text-ink-3" />Back to {{ path.length > 1 ? path.at(-2) : 'Files' }}</span>
              </button>
              <div
                v-for="e in entries"
                :key="e.name"
                class="group grid h-10 cursor-pointer grid-cols-[40px_minmax(0,1fr)_110px_130px_44px] items-center px-1.5 text-[13px] transition-colors"
                :class="selected.has(e.name) ? 'bg-[color-mix(in_srgb,var(--color-accent)_7%,transparent)]' : 'hover:bg-[color-mix(in_srgb,var(--color-ink)_3.5%,transparent)]'"
                @click="openEntry(e)"
              >
                <span class="grid place-items-center" @click.stop>
                  <Check :model-value="selected.has(e.name)" :aria-label="e.name" @update:model-value="toggle(e.name)" />
                </span>
                <span class="flex min-w-0 items-center gap-2.5">
                  <Ico :name="iconFor(e)" class="shrink-0 text-[16px]" :class="e.dir ? 'text-accent' : 'text-ink-3'" />
                  <span class="truncate" :class="e.dir && 'font-medium'">{{ e.name }}</span>
                  <span v-if="!e.dir && dirty([...path, e.name].join('/'))" class="size-1.5 shrink-0 rounded-full bg-accent" title="Unsaved changes" />
                </span>
                <span class="num text-right text-ink-3">{{ e.dir ? (e.children ? `${e.children.length} ${e.children.length === 1 ? 'item' : 'items'}` : '–') : size(e.size ?? 0) }}</span>
                <span class="num pl-7 text-ink-3">{{ ago(e.ago) }}</span>
                <span class="grid place-items-center opacity-0 transition-opacity group-hover:opacity-100 has-[[aria-expanded=true]]:opacity-100" @click.stop>
                  <Menu :items="rowItems(e)" />
                </span>
              </div>
            </TransitionGroup>

            <Empty v-if="live && lf.files.error && !entries.length" title="Can't load these files" :body="lf.files.error">
              <button class="btn btn-quiet" :disabled="lf.files.loading" @click="lf.loadDir(path)"><Ico name="restart" class="text-[15px]" />Try again</button>
            </Empty>
            <Empty v-else-if="!entries.length && !query" title="This folder is empty" body="Drop files here, or make something new.">
              <button class="btn btn-quiet" @click="newFile"><Ico name="newfile" class="text-[15px]" />New file</button>
              <button class="btn btn-primary" @click="upload?.click()"><Ico name="upload" class="text-[15px]" />Upload</button>
            </Empty>
            <div v-else-if="!entries.length" class="px-4 py-12 text-center text-[13px] text-ink-3">Nothing here matches “{{ query }}”.</div>
            </Loaded>

            <Transition name="drop">
              <div v-if="dragging" class="drop pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-[inherit] bg-ground/85 backdrop-blur-[2px]">
                <div class="text-center">
                  <div class="mx-auto grid size-11 place-items-center rounded-full bg-accent text-white shadow-[0_6px_16px_-6px_var(--color-accent)]"><Ico name="upload" class="text-[20px]" /></div>
                  <div class="mt-3 text-[14px] font-medium tracking-[-0.015em]">Drop to upload</div>
                  <div class="text-[12.5px] text-ink-2">Into /{{ path.join('/') }}</div>
                </div>
              </div>
            </Transition>
          </div>

          <footer class="num relative flex h-11 items-center gap-2 overflow-hidden px-3 text-[12px] text-ink-3">
            <Transition name="swap" mode="out-in">
              <div v-if="selected.size" key="sel" class="flex w-full items-center gap-1.5">
                <span class="font-medium text-ink">{{ selected.size }} selected</span>
                <button class="ml-1 text-ink-3 hover:text-ink" @click="selected = new Set()">Clear</button>
                <span class="ml-auto" />
                <button class="btn btn-quiet h-8" @click="toast({ title: `Downloading ${selected.size} items`, body: 'Zipped as it goes' })"><Ico name="download" class="text-[14px]" />Download</button>
                <button class="btn btn-quiet h-8" @click="toast({ title: `Archived ${selected.size} items` })"><Ico name="archive" class="text-[14px]" />Archive</button>
                <button class="btn btn-quiet h-8 !text-bad" @click="remove([...selected])"><Ico name="trash" class="text-[14px]" />Delete</button>
              </div>
              <div v-else key="info" class="flex w-full items-center">
                <span>{{ entries.length }} {{ entries.length === 1 ? 'item' : 'items' }}, {{ size(total) }}</span>
                <span class="ml-auto">Drop files anywhere on this card to upload</span>
              </div>
            </Transition>
          </footer>
        </section>
      </div>

      <div v-else key="edit" class="grid h-[calc(100vh-252px)] min-h-[560px] grid-cols-1 gap-4 lg:grid-cols-[244px_minmax(0,1fr)]">
        <aside class="sheet hidden min-h-0 flex-col p-1.5 lg:flex">
          <header class="flex h-10 items-center gap-1 pl-2.5 pr-1">
            <button class="flex items-center gap-1.5 text-[13px] font-semibold hover:text-accent" @click="tabs = []">
              <Ico name="right" class="rotate-180 text-[13px] text-ink-3" />
              All files
            </button>
            <button class="icon-btn ml-auto size-7" title="New file" @click="newFile"><Ico name="newfile" class="text-[15px]" /></button>
            <button class="icon-btn size-7" title="Fold all" @click="expanded = new Set()"><Ico name="collapse" class="text-[15px]" /></button>
          </header>
          <div class="inset scroll-thin min-h-0 flex-1 overflow-y-auto p-1">
            <div v-for="r in treeRows" :key="r.full" class="relative">
              <i v-for="d in r.depth" :key="d" class="absolute top-0 h-full w-px bg-line" :style="{ left: `${d * 14 + 2}px` }" />
              <button
                class="relative flex h-7 w-full items-center gap-1.5 rounded-[calc(var(--r-ctl)-1px)] pr-2 text-left text-[12.5px] transition-colors"
                :class="r.full === active ? 'bg-ground font-medium text-ink shadow-[0_0_0_1px_var(--color-line),0_1px_2px_rgb(0_0_0/0.05)]' : 'text-ink-2 hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)] hover:text-ink'"
                :style="{ paddingLeft: `${r.depth * 14 + 6}px` }"
                @click="r.e.dir ? toggleDir(r.full) : openFile(r.full)"
              >
                <Ico v-if="r.e.dir" name="right" class="shrink-0 text-[12px] text-ink-3 transition-transform duration-200" :class="expanded.has(r.full) && 'rotate-90'" />
                <span v-else class="w-3 shrink-0" />
                <Ico :name="iconFor(r.e, expanded.has(r.full))" class="shrink-0 text-[14px]" :class="r.e.dir ? 'text-accent' : 'text-ink-3'" />
                <span class="truncate">{{ r.e.name }}</span>
                <span v-if="dirty(r.full)" class="ml-auto size-1.5 shrink-0 rounded-full bg-accent" />
              </button>
            </div>
          </div>
        </aside>

        <section class="frame flex min-h-0 flex-col p-1">
          <div class="flex items-center gap-2 px-1 pb-1.5 pt-0.5">
            <div class="scroll-thin flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
              <TransitionGroup name="tab">
                <div
                  v-for="t in tabs"
                  :key="t"
                  class="group relative flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-[8px] pl-2.5 pr-1 text-[12.5px] font-medium tracking-[-0.01em] transition-[background-color,color,box-shadow]"
                  :class="t === active ? 'bg-ground text-ink shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-ink)_14%,transparent),0_1px_2px_rgb(0_0_0/0.12)]' : 'text-ink-2 hover:text-ink'"
                  :title="'/' + t"
                  @click="openFile(t)"
                  @mousedown.middle.prevent="closeTab(t)"
                >
                  <Ico :name="iconFor({ name: t, ago: 0 })" class="text-[14px]" :class="t === active ? 'text-accent' : 'text-ink-3'" />
                  {{ t.split('/').at(-1) }}
                  <button class="relative grid size-5 place-items-center rounded-[5px] text-ink-3 hover:bg-[color-mix(in_srgb,var(--color-ink)_8%,transparent)] hover:text-ink" title="Close" @click.stop="closeTab(t)">
                    <span v-if="dirty(t)" class="size-1.5 rounded-full bg-accent group-hover:hidden" />
                    <Ico name="close" class="text-[13px]" :class="dirty(t) && 'hidden group-hover:block'" />
                  </button>
                </div>
              </TransitionGroup>
            </div>
            <Seg v-if="doc" v-model="view" :options="views" />
          </div>

          <div class="raised relative min-h-0 flex-1 overflow-hidden">
            <Transition name="blur-in" mode="out-in">
              <div v-if="!doc" :key="'bin' + active" class="grid h-full place-items-center p-8">
                <div class="w-[340px] text-center">
                  <div class="mx-auto grid size-14 place-items-center rounded-[14px] bg-surface text-ink-3 shadow-[inset_0_0_0_1px_var(--color-line)]"><Ico name="archive" class="text-[26px]" /></div>
                  <div class="mt-4 font-mono text-[13.5px] font-medium">{{ activeName }}</div>
                  <div class="mt-1 text-[13px] leading-[20px] text-ink-2">Compiled files can't be edited here.</div>
                  <dl class="mt-5 divide-y divide-line rounded-[var(--r-inner)] px-3.5 text-left text-[13px] shadow-[0_0_0_1px_var(--color-line)]">
                    <div class="flex justify-between py-2"><dt class="text-ink-2">Size</dt><dd class="num">{{ size(activeEntry?.size ?? 0) }}</dd></div>
                    <div class="flex justify-between py-2"><dt class="text-ink-2">Changed</dt><dd class="num">{{ ago(activeEntry?.ago ?? 0) }}</dd></div>
                    <div class="flex justify-between py-2"><dt class="text-ink-2">Kind</dt><dd>{{ active.startsWith('plugins/') ? 'Plugin' : activeName.endsWith('.jar') ? 'Server jar' : 'Data' }}</dd></div>
                    <div v-if="pluginFor" class="flex items-center justify-between py-2">
                      <dt class="text-ink-2">Version</dt>
                      <dd class="num flex items-center gap-2">
                        {{ pluginFor.installed }}
                        <button v-if="pluginFor.installed !== pluginFor.latest" class="text-accent hover:underline" @click="go('Content', 'Plugins')">{{ pluginFor.latest }} is out</button>
                      </dd>
                    </div>
                  </dl>
                  <div class="mt-4 flex justify-center gap-2">
                    <button class="btn btn-quiet" @click="toast({ title: `Downloading ${activeName}` })"><Ico name="download" class="text-[15px]" />Download</button>
                    <button class="btn btn-quiet !text-bad" @click="(closeTab(active), toast({ title: 'Deleted', tone: 'info' }))"><Ico name="trash" class="text-[15px]" />Delete</button>
                  </div>
                </div>
              </div>
              <PropsForm v-else-if="view === 'settings' && isProps" :key="'s' + active" v-model="doc.text" :original="doc.original" />
              <DiffView v-else-if="view === 'changes'" :key="'d' + active" :before="doc.original" :after="doc.text" :lang="lang" @revert="discard" />
              <CodeEditor
                v-else
                ref="editor"
                :key="'c' + active"
                v-model="doc.text"
                :lang="lang"
                :readonly="doc.readonly"
                :original="doc.original"
                @save="save"
                @cursor="(l: number, c: number, s: number) => (cursor = { line: l, col: c, sel: s })"
              />
            </Transition>
          </div>

          <footer v-if="doc" class="num flex h-11 items-center gap-3 pl-2.5 pr-1 text-[12px] text-ink-3">
            <span v-if="view === 'code'">Ln {{ cursor.line }}, Col {{ cursor.col }}<template v-if="cursor.sel"> ({{ cursor.sel }} selected)</template></span>
            <span v-if="view === 'code'" class="h-3 w-px bg-line" />
            <span>{{ langNames[lang] }}</span>
            <span class="h-3 w-px bg-line" />
            <span>{{ doc.text.split('\n').length }} lines</span>
            <template v-if="doc.readonly">
              <span class="h-3 w-px bg-line" />
              <span class="flex items-center gap-1.5"><Ico name="lock" class="text-[12px]" />Read only</span>
            </template>
            <span class="ml-auto" :class="dirty(doc.path) && 'text-ink-2'">{{ dirty(doc.path) ? 'Unsaved changes' : doc.readonly ? '' : 'Saved' }}</span>
            <template v-if="!doc.readonly">
              <button class="btn btn-quiet h-8" :disabled="!dirty(doc.path)" @click="discard">Discard</button>
              <button class="btn btn-primary h-8" :disabled="!dirty(doc.path)" @click="save">Save<span class="kbd ml-1 !border-white/25 !bg-white/15 !text-white/85">⌘S</span></button>
            </template>
          </footer>
        </section>
      </div>
    </Transition>

    <Modal v-if="renaming" :title="`Rename ${renaming.from}`" @close="renaming = null">
      <label class="mb-1.5 block text-[12.5px] font-medium">New name</label>
      <input v-model="renaming.to" class="field w-full font-mono text-[12.5px]" spellcheck="false" @keydown.enter="rename" />
      <template #foot>
        <button class="btn btn-quiet h-8" @click="renaming = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!renaming.to.trim() || renaming.to.trim() === renaming.from || renaming.to.includes('/')" @click="rename">Rename</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.row-move,
.row-enter-active,
.row-leave-active {
  transition:
    opacity 0.24s var(--ease-out-soft),
    transform 0.32s var(--ease-out-soft),
    filter 0.24s var(--ease-out-soft);
}
.row-enter-from,
.row-leave-to {
  opacity: 0;
  filter: blur(3px);
}
.row-leave-active {
  position: absolute;
  inset-inline: 0;
}
.tab-enter-active,
.tab-leave-active {
  transition:
    opacity 0.2s var(--ease-out-soft),
    transform 0.28s var(--ease-spring);
}
.tab-enter-from,
.tab-leave-to {
  opacity: 0;
  transform: scale(0.92);
}
.swap-enter-active,
.swap-leave-active {
  transition:
    opacity 0.18s var(--ease-out-soft),
    filter 0.18s var(--ease-out-soft),
    transform 0.26s var(--ease-out-soft);
}
.swap-enter-from {
  opacity: 0;
  filter: blur(3px);
  transform: translateY(4px);
}
.swap-leave-to {
  opacity: 0;
  filter: blur(3px);
}
.drop {
  box-shadow:
    inset 0 0 0 1.5px var(--color-accent),
    inset 0 0 0 5px var(--color-accent-tint);
}
.drop-enter-active,
.drop-leave-active {
  transition: opacity 0.18s;
}
.drop-enter-from,
.drop-leave-to {
  opacity: 0;
}
</style>
