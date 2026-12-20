<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Empty from '../../components/ui/Empty.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import Check from '../../shell/ui/Check.vue'
import { go } from '../../lib/nav'
import { fmtDownloads, rust, umod, type RustPlugin, type UmodPlugin } from '../../lib/rust'
import { toast } from '../../lib/toast'

const tab = ref<'installed' | 'browse' | 'updates'>('installed')
const query = ref('')
const sort = ref<'popular' | 'updated' | 'name'>('popular')
const busy = ref<string | null>(null)
const removing = ref<RustPlugin | null>(null)
const everything = ref(false)

const ready = computed(() => rust.framework !== 'vanilla')
const frameworkName = computed(() => (rust.framework === 'oxide' ? 'Oxide' : 'Carbon'))
const outdated = computed(() => rust.plugins.filter((p) => p.latest && p.latest !== p.version))
const have = computed(() => new Set(rust.plugins.map((p) => p.name)))

const browse = computed(() => {
  const q = query.value.trim().toLowerCase()
  const list = umod.filter((u) => !q || u.title.toLowerCase().includes(q) || u.desc.toLowerCase().includes(q) || u.tags.some((t) => t.includes(q)))
  if (sort.value === 'name') return [...list].sort((a, b) => a.title.localeCompare(b.title))
  if (sort.value === 'updated') return [...list].sort((a, b) => a.updated.localeCompare(b.updated))
  return [...list].sort((a, b) => b.downloads - a.downloads)
})

const rows = computed(() => (tab.value === 'updates' ? outdated.value : rust.plugins).filter((p) => !query.value || p.title.toLowerCase().includes(query.value.toLowerCase())))

function install(u: UmodPlugin) {
  if (busy.value) return
  busy.value = u.name
  setTimeout(() => {
    busy.value = null
    const at = rust.plugins.find((p) => p.name === u.name)
    if (at) at.version = u.version
    else rust.plugins.push({ name: u.name, title: u.title, author: u.author, version: u.version, size: 40_000 + u.name.length * 3000, latest: u.version })
    toast({ title: `${at ? 'Updated' : 'Installed'} ${u.title}`, body: `${frameworkName.value} loads it right away, no restart needed` })
  }, 900)
}

function update(p: RustPlugin) {
  const u = umod.find((x) => x.name === p.name)
  if (u) install(u)
}

function updateAll() {
  for (const p of outdated.value) p.version = p.latest!
  toast({ title: 'Plugins updated', body: 'Each one reloaded as it finished' })
}

function remove() {
  if (!removing.value) return
  const p = removing.value
  rust.plugins.splice(rust.plugins.indexOf(p), 1)
  removing.value = null
  toast({ title: `Removed ${p.title}`, body: everything.value ? 'Its config and data were deleted too' : 'Its config and data were kept' })
  everything.value = false
}

const kb = (b: number) => `${Math.round(b / 1024)} KB`
</script>

<template>
  <div class="grid grid-cols-1 gap-4 lg:grid-cols-[232px_minmax(0,1fr)]">
    <aside class="sheet h-max p-1.5 lg:sticky lg:top-[76px]">
      <div class="inset p-1.5">
        <button
          v-for="t in [
            { id: 'installed', label: 'Installed', icon: 'check', n: rust.plugins.length },
            { id: 'browse', label: 'Browse uMod', icon: 'search', n: umod.length },
            { id: 'updates', label: 'Updates', icon: 'restart', n: outdated.length },
          ] as const"
          :key="t.id"
          class="flex h-8 w-full items-center gap-2.5 rounded-[var(--r-ctl)] px-2.5 text-[13px] font-medium transition-colors"
          :class="tab === t.id ? 'bg-ground text-ink shadow-[0_0_0_1px_var(--color-line),0_1px_2px_rgb(23_23_23/0.05)]' : 'text-ink-2 hover:text-ink'"
          @click="tab = t.id"
        >
          <Ico :name="t.icon" class="text-[15px]" :class="tab === t.id ? 'text-accent' : 'text-ink-3'" />
          {{ t.label }}
          <span class="num ml-auto text-[12px]" :class="t.id === 'updates' && t.n ? 'font-semibold text-accent' : 'text-ink-3'">{{ t.n }}</span>
        </button>
      </div>
      <div class="px-3 pb-2 pt-4 text-[12px] leading-[17px] text-ink-3">
        <template v-if="ready">Running {{ frameworkName }}. Plugins go in <span class="font-mono">{{ rust.framework === 'oxide' ? 'oxide/plugins' : 'carbon/plugins' }}</span>.</template>
        <template v-else>No plugin framework yet.</template>
        <button class="mt-1 block text-accent hover:underline" @click="go('Content', 'Framework')">Change framework</button>
      </div>
    </aside>

    <div class="min-w-0">
      <Panel v-if="!ready" title="Plugins need Oxide or Carbon">
        <p class="text-[13px] leading-[20px] text-ink-2">Rust runs plugins through a framework. Pick one under Framework, restart once, and plugins can be installed here.</p>
        <button class="btn btn-primary mt-3" @click="go('Content', 'Framework')">Choose a framework</button>
      </Panel>

      <Panel v-else flush>
        <template #head>
          <label class="field field-wrap h-9 min-w-[220px] flex-1 text-ink-3">
            <Ico name="search" class="text-[15px]" />
            <input v-model="query" :placeholder="tab === 'browse' ? 'Search every Rust plugin on uMod' : 'Search your plugins'" class="text-[13px] text-ink placeholder:text-ink-3" />
            <button v-if="query" class="shrink-0 text-ink-3 hover:text-ink" @click="query = ''"><Ico name="close" class="text-[14px]" /></button>
          </label>
        </template>
        <template v-if="tab === 'browse'" #actions>
          <Select
            v-model="sort"
            class="w-[170px]"
            align="right"
            :options="[
              { value: 'popular', label: 'Most downloaded', icon: 'download' },
              { value: 'updated', label: 'Recently updated', icon: 'clock' },
              { value: 'name', label: 'Name', icon: 'list' },
            ]"
          />
        </template>

        <div v-if="tab !== 'browse' && outdated.length" class="flex items-center gap-3 border-b border-line px-4 py-3 text-[13px]">
          <span class="text-ink-2">{{ outdated.length }} plugin{{ outdated.length === 1 ? ' has' : 's have' }} a newer version on uMod.</span>
          <button class="btn btn-primary ml-auto h-8" @click="updateAll"><Ico name="restart" class="text-[14px]" />Update all</button>
        </div>

        <template v-if="tab === 'browse'">
          <Empty v-if="!browse.length" :title="`Nothing matches “${query}”`" body="Try a shorter word, like kits or teleport." />
          <div class="divide-y divide-line">
            <div v-for="u in browse" :key="u.name" class="flex items-center gap-4 px-4 py-3.5">
              <div class="min-w-0 flex-1">
                <div class="flex items-baseline gap-2">
                  <span class="truncate text-[13.5px] font-medium">{{ u.title }}</span>
                  <span class="num text-[12px] text-ink-3">v{{ u.version }}</span>
                  <span v-if="u.unmaintained" class="text-[12px] text-warn">Unmaintained</span>
                </div>
                <p class="truncate text-[12.5px] text-ink-2">{{ u.desc }}</p>
                <p class="mt-0.5 text-[12px] text-ink-3">by {{ u.author }} · {{ fmtDownloads(u.downloads) }} downloads · updated {{ u.updated }}</p>
              </div>
              <span v-if="have.has(u.name)" class="flex items-center gap-1 text-[12.5px] text-ink-3"><Ico name="check" class="text-[13px] text-good" />Installed</span>
              <button v-else class="btn btn-quiet h-8" :disabled="!!busy" @click="install(u)">
                <span v-if="busy === u.name" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
                {{ busy === u.name ? 'Installing' : 'Install' }}
              </button>
            </div>
          </div>
        </template>

        <template v-else>
          <Empty v-if="!rows.length" :title="tab === 'updates' ? 'Everything is up to date' : 'No plugins yet'" :body="tab === 'updates' ? 'We check uMod every few hours.' : 'Find some under Browse uMod.'" />
          <div class="divide-y divide-line">
            <div v-for="p in rows" :key="p.name" class="flex items-center gap-4 px-4 py-3.5">
              <div class="min-w-0 flex-1">
                <div class="flex items-baseline gap-2">
                  <span class="truncate text-[13.5px] font-medium">{{ p.title }}</span>
                  <span class="num text-[12px] text-ink-3">v{{ p.version }}</span>
                </div>
                <p class="truncate text-[12.5px] text-ink-3">
                  <span class="font-mono">{{ p.name }}.cs</span> · {{ kb(p.size) }} · by {{ p.author }}
                </p>
                <p class="mt-0.5 text-[12px]" :class="!p.latest ? 'text-ink-3' : p.latest !== p.version ? 'text-accent' : 'text-ink-3'">
                  {{ !p.latest ? 'Not on uMod, so updates are up to you' : p.latest !== p.version ? `v${p.latest} is out` : 'Up to date' }}
                </p>
              </div>
              <button v-if="p.latest && p.latest !== p.version" class="btn btn-quiet h-8" :disabled="!!busy" @click="update(p)">
                <span v-if="busy === p.name" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
                Update
              </button>
              <button class="icon-btn" title="Remove" @click="removing = p"><Ico name="trash" class="text-[15px]" /></button>
            </div>
          </div>
        </template>
      </Panel>
    </div>

    <Modal v-if="removing" :title="`Remove ${removing.title}?`" :body="`${frameworkName} unloads it straight away. Players lose whatever it gave them until you add it back.`" @close="removing = null">
      <Check v-model="everything" hint="config and data files for this plugin">Also delete its config and data</Check>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.15)]" @click="remove"><Ico name="trash" class="text-[14px]" />Remove</button>
      </template>
    </Modal>
  </div>
</template>
