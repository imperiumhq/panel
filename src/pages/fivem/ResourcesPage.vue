<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Empty from '../../components/ui/Empty.vue'
import Menu from '../../components/ui/Menu.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Seg from '../../components/ui/Seg.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Check from '../../shell/ui/Check.vue'
import { current } from '../../lib/app/data'
import { catalog, ensuredCategories, fivem, githubResults, resources, type CatalogItem, type CfxResource } from '../../lib/fivem'
import { toast } from '../../lib/toast'

const query = ref('')
const cat = ref<string>('all')
const running = computed(() => current().power === 'running')

const names = computed(() => new Set(resources.map((x) => x.name)))
const missing = (x: CfxResource) => x.needs.filter((n) => !names.value.has(n))
const viaCategory = (x: CfxResource) => !!x.category && ensuredCategories.includes(x.category)

const cats = computed(() => {
  const m = new Map<string, number>()
  for (const x of resources) m.set(x.category ?? 'Uncategorised', (m.get(x.category ?? 'Uncategorised') ?? 0) + 1)
  return [...m.entries()].sort(([a], [b]) => (a === 'Uncategorised' ? 1 : b === 'Uncategorised' ? -1 : a.localeCompare(b)))
})

const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  return resources.filter((x) => (cat.value === 'all' || (x.category ?? 'Uncategorised') === cat.value) && (!q || x.name.includes(q) || x.desc?.toLowerCase().includes(q) || x.author?.toLowerCase().includes(q)))
})

const groups = computed(() => {
  const m = new Map<string, CfxResource[]>()
  for (const x of shown.value) {
    const k = x.category ?? 'Uncategorised'
    m.set(k, [...(m.get(k) ?? []), x])
  }
  return [...m.entries()].sort(([a], [b]) => (a === 'Uncategorised' ? 1 : b === 'Uncategorised' ? -1 : a.localeCompare(b)))
})

const live = computed(() => resources.filter((x) => x.running).length)
const broken = computed(() => resources.filter((x) => missing(x).length || !x.manifest).length)

function setStart(x: CfxResource, v: boolean) {
  x.ensured = v
  toast({ title: v ? `${x.name} starts with the server` : `${x.name} no longer starts with the server`, body: v ? `Added ensure ${x.name} to server.cfg` : `Removed ensure ${x.name} from server.cfg` })
}

function act(x: CfxResource, what: 'ensure' | 'restart' | 'stop') {
  if (what === 'stop') x.running = false
  else x.running = true
  toast({ title: what === 'stop' ? `Stopped ${x.name}` : what === 'restart' ? `Restarted ${x.name}` : `Started ${x.name}`, body: `Sent ${what} ${x.name} to the console` })
}

function refresh() {
  toast({ title: 'Resource list refreshed', body: 'Sent refresh to the console' })
}

const adding = ref(false)
const from = ref<'popular' | 'github' | 'repo'>('popular')
const ghQuery = ref('')
const repo = ref('')
const into = ref('[standalone]')
const autostart = ref(true)
const busy = ref<string | null>(null)

const intoOptions = computed(() => {
  const existing = cats.value.map(([c]) => c).filter((c) => c !== 'Uncategorised')
  const all = [...new Set(['[standalone]', '[local]', ...existing])]
  return [{ value: '', label: 'No category', hint: 'Straight into resources' }, ...all.map((c) => ({ value: c, label: c }))]
})

const ghShown = computed(() => {
  const q = ghQuery.value.trim().toLowerCase()
  return q ? githubResults.filter((g) => g.name.toLowerCase().includes(q) || g.desc.toLowerCase().includes(q) || q.length > 2) : []
})

const repoOk = computed(() => /^(https?:\/\/github\.com\/)?[\w.-]+\/[\w.-]+\/?$/.test(repo.value.trim()))

function install(item: CatalogItem | string) {
  const full = typeof item === 'string' ? item.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/$/, '') : item.repo
  const name = (typeof item === 'string' ? full.split('/')[1] : item.name).replace(/-(main|master)$/, '')
  if (busy.value) return
  busy.value = full
  setTimeout(() => {
    busy.value = null
    if (!names.value.has(name)) resources.push({ name, category: into.value || null, version: '1.0.0', author: full.split('/')[0], desc: typeof item === 'string' ? 'Installed from GitHub' : item.desc, manifest: true, needs: [], ensured: autostart.value, running: autostart.value && running.value })
    adding.value = false
    toast({ title: `Installed ${name}`, body: autostart.value && running.value ? 'Started it and added it to server.cfg' : `From the latest release of ${full}` })
  }, 1100)
}
</script>

<template>
  <div class="grid grid-cols-1 gap-4 lg:grid-cols-[232px_minmax(0,1fr)]">
    <aside class="sheet h-max p-1.5 lg:sticky lg:top-[76px]">
      <div class="inset p-1.5">
        <button
          v-for="c in [['all', resources.length], ...cats] as [string, number][]"
          :key="c[0]"
          class="flex h-8 w-full items-center gap-2.5 rounded-[var(--r-ctl)] px-2.5 text-[13px] font-medium transition-colors"
          :class="cat === c[0] ? 'bg-ground text-ink shadow-[0_0_0_1px_var(--color-line),0_1px_2px_rgb(23_23_23/0.05)]' : 'text-ink-2 hover:text-ink'"
          @click="cat = c[0]"
        >
          <Ico :name="c[0] === 'all' ? 'grid' : 'files'" class="text-[15px]" :class="cat === c[0] ? 'text-accent' : 'text-ink-3'" />
          <span class="truncate" :class="c[0] !== 'all' && c[0] !== 'Uncategorised' && 'font-mono text-[12.5px]'">{{ c[0] === 'all' ? 'All resources' : c[0] }}</span>
          <span class="num ml-auto text-[12px] text-ink-3">{{ c[1] }}</span>
        </button>
      </div>
      <dl class="grid grid-cols-2 gap-3 px-3 pb-2 pt-4 text-[12px]">
        <div>
          <dt class="text-ink-3">Running</dt>
          <dd class="num mt-0.5 text-[15px] font-semibold">{{ live }}<span class="text-[12px] font-normal text-ink-3"> / {{ resources.length }}</span></dd>
        </div>
        <div>
          <dt class="text-ink-3">Need a look</dt>
          <dd class="num mt-0.5 text-[15px] font-semibold" :class="broken > 0 && 'text-bad'">{{ broken }}</dd>
        </div>
      </dl>
    </aside>

    <div class="min-w-0">
      <Panel flush>
        <template #head>
          <label class="field field-wrap h-9 min-w-[220px] flex-1 text-ink-3">
            <Ico name="search" class="text-[15px]" />
            <input v-model="query" placeholder="Search resources" class="text-[13px] text-ink placeholder:text-ink-3" />
            <button v-if="query" class="shrink-0 text-ink-3 hover:text-ink" @click="query = ''"><Ico name="close" class="text-[14px]" /></button>
          </label>
        </template>
        <template #actions>
          <button class="btn btn-quiet h-9" :disabled="!running" :title="running ? 'Rescan the resources folder' : 'Start the server first'" @click="refresh"><Ico name="restart" class="text-[14px]" />Refresh</button>
          <button class="btn btn-primary h-9" @click="adding = true"><Ico name="plus" class="text-[14px]" />Install</button>
        </template>

        <p v-if="!fivem.configFound" class="border-b border-line px-4 py-3 text-[13px] text-ink-2">server.cfg was not found, so start lines can't be changed here.</p>

        <Empty v-if="!shown.length" :title="query ? `Nothing matches “${query}”` : 'No resources yet'" :body="query ? 'Try another name, or install it from GitHub.' : 'Install one from the list or straight from GitHub.'" />

        <div v-for="[g, items] in groups" :key="g">
          <div class="flex items-center gap-2 border-b border-line bg-[color-mix(in_srgb,var(--color-ink)_2%,transparent)] px-4 py-2 text-[12px] text-ink-3">
            <span class="font-medium text-ink-2" :class="g !== 'Uncategorised' && 'font-mono'">{{ g }}</span>
            <span class="num">{{ items.length }}</span>
            <span v-if="ensuredCategories.includes(g)" class="ml-auto">Started as a whole category</span>
          </div>
          <div class="divide-y divide-line">
            <div v-for="x in items" :key="x.name" class="flex items-center gap-4 px-4 py-3">
              <span class="relative grid size-2 shrink-0 place-items-center" :title="x.running ? 'Running' : 'Stopped'">
                <span class="size-2 rounded-full" :class="x.running ? 'bg-good' : 'bg-edge'" />
              </span>
              <div class="min-w-0 flex-1">
                <div class="flex items-baseline gap-2">
                  <span class="truncate font-mono text-[13px] font-medium">{{ x.name }}</span>
                  <span v-if="x.version" class="num text-[12px] text-ink-3">v{{ x.version }}</span>
                </div>
                <p v-if="!x.manifest" class="truncate text-[12.5px] text-warn">No fxmanifest.lua found</p>
                <p v-else class="truncate text-[12.5px] text-ink-3">{{ [x.author, x.desc].filter(Boolean).join(' · ') }}</p>
                <p v-for="n in missing(x)" :key="n" class="text-[12.5px] text-bad">Needs {{ n }}, which isn't installed</p>
              </div>
              <span v-if="viaCategory(x)" class="hidden text-[12px] text-ink-3 sm:block">Via category</span>
              <label v-else class="hidden items-center gap-2.5 text-[12.5px] text-ink-2 sm:flex">
                Start with server
                <Toggle :model-value="x.ensured" :disabled="!fivem.configFound" @update:model-value="(v: boolean) => setStart(x, v)" />
              </label>
              <Menu
                :items="[
                  { label: x.running ? 'Restart' : 'Start', icon: x.running ? 'restart' : 'play', run: () => act(x, x.running ? 'restart' : 'ensure') },
                  ...(x.running ? [{ label: 'Stop', icon: 'stop' as const, run: () => act(x, 'stop') }] : []),
                  { sep: true, label: '' },
                  { label: 'Open folder', icon: 'folderopen', run: () => toast({ title: 'Opening in Files', body: `resources/${x.category ? x.category + '/' : ''}${x.name}` }) },
                ]"
                :class="!running && 'pointer-events-none opacity-40'"
              />
            </div>
          </div>
        </div>
      </Panel>
    </div>

    <Modal v-if="adding" title="Install a resource" body="Grabs the latest release from GitHub and puts it in your resources folder." :width="560" @close="adding = false">
      <Seg v-model="from" class="mb-4" :options="[{ id: 'popular', label: 'Popular' }, { id: 'github', label: 'Search GitHub' }, { id: 'repo', label: 'Repository' }]" />

      <div v-if="from === 'popular'" class="max-h-[300px] divide-y divide-line overflow-y-auto rounded-[var(--r-inner)] shadow-[0_0_0_1px_var(--color-line)]">
        <div v-for="c in catalog" :key="c.repo" class="flex items-center gap-3 px-3.5 py-2.5">
          <div class="min-w-0 flex-1">
            <div class="font-mono text-[13px] font-medium">{{ c.name }}</div>
            <div class="truncate text-[12px] text-ink-3">{{ c.desc }}</div>
          </div>
          <span v-if="names.has(c.name)" class="flex items-center gap-1 text-[12px] text-ink-3"><Ico name="check" class="text-[13px] text-good" />Installed</span>
          <button v-else class="btn btn-quiet h-7 px-2.5 text-[12.5px]" :disabled="!!busy" @click="install(c)">
            <span v-if="busy === c.repo" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            {{ busy === c.repo ? 'Installing' : 'Install' }}
          </button>
        </div>
      </div>

      <div v-else-if="from === 'github'">
        <label class="field field-wrap h-9 w-full text-ink-3">
          <Ico name="search" class="text-[15px]" />
          <input v-model="ghQuery" placeholder="Search GitHub, like mechanic or radio" class="text-[13px] text-ink placeholder:text-ink-3" />
        </label>
        <div v-if="ghShown.length" class="mt-3 max-h-[260px] divide-y divide-line overflow-y-auto rounded-[var(--r-inner)] shadow-[0_0_0_1px_var(--color-line)]">
          <div v-for="c in ghShown" :key="c.repo" class="flex items-center gap-3 px-3.5 py-2.5">
            <div class="min-w-0 flex-1">
              <div class="flex items-baseline gap-2">
                <span class="truncate font-mono text-[13px] font-medium">{{ c.repo }}</span>
                <span class="num shrink-0 text-[12px] text-ink-3">{{ c.stars }} stars</span>
              </div>
              <div class="truncate text-[12px] text-ink-3">{{ c.desc }}</div>
            </div>
            <button class="btn btn-quiet h-7 px-2.5 text-[12.5px]" :disabled="!!busy || names.has(c.name)" @click="install(c)">{{ names.has(c.name) ? 'Installed' : busy === c.repo ? 'Installing' : 'Install' }}</button>
          </div>
        </div>
        <p v-else class="mt-3 text-[12.5px] text-ink-3">Results are sorted by stars. Pick one that has releases, so you get a tested build.</p>
      </div>

      <div v-else>
        <label class="mb-1.5 block text-[12.5px] font-medium">GitHub repository</label>
        <input v-model="repo" class="field w-full font-mono text-[13px]" placeholder="owner/name or a github.com link" @keydown.enter="repoOk && install(repo)" />
        <p class="mt-2 text-[12px] leading-[18px] text-ink-3">The latest release zip is used, or the main branch if there are no releases. Repositories that need building, or hold several resources, are best added by hand in Files.</p>
      </div>

      <div class="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2">
        <div>
          <label class="mb-1.5 block text-[12.5px] font-medium">Put it in</label>
          <Select v-model="into" :options="intoOptions" mono />
        </div>
        <div class="flex items-end pb-2">
          <Check v-model="autostart">Start with the server</Check>
        </div>
      </div>

      <template #foot>
        <button class="btn btn-quiet h-8" @click="adding = false">Cancel</button>
        <button v-if="from === 'repo'" class="btn btn-primary ml-auto h-8" :disabled="!repoOk || !!busy" @click="install(repo)">
          <span v-if="busy" class="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          {{ busy ? 'Installing' : 'Install' }}
        </button>
      </template>
    </Modal>
  </div>
</template>
