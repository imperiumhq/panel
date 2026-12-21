<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import Check from '../shell/ui/Check.vue'
import Ico, { type IconRole } from '../components/Ico.vue'
import FileEditor from '../components/files/FileEditor.vue'
import FileJobs from '../components/files/FileJobs.vue'
import FileTrash from '../components/files/FileTrash.vue'
import FolderPick from '../components/files/FolderPick.vue'
import Bone from '../components/skel/Bone.vue'
import Line from '../components/skel/Line.vue'
import Loaded from '../components/skel/Loaded.vue'
import Empty from '../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../components/ui/Menu.vue'
import Modal from '../components/ui/Modal.vue'
import Select from '../components/ui/Select.vue'
import { currentId } from '../lib/app/data'
import { ago, size } from '../lib/data'
import { closeDoc, deskOf, docOf, forgetPath, isDirty, movePath, unsavedUnder } from '../lib/docs'
import { useGrow } from '../lib/grow'
import { hasBit, isArchive, isBinary, joined, modeOk, modeText, moveProblem, nameOf, nameProblem, parentOf, partsOf, sorted, topNames, what, who, withBit, type Sending, type SortKey } from '../lib/paths'
import { toast } from '../lib/toast'
import { message } from '../lib/api/client'
import * as lf from '../lib/api/files'
import * as ft from '../lib/api/filetools'
import { can } from '../lib/api/settings'

type Entry = lf.FileEntry

const server = currentId.value
const desk = deskOf(server)
const path = computed({ get: () => desk.path, set: (p: string[]) => (desk.path = p) })
const active = computed({ get: () => desk.active, set: (p: string) => (desk.active = p) })
const trash = ref(false)
const query = ref('')
const selected = ref<Set<string>>(new Set())
const upload = ref<HTMLInputElement>()
const uploadDir = ref<HTMLInputElement>()
const list = ref<HTMLElement>()

const mayWrite = computed(() => can('files.write'))
const mayDelete = computed(() => can('files.delete'))
const mayRead = computed(() => can('files.read-content'))
const mayPack = computed(() => can('files.archive'))

const here = computed(() => lf.folderAt(server, path.value))
const folder = computed(() => (here.value?.items ?? []).filter((e) => !ft.isBundle(server, path.value, e.name)))
const load = (p = path.value) => lf.loadFolder(server, p)
const minutes = (at: number) => (at ? Math.max(0, (Date.now() - at) / 60_000) : 0)

const sizes = ref<Record<string, number> | null>(null)
const sizing = ref(false)
const sort = ref<{ key: SortKey; down: boolean }>({ key: 'name', down: false })
const by = (key: SortKey) => (sort.value = { key, down: sort.value.key === key ? !sort.value.down : key !== 'name' })
const order = (key: SortKey) => (sort.value.key === key ? (sort.value.down ? 'descending' : 'ascending') : 'none')

const entries = computed(() => sorted(folder.value, sort.value.key, sort.value.down, sizes.value ?? {}).filter((e) => !query.value || e.name.toLowerCase().includes(query.value.trim().toLowerCase())))
const more = ref<HTMLElement>()
const rows = useGrow(entries, more)
const total = computed(() => folder.value.reduce((a, e) => a + (e.dir ? (sizes.value?.[e.name] ?? 0) : e.size), 0))

const found = ref<{ query: string; inside: boolean; items: ft.Found[] | null; error: string } | null>(null)

watch(
  path,
  (p) => {
    selected.value = new Set()
    sizes.value = null
    query.value = ''
    found.value = null
    load(p)
  },
  { immediate: true },
)

async function measure() {
  const p = path.value
  sizing.value = true
  try {
    const all = await ft.toolsApi.sizes(server, lf.dirPath(p))
    if (path.value === p) sizes.value = Object.fromEntries(all.map((x) => [nameOf(x.path), x.bytes]))
  } catch (e) {
    toast({ title: 'Could not work out the folder sizes', body: message(e), tone: 'bad' }, 5200)
  } finally {
    sizing.value = false
  }
}

async function search(inside: boolean) {
  const q = query.value.trim()
  if (!q) return
  const mine = { query: q, inside, items: null as ft.Found[] | null, error: '' }
  found.value = mine
  const said = await ft.toolsApi.search(server, lf.dirPath(path.value), q, inside).then(
    (items) => ({ items, error: '' }),
    (e) => ({ items: null, error: message(e) }),
  )
  if (found.value?.query === q && found.value.inside === inside) found.value = { ...mine, ...said }
}

function openFound(f: ft.Found) {
  const p = partsOf(f.path)
  if (f.directory) path.value = p
  else openFile(p.join('/'))
}

function iconFor(e: Pick<Entry, 'name' | 'dir'>): IconRole {
  if (e.dir) return 'files'
  if (isArchive(e.name) || /\.(jar|gz)$/.test(e.name)) return 'archive'
  if (/\.(yml|yaml|json|properties|sh|toml|cfg|ini|conf)$/.test(e.name)) return 'filecode'
  return 'file'
}

const opening = ref('')
async function openFile(full: string) {
  if (!isBinary(full)) {
    if (!mayRead.value) return void toast({ title: 'Not allowed', body: 'You can see file names here, but not open files.', tone: 'bad' })
    opening.value = full
    const ok = await lf.readFile(server, full)
    if (opening.value !== full) return
    opening.value = ''
    if (!ok && !docOf(server, full)) return closeDoc(server, full)
  }
  if (!desk.tabs.includes(full)) desk.tabs.push(full)
  active.value = full
}

if (active.value) openFile(active.value)

const fullOf = (name: string) => joined(...path.value, name)

function openEntry(e: Entry) {
  if (opening.value) return
  if (e.dir) path.value = [...path.value, e.name]
  else openFile(fullOf(e.name))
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
const picks = computed(() => folder.value.filter((e) => selected.value.has(e.name)))
const names = computed(() => picks.value.map((e) => e.name))

const deleting = ref<{ at: string[]; names: string[] } | null>(null)
function askRemove(at: string[], list: string[]) {
  if (!list.length || !mayDelete.value) return
  if (list.some((n) => unsavedUnder(server, joined(...at, n)).length)) deleting.value = { at, names: list }
  else remove(at, list)
}

async function remove(at: string[], list: string[]) {
  deleting.value = null
  if (!(await lf.removeFiles(server, at, list))) return
  selected.value = new Set()
  const paths = list.map((n) => joined(...at, n))
  for (const p of paths) forgetPath(server, p)
  toast(
    {
      title: list.length === 1 ? `Moved ${list[0]} to the trash` : `Moved ${list.length} items to the trash`,
      tone: 'info',
      action: mayWrite.value ? { label: 'Undo', run: () => ft.putBack(server, paths).then((ok) => ok && toast({ title: list.length === 1 ? `Put ${list[0]} back` : `Put ${list.length} items back` })) } : undefined,
    },
    6000,
  )
}

const replacing = ref<{ at: string[]; list: Sending[]; clash: string[] } | null>(null)
async function send(list: Sending[]) {
  if (!list.length || !mayWrite.value) return
  const at = path.value
  const there = new Set(folder.value.map((e) => e.name))
  const clash = topNames(list).filter((n) => there.has(n))
  if (clash.length) replacing.value = { at, list, clash }
  else ft.upload(server, at, list)
}
function replace() {
  const r = replacing.value
  replacing.value = null
  if (r) ft.upload(server, r.at, r.list)
}

const dragging = ref(false)
const carries = (ev: DragEvent) => !!ev.dataTransfer?.types.includes('Files') && mayWrite.value
function onDrop(ev: DragEvent) {
  dragging.value = false
  if (!ev.dataTransfer || !carries(ev)) return
  ft.dropped(ev.dataTransfer).then(send, () => toast({ title: 'Could not read what you dropped', body: 'Use the Upload button instead.', tone: 'bad' }))
}

function onPick(ev: Event) {
  const el = ev.target as HTMLInputElement
  if (el.files?.length) send(ft.picked(el.files))
  el.value = ''
}

const naming = ref<{ kind: 'file' | 'folder' | 'rename'; was: string; name: string; at: string[] } | null>(null)
const nameError = computed(() => (naming.value ? nameProblem(naming.value.name, (lf.folderAt(server, naming.value.at)?.items ?? []).map((e) => e.name).filter((n) => n !== naming.value!.was)) : ''))
const ask = (kind: 'file' | 'folder', at = path.value) => (naming.value = { kind, was: '', name: '', at })
const askRename = (e: Entry) => (naming.value = { kind: 'rename', was: e.name, name: e.name, at: path.value })

async function name() {
  const n = naming.value
  const to = n?.name.trim()
  if (!n || !to || nameError.value || to === n.was) return
  naming.value = null
  if (n.kind === 'folder') {
    if (await lf.makeFolder(server, n.at, to)) toast({ title: `Made ${to}`, body: `In ${lf.dirPath(n.at)}` })
  } else if (n.kind === 'file') {
    if (await lf.makeFile(server, n.at, to)) await openFile(joined(...n.at, to))
  } else if (await lf.renameFile(server, n.at, n.was, to)) {
    movePath(server, joined(...n.at, n.was), joined(...n.at, to))
    selected.value = new Set()
    toast({ title: `Renamed to ${to}` })
  }
}

const moving = ref<{ copy: boolean; from: string[]; names: string[]; to: string[] } | null>(null)
const there = computed(() => (moving.value ? lf.folderAt(server, moving.value.to) : undefined))
const moveError = computed(() => {
  const m = moving.value
  if (!m || !there.value?.loaded) return ''
  if (m.copy && m.from.join('/') === m.to.join('/')) return ''
  return moveProblem(
    m.from,
    m.names,
    m.to,
    there.value.items.map((e) => e.name),
  )
})
const carrying = ref(false)
async function carry() {
  const m = moving.value
  if (!m || moveError.value || !there.value?.loaded || carrying.value) return
  carrying.value = true
  const ok = await (m.copy ? ft.copyTo : ft.moveTo)(server, m.from, m.names, m.to)
  carrying.value = false
  moving.value = null
  selected.value = new Set()
  if (!ok) return
  if (!m.copy) for (const n of m.names) movePath(server, joined(...m.from, n), joined(...m.to, n))
  const one = m.names.length === 1 ? m.names[0] : `${m.names.length} items`
  toast({ title: `${m.copy ? 'Copied' : 'Moved'} ${one}`, body: `To ${lf.dirPath(m.to)}`, action: { label: 'Open folder', run: () => (path.value = m.to) } })
}

const packing = ref<{ at: string[]; names: string[]; name: string; format: string } | null>(null)
const formats = [
  { value: 'zip', label: 'zip', hint: 'Opens everywhere' },
  { value: 'tar.gz', label: 'tar.gz', hint: 'Keeps permissions' },
  { value: 'tar.zst', label: 'tar.zst', hint: 'Fast and small' },
]
const packError = computed(() => (packing.value ? nameProblem(`${packing.value.name.trim()}.${packing.value.format}`, folder.value.map((e) => e.name)) : ''))
const askPack = (names: string[]) => (packing.value = { at: path.value, names, name: names.length === 1 ? names[0]!.replace(/\.[^.]+$/, '') || names[0]! : 'archive', format: 'zip' })
function pack() {
  const p = packing.value
  if (!p || !p.name.trim() || packError.value) return
  packing.value = null
  selected.value = new Set()
  ft.makeArchive(server, p.at, p.names, p.format, `${p.name.trim()}.${p.format}`)
}

const unpacking = ref<{ at: string[]; name: string } | null>(null)
function unpack() {
  const u = unpacking.value
  unpacking.value = null
  if (u) ft.unpack(server, u.at, u.name)
}

const pulling = ref<{ at: string[]; url: string; name: string } | null>(null)
const pullError = computed(() => {
  const p = pulling.value
  if (!p) return ''
  if (p.url.trim() && !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(p.url.trim())) return 'Use a full link that starts with https://.'
  return nameProblem(p.name)
})
function pull() {
  const p = pulling.value
  if (!p || !p.url.trim() || pullError.value) return
  pulling.value = null
  ft.pullLink(server, p.at, p.url.trim(), p.name.trim())
}

const modes = ref<{ at: string[]; names: string[]; mode: string } | null>(null)
const askMode = (list: Entry[]) => (modes.value = { at: path.value, names: list.map((e) => e.name), mode: modeText(list[0]!.mode) })
async function setMode() {
  const m = modes.value
  if (!m || !modeOk(m.mode)) return
  modes.value = null
  if (await ft.setMode(server, m.at, m.names, m.mode)) toast({ title: 'Permissions changed', body: `${m.names.length === 1 ? m.names[0] : `${m.names.length} items`} set to ${m.mode}` })
}

function download(list: Entry[]) {
  selected.value = new Set()
  if (list.length === 1 && !list[0]!.dir) lf.download(server, fullOf(list[0]!.name))
  else ft.downloadMany(server, path.value, list.map((e) => e.name))
}
const mayDownload = (list: Entry[]) => mayRead.value && ((list.length === 1 && !list[0]!.dir) || mayPack.value)

const newItems = computed<MenuItem[]>(() => [
  { label: 'New file', icon: 'newfile', run: () => ask('file') },
  { label: 'New folder', icon: 'newfolder', run: () => ask('folder') },
  { sep: true, label: '' },
  { label: 'Upload files', icon: 'upload', run: () => upload.value?.click() },
  { label: 'Upload a folder', icon: 'folderopen', run: () => uploadDir.value?.click() },
  { label: 'Download from a link', icon: 'link', run: () => (pulling.value = { at: path.value, url: '', name: '' }) },
])

const line: MenuItem = { sep: true, label: '' }
const askMove = (copy: boolean, names: string[]) => (moving.value = { copy, from: path.value, names, to: path.value })

function rowItems(e: Entry): MenuItem[] {
  const w = mayWrite.value
  const out: MenuItem[] = []
  if (e.dir) out.push({ label: 'Open', icon: 'folderopen', run: () => openEntry(e) })
  else out.push({ label: isBinary(e.name) ? 'Details' : w ? 'Edit' : 'View', icon: 'edit', run: () => openEntry(e) })
  if (mayDownload([e])) out.push({ label: 'Download', icon: 'download', run: () => download([e]) })
  if (w) {
    out.push({ label: 'Rename', icon: 'edit', kbd: 'F2', run: () => askRename(e) })
    out.push({ label: 'Move', icon: 'move', run: () => askMove(false, [e.name]) })
    if (!e.dir && !e.link) out.push({ label: 'Copy', icon: 'copy', run: () => askMove(true, [e.name]) })
  }
  if (mayPack.value) {
    if (!e.dir && isArchive(e.name)) out.push({ label: 'Unpack here', icon: 'archive', run: () => (unpacking.value = { at: path.value, name: e.name }) })
    out.push({ label: 'Make an archive', icon: 'archive', run: () => askPack([e.name]) })
  }
  if (w && !e.link) out.push({ label: 'Permissions', icon: 'lock', run: () => askMode([e]) })
  out.push({ label: 'Copy path', icon: 'link', run: () => copyPath(e) })
  if (mayDelete.value) out.push(line, { label: 'Delete', icon: 'trash', kbd: 'Del', danger: true, run: () => askRemove(path.value, [e.name]) })
  return out
}

function copyPath(e: Entry) {
  navigator.clipboard?.writeText(`/${fullOf(e.name)}`).catch(() => toast({ title: 'Could not copy the path', body: `/${fullOf(e.name)}`, tone: 'bad' }))
}

const moreItems = computed<MenuItem[]>(() => [
  ...(mayWrite.value ? [{ label: 'Move', icon: 'move' as const, run: () => askMove(false, names.value) }] : []),
  ...(mayWrite.value && picks.value.every((e) => !e.dir && !e.link) ? [{ label: 'Copy', icon: 'copy' as const, run: () => askMove(true, names.value) }] : []),
  ...(mayWrite.value && picks.value.every((e) => !e.link) ? [{ label: 'Permissions', icon: 'lock' as const, run: () => askMode(picks.value) }] : []),
  { label: 'Clear the selection', icon: 'close', run: () => (selected.value = new Set()) },
])

function focusRow(from: HTMLElement, step: number) {
  const all = [...(list.value?.querySelectorAll<HTMLElement>('[data-row]') ?? [])]
  const next = all[Math.max(0, Math.min(all.length - 1, all.indexOf(from) + step))]
  next?.focus()
}

function rowKey(ev: KeyboardEvent, e?: Entry) {
  const el = ev.currentTarget as HTMLElement
  if (ev.key === 'ArrowDown') focusRow(el, 1)
  else if (ev.key === 'ArrowUp') focusRow(el, -1)
  else if (ev.key === 'Home') focusRow(el, -1e6)
  else if (ev.key === 'End') focusRow(el, 1e6)
  else if (ev.key === 'Backspace' && path.value.length) path.value = path.value.slice(0, -1)
  else if (e && ev.key === ' ') toggle(e.name)
  else if (e && ev.key === 'F2' && mayWrite.value) askRename(e)
  else if (e && ev.key === 'Delete') askRemove(path.value, selected.value.has(e.name) ? names.value : [e.name])
  else if (ev.key.toLowerCase() === 'a' && (ev.ctrlKey || ev.metaKey)) selected.value = new Set(entries.value.map((x) => x.name))
  else if (ev.key === 'Escape' && selected.value.size) selected.value = new Set()
  else return
  ev.preventDefault()
}

let walked = false
watch(path, () => (walked = true), { flush: 'sync' })
watch([path, () => here.value?.loaded], ([, ok]) => {
  if (ok && walked && document.activeElement === document.body) nextTick(() => list.value?.querySelector<HTMLElement>('[data-row]')?.focus({ preventScroll: true }))
})

function removeActive(full: string) {
  askRemove(partsOf(parentOf(full)), [nameOf(full)])
}
</script>

<template>
  <div>
    <input ref="upload" type="file" multiple class="hidden" aria-hidden="true" tabindex="-1" @change="onPick" />
    <input ref="uploadDir" type="file" multiple webkitdirectory class="hidden" aria-hidden="true" tabindex="-1" @change="onPick" />

    <Transition name="swap" mode="out-in">
      <FileEditor v-if="active" key="edit" :server="server" @make="(at) => ask('file', at)" @remove="removeActive" />
      <FileTrash v-else-if="trash" key="trash" :server="server" @close="trash = false" />

      <section v-else key="list" class="sheet relative p-1.5" @dragenter.prevent="carries($event) && (dragging = true)" @dragover.prevent @dragleave.self="dragging = false" @drop.prevent="onDrop">
        <header class="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1.5 py-1.5 pl-2 pr-1.5">
          <nav class="scroll-thin flex min-w-0 max-w-full items-center gap-0.5 overflow-x-auto text-[13px]" aria-label="Folder">
            <button class="flex shrink-0 items-center gap-2 rounded-[var(--r-sm)] px-1.5 py-1 font-semibold hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)]" @click="path = []">
              <Ico name="server" class="text-[15px] text-ink-2" />
              Files
            </button>
            <template v-for="(p, i) in path" :key="i">
              <Ico name="right" class="text-[13px] text-ink-2" />
              <button class="max-w-[220px] shrink-0 truncate rounded-[var(--r-sm)] px-1.5 py-1 hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)]" :class="i === path.length - 1 ? 'font-medium' : 'text-ink-2'" @click="path = path.slice(0, i + 1)">{{ p }}</button>
            </template>
          </nav>
          <div class="ml-auto flex w-full items-center gap-1.5 sm:w-auto">
            <form class="min-w-0 flex-1 sm:w-52 sm:flex-none" @submit.prevent="search(false)">
              <label class="field field-wrap w-full">
                <Ico name="search" class="text-[14px] text-ink-2" />
                <input v-model="query" placeholder="Find a file" aria-label="Find a file" autocomplete="off" @input="found = null" @keydown.esc="((query = ''), (found = null))" />
              </label>
            </form>
            <button class="icon-btn size-8" title="Trash" aria-label="Trash" @click="trash = true"><Ico name="trash" class="text-[16px]" /></button>
            <Menu v-if="mayWrite" :items="newItems" :width="208">
              <template #default="{ toggle: t, open: o }">
                <button class="btn btn-quiet" :class="o && '!bg-surface'" :aria-expanded="o" @click.stop="t"><Ico name="plus" class="text-[15px]" />New<Ico name="down" class="-mr-0.5 text-[13px] text-ink-2" /></button>
              </template>
            </Menu>
            <button v-if="mayWrite" class="btn btn-primary" @click="upload?.click()"><Ico name="upload" class="text-[15px]" />Upload</button>
          </div>
        </header>

        <div class="inset relative">
          <FileJobs :server="server" />

          <template v-if="query.trim()">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line px-3.5 py-2.5 text-[13px]">
              <span class="min-w-0 flex-1 basis-[200px] text-ink-2">{{ found ? (found.inside ? `Files with “${found.query}” in them, below this folder` : `Names with “${found.query}”, below this folder`) : 'Showing this folder only.' }}</span>
              <button class="btn btn-quiet h-7 text-[12px]" :disabled="found?.inside === false && !found.items && !found.error" @click="search(false)">Search all folders</button>
              <button v-if="mayRead" class="btn btn-quiet h-7 text-[12px]" :disabled="found?.inside === true && !found.items && !found.error" @click="search(true)">Search inside files</button>
              <button v-if="found" class="btn btn-quiet h-7 text-[12px]" @click="found = null">Back to this folder</button>
            </div>
          </template>

          <template v-if="found">
            <p v-if="found.error" class="flex flex-wrap items-center gap-2 px-3.5 py-4 text-[13px]" role="alert"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ found.error }}</span><button class="btn btn-quiet h-7 text-[12px]" @click="search(found.inside)">Try again</button></p>
            <p v-else-if="!found.items" class="flex items-center gap-2.5 px-3.5 py-4 text-[13px]" role="status"><span class="size-3.5 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />Searching</p>
            <p v-else-if="!found.items.length" class="px-4 py-12 text-center text-[13px] text-ink-2">Nothing found for “{{ found.query }}”.</p>
            <ul v-else class="divide-y divide-line">
              <li v-for="f in found.items" :key="f.path">
                <button class="flex min-h-10 w-full items-center gap-2.5 px-3.5 py-2 text-left text-[13px] hover:bg-[color-mix(in_srgb,var(--color-ink)_3.5%,transparent)]" @click="openFound(f)">
                  <Ico :name="iconFor({ name: nameOf(f.path), dir: f.directory })" class="shrink-0 text-[16px]" :class="f.directory ? 'text-accent' : 'text-ink-2'" />
                  <span class="min-w-0 flex-1">
                    <span class="block truncate font-medium">{{ nameOf(f.path) }}</span>
                    <span class="block truncate text-[12px] text-ink-2">/{{ parentOf(f.path) }}</span>
                  </span>
                  <span class="num shrink-0 text-[12px] text-ink-2">{{ found.inside && !f.directory ? `${f.matches} ${f.matches === 1 ? 'match' : 'matches'}` : f.directory ? '' : size(f.bytes) }}</span>
                </button>
              </li>
              <li v-if="found.items.length >= 200" class="px-3.5 py-2.5 text-[12.5px] text-ink-2">Showing the first 200. Search for something longer to narrow it down.</li>
            </ul>
          </template>

          <template v-else>
            <div class="grid-row border-b border-line text-[12px] text-ink-2">
              <span class="grid h-9 place-items-center">
                <Check :model-value="allOn" :indeterminate="selected.size > 0 && !allOn" aria-label="Select all" @update:model-value="toggleAll" />
              </span>
              <button class="th" :aria-sort="order('name')" @click="by('name')">Name<Ico v-if="sort.key === 'name'" name="down" class="text-[12px]" :class="!sort.down && 'rotate-180'" /></button>
              <button class="th justify-end" :aria-sort="order('size')" @click="by('size')"><Ico v-if="sort.key === 'size'" name="down" class="text-[12px]" :class="!sort.down && 'rotate-180'" />Size</button>
              <button class="th !hidden pl-7 sm:!flex" :aria-sort="order('at')" @click="by('at')">Changed<Ico v-if="sort.key === 'at'" name="down" class="text-[12px]" :class="!sort.down && 'rotate-180'" /></button>
              <span />
            </div>

            <Loaded :until="!!here?.loaded || !!here?.error">
              <template #skeleton>
                <div v-if="path.length" class="h-10" />
                <div v-for="i in 8" :key="i" class="grid-row h-10 text-[13px]">
                  <span class="grid place-items-center"><Bone class="size-3.5" /></span>
                  <span class="flex min-w-0 items-center gap-2.5">
                    <Bone class="size-4 shrink-0" />
                    <Line :style="{ width: `${22 + ((i * 37) % 30)}%` }" />
                  </span>
                  <span class="flex justify-end"><Line class="w-14" /></span>
                  <span class="hidden pl-7 sm:block"><Line class="w-16" /></span>
                  <span />
                </div>
              </template>
              <p v-if="here?.error && here.loaded" class="flex flex-wrap items-center gap-2 border-b border-line px-3.5 py-2.5 text-[12.5px]" role="alert"><Ico name="warning" class="text-[14px] text-warn" /><span class="min-w-0 flex-1">{{ here.error }} This is the list from before.</span><button class="btn btn-quiet h-7 text-[12px]" :disabled="here.loading" @click="load()">Try again</button></p>
              <div ref="list">
                <button
                  v-if="path.length"
                  data-row
                  class="grid h-10 w-full grid-cols-[40px_minmax(0,1fr)] items-center px-1.5 text-left text-[13px] text-ink-2 hover:bg-[color-mix(in_srgb,var(--color-ink)_3.5%,transparent)]"
                  @click="path = path.slice(0, -1)"
                  @keydown="rowKey($event)"
                >
                  <span />
                  <span class="flex items-center gap-2.5"><Ico name="undo" class="text-[15px]" />Back to {{ path.length > 1 ? path.at(-2) : 'Files' }}</span>
                </button>
                <div
                  v-for="e in rows"
                  :key="e.name"
                  class="group grid-row h-10 cursor-pointer text-[13px] transition-colors"
                  :class="selected.has(e.name) ? 'bg-[color-mix(in_srgb,var(--color-accent)_7%,transparent)]' : 'hover:bg-[color-mix(in_srgb,var(--color-ink)_3.5%,transparent)]'"
                  @click="openEntry(e)"
                >
                  <span class="grid place-items-center" @click.stop>
                    <Check :model-value="selected.has(e.name)" :aria-label="`Select ${e.name}`" @update:model-value="toggle(e.name)" />
                  </span>
                  <button data-row class="flex h-full min-w-0 items-center gap-2.5 text-left" @click.stop="openEntry(e)" @keydown="rowKey($event, e)">
                    <span v-if="opening === fullOf(e.name)" class="size-4 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
                    <Ico v-else :name="iconFor(e)" class="shrink-0 text-[16px]" :class="e.dir ? 'text-accent' : 'text-ink-2'" />
                    <span class="truncate" :class="e.dir && 'font-medium'">{{ e.name }}</span>
                    <span v-if="e.link" class="shrink-0 text-[12px] text-ink-2">link</span>
                    <span v-if="!e.dir && isDirty(docOf(server, fullOf(e.name)))" class="size-1.5 shrink-0 rounded-full bg-accent" title="Unsaved changes" />
                  </button>
                  <span class="num text-right text-ink-2">{{ e.dir ? (sizes?.[e.name] === undefined ? '' : size(sizes[e.name]!)) : size(e.size) }}</span>
                  <span class="num hidden pl-7 text-ink-2 sm:block">{{ e.at ? ago(minutes(e.at)) : '' }}</span>
                  <span class="row-menu grid place-items-center" @click.stop>
                    <Menu :items="rowItems(e)" />
                  </span>
                </div>
              </div>
              <div ref="more" />

              <Empty v-if="here?.error && !here.loaded" title="Can't load these files" :body="here.error">
                <button class="btn btn-quiet" :disabled="here.loading" @click="load()"><Ico name="restart" class="text-[15px]" />Try again</button>
              </Empty>
              <Empty v-else-if="here?.loaded && !entries.length && !query" title="This folder is empty" :body="mayWrite ? 'Drop files here, or make something new.' : undefined">
                <template v-if="mayWrite">
                  <button class="btn btn-quiet" @click="ask('file')"><Ico name="newfile" class="text-[15px]" />New file</button>
                  <button class="btn btn-primary" @click="upload?.click()"><Ico name="upload" class="text-[15px]" />Upload</button>
                </template>
              </Empty>
              <div v-else-if="here?.loaded && !entries.length" class="px-4 py-12 text-center text-[13px] text-ink-2">Nothing in this folder matches “{{ query }}”.</div>
            </Loaded>
          </template>

          <Transition name="drop">
            <div v-if="dragging" class="drop pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-[inherit] bg-ground/85">
              <div class="text-center">
                <Ico name="upload" class="mx-auto text-[22px] text-accent" />
                <div class="mt-2 text-[14px] font-medium tracking-[-0.015em]">Drop to upload</div>
                <div class="text-[12.5px] text-ink-2">Into {{ lf.dirPath(path) }}</div>
              </div>
            </div>
          </Transition>
        </div>

        <footer class="num relative flex min-h-11 items-center gap-2 px-3 py-1.5 text-[12px] text-ink-2">
          <div v-if="selected.size" class="flex w-full flex-wrap items-center gap-1.5">
            <span class="mr-auto font-medium text-ink">{{ selected.size }} selected</span>
            <button v-if="mayDownload(picks)" class="btn btn-quiet h-8" @click="download(picks)"><Ico name="download" class="text-[14px]" />Download</button>
            <button v-if="mayPack" class="btn btn-quiet h-8" @click="askPack(names)"><Ico name="archive" class="text-[14px]" />Archive</button>
            <button v-if="mayDelete" class="btn btn-quiet h-8 !text-bad" @click="askRemove(path, names)"><Ico name="trash" class="text-[14px]" />Delete</button>
            <Menu :items="moreItems" up />
          </div>
          <template v-else-if="here?.loaded">
            <span>{{ folder.length }} {{ folder.length === 1 ? 'item' : 'items' }}, {{ size(total) }}{{ sizes || !folder.some((e) => e.dir) ? '' : ' in files' }}</span>
            <button v-if="!sizes && folder.some((e) => e.dir)" class="underline decoration-edge underline-offset-2 hover:text-ink" :disabled="sizing" @click="measure">{{ sizing ? 'Counting folders' : 'Count folders too' }}</button>
            <span v-if="mayWrite" class="ml-auto hidden sm:inline">Drop files or folders here to upload</span>
          </template>
        </footer>
      </section>
    </Transition>

    <Modal v-if="naming" :title="naming.kind === 'file' ? 'New file' : naming.kind === 'folder' ? 'New folder' : `Rename ${naming.was}`" :body="naming.kind === 'rename' ? undefined : `In ${lf.dirPath(naming.at)}`" @close="naming = null">
      <label class="mb-1.5 block text-[12.5px] font-medium" for="file-name">{{ naming.kind === 'rename' ? 'New name' : 'Name' }}</label>
      <input id="file-name" v-model="naming.name" class="field w-full font-mono text-[12.5px]" :placeholder="naming.kind === 'folder' ? 'backups' : 'config.yml'" spellcheck="false" autocomplete="off" autocapitalize="off" @keydown.enter="name" />
      <p v-if="nameError" class="mt-1.5 text-[12px] text-bad" role="alert">{{ nameError }}</p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="naming = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!naming.name.trim() || !!nameError || naming.name.trim() === naming.was" @click="name">{{ naming.kind === 'rename' ? 'Rename' : 'Create' }}</button>
      </template>
    </Modal>

    <Modal v-if="moving" :title="`${moving.copy ? 'Copy' : 'Move'} ${moving.names.length === 1 ? moving.names[0] : `${moving.names.length} items`}`" body="Pick the folder it goes to." :width="460" @close="moving = null">
      <FolderPick v-model="moving.to" :server="server" />
      <p class="mt-2 min-h-[18px] text-[12px] leading-[18px]" :class="moveError && moving.to.join('/') !== moving.from.join('/') ? 'text-bad' : 'text-ink-2'">{{ moveError || (moving.copy && moving.to.join('/') === moving.from.join('/') ? 'The copy goes next to the original, with a new name.' : `To ${lf.dirPath(moving.to)}`) }}</p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="moving = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!!moveError || !there?.loaded || carrying" @click="carry">{{ carrying ? (moving.copy ? 'Copying' : 'Moving') : moving.copy ? 'Copy here' : 'Move here' }}</button>
      </template>
    </Modal>

    <Modal v-if="packing" title="Make an archive" :body="`${packing.names.length === 1 ? packing.names[0] : `${packing.names.length} items`}, saved in ${lf.dirPath(packing.at)}`" @close="packing = null">
      <div class="grid grid-cols-[minmax(0,1fr)_120px] gap-2">
        <label class="block min-w-0">
          <span class="mb-1.5 block text-[12.5px] font-medium">Name</span>
          <input v-model="packing.name" class="field w-full font-mono text-[12.5px]" spellcheck="false" autocomplete="off" @keydown.enter="pack" />
        </label>
        <div>
          <span class="mb-1.5 block text-[12.5px] font-medium">Type</span>
          <Select v-model="packing.format" :options="formats" class="w-full" :menu-width="200" align="right" />
        </div>
      </div>
      <p v-if="packError" class="mt-1.5 text-[12px] text-bad" role="alert">{{ packError }}</p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="packing = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!packing.name.trim() || !!packError" @click="pack"><Ico name="archive" class="text-[14px]" />Make it</button>
      </template>
    </Modal>

    <Modal v-if="unpacking" :title="`Unpack ${unpacking.name}?`" :body="`Everything in it goes into ${lf.dirPath(unpacking.at)}. Files there with the same names are replaced and can't be put back.`" @close="unpacking = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="unpacking = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="unpack"><Ico name="archive" class="text-[14px]" />Unpack</button>
      </template>
    </Modal>

    <Modal v-if="pulling" title="Download from a link" :body="`The node fetches it straight into ${lf.dirPath(pulling.at)}.`" @close="pulling = null">
      <label class="block">
        <span class="mb-1.5 block text-[12.5px] font-medium">Link</span>
        <input v-model="pulling.url" type="url" class="field w-full font-mono text-[12.5px]" placeholder="https://example.com/world.zip" spellcheck="false" autocomplete="off" @keydown.enter="pull" />
      </label>
      <label class="mt-3 block">
        <span class="mb-1.5 block text-[12.5px] font-medium">Save as</span>
        <input v-model="pulling.name" class="field w-full font-mono text-[12.5px]" placeholder="Leave empty to keep its name" spellcheck="false" autocomplete="off" @keydown.enter="pull" />
      </label>
      <p v-if="pullError" class="mt-1.5 text-[12px] text-bad" role="alert">{{ pullError }}</p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="pulling = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!pulling.url.trim() || !!pullError" @click="pull"><Ico name="download" class="text-[14px]" />Download</button>
      </template>
    </Modal>

    <Modal v-if="modes" title="Permissions" :body="modes.names.length === 1 ? modes.names[0] : `${modes.names.length} items`" @close="modes = null">
      <div class="overflow-hidden rounded-[var(--r-inner)] shadow-[0_0_0_1px_var(--color-line)]">
        <div v-for="(w, i) in who" :key="w" class="grid grid-cols-[minmax(0,1fr)_repeat(3,76px)] items-center px-3.5 py-2.5 text-[13px]" :class="i > 0 && 'border-t border-line'">
          <span class="font-medium">{{ w }}</span>
          <Check v-for="p in what" :key="p.bit" :model-value="hasBit(modes.mode, i, p.bit)" :label="p.label" @update:model-value="(on: boolean) => modes && (modes.mode = withBit(modes.mode, i, p.bit, on))" />
        </div>
      </div>
      <label class="mt-3 flex items-center gap-3 text-[13px]">
        <span class="flex-1 text-ink-2">As a number. 644 is usual for files, 755 for folders.</span>
        <input v-model="modes.mode" class="field w-20 text-center font-mono" :class="!modeOk(modes.mode) && 'text-bad'" inputmode="numeric" maxlength="3" spellcheck="false" @keydown.enter="setMode" />
      </label>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="modes = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!modeOk(modes.mode)" @click="setMode">Save</button>
      </template>
    </Modal>

    <Modal v-if="replacing" :title="replacing.clash.length === 1 ? `Replace ${replacing.clash[0]}?` : `Replace ${replacing.clash.length} items?`" :body="`${replacing.clash.length === 1 ? 'It is' : 'They are'} already in ${lf.dirPath(replacing.at)}. Files with the same names are written over and can't be put back.`" @close="replacing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="replacing = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="replace"><Ico name="upload" class="text-[14px]" />Replace</button>
      </template>
    </Modal>

    <Modal v-if="deleting" title="Delete files you are still editing?" body="Some of these have changes you have not saved. Those changes are lost." @close="deleting = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="deleting = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="remove(deleting.at, deleting.names)"><Ico name="trash" class="text-[14px]" />Delete</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.grid-row {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr) 76px 40px;
  align-items: center;
  padding-inline: 6px;
}
@media (min-width: 640px) {
  .grid-row {
    grid-template-columns: 40px minmax(0, 1fr) 110px 130px 44px;
  }
}
.th {
  display: flex;
  height: 36px;
  align-items: center;
  gap: 4px;
  text-align: left;
}
.th:hover {
  color: var(--color-ink);
}
@media (hover: hover) {
  .row-menu {
    opacity: 0;
    transition: opacity 0.15s;
  }
  .group:hover .row-menu,
  .group:focus-within .row-menu {
    opacity: 1;
  }
}
.swap-enter-active,
.swap-leave-active {
  transition: opacity 0.16s var(--ease-out-soft);
}
.swap-enter-from,
.swap-leave-to {
  opacity: 0;
}
.drop {
  box-shadow: inset 0 0 0 1.5px var(--color-accent);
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
