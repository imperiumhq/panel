<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Menu from '../../components/ui/Menu.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Seg from '../../components/ui/Seg.vue'
import Select from '../../components/ui/Select.vue'
import Check from '../../shell/ui/Check.vue'
import { current } from '../../lib/app/data'
import { size } from '../../lib/data'
import { importProfiles, privateHost, remoteTree, type Profile, type RemoteEntry } from '../../lib/crossgame'
import { toast } from '../../lib/toast'
import { can, errorText, fail, live, settingsApi, type ImportProfile } from '../../lib/api/settings'

const liveIds = new Map<number, string>()
const loadErr = ref('')
function adoptProfiles(items: ImportProfile[]) {
  liveIds.clear()
  importProfiles.splice(
    0,
    importProfiles.length,
    ...items.map((x) => {
      liveIds.set(Number(x.id), x.id)
      return { id: Number(x.id), name: x.name, protocol: x.protocol, host: x.host, port: x.port, user: x.username, path: x.path, key: x.keyAuth }
    }),
  )
}
onMounted(() => {
  if (!live) return
  importProfiles.splice(0, importProfiles.length)
  settingsApi
    .profiles()
    .then((r) => adoptProfiles(r.items))
    .catch((e) => (loadErr.value = errorText(e)))
})
const asBody = (p: Profile) => ({ id: liveIds.get(p.id), name: p.name, protocol: p.protocol, host: p.host, port: p.port, username: p.user, path: p.path, keyAuth: !!p.key })

const srv = computed(() => current())
const mode = ref<'host' | 'url'>('host')

const c = reactive({ protocol: 'sftp' as Profile['protocol'], host: '', port: 22, user: '', pass: '', key: '', passphrase: '', path: '/', auth: 'password' as 'password' | 'key' })
const saveAs = ref('')
const saveIt = ref(false)
watch(() => c.protocol, (p) => (c.port = p === 'sftp' ? 22 : 21))

const test = ref<'idle' | 'testing' | 'ok' | 'bad'>('idle')
const error = ref('')
const entries = ref<RemoteEntry[]>([])
const picked = ref<Set<string>>(new Set())
const filled = computed(() => c.host.trim() && c.user.trim() && (c.auth === 'password' ? c.pass : c.key.includes('PRIVATE KEY')))
watch(() => [c.host, c.port, c.user, c.protocol], () => test.value === 'ok' || test.value === 'bad' ? (test.value = 'idle') : 0)

let timer: ReturnType<typeof setTimeout> | undefined
let tick: ReturnType<typeof setInterval> | undefined
onBeforeUnmount(() => (clearTimeout(timer), clearInterval(tick)))

async function connectLive() {
  test.value = 'testing'
  try {
    if (saveIt.value && saveAs.value.trim()) {
      const secret = c.auth === 'key' && c.protocol === 'sftp' ? c.key : c.pass
      const r = await settingsApi.saveProfiles([
        ...importProfiles.map(asBody),
        { name: saveAs.value.trim(), protocol: c.protocol, host: c.host.trim(), port: c.port, username: c.user.trim(), path: c.path, keyAuth: c.auth === 'key' && c.protocol === 'sftp', secret },
      ])
      adoptProfiles(r.items)
      saveIt.value = false
      toast({ title: 'Connection saved', body: 'The password is stored encrypted.' })
    }
    await settingsApi.testImport({ protocol: c.protocol, host: c.host.trim(), port: c.port })
    test.value = 'bad'
    error.value = 'The node answered, but listing files from another host is not ready yet. Zip the files on the old host and use From a link instead.'
  } catch (e) {
    test.value = 'bad'
    error.value = errorText(e)
  }
}

function connect() {
  if (test.value === 'testing' || !filled.value) return
  error.value = ''
  if (live) return void connectLive()
  if (privateHost(c.host)) {
    test.value = 'bad'
    error.value = 'That address is on a private network. Use the public address of the old host.'
    return
  }
  test.value = 'testing'
  timer = setTimeout(() => {
    if (/fail|wrong/.test(c.host)) {
      test.value = 'bad'
      error.value = `Could not sign in to ${c.host}. Check the username and password.`
      return
    }
    test.value = 'ok'
    entries.value = remoteTree(srv.value.game)
    picked.value = new Set(entries.value.filter((e) => e.name !== 'logs' && e.name !== 'cache').map((e) => e.name))
    if (saveIt.value && saveAs.value.trim()) {
      importProfiles.push({ id: Date.now(), name: saveAs.value.trim(), protocol: c.protocol, host: c.host.trim(), port: c.port, user: c.user.trim(), path: c.path, key: c.auth === 'key' })
      toast({ title: 'Connection saved', body: 'The password is stored encrypted.' })
      saveIt.value = false
    }
  }, 1200)
}

function onEnter(e: KeyboardEvent) {
  if ((e.target as HTMLElement).tagName === 'INPUT') connect()
}

function useProfile(p: Profile) {
  Object.assign(c, { protocol: p.protocol, host: p.host, port: p.port, user: p.user, path: p.path, auth: p.key ? 'key' : 'password' })
  test.value = 'idle'
}

const removing = ref<Profile | null>(null)
async function removeProfile() {
  const p = removing.value
  if (!p) return
  if (live) {
    try {
      adoptProfiles((await settingsApi.saveProfiles(importProfiles.filter((x) => x !== p).map(asBody))).items)
      removing.value = null
      toast({ title: `Removed ${p.name}`, tone: 'info' })
    } catch (e) {
      fail(e, `Could not remove ${p.name}`)
    }
    return
  }
  importProfiles.splice(importProfiles.indexOf(p), 1)
  removing.value = null
  toast({ title: `Removed ${p.name}`, tone: 'info' })
}

const all = computed(() => entries.value.length > 0 && picked.value.size === entries.value.length)
function toggleAll(v: boolean) {
  picked.value = new Set(v ? entries.value.map((e) => e.name) : [])
}
function toggle(name: string, v: boolean) {
  const s = new Set(picked.value)
  if (v) s.add(name)
  else s.delete(name)
  picked.value = s
}
const chosen = computed(() => entries.value.filter((e) => picked.value.has(e.name)))
const chosenBytes = computed(() => chosen.value.reduce((a, e) => a + e.size, 0))
const chosenFiles = computed(() => chosen.value.reduce((a, e) => a + (e.files ?? 1), 0))

const target = ref('/')
const targets = [
  { value: '/', label: '/', hint: 'The server root' },
  { value: '/import', label: '/import', hint: 'A new folder, to sort later' },
  { value: '/world', label: '/world' },
  { value: '/plugins', label: '/plugins' },
]

const url = ref('')
const extract = ref(true)
const urlOk = computed(() => /^https?:\/\/[^\s/]+\.[^\s]+/.test(url.value.trim()))
const urlName = computed(() => url.value.trim().split('/').pop()?.split('?')[0] || 'download')

type Job = { from: string; files: number; total: number; bytes: number; totalBytes: number; current: string; done: boolean; failed?: string }
const job = ref<Job | null>(null)
const cancelAsk = ref(false)
const overwrite = ref(false)

async function startLive() {
  const from = new URL(url.value.trim()).host
  job.value = { from, files: 0, total: 1, bytes: 0, totalBytes: 0, current: urlName.value, done: false }
  try {
    const r = await settingsApi.startImport({ url: url.value.trim(), targetDir: target.value, overwrite: overwrite.value, extract: extract.value })
    const j = job.value
    if (!j) return
    j.bytes = j.totalBytes = r.bytesTotal ?? r.bytesDone
    j.done = true
    if (r.status === 'done') {
      j.files = 1
      toast({ title: 'Import finished', body: `${size(j.totalBytes)} into ${target.value}${extract.value ? ', unpacked if it was an archive' : ''}.` }, 5000)
    } else j.failed = r.error ?? 'The import failed.'
  } catch (e) {
    job.value = null
    fail(e, 'Could not start the import')
  }
}

function start() {
  if (job.value) return
  if (live) return void startLive()
  const isUrl = mode.value === 'url'
  const totalBytes = isUrl ? 840 * 1024 ** 2 : chosenBytes.value
  const total = isUrl ? 1 : chosenFiles.value
  const names = isUrl ? [urlName.value] : chosen.value.map((e) => e.name)
  job.value = { from: isUrl ? new URL(url.value.trim()).host : c.host, files: 0, total, bytes: 0, totalBytes, current: names[0], done: false }
  tick = setInterval(() => {
    const j = job.value
    if (!j) return clearInterval(tick)
    j.bytes = Math.min(j.totalBytes, j.bytes + j.totalBytes * (0.04 + Math.random() * 0.05))
    const k = j.bytes / j.totalBytes
    j.files = Math.min(j.total, Math.round(j.total * k))
    j.current = `${names[Math.min(names.length - 1, Math.floor(k * names.length))]}${isUrl ? '' : `/${['level.dat', 'r.0.0.mca', 'config.yml', 'region', 'data'][Math.floor(Math.random() * 5)]}`}`
    if (k >= 1) {
      clearInterval(tick)
      j.done = true
      toast({ title: 'Import finished', body: `${j.total.toLocaleString()} ${j.total === 1 ? 'file' : 'files'}, ${size(j.totalBytes)} into ${target.value}${isUrl && extract.value ? ', extracted' : ''}.` }, 5000)
    }
  }, 260)
}

function cancel() {
  clearInterval(tick)
  cancelAsk.value = false
  const j = job.value
  job.value = null
  toast({ title: 'Import cancelled', body: j ? `${j.files.toLocaleString()} files had already come across.` : undefined, tone: 'info' })
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <Panel v-if="job" flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">{{ job.failed ? 'Import failed' : job.done ? 'Import finished' : 'Importing' }}</h2>
        <span class="text-[12.5px] text-ink-2">From {{ job.from }}</span>
      </template>
      <template #actions>
        <button v-if="!job.done && !live" class="btn btn-quiet" @click="cancelAsk = true">Cancel</button>
        <button v-else class="btn btn-quiet" @click="job = null">Done</button>
      </template>
      <div v-if="live" class="flex items-start gap-2.5 p-4 text-[13px]">
        <span v-if="!job.done" class="mt-0.5 size-3 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
        <Ico v-else :name="job.failed ? 'warning' : 'check'" class="mt-0.5 shrink-0 text-[14px]" :class="job.failed ? 'text-bad' : 'text-good'" />
        <span class="min-w-0 flex-1">
          <span class="block truncate font-mono text-[12.5px]">{{ job.current }}</span>
          <span class="block text-[12.5px] text-ink-2">{{ job.failed ? job.failed : job.done ? `${size(job.totalBytes)} into ${target}` : 'The node is downloading it. Big files take a few minutes, so keep this page open.' }}</span>
        </span>
      </div>
      <div v-else class="p-4">
        <div class="flex items-baseline justify-between text-[13px]">
          <span class="num font-medium">{{ Math.round((job.bytes / job.totalBytes) * 100) }}%</span>
          <span class="num text-[12.5px] text-ink-2">{{ size(job.bytes) }} of {{ size(job.totalBytes) }}</span>
        </div>
        <div class="mt-2 h-1.5 overflow-hidden rounded-full well-fill">
          <div class="h-full rounded-full transition-[width] duration-300" :class="job.done ? 'bg-good' : 'bg-accent'" :style="{ width: `${(job.bytes / job.totalBytes) * 100}%` }" />
        </div>
        <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-ink-2">
          <span class="num">{{ job.files.toLocaleString() }} of {{ job.total.toLocaleString() }} files</span>
          <span v-if="!job.done" class="min-w-0 truncate font-mono text-[12px]">{{ job.current }}</span>
          <span v-else class="flex items-center gap-1.5"><Ico name="check" class="text-[14px] text-good" />Everything came across</span>
        </div>
      </div>
    </Panel>

    <Panel v-if="!job" flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Import files</h2>
        <span class="text-[12.5px] text-ink-2">Moving from another host? Bring your files straight across.</span>
      </template>
      <template #actions>
        <Seg v-model="mode" :options="[{ id: 'host', label: 'Another host' }, { id: 'url', label: 'From a link' }]" />
      </template>

      <div v-if="loadErr" class="flex items-center gap-2 border-b border-line px-4 py-3 text-[12.5px] text-ink-2"><Ico name="warning" class="text-[14px] text-bad" />{{ loadErr }}</div>
      <template v-if="mode === 'host'">
        <div v-if="importProfiles.length" class="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-4 py-2.5 text-[12.5px]">
          <span class="text-ink-2">Saved</span>
          <span v-for="p in importProfiles" :key="p.id" class="flex items-center gap-1">
            <button class="font-medium text-accent hover:underline" @click="useProfile(p)">{{ p.name }}</button>
            <span class="font-mono text-[12px] text-ink-2">{{ p.user }}@{{ p.host }}</span>
            <Menu v-if="can('settings.import')" :items="[{ label: 'Remove', icon: 'trash', danger: true, run: () => (removing = p) }]" :width="160" />
          </span>
        </div>
        <div class="grid grid-cols-1 gap-3.5 p-4 @[640px]:grid-cols-[140px_minmax(0,1fr)_96px]" @keydown.enter="onEnter">
          <label class="block min-w-0">
            <span class="mb-1.5 block text-[12.5px] text-ink-2">Protocol</span>
            <Select
              v-model="c.protocol"
              class="w-full"
              :options="[
                { value: 'sftp', label: 'SFTP', hint: 'Most hosts, port 22 or 2022' },
                { value: 'ftp', label: 'FTP', hint: 'Older hosts, not encrypted' },
                { value: 'ftps', label: 'FTPS', hint: 'FTP over TLS' },
              ]"
            />
          </label>
          <label class="block min-w-0">
            <span class="mb-1.5 block text-[12.5px] text-ink-2">Host</span>
            <input v-model="c.host" class="field w-full font-mono" placeholder="files.oldhost.com" spellcheck="false" autocomplete="off" />
          </label>
          <label class="block min-w-0">
            <span class="mb-1.5 block text-[12.5px] text-ink-2">Port</span>
            <input v-model.number="c.port" type="number" min="1" max="65535" class="field num w-full font-mono" />
          </label>
          <label class="block min-w-0 @[640px]:col-span-2">
            <span class="mb-1.5 block text-[12.5px] text-ink-2">Username</span>
            <input v-model="c.user" class="field w-full font-mono" placeholder="smp_4821" spellcheck="false" autocomplete="off" />
          </label>
          <label class="block min-w-0">
            <span class="mb-1.5 block text-[12.5px] text-ink-2">Folder</span>
            <input v-model="c.path" class="field w-full font-mono" spellcheck="false" />
          </label>
          <div class="min-w-0 @[640px]:col-span-3">
            <div class="mb-1.5 flex items-center justify-between gap-3">
              <span class="text-[12.5px] text-ink-2">{{ c.auth === 'password' ? 'Password' : 'Private key' }}</span>
              <Seg v-if="c.protocol === 'sftp'" v-model="c.auth" :options="[{ id: 'password', label: 'Password' }, { id: 'key', label: 'Key' }]" />
            </div>
            <input v-if="c.auth === 'password' || c.protocol !== 'sftp'" v-model="c.pass" type="password" class="field w-full" autocomplete="new-password" />
            <template v-else>
              <textarea v-model="c.key" rows="4" class="field block h-auto w-full resize-y py-2 font-mono text-[12px] leading-[18px]" placeholder="-----BEGIN OPENSSH PRIVATE KEY-----" spellcheck="false" />
              <input v-model="c.passphrase" type="password" class="field mt-2 w-full" placeholder="Passphrase, if the key has one" autocomplete="new-password" />
            </template>
          </div>
          <div class="flex flex-wrap items-center gap-3 @[640px]:col-span-3">
            <Check v-model="saveIt" label="Save this connection" />
            <input v-if="saveIt" v-model="saveAs" class="field h-8 w-[200px]" placeholder="Name to save as" />
            <button class="btn btn-quiet ml-auto" :disabled="!filled || test === 'testing' || !can('settings.import')" @click="connect">
              <span v-if="test === 'testing'" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
              <Ico v-else name="link" class="text-[14px]" />{{ test === 'testing' ? 'Connecting…' : test === 'ok' ? 'Connect again' : 'Test connection' }}
            </button>
          </div>
        </div>
        <div v-if="test === 'bad'" class="flex items-start gap-2 border-t border-line px-4 py-3 text-[12.5px] text-ink-2">
          <Ico name="warning" class="mt-px shrink-0 text-[14px] text-bad" />{{ error }}
        </div>

        <template v-if="test === 'ok'">
          <div class="flex items-center gap-3 border-t border-line px-4 py-2.5">
            <Check :model-value="all" :indeterminate="picked.size > 0 && !all" @update:model-value="toggleAll" />
            <span class="min-w-0 flex-1 truncate font-mono text-[12.5px]">{{ c.user }}@{{ c.host }}:{{ c.path }}</span>
            <span class="flex items-center gap-1.5 text-[12.5px] text-ink-2"><Ico name="check" class="text-[14px] text-good" />Connected</span>
          </div>
          <div class="divide-y divide-line border-t border-line">
            <div v-for="e in entries" :key="e.name" class="flex h-10 cursor-pointer items-center gap-3 px-4 text-[13px] hover:bg-[color-mix(in_srgb,var(--color-ink)_3%,transparent)]" @click="toggle(e.name, !picked.has(e.name))">
              <span class="flex" @click.stop><Check :model-value="picked.has(e.name)" @update:model-value="(v: boolean) => toggle(e.name, v)" /></span>
              <Ico :name="e.dir ? 'files' : 'file'" class="text-[15px] text-ink-2" />
              <span class="min-w-0 flex-1 truncate">{{ e.name }}</span>
              <span v-if="e.dir" class="num hidden text-[12.5px] text-ink-2 @[520px]:block">{{ e.files?.toLocaleString() }} files</span>
              <span class="num w-20 text-right font-mono text-[12px] text-ink-2">{{ size(e.size) }}</span>
            </div>
          </div>
        </template>
      </template>

      <div v-else class="space-y-3.5 p-4">
        <label class="block">
          <span class="mb-1.5 block text-[12.5px] text-ink-2">Link to a file</span>
          <input v-model="url" class="field w-full font-mono" placeholder="https://example.com/world-backup.zip" spellcheck="false" />
        </label>
        <Check v-model="extract" label="Unpack it after the download" hint="Works with .zip, .tar.gz and .7z. The archive is deleted afterwards." />
      </div>

      <div v-if="(mode === 'host' && test === 'ok') || mode === 'url'" class="flex flex-wrap items-end gap-3 border-t border-line px-4 py-3">
        <label class="block w-[220px] max-w-full">
          <span class="mb-1.5 block text-[12.5px] text-ink-2">Put it in</span>
          <Select v-model="target" :options="targets" mono class="w-full" />
        </label>
        <Check v-model="overwrite" label="Replace files that exist" class="mb-1.5" />
        <span v-if="mode === 'host'" class="num mb-2 ml-auto text-[12.5px] text-ink-2">{{ chosenFiles.toLocaleString() }} files, {{ size(chosenBytes) }}</span>
        <button class="btn btn-primary" :class="mode === 'url' && 'ml-auto'" :disabled="!!job || (mode === 'host' ? !picked.size : !urlOk) || !can('settings.import')" @click="start">
          <Ico name="download" class="text-[14px]" />{{ job ? 'Importing…' : 'Start import' }}
        </button>
      </div>
    </Panel>

    <Modal v-if="cancelAsk" title="Cancel the import?" body="Files that already came across stay on the server. You can start again any time." @close="cancelAsk = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="cancelAsk = false">Keep going</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="cancel">Cancel import</button>
      </template>
    </Modal>

    <Modal v-if="removing" :title="`Remove ${removing.name}?`" body="The saved host, username and password are deleted from Imperium." @close="removing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="removeProfile"><Ico name="trash" class="text-[14px]" />Remove</button>
      </template>
    </Modal>
  </div>
</template>
