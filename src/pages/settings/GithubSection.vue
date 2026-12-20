<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Empty from '../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../components/ui/Menu.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Seg from '../../components/ui/Seg.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Copy from '../../components/cross/Copy.vue'
import { ago } from '../../lib/data'
import { deploys, folderPresets, repoLimit, repos, secret, sha, webhookUrl, type DeployStatus, type Repo } from '../../lib/crossgame'
import { power } from '../../lib/mock'
import { toast } from '../../lib/toast'
import { can, errorText, fail, fieldOf, live, settingsApi, type Repo as LiveRepo } from '../../lib/api/settings'
import type { Deploy as LiveDeploy, GitRepo } from '../../lib/api/contract'

const hooks = reactive<Record<number, string>>({})
const limit = ref(repoLimit)
const loadErr = ref('')
const formErr = ref('')
const mins = (t: string | null) => (t ? Math.max(0, (Date.now() - new Date(t).getTime()) / 60000) : 0)
const toDeploy = (d: LiveDeploy) => ({
  id: Number(d.id),
  repo: Number(d.repo),
  commit: d.commit.slice(0, 7),
  message: d.message || (d.trigger === 'test' ? 'Test push from GitHub' : 'Deploy'),
  by: (d.trigger === 'push' || d.trigger === 'test' ? 'push' : 'manual') as 'push' | 'manual',
  author: d.author,
  status: d.status,
  at: mins(d.finishedAt ?? d.startedAt),
  secs: d.finishedAt ? Math.max(1, Math.round((new Date(d.finishedAt).getTime() - new Date(d.startedAt).getTime()) / 1000)) : 0,
  error: d.error ?? undefined,
})
function toRepo(g: GitRepo, last?: LiveDeploy | null, was?: Repo): Repo {
  hooks[Number(g.id)] = g.webhookUrl
  return {
    id: Number(g.id),
    name: g.name,
    repository: g.repository,
    branch: g.branch,
    source: g.sourceDir === '/' ? '' : g.sourceDir,
    directory: g.targetDir,
    mode: g.mode,
    keep: g.keep.join(', '),
    token: g.private,
    auto: g.autoDeploy,
    after: g.after,
    command: g.command,
    secret: was?.secret ?? '',
    status: last ? last.status : (was?.status ?? 'queued'),
    commit: last ? last.commit.slice(0, 7) : (was?.commit ?? ''),
    message: last ? last.message || (last.error ?? '') : (was?.message ?? 'Waiting for the first deploy'),
    at: last ? mins(last.finishedAt ?? last.startedAt) : (was?.at ?? 0),
  }
}
async function reload() {
  try {
    const [r, d] = await Promise.all([settingsApi.repos(), settingsApi.deploys()])
    limit.value = r.limit
    repos.splice(0, repos.length, ...r.items.map((x: LiveRepo) => toRepo(x, x.lastDeploy, repos.find((y) => y.id === Number(x.id)))))
    deploys.splice(0, deploys.length, ...d.items.map(toDeploy))
    if (open.value === null || !repos.some((x) => x.id === open.value)) open.value = repos[0]?.id ?? null
    loadErr.value = ''
  } catch (e) {
    loadErr.value = errorText(e)
  }
}
onMounted(() => {
  if (!live) return
  repos.splice(0, repos.length)
  deploys.splice(0, deploys.length)
  reload()
})
const hookOf = (r: Repo) => (live ? (hooks[r.id] ?? '') : webhookUrl(r))
const bodyOf = () => ({
  name: draft.name.trim(),
  repository: repoName.value,
  branch: draft.branch,
  sourceDir: draft.source.trim() || '/',
  targetDir: draft.directory,
  mode: draft.mode,
  keep: draft.keep.split(',').map((x) => x.trim()).filter(Boolean),
  autoDeploy: draft.auto,
  after: draft.after,
  command: draft.command,
  ...(draft.token ? { token: draft.token } : {}),
})
async function setAuto(r: Repo, v: boolean) {
  r.auto = v
  if (!live) return
  try {
    await settingsApi.editRepo(String(r.id), { autoDeploy: v })
  } catch (e) {
    r.auto = !v
    fail(e, 'Could not change deploy on push')
  }
}

const open = ref<number | null>(repos[0]?.id ?? null)
const reveal = ref(false)
const steps = ['Finding the latest commit', 'Downloading', 'Unpacking', 'Copying files']
const running = ref<{ id: number; step: number } | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(timer))

const statusText: Record<DeployStatus, string> = { queued: 'Queued', running: 'Deploying', success: 'Deployed', failed: 'Failed' }
const statusIcon = (s: DeployStatus) => (s === 'success' ? 'check' : s === 'failed' ? 'warning' : 'clock')
const statusTone = (s: DeployStatus) => (s === 'success' ? 'text-good' : s === 'failed' ? 'text-bad' : 'text-accent')

const messages = ['Update the shop prices', 'Tidy up the permissions', 'New welcome message', 'Bump the plugin config', 'Fix the warp list']

async function deployLive(r: Repo) {
  running.value = { id: r.id, step: 1 }
  r.status = 'running'
  try {
    const d = await settingsApi.deploy(String(r.id))
    const row = toDeploy(d)
    Object.assign(r, { status: row.status, commit: row.commit, message: row.message || row.error || '', at: 0 })
    deploys.unshift(row)
    if (d.status === 'success') toast({ title: `Deployed ${row.commit || r.name}`, body: r.after === 'restart' ? 'Restarting the server to load it.' : r.after === 'command' ? `Ran ${r.command || 'your command'} afterwards.` : `Copied into ${r.directory}.` })
    else toast({ title: `Deploy of ${r.name} failed`, body: d.error ?? undefined, tone: 'bad' }, 6000)
  } catch (e) {
    r.status = 'failed'
    fail(e, `Could not deploy ${r.name}`)
  } finally {
    running.value = null
  }
}

function deploy(r: Repo, by: 'manual' | 'push' = 'manual') {
  if (running.value) return
  if (live) return void deployLive(r)
  running.value = { id: r.id, step: 0 }
  r.status = 'running'
  const next = () => {
    const run = running.value
    if (!run) return
    if (run.step < steps.length - 1) {
      run.step++
      timer = setTimeout(next, 700)
      return
    }
    const commit = sha()
    const message = by === 'push' ? 'Test push from GitHub' : messages[Math.floor(Math.random() * messages.length)]
    Object.assign(r, { status: 'success', commit, message, at: 0 })
    deploys.unshift({ id: Date.now(), repo: r.id, commit, message, by, author: by === 'push' ? 'github' : 'luckyz', status: 'success', at: 0, secs: 8 + Math.round(Math.random() * 8) })
    running.value = null
    if (r.after === 'restart') toast({ title: `Deployed ${commit}`, body: 'Restarting the server to load it.' }), power('restart')
    else toast({ title: `Deployed ${commit}`, body: r.after === 'command' ? `Ran ${r.command || 'your command'} afterwards.` : `Copied into ${r.directory}.` })
  }
  timer = setTimeout(next, 700)
}

type Draft = Omit<Repo, 'id' | 'status' | 'commit' | 'message' | 'at' | 'secret' | 'token'> & { token: string; hasToken: boolean }
const blank = (): Draft => ({ name: '', repository: '', branch: 'main', source: '', directory: '/', mode: 'overwrite', keep: '', auto: true, after: 'restart', command: '', token: '', hasToken: false })
const editing = ref<Repo | null>(null)
const draft = reactive<Draft>(blank())
const dialog = ref(false)
const saving = ref(false)

function openAdd() {
  formErr.value = ''
  editing.value = null
  Object.assign(draft, blank())
  dialog.value = true
}
function openEdit(r: Repo) {
  formErr.value = ''
  editing.value = r
  Object.assign(draft, { ...r, token: '', hasToken: r.token })
  dialog.value = true
}

const repoName = computed(() => {
  const m = draft.repository.trim().match(/(?:github\.com\/)?([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/)
  return m ? m[1] : ''
})
const branchOptions = computed(() => ['main', 'master', 'dev', 'release'].map((b) => ({ value: b, label: b })))
const folderOptions = computed(() => folderPresets.map((f) => ({ value: f, label: f })))

async function saveLive() {
  saving.value = true
  formErr.value = ''
  try {
    if (editing.value) {
      const r = await settingsApi.editRepo(String(editing.value.id), bodyOf())
      Object.assign(editing.value, toRepo(r.repo, null, editing.value))
      toast({ title: `Saved ${r.repo.name}` })
    } else {
      const r = await settingsApi.addRepo(bodyOf())
      const row = toRepo(r.repo)
      row.secret = r.secret
      repos.push(row)
      open.value = row.id
      reveal.value = true
      toast({ title: `Connected ${r.repo.repository}`, body: r.repo.autoDeploy ? 'Copy the secret now. It is only shown until you leave this page.' : 'Deploy it whenever you like.' }, 6000)
    }
    dialog.value = false
  } catch (e) {
    formErr.value = fieldOf(e) ? errorText(e) : ''
    if (!fieldOf(e)) fail(e, 'Could not save the repository')
  } finally {
    saving.value = false
  }
}

function save() {
  if (!repoName.value || saving.value) return
  if (live) return void saveLive()
  saving.value = true
  timer = setTimeout(() => {
    saving.value = false
    const data = { name: draft.name.trim() || repoName.value.split('/')[1], repository: repoName.value, branch: draft.branch, source: draft.source.trim(), directory: draft.directory, mode: draft.mode, keep: draft.keep, auto: draft.auto, after: draft.after, command: draft.command, token: draft.token ? true : draft.hasToken }
    if (editing.value) {
      Object.assign(editing.value, data)
      toast({ title: `Saved ${data.name}` })
    } else {
      const r: Repo = { id: Date.now(), ...data, secret: secret(), status: 'queued', commit: '', message: 'Waiting for the first deploy', at: 0 }
      repos.push(r)
      open.value = r.id
      toast({ title: `Connected ${data.repository}`, body: data.auto ? 'Add the webhook on GitHub so pushes deploy by themselves.' : 'Deploy it whenever you like.' })
    }
    dialog.value = false
  }, 700)
}

const removing = ref<Repo | null>(null)
async function remove() {
  const r = removing.value
  if (!r) return
  if (live) {
    try {
      await settingsApi.removeRepo(String(r.id))
    } catch (e) {
      return fail(e, `Could not disconnect ${r.repository}`)
    }
  }
  repos.splice(repos.indexOf(r), 1)
  removing.value = null
  toast({ title: `Disconnected ${r.repository}`, body: 'Files it deployed stay on the server.', tone: 'info' })
}

async function rotate(r: Repo) {
  if (live) {
    try {
      r.secret = (await settingsApi.newSecret(String(r.id))).secret
    } catch (e) {
      return fail(e, 'Could not make a new secret')
    }
  } else r.secret = secret()
  reveal.value = true
  toast({ title: 'New secret made', body: 'Paste it into the webhook on GitHub, or pushes stop deploying.' })
}

const items = (r: Repo): MenuItem[] => (live && !can('settings.github') ? [{ label: 'Open on GitHub', icon: 'popout', run: () => window.open(`https://github.com/${r.repository}`, '_blank') }] : [
  { label: 'Edit', icon: 'edit', run: () => openEdit(r) },
  { label: 'Open on GitHub', icon: 'popout', run: () => window.open(`https://github.com/${r.repository}`, '_blank') },
  { label: 'New webhook secret', icon: 'key', run: () => rotate(r) },
  { sep: true, label: '' },
  { label: 'Disconnect', icon: 'trash', danger: true, run: () => (removing.value = r) },
])

const history = computed(() => deploys.filter((d) => repos.some((r) => r.id === d.repo)))
const repoOf = (id: number) => repos.find((r) => r.id === id)
const afterText = (r: Repo) => (r.after === 'restart' ? 'then restarts' : r.after === 'command' ? `then runs ${r.command || 'a command'}` : '')
</script>

<template>
  <div class="flex flex-col gap-4">
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">GitHub</h2>
        <span class="text-[12.5px] text-ink-2">Keep configs, plugins or a whole server in a repo. Push to deploy.</span>
      </template>
      <template #actions>
        <button class="btn btn-quiet" :disabled="repos.length >= limit || !can('settings.github')" @click="openAdd"><Ico name="plus" class="text-[15px]" />Add a repository</button>
      </template>

      <div v-if="loadErr" class="flex items-center gap-2 px-4 py-3.5 text-[12.5px] text-ink-2"><Ico name="warning" class="text-[14px] text-bad" />{{ loadErr }}</div>
      <Empty v-else-if="!repos.length" title="No repositories yet" body="Connect a GitHub repo and its files land in a folder on this server, every time you push.">
        <button class="btn btn-primary" :disabled="!can('settings.github')" @click="openAdd"><Ico name="plus" class="text-[14px]" />Add a repository</button>
      </Empty>

      <div v-else class="divide-y divide-line">
        <div v-for="r in repos" :key="r.id">
          <div class="flex items-center gap-3 px-4 py-3">
            <button class="flex min-w-0 flex-1 items-center gap-3 text-left" :aria-expanded="open === r.id" @click="open = open === r.id ? null : r.id">
              <Ico name="code" class="shrink-0 text-[16px] text-ink-2" />
              <span class="min-w-0 flex-1">
                <span class="flex items-center gap-2">
                  <span class="truncate text-[13px] font-medium">{{ r.name }}</span>
                  <span class="hidden truncate font-mono text-[12px] text-ink-2 @[560px]:inline">{{ r.repository }}</span>
                </span>
                <span class="flex items-center gap-1.5 truncate text-[12.5px] text-ink-2">
                  <template v-if="running?.id === r.id">
                    <span class="size-3 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />{{ steps[running.step] }}…
                  </template>
                  <template v-else>
                    <Ico :name="statusIcon(r.status)" class="shrink-0 text-[13px]" :class="statusTone(r.status)" />
                    <span>{{ statusText[r.status] }}</span>
                    <template v-if="r.commit"><span class="font-mono text-[12px] text-ink">{{ r.commit }}</span><span class="truncate">{{ r.message }}</span><span class="shrink-0">· {{ ago(r.at) }}</span></template>
                    <span v-else class="truncate">{{ r.message }}</span>
                  </template>
                </span>
              </span>
              <Ico name="down" class="shrink-0 text-[14px] text-ink-2 transition-transform duration-200" :class="open === r.id && 'rotate-180'" />
            </button>
            <button class="btn btn-quiet max-[560px]:px-2.5" title="Deploy now" :disabled="!!running || !can('settings.github')" @click="deploy(r)"><Ico name="upload" class="text-[14px]" /><span class="max-[560px]:hidden">Deploy now</span></button>
            <Menu :items="items(r)" />
          </div>

          <div v-if="open === r.id" class="grid grid-cols-1 border-t border-line @[760px]:grid-cols-2 @[760px]:divide-x divide-line">
            <dl class="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-2 px-4 py-3.5 text-[12.5px]">
              <dt class="text-ink-2">Branch</dt>
              <dd class="flex items-center gap-1.5 font-mono text-[12px]"><Ico name="versions" class="text-[13px] text-ink-2" />{{ r.branch }}</dd>
              <dt class="text-ink-2">From the repo</dt>
              <dd class="font-mono text-[12px]">{{ r.source || '/' }}</dd>
              <dt class="text-ink-2">Into</dt>
              <dd class="font-mono text-[12px]">{{ r.directory }}</dd>
              <dt class="text-ink-2">When deploying</dt>
              <dd>{{ r.mode === 'overwrite' ? 'Overwrite changed files' : 'Mirror, remove anything else' }}{{ afterText(r) ? `, ${afterText(r)}` : '' }}</dd>
              <template v-if="r.keep">
                <dt class="text-ink-2">Keep</dt>
                <dd class="font-mono text-[12px]">{{ r.keep }}</dd>
              </template>
              <dt class="text-ink-2">Access</dt>
              <dd>{{ r.token ? 'Private, with a token' : 'Public repo' }}</dd>
            </dl>
            <div class="border-t border-line px-4 py-3.5 @[760px]:border-t-0">
              <div class="flex items-center justify-between gap-3">
                <span>
                  <span class="block text-[13px] font-medium">Deploy on push</span>
                  <span class="block text-[12.5px] text-ink-2">Every push to {{ r.branch }} deploys by itself.</span>
                </span>
                <Toggle :model-value="r.auto" :disabled="!can('settings.github')" @update:model-value="(v: boolean) => setAuto(r, v)" />
              </div>
              <template v-if="r.auto">
                <div class="mt-3.5 text-[12.5px] text-ink-2">Payload URL</div>
                <div class="mt-1 flex items-center gap-1">
                  <span class="min-w-0 flex-1 truncate font-mono text-[12px]">{{ hookOf(r) }}</span>
                  <Copy :text="hookOf(r)" title="Copy the URL" />
                </div>
                <div class="mt-2.5 text-[12.5px] text-ink-2">Secret</div>
                <div v-if="!r.secret" class="mt-1 flex items-center gap-3 text-[12.5px]">
                  <span class="min-w-0 flex-1 text-ink-2">Hidden once it was set. Make a new one if you lost it.</span>
                  <button class="font-medium text-accent hover:underline" :disabled="!can('settings.github')" @click="rotate(r)">New secret</button>
                </div>
                <div v-else class="mt-1 flex items-center gap-1">
                  <span class="min-w-0 flex-1 truncate font-mono text-[12px]">{{ reveal ? r.secret : '•'.repeat(28) }}</span>
                  <button class="icon-btn size-7" :title="reveal ? 'Hide' : 'Show'" @click="reveal = !reveal"><Ico :name="reveal ? 'eyeoff' : 'eye'" class="text-[14px]" /></button>
                  <Copy :text="r.secret" title="Copy the secret" />
                </div>
                <p class="mt-2.5 text-[12.5px] leading-[18px] text-ink-2">
                  On GitHub, open the repo's Settings, then Webhooks, and add one with these. Pick <span class="font-mono text-[12px] text-ink">application/json</span> and just the push event.
                </p>
                <button v-if="!live" class="mt-2 text-[12.5px] font-medium text-accent hover:underline" :disabled="!!running" @click="deploy(r, 'push')">Send a test push</button>
              </template>
            </div>
          </div>
        </div>
      </div>
    </Panel>

    <Panel v-if="history.length" flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Deploys</h2>
        <span class="num text-[12.5px] text-ink-2">{{ history.length }}</span>
      </template>
      <TransitionGroup name="row" tag="div" class="divide-y divide-line">
        <div v-for="d in history.slice(0, 8)" :key="d.id" class="grid grid-cols-[18px_minmax(0,1fr)_auto] items-start gap-3 px-4 py-3 text-[13px]">
          <Ico :name="statusIcon(d.status)" class="mt-0.5 text-[14px]" :class="statusTone(d.status)" />
          <span class="min-w-0">
            <span class="flex items-center gap-2">
              <span class="font-mono text-[12px]">{{ d.commit }}</span>
              <span class="truncate">{{ d.message }}</span>
            </span>
            <span class="block truncate text-[12.5px] text-ink-2">
              {{ d.by === 'push' ? `Pushed by ${d.author}` : `Deployed by ${d.author}` }} · {{ repoOf(d.repo)?.name }}{{ d.secs ? ` · ${d.secs}s` : '' }}
            </span>
            <span v-if="d.error" class="mt-1 block text-[12.5px] text-bad">{{ d.error }}</span>
          </span>
          <span class="whitespace-nowrap text-[12.5px] text-ink-2">{{ ago(d.at) }}</span>
        </div>
      </TransitionGroup>
    </Panel>

    <Modal v-if="dialog" :title="editing ? `Edit ${editing.name}` : 'Add a GitHub repository'" :width="560" @close="!saving && (dialog = false)">
      <div class="-mx-5 max-h-[min(560px,60vh)] space-y-3.5 overflow-y-auto px-5 pb-1">
        <label class="block">
          <span class="mb-1.5 block text-[12.5px] text-ink-2">Repository</span>
          <input v-model="draft.repository" class="field w-full font-mono" placeholder="owner/name or the GitHub link" spellcheck="false" />
        </label>
        <div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <label class="block min-w-0">
            <span class="mb-1.5 block text-[12.5px] text-ink-2">Branch</span>
            <Select v-model="draft.branch" :options="branchOptions" mono class="w-full" />
          </label>
          <label class="block min-w-0">
            <span class="mb-1.5 block text-[12.5px] text-ink-2">Name</span>
            <input v-model="draft.name" class="field w-full" :placeholder="repoName.split('/')[1] || 'Plugin configs'" />
          </label>
          <label class="block min-w-0">
            <span class="mb-1.5 block text-[12.5px] text-ink-2">Deploy into</span>
            <Select v-model="draft.directory" :options="folderOptions" mono class="w-full" />
          </label>
          <label class="block min-w-0">
            <span class="mb-1.5 block text-[12.5px] text-ink-2">Folder in the repo</span>
            <input v-model="draft.source" class="field w-full font-mono" placeholder="dist" spellcheck="false" />
          </label>
        </div>
        <label class="block">
          <span class="mb-1.5 block text-[12.5px] text-ink-2">Access token, for private repos</span>
          <input v-model="draft.token" type="password" class="field w-full font-mono" :placeholder="draft.hasToken ? 'Saved. Leave empty to keep it' : 'github_pat_…'" autocomplete="new-password" />
          <span class="mt-1 block text-[12px] leading-[17px] text-ink-2">A fine-grained token with read access to contents is enough.</span>
        </label>
        <div>
          <div class="mb-1.5 flex items-center justify-between gap-3">
            <span class="text-[12.5px] text-ink-2">When deploying</span>
            <Seg v-model="draft.mode" :options="[{ id: 'overwrite', label: 'Overwrite' }, { id: 'mirror', label: 'Mirror' }]" />
          </div>
          <p class="text-[12.5px] leading-[18px] text-ink-2">{{ draft.mode === 'overwrite' ? 'Copies the repo over the folder. Files you added on the server stay.' : 'Makes the folder match the repo exactly. Anything else is deleted, except what you keep.' }}</p>
          <input v-if="draft.mode === 'mirror' || draft.keep" v-model="draft.keep" class="field mt-2 w-full font-mono" placeholder="Keep, comma separated: world, usercache.json" spellcheck="false" />
        </div>
        <div>
          <div class="mb-1.5 flex items-center justify-between gap-3">
            <span class="text-[12.5px] text-ink-2">After deploying</span>
            <Seg v-model="draft.after" :options="[{ id: 'none', label: 'Nothing' }, { id: 'restart', label: 'Restart' }, { id: 'command', label: 'Command' }]" />
          </div>
          <input v-if="draft.after === 'command'" v-model="draft.command" class="field w-full font-mono" placeholder="reload confirm" spellcheck="false" />
        </div>
        <label class="flex items-center gap-4 rounded-[var(--r-inner)] px-3.5 py-3 shadow-[0_0_0_1px_var(--color-line)]">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Deploy on push</span>
            <span class="block text-[12px] leading-[17px] text-ink-2">We give you a webhook to add on GitHub</span>
          </span>
          <Toggle v-model="draft.auto" />
        </label>
        <p v-if="formErr" class="flex items-center gap-2 text-[12.5px] text-bad"><Ico name="warning" class="text-[14px]" />{{ formErr }}</p>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="saving" @click="dialog = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!repoName || saving" @click="save">{{ saving ? 'Saving…' : editing ? 'Save' : 'Connect' }}</button>
      </template>
    </Modal>

    <Modal v-if="removing" :title="`Disconnect ${removing.name}?`" body="Pushes stop deploying and the webhook stops working. Files already on the server stay." @close="removing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="remove"><Ico name="trash" class="text-[14px]" />Disconnect</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.row-move,
.row-enter-active {
  transition:
    opacity 0.22s var(--ease-out-soft),
    transform 0.3s var(--ease-out-soft);
}
.row-enter-from {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
