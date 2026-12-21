<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import FolderPick from '../../components/files/FolderPick.vue'
import Ico from '../../components/Ico.vue'
import Rows from '../../components/skel/Rows.vue'
import Loaded from '../../components/skel/Loaded.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Seg from '../../components/ui/Seg.vue'
import HostSource from './HostSource.vue'
import Check from '../../shell/ui/Check.vue'
import { dirPath, loadFolder } from '../../lib/api/files'
import { onBack } from '../../lib/api/health'
import { can, errorText, fail, importsApi, type HostSource as Source, type ImportRun } from '../../lib/api/settings'
import { currentId } from '../../lib/app/data'
import { ago, size } from '../../lib/data'
import { fileOf, goingText, hostOf, keptText, pctOf, startOver } from '../../lib/imports'
import { go } from '../../lib/nav'
import { toast } from '../../lib/toast'

const server = currentId.value
const runs = ref<ImportRun[]>([])
const loaded = ref(false)
const remote = ref(false)
const mode = ref<'link' | 'host'>('link')
const error = ref('')

const going = (r: ImportRun) => r.status === 'queued' || r.status === 'running'
const running = computed(() => runs.value.find(going))
const past = computed(() => runs.value.filter((r) => !going(r)))

const since = (t: string | null) => (t ? ago((Date.now() - new Date(t).getTime()) / 60_000) : '')

let timer: ReturnType<typeof setTimeout> | undefined
let gone = false

async function load() {
  clearTimeout(timer)
  const was = running.value?.id
  try {
    const r = await importsApi.list(server)
    const next = r.items
    if (gone) return
    remote.value = r.remote === true
    runs.value = next
    loaded.value = true
    error.value = ''
    const ended = was ? next.find((r) => r.id === was && !going(r)) : undefined
    if (ended?.status === 'done') {
      toast({ title: 'Import finished', body: `${fileOf(ended)}, ${size(ended.bytesDone)} into ${ended.targetDir}. ${keptText(ended)}`.trim() }, 5000)
      void loadFolder(server, ended.targetDir.split('/').filter(Boolean))
    } else if (ended?.status === 'failed') toast({ title: 'The import did not finish', body: ended.error ?? undefined, tone: 'bad' }, 6000)
  } catch (e) {
    if (gone) return
    error.value = errorText(e)
  }
  if (running.value) timer = setTimeout(load, document.visibilityState === 'visible' ? 2500 : 15_000)
}
onMounted(load)
onBack(load)
onBeforeUnmount(() => {
  gone = true
  clearTimeout(timer)
})

const url = ref('')
const extract = ref(true)
const overwrite = ref(true)
const from = ref<Source | null>(null)
const host = ref<InstanceType<typeof HostSource>>()
const before = ref<ReturnType<typeof startOver>>(null)
const isHost = computed(() => remote.value && mode.value === 'host')
watch(isHost, () => (from.value = null))
const target = ref<string[]>([])
const urlOk = computed(() => /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url.value.trim()))
const starting = ref(false)
const problem = ref('')
const picking = ref<string[] | null>(null)

async function start() {
  if (isHost.value && !from.value) return host.value?.look()
  if (starting.value || running.value || !(isHost.value || urlOk.value)) return
  starting.value = true
  problem.value = ''
  try {
    const what = isHost.value && from.value ? from.value : { url: url.value.trim(), extract: extract.value }
    const r = await importsApi.start(server, { ...what, targetDir: dirPath(target.value), overwrite: overwrite.value })
    runs.value = [r, ...runs.value.filter((x) => x.id !== r.id)]
    url.value = ''
    from.value = null
    await load()
  } catch (e) {
    problem.value = errorText(e)
  } finally {
    starting.value = false
  }
}

const stopping = ref(false)
async function stop(r: ImportRun) {
  if (stopping.value) return
  stopping.value = true
  try {
    await importsApi.cancel(server, r.id)
    toast({ title: 'Import stopped', body: 'What was already copied stays on the server.', tone: 'info' })
  } catch (e) {
    fail(e, 'Could not stop the import')
  } finally {
    stopping.value = false
    await load()
  }
}

function again(r: ImportRun) {
  problem.value = ''
  overwrite.value = r.overwrite
  if (r.source) {
    before.value = startOver(r.source)
    mode.value = 'host'
  } else {
    url.value = r.url ?? ''
    mode.value = 'link'
  }
  target.value = r.targetDir.split('/').filter(Boolean)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const ends: Record<string, string> = { done: 'Done', failed: 'Failed', cancelled: 'Stopped' }
</script>

<template>
  <div class="flex flex-col gap-4">
    <Panel v-if="running" flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Importing</h2>
        <span class="text-[12.5px] text-ink-2">From {{ hostOf(running) }}</span>
      </template>
      <template #actions>
        <button class="btn btn-quiet" :disabled="stopping || !can('settings.import')" @click="stop(running)">{{ stopping ? 'Stopping' : 'Stop' }}</button>
      </template>
      <div class="flex items-start gap-2.5 p-4 text-[13px]" role="status">
        <span class="mt-0.5 size-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
        <span class="min-w-0 flex-1">
          <span class="block truncate font-medium">{{ fileOf(running) }}</span>
          <span v-if="pctOf(running) !== null" class="well-fill mb-1 mt-1.5 block h-1.5 overflow-hidden rounded-full"><span class="block h-full rounded-full bg-accent transition-[width] duration-150" :style="{ width: `${pctOf(running)}%` }" /></span>
          <span class="num block text-[12.5px] leading-[19px] text-ink-2">{{ goingText(running, size) }} It goes into {{ running.targetDir }}. You can leave this page.</span>
          <span v-if="error" class="block text-[12.5px] leading-[19px] text-ink-2">{{ error }} The import may still be going.</span>
        </span>
      </div>
    </Panel>

    <Panel v-else flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Import files</h2>
        <span class="text-[12.5px] text-ink-2">{{ remote ? 'Bring your files over from another host.' : 'Moving from another host? Zip your files there and paste the link.' }}</span>
      </template>
      <template v-if="remote" #actions>
        <Seg v-model="mode" :options="[{ id: 'link', label: 'From a link' }, { id: 'host', label: 'Another host' }]" />
      </template>
      <form class="space-y-3.5 p-4" @submit.prevent="start">
        <HostSource v-if="isHost" ref="host" v-model="from" :server="server" :start="before" :disabled="!can('settings.import')" />
        <label v-else class="block">
          <span class="mb-1.5 block text-[12.5px] font-medium">Link to the file</span>
          <input v-model="url" type="url" class="field w-full font-mono" placeholder="https://example.com/world-backup.zip" spellcheck="false" autocomplete="off" @input="problem = ''" />
        </label>
        <div v-if="!isHost || from">
          <span class="mb-1.5 block text-[12.5px] font-medium">Put it in</span>
          <button type="button" class="field flex w-full items-center gap-2 text-left font-mono" @click="picking = target"><Ico name="files" class="text-[14px] text-ink-2" /><span class="min-w-0 flex-1 truncate">{{ dirPath(target) }}</span><span class="font-sans text-ink-2">Change</span></button>
        </div>
        <Check v-if="!isHost" v-model="extract" label="Unpack it after the download" hint="Works with zip, tar, 7z and gz, not with rar. The archive is deleted once it is unpacked." class="!flex" />
        <Check v-if="!isHost || from" v-model="overwrite" label="Replace files that are there already" hint="Turn it off to keep files with the same names as they are." class="!flex" />
        <p v-if="problem" class="flex items-start gap-2 text-[12.5px] leading-[19px]" role="alert"><Ico name="warning" class="mt-[3px] text-[14px] text-bad" />{{ problem }}</p>
        <div v-if="!isHost || from" class="flex justify-end">
          <button class="btn btn-primary" :disabled="starting || !(isHost || urlOk) || !can('settings.import')"><Ico name="download" class="text-[14px]" />{{ starting ? 'Starting' : 'Start import' }}</button>
        </div>
      </form>
    </Panel>

    <Panel v-if="!loaded || past.length" title="Earlier imports" flush>
      <Loaded :until="loaded || !!error">
        <template #skeleton><Rows :n="2" /></template>
        <div v-if="error && !loaded" class="flex flex-wrap items-center gap-2 px-4 py-3.5 text-[13px]" role="alert"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ error }}</span><button class="btn btn-quiet h-8" @click="load">Try again</button></div>
        <ul v-else class="divide-y divide-line">
          <li v-for="r in past" :key="r.id" class="flex items-start gap-3 px-4 py-3 text-[13px]">
            <Ico :name="r.status === 'done' ? 'check' : r.status === 'failed' ? 'warning' : 'close'" class="mt-0.5 text-[14px]" :class="r.status === 'done' ? 'text-good' : r.status === 'failed' ? 'text-bad' : 'text-ink-2'" />
            <span class="min-w-0 flex-1">
              <span class="block truncate font-medium">{{ fileOf(r) }}</span>
              <span class="num block text-[12.5px] leading-[19px] text-ink-2">{{ ends[r.status] ?? r.status }}{{ r.finishedAt ? ` ${since(r.finishedAt)}` : '' }}, {{ r.bytesDone ? `${size(r.bytesDone)} ` : '' }}into {{ r.targetDir }}{{ keptText(r) ? `. ${keptText(r)}` : '' }}</span>
              <span v-if="r.status === 'failed'" class="block break-words text-[12.5px] leading-[19px]">{{ r.error ?? 'The node did not say why.' }}</span>
            </span>
            <button v-if="r.status !== 'done' && (r.url || (r.source && remote)) && !running" class="btn btn-quiet h-8" @click="again(r)">Try again</button>
            <button v-else-if="r.status === 'done'" class="btn btn-quiet h-8" @click="go('Files')">Open Files</button>
          </li>
        </ul>
      </Loaded>
    </Panel>

    <Modal v-if="picking" title="Pick a folder" :width="460" @close="picking = null">
      <FolderPick v-model="picking" :server="server" />
      <template #foot>
        <button class="btn btn-quiet h-8" @click="picking = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="((target = picking ?? []), (picking = null))">Use this folder</button>
      </template>
    </Modal>
  </div>
</template>
