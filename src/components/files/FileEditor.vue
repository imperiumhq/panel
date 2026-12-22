<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import Ico, { type IconRole } from '../Ico.vue'
import CodeEditor from '../code/CodeEditor.vue'
import DiffView from '../code/DiffView.vue'
import PropsForm from '../code/PropsForm.vue'
import Modal from '../ui/Modal.vue'
import Seg from '../ui/Seg.vue'
import { langNames, langOf } from '../../lib/code'
import { ago, size } from '../../lib/data'
import { closeDoc, deskOf, docOf, isDirty, keepMine, takeTheirs, type Doc } from '../../lib/docs'
import { isBinary, nameOf } from '../../lib/paths'
import { currentId } from '../../lib/app/data'
import { state } from '../../lib/runtime'
import { toast } from '../../lib/toast'
import * as lf from '../../lib/api/files'
import { can } from '../../lib/api/settings'
import { powerServer } from '../../lib/api/sync'

const props = defineProps<{ server: string }>()
const emit = defineEmits<{ make: [at: string[]]; remove: [path: string] }>()

type Entry = lf.FileEntry
const server = props.server
const desk = deskOf(server)
const tabs = computed(() => desk.tabs)
const active = computed({ get: () => desk.active, set: (p: string) => (desk.active = p) })
const view = ref<'settings' | 'code' | 'changes'>('code')
const cursor = ref({ line: 1, col: 1, sel: 0 })
const expanded = ref(new Set<string>())
const editor = ref<InstanceType<typeof CodeEditor>>()
const writable = computed(() => can('files.write'))
const mac = /mac|iphone|ipad/i.test(navigator.platform)

const minutes = (at: number) => (at ? Math.max(0, (Date.now() - at) / 60_000) : 0)

function iconFor(e: Pick<Entry, 'name' | 'dir'>, open = false): IconRole {
  if (e.dir) return open ? 'folderopen' : 'files'
  if (/\.(jar|zip|gz)$/.test(e.name)) return 'archive'
  if (/\.(yml|yaml|json|properties|sh|toml|cfg|ini|conf)$/.test(e.name)) return 'filecode'
  return 'file'
}

function show(full: string) {
  if (!tabs.value.includes(full)) desk.tabs.push(full)
  active.value = full
  view.value = nameOf(full) === 'server.properties' && !docOf(server, full)?.readonly ? 'settings' : 'code'
  const parts = full.split('/').slice(0, -1)
  const s = new Set(expanded.value)
  parts.forEach((_, i) => s.add(parts.slice(0, i + 1).join('/')))
  expanded.value = s
  if (docOf(server, full)?.text === '') nextTick(() => editor.value?.focus())
  for (let i = 0; i <= parts.length; i++) if (!lf.folderAt(server, parts.slice(0, i))?.loaded) lf.loadFolder(server, parts.slice(0, i))
}

const opening = ref('')
async function openFile(full: string) {
  if (!isBinary(full)) {
    opening.value = full
    const ok = await lf.readFile(server, full)
    if (opening.value !== full) return
    opening.value = ''
    if (!ok && !docOf(server, full)) return
  }
  show(full)
}

const closing = ref('')
function closeTab(full: string, sure = false) {
  if (!sure && isDirty(docOf(server, full))) return void (closing.value = full)
  closing.value = ''
  closeDoc(server, full)
  if (active.value) show(active.value)
}

const doc = computed(() => (active.value ? docOf(server, active.value) : undefined))
const activeName = computed(() => nameOf(active.value))
const activeEntry = computed(() => lf.folderAt(server, active.value.split('/').slice(0, -1))?.items.find((e) => e.name === activeName.value))
const dirty = (full: string) => isDirty(docOf(server, full))
const lang = computed(() => langOf(activeName.value))
const isProps = computed(() => activeName.value === 'server.properties' && !doc.value?.readonly)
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

const saving = ref(false)
async function save() {
  const d = doc.value
  if (!d || d.readonly || !writable.value || saving.value || d.theirs !== null || !isDirty(d)) return
  saving.value = true
  const how = await lf.saveDoc(d)
  saving.value = false
  if (how !== 'saved') return
  lf.loadFolder(server, d.path.split('/').slice(0, -1))
  const up = currentId.value === server && state.power === 'running' && can('power.restart')
  toast({ title: `Saved ${d.name}`, body: up ? 'The server reads it on the next restart.' : undefined, action: up ? { label: 'Restart now', run: () => void powerServer(server, 'restart') } : undefined })
}

function overwrite(d: Doc) {
  keepMine(d)
  save()
}

function discard() {
  if (doc.value) doc.value.text = doc.value.original
}

type Row = { e: Entry; full: string; depth: number }
const treeRows = computed(() => {
  const out: Row[] = []
  const walk = (at: string[]) => {
    const list = [...(lf.folderAt(server, at)?.items ?? [])].sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name, undefined, { numeric: true }))
    for (const e of list.slice(0, 500)) {
      const full = [...at, e.name].join('/')
      out.push({ e, full, depth: at.length })
      if (e.dir && expanded.value.has(full)) walk([...at, e.name])
    }
  }
  walk([])
  return out
})

function toggleDir(full: string) {
  const s = new Set(expanded.value)
  if (s.has(full)) s.delete(full)
  else {
    s.add(full)
    lf.loadFolder(server, full.split('/'))
  }
  expanded.value = s
}

function onKey(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && doc.value) {
    e.preventDefault()
    save()
  }
}
onMounted(() => {
  document.addEventListener('keydown', onKey)
  if (active.value) show(active.value)
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="grid h-[calc(100dvh-252px)] min-h-[520px] grid-cols-1 gap-4 lg:grid-cols-[244px_minmax(0,1fr)]">
    <aside class="sheet hidden min-h-0 flex-col p-1.5 lg:flex">
      <header class="flex h-10 items-center gap-1 pl-2.5 pr-1">
        <button class="flex items-center gap-1.5 text-[13px] font-semibold hover:text-accent" @click="active = ''">
          <Ico name="right" class="rotate-180 text-[13px] text-ink-3" />
          All files
        </button>
        <button class="icon-btn ml-auto size-7" title="New file" aria-label="New file" :disabled="!writable" @click="emit('make', active.split('/').slice(0, -1))"><Ico name="newfile" class="text-[15px]" /></button>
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
        <button class="icon-btn size-8 lg:hidden" title="All files" aria-label="All files" @click="active = ''"><Ico name="arrowleft" class="text-[16px]" /></button>
        <div class="scroll-thin flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
          <TransitionGroup name="tab">
            <div
              v-for="t in tabs"
              :key="t"
              class="group relative flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-[8px] pl-2.5 pr-1 text-[12.5px] font-medium tracking-[-0.01em] transition-[background-color,color,box-shadow]"
              :class="t === active ? 'bg-ground text-ink shadow-[0_0_0_0.5px_color-mix(in_srgb,var(--color-ink)_14%,transparent),0_1px_2px_rgb(0_0_0/0.12)]' : 'text-ink-2 hover:text-ink'"
              :title="'/' + t"
              role="button"
              tabindex="0"
              @click="show(t)"
              @keydown.enter.self="show(t)"
              @mousedown.middle.prevent="closeTab(t)"
            >
              <Ico :name="iconFor({ name: t, dir: false })" class="text-[14px]" :class="t === active ? 'text-accent' : 'text-ink-3'" />
              {{ nameOf(t) }}
              <button class="relative grid size-5 place-items-center rounded-[5px] text-ink-3 hover:bg-[color-mix(in_srgb,var(--color-ink)_8%,transparent)] hover:text-ink" title="Close" :aria-label="`Close ${nameOf(t)}`" @click.stop="closeTab(t)">
                <span v-if="dirty(t)" class="size-1.5 rounded-full bg-accent group-hover:hidden" />
                <Ico name="close" class="text-[13px]" :class="dirty(t) && 'hidden group-hover:block'" />
              </button>
            </div>
          </TransitionGroup>
        </div>
        <Seg v-if="doc" v-model="view" :options="views" />
      </div>

      <p v-if="doc && doc.theirs !== null" class="flex flex-wrap items-center gap-2 px-2.5 pb-2 text-[12.5px] leading-[18px]" role="status">
        <Ico name="warning" class="text-[14px] text-warn" />
        <span class="min-w-0 flex-1">This file changed on the server while you were editing. Nothing is saved yet.</span>
        <button class="btn btn-quiet h-7 text-[12px]" @click="takeTheirs(doc)">Load the new one</button>
        <button class="btn btn-quiet h-7 text-[12px]" :disabled="saving" @click="overwrite(doc)">Save mine over it</button>
      </p>
      <div class="raised relative min-h-0 flex-1 overflow-hidden">
        <Transition name="blur-in" mode="out-in">
          <p v-if="!doc && !isBinary(active)" key="opening" class="flex h-full items-center justify-center gap-2.5 text-[13px]" role="status"><span class="size-3.5 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />Opening {{ activeName }}</p>
          <div v-else-if="!doc" :key="'bin' + active" class="grid h-full place-items-center p-8">
            <div class="w-full max-w-[340px] text-center">
              <Ico name="archive" class="mx-auto text-[26px] text-ink-2" />
              <div class="mt-3 break-all font-mono text-[13.5px] font-medium">{{ activeName }}</div>
              <div class="mt-1 text-[13px] leading-[20px] text-ink-2">This kind of file can't be edited here.</div>
              <dl class="mt-5 divide-y divide-line rounded-[var(--r-inner)] px-3.5 text-left text-[13px] shadow-[0_0_0_1px_var(--color-line)]">
                <div class="flex justify-between py-2"><dt class="text-ink-2">Size</dt><dd class="num">{{ size(activeEntry?.size ?? 0) }}</dd></div>
                <div class="flex justify-between py-2"><dt class="text-ink-2">Changed</dt><dd class="num">{{ ago(minutes(activeEntry?.at ?? 0)) }}</dd></div>
              </dl>
              <div class="mt-4 flex justify-center gap-2">
                <button class="btn btn-quiet" :disabled="!can('files.read-content')" @click="lf.download(server, active)"><Ico name="download" class="text-[15px]" />Download</button>
                <button class="btn btn-quiet !text-bad" :disabled="!can('files.delete')" @click="emit('remove', active)"><Ico name="trash" class="text-[15px]" />Delete</button>
              </div>
            </div>
          </div>
          <PropsForm v-else-if="view === 'settings' && isProps" :inert="!writable" :key="'s' + active" v-model="doc.text" :original="doc.original" />
          <DiffView v-else-if="view === 'changes'" :key="'d' + active" :before="doc.original" :after="doc.text" :lang="lang" @revert="discard" />
          <CodeEditor
            v-else
            ref="editor"
            :key="'c' + active"
            v-model="doc.text"
            :lang="lang"
            :readonly="doc.readonly || !writable"
            :original="doc.original"
            @save="save"
            @cursor="(l: number, c: number, s: number) => (cursor = { line: l, col: c, sel: s })"
          />
        </Transition>
      </div>

      <footer v-if="doc" class="num flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 py-1 pl-2.5 pr-1 text-[12px] text-ink-2">
        <span v-if="view === 'code'">Ln {{ cursor.line }}, Col {{ cursor.col }}<template v-if="cursor.sel"> ({{ cursor.sel }} selected)</template></span>
        <span v-if="view === 'code'" class="h-3 w-px bg-line" />
        <span>{{ langNames[lang] }}</span>
        <span class="h-3 w-px bg-line" />
        <span>{{ doc.text.split('\n').length }} lines</span>
        <template v-if="doc.readonly">
          <span class="h-3 w-px bg-line" />
          <span class="flex items-center gap-1.5"><Ico name="lock" class="text-[12px]" />{{ doc.binary ? 'Not plain text, so it is read only' : 'Read only' }}</span>
        </template>
        <span class="ml-auto" :class="dirty(doc.path) && 'text-ink-2'">{{ dirty(doc.path) ? (writable ? 'Unsaved changes' : 'You can look, but not save') : doc.readonly ? '' : 'Saved' }}</span>
        <template v-if="!doc.readonly">
          <button class="btn btn-quiet h-8" :disabled="!dirty(doc.path)" @click="discard">Discard</button>
          <button class="btn btn-primary h-8" :disabled="saving || doc.theirs !== null || !dirty(doc.path) || !writable" @click="save">{{ saving ? 'Saving' : 'Save' }}<span v-if="!saving" class="kbd ml-1 !border-white/25 !bg-white/15 !text-white/85">{{ mac ? '⌘S' : 'Ctrl S' }}</span></button>
        </template>
      </footer>
    </section>

    <Modal v-if="closing" :title="`Close ${nameOf(closing)} without saving?`" body="Your changes to this file are lost." @close="closing = ''">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="closing = ''">Keep editing</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="closeTab(closing, true)">Close it</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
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
</style>
