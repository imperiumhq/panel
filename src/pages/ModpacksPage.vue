<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Ico from '../components/Ico.vue'
import AddonIcon from '../components/ui/AddonIcon.vue'
import Modal from '../components/ui/Modal.vue'
import Panel from '../components/ui/Panel.vue'
import Seg from '../components/ui/Seg.vue'
import Select from '../components/ui/Select.vue'
import Check from '../shell/ui/Check.vue'
import { current } from '../lib/app/data'
import { compact, days } from '../lib/data'
import { power, state } from '../lib/mock'
import { installSteps, installed, packVersions, searchPacks, type Pack, type PackVersion } from '../lib/modpacks'
import { toast } from '../lib/toast'
import { live as apiLive, message, titleFor } from '../lib/api/client'
import { contentApi, type PackResult } from '../lib/api/content'
import { filesApi } from '../lib/api/server'

const source = ref<'Modrinth' | 'CurseForge'>('Modrinth')
const query = ref('')
const packs = ref<Pack[]>([])
const live = ref(true)
const searching = ref(false)
const pick = ref<Pack | null>(null)
const versions = ref<PackVersion[] | null>(null)
const version = ref<string | undefined>()
const backup = ref(true)
const clean = ref(false)
const eula = ref(false)
const confirming = ref(false)
const step = ref(-1)
const skipped = ref<string[]>([])
const result = ref<PackResult | null>(null)
const failure = ref('')

async function loadMine() {
  if (!apiLive) return
  const id = current().id
  try {
    const [row] = await contentApi.list(id, 'modpack')
    if (!row) {
      installed[id] = undefined
      return
    }
    const pack: Pack = { id: row.projectId, name: row.name, author: 'Modrinth', desc: '', downloads: 0, loaders: [], games: [], updated: 0, source: 'Modrinth' }
    const vs = await packVersions(pack).catch(() => [])
    const latest = row.latest && row.latest !== row.versionId ? vs.find((v) => v.id === row.latest)?.number : undefined
    const now = vs.find((v) => v.id === row.versionId)
    installed[id] = { pack, version: row.versionName ?? '', game: now?.games[0] ?? current().version.replace(/^\D+/, ''), loader: current().version.split(' ')[0] ?? '', ago: 0, latest }
  } catch {
    installed[id] = undefined
  }
}
watch(() => current().id, loadMine, { immediate: true })

const mine = computed(() => installed[current().id])
const running = computed(() => state.power !== 'offline')
const chosen = computed(() => versions.value?.find((v) => v.id === version.value))
const options = computed(() => (versions.value ?? []).map((v) => ({ value: v.id, label: v.number, hint: [v.games[0], v.loaders.join(', '), days(v.date)].filter(Boolean).join(' · ') })))
const installing = computed(() => step.value >= 0 && step.value < installSteps.length)
const done = computed(() => step.value >= installSteps.length)

let token = 0
async function search() {
  const mine = ++token
  searching.value = true
  const r = await searchPacks(query.value.trim())
  if (mine !== token) return
  packs.value = r.packs
  live.value = r.live
  searching.value = false
  if (!pick.value && r.packs[0]) choose(r.packs[0])
}
let timer: ReturnType<typeof setTimeout> | undefined
watch(query, () => {
  clearTimeout(timer)
  timer = setTimeout(search, 300)
})
search()

async function choose(p: Pack) {
  if (installing.value) return
  pick.value = p
  versions.value = null
  version.value = undefined
  step.value = -1
  const list = await packVersions(p)
  if (pick.value?.id !== p.id) return
  versions.value = list
  version.value = (list.find((v) => v.channel === 'release') ?? list[0])?.id
}

async function installLive() {
  const p = pick.value!
  const v = chosen.value!
  const id = current().id
  skipped.value = []
  result.value = null
  failure.value = ''
  step.value = backup.value ? 0 : 1
  const timer = setInterval(() => {
    if (step.value < 2) step.value++
  }, 900)
  try {
    const r = await contentApi.modpack(id, { source: 'modrinth', projectId: p.id, versionId: v.id, backupFirst: backup.value, clean: clean.value })
    clearInterval(timer)
    step.value = 3
    result.value = r
    skipped.value = r.skippedFiles.map((f) => f.split('/').pop()!.replace(/\.jar$/, ''))
    step.value = 4
    step.value = 5
    let eulaOk = true
    await filesApi.write(id, 'eula.txt', 'eula=true\n').catch(() => (eulaOk = false))
    if (!eulaOk) r.warnings.push('eula.txt could not be written. Accept the EULA when the server asks.')
    step.value = installSteps.length
    await loadMine()
    toast({ title: `${p.name} installed`, body: r.failed.length ? `${r.failed.length} files failed. See the summary.` : 'Start the server to play' }, r.failed.length ? 5200 : 3600)
  } catch (e) {
    clearInterval(timer)
    step.value = -1
    failure.value = message(e)
    toast({ title: titleFor(e, `Could not install ${p.name}`), body: message(e), tone: 'bad' }, 5200)
  }
}

async function install() {
  confirming.value = false
  if (apiLive) return installLive()
  const p = pick.value!
  const v = chosen.value!
  skipped.value = []
  for (let i = backup.value ? 0 : 1; i < installSteps.length; i++) {
    step.value = i
    await new Promise((r) => setTimeout(r, i === 2 ? 1400 : 700))
    if (pick.value?.id !== p.id) return
  }
  skipped.value = ['Iris Shaders', 'Sodium Extra', 'Mod Menu']
  step.value = installSteps.length
  installed[current().id] = { pack: p, version: v.number, game: v.games[0] ?? '', loader: v.loaders[0] ?? '', ago: 0 }
  toast({ title: `${p.name} installed`, body: 'Start the server to play' })
}

function stop() {
  power('stop')
  toast({ title: 'Stopping the server', body: 'You can install once it is off' })
}

function update() {
  const m = mine.value
  if (!m) return
  query.value = ''
  pick.value = m.pack
  versions.value = [{ id: 'latest', name: m.latest!, number: m.latest!, games: [m.game], loaders: [m.loader.split(' ')[0]!], date: 6, channel: 'release' }]
  version.value = 'latest'
  step.value = -1
}
</script>

<template>
  <div class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
    <div class="flex min-w-0 flex-col gap-4">
      <Panel v-if="mine" flush>
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Installed modpack</h2>
        </template>
        <div class="flex flex-wrap items-center gap-3 px-4 py-3.5">
          <AddonIcon :src="mine.pack.icon" :seed="mine.pack.id" :size="40" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-[13.5px] font-medium">{{ mine.pack.name }} <span class="font-mono text-[12.5px] font-normal text-ink-2">{{ mine.version }}</span></span>
            <span class="block truncate text-[12.5px] text-ink-3">Minecraft {{ mine.game }} · {{ mine.loader }} · from {{ mine.pack.source }} · installed {{ days(mine.ago) }}</span>
          </span>
          <button v-if="mine.latest" class="btn btn-quiet" @click="update"><Ico name="update" class="text-[14px]" />Update to {{ mine.latest }}</button>
          <span v-else class="flex items-center gap-1.5 text-[12.5px] text-ink-2"><Ico name="check" class="text-[14px] text-good" />Up to date</span>
        </div>
      </Panel>

      <Panel flush>
        <template #head>
          <label class="field field-wrap h-9 min-w-[220px] flex-1 text-ink-3">
            <Ico name="search" class="text-[15px]" />
            <input v-model="query" :disabled="source === 'CurseForge'" placeholder="Search modpacks that run on a server" class="text-[13px] text-ink placeholder:text-ink-3" />
            <span v-if="searching" class="size-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            <button v-else-if="query" class="shrink-0 text-ink-3 hover:text-ink" aria-label="Clear" @click="query = ''"><Ico name="close" class="text-[14px]" /></button>
          </label>
        </template>
        <template #actions>
          <Seg v-model="source" :options="[{ id: 'Modrinth', label: 'Modrinth' }, { id: 'CurseForge', label: 'CurseForge' }]" />
        </template>

        <div v-if="source === 'CurseForge'" class="px-4 py-10 text-center">
          <p class="text-[13.5px] font-medium">CurseForge needs an API key</p>
          <p class="mx-auto mt-1 max-w-[380px] text-[12.5px] leading-[19px] text-ink-2">CurseForge only lets panels download packs with a key. An admin can add one under Admin, then Integrations. Packs whose authors block third-party downloads still can't be installed.</p>
        </div>
        <template v-else>
          <p v-if="!live" class="border-b border-line px-4 py-2.5 text-[12.5px] text-ink-2">Modrinth can't be reached right now, so these are saved examples.</p>
          <div v-if="!packs.length && !searching" class="px-4 py-10 text-center text-[13px] text-ink-2">No server modpacks match “{{ query }}”.</div>
          <div class="divide-y divide-line">
            <button
              v-for="p in packs"
              :key="p.id"
              class="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors"
              :class="pick?.id === p.id ? 'bg-[color-mix(in_srgb,var(--color-accent)_7%,transparent)]' : 'hover:bg-[color-mix(in_srgb,var(--color-ink)_3%,transparent)]'"
              :aria-pressed="pick?.id === p.id"
              @click="choose(p)"
            >
              <AddonIcon :src="p.icon" :seed="p.id" :size="44" />
              <span class="min-w-0 flex-1">
                <span class="flex items-baseline gap-2">
                  <span class="truncate text-[13.5px] font-medium">{{ p.name }}</span>
                  <span class="shrink-0 text-[12px] text-ink-3">by {{ p.author }}</span>
                </span>
                <span class="block truncate text-[12.5px] text-ink-2">{{ p.desc }}</span>
                <span class="mt-0.5 flex items-center gap-2 text-[12px] text-ink-3">
                  <span class="flex items-center gap-1"><Ico name="download" class="text-[12px]" />{{ compact(p.downloads) }}</span>
                  <span>{{ p.loaders.join(', ') || 'Any loader' }}</span>
                  <span v-if="p.games.length">{{ p.games[p.games.length - 1] }}</span>
                </span>
              </span>
            </button>
          </div>
        </template>
      </Panel>
    </div>

    <div class="lg:sticky lg:top-[72px] lg:h-max">
      <Panel v-if="pick" flush>
        <template #head>
          <h2 class="truncate text-[13.5px] font-semibold tracking-[-0.01em]">{{ mine?.pack.id === pick.id ? 'Update' : 'Install' }} {{ pick.name }}</h2>
        </template>

        <div v-if="step >= 0" class="px-4 py-3.5">
          <ol class="grid gap-2.5">
            <li v-for="(s, i) in installSteps" :key="s" class="flex items-center gap-2.5 text-[13px]" :class="i > step ? 'text-ink-3' : ''">
              <Ico v-if="i < step || done" name="check" class="text-[14px] text-good" />
              <span v-else-if="i === step" class="size-3.5 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
              <span v-else class="grid size-3.5 place-items-center"><span class="size-1.5 rounded-full bg-line" /></span>
              <span>{{ s }}<span v-if="i === 2 && i === step && !apiLive" class="text-ink-3">, 214 files</span></span>
            </li>
          </ol>
          <template v-if="done">
            <p class="mt-4 text-[13px] font-medium">{{ pick.name }} is installed.</p>
            <p v-if="result" class="num mt-1 text-[12.5px] leading-[19px] text-ink-2">{{ result.installed }} files installed{{ result.overrides ? `, ${result.overrides} config files copied` : '' }}{{ result.software ? `. Now running ${result.software} ${result.version ?? ''}`.trimEnd() : '' }}.</p>
            <p v-if="skipped.length" class="mt-1 text-[12.5px] leading-[19px] text-ink-2">Skipped {{ skipped.length }} mods that only run on players' computers: {{ skipped.slice(0, 8).join(', ') }}{{ skipped.length > 8 ? ` and ${skipped.length - 8} more` : '' }}.</p>
            <template v-if="result?.failed.length">
              <p class="mt-2 flex items-start gap-2 text-[12.5px] leading-[19px]"><Ico name="warning" class="mt-0.5 shrink-0 text-[14px] text-bad" />{{ result.failed.length }} file{{ result.failed.length === 1 ? '' : 's' }} could not be downloaded:</p>
              <ul class="mt-1 grid gap-0.5 pl-6 font-mono text-[12px] text-ink-2">
                <li v-for="f in result.failed.slice(0, 6)" :key="f.path" class="truncate" :title="f.error">{{ f.path }}</li>
              </ul>
            </template>
            <p v-for="w in result?.warnings ?? []" :key="w" class="mt-2 flex items-start gap-2 text-[12.5px] leading-[19px]"><Ico name="warning" class="mt-0.5 shrink-0 text-[14px] text-warn" />{{ w }}</p>
          </template>
        </div>

        <div v-else class="grid gap-3.5 px-4 py-3.5">
          <p v-if="failure" class="flex items-start gap-2 text-[12.5px] leading-[19px]"><Ico name="warning" class="mt-0.5 shrink-0 text-[14px] text-bad" />{{ failure }}</p>
          <div>
            <div class="mb-1.5 text-[12.5px] font-medium">Version</div>
            <Select v-if="versions" v-model="version" :options="options" mono />
            <div v-else class="flex h-9 items-center gap-2 text-[12.5px] text-ink-3"><span class="size-3.5 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />Loading versions</div>
            <p v-if="chosen" class="mt-1.5 text-[12.5px] text-ink-2">Minecraft {{ chosen.games[0] }} on {{ chosen.loaders.join(', ') || 'its own loader' }}</p>
          </div>
          <Check v-model="backup" label="Back up first" hint="A locked backup you can restore in one click" />
          <Check v-model="clean" label="Clean install" hint="Removes old mods and configs first. Worlds are kept" />
          <Check v-model="eula">I agree to the <a href="https://www.minecraft.net/eula" target="_blank" rel="noopener" class="underline underline-offset-2">Minecraft EULA</a></Check>
        </div>

        <div class="flex items-center gap-2 border-t border-line px-4 py-3">
          <template v-if="done">
            <a v-if="pick.source === 'Modrinth'" class="btn btn-quiet" :href="`https://modrinth.com/modpack/${pick.id}`" target="_blank" rel="noopener"><Ico name="popout" class="text-[14px]" />Modrinth</a>
            <button class="btn btn-primary ml-auto" @click="step = -1">Done</button>
          </template>
          <template v-else-if="running && !installing">
            <span class="min-w-0 flex-1 text-[12.5px] text-ink-2">Stop the server to install</span>
            <button class="btn btn-quiet" :disabled="state.power === 'stopping'" @click="stop"><Ico name="stop" class="text-[14px]" />{{ state.power === 'stopping' ? 'Stopping…' : 'Stop server' }}</button>
          </template>
          <template v-else>
            <span class="min-w-0 flex-1 text-[12.5px] text-ink-2">{{ installing ? 'This takes a few minutes' : !eula ? 'Accept the EULA to continue' : '' }}</span>
            <button class="btn btn-primary" :disabled="installing || !eula || !chosen" @click="confirming = true"><Ico name="download" class="text-[14px]" />{{ installing ? 'Installing…' : 'Install' }}</button>
          </template>
        </div>
      </Panel>
    </div>

    <Modal v-if="confirming && pick && chosen" :title="`Install ${pick.name} ${chosen.number}?`" :body="clean ? 'Old mods and configs are removed first, then the pack and its loader are installed. Your worlds stay.' : 'The pack, its mods and its loader are added on top of what is there. Your worlds stay.'" @close="confirming = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="confirming = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="install"><Ico name="download" class="text-[14px]" />Install</button>
      </template>
    </Modal>
  </div>
</template>
