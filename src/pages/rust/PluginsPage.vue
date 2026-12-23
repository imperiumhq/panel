<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Rows from '../../components/skel/Rows.vue'
import Empty from '../../components/ui/Empty.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import { compact } from '../../lib/data'
import { onBack } from '../../lib/api/health'
import { can } from '../../lib/api/settings'
import { toast } from '../../lib/toast'
import { currentId } from '../../lib/app/data'
import { webLink } from '../../lib/api/address'
import { message, nodeDown, titleFor } from '../../lib/api/client'
import { contentApi, type Item, type UmodHit } from '../../lib/api/content'

const server = currentId.value

const tab = ref<'installed' | 'browse' | 'updates'>('installed')
const query = ref('')
const busy = ref<string | null>(null)
const removing = ref<Item | null>(null)
const removeBusy = ref(false)
const rows = ref<Item[]>([])
const latest = ref<Record<string, string>>({})
const loadError = ref('')
const loaded = ref(false)
const hits = ref<UmodHit[]>([])
const total = ref(0)
const searching = ref(false)
const searchError = ref('')
const fail = (e: unknown, what: string) => toast({ title: titleFor(e, what), body: nodeDown(e) ? 'Try again once the node is back, and look here if the plugin still runs.' : message(e), tone: 'bad' }, 5200)

async function load() {
  loadError.value = ''
  try {
    rows.value = (await contentApi.list(server, 'plugin')).filter((r) => r.source === 'umod' || r.source === 'upload')
    loaded.value = true
  } catch (e) {
    rows.value = []
    loadError.value = message(e)
  }
}
load()
onBack(load)

let seq = 0
async function search() {
  const mine = ++seq
  searching.value = true
  searchError.value = ''
  try {
    const r = await contentApi.umodSearch(server, query.value.trim())
    if (mine !== seq) return
    hits.value = r.items
    total.value = r.total
  } catch (e) {
    if (mine !== seq) return
    hits.value = []
    searchError.value = message(e)
  } finally {
    if (mine === seq) searching.value = false
  }
}
let timer: ReturnType<typeof setTimeout> | undefined
watch([query, tab], () => {
  if (tab.value !== 'browse') return
  clearTimeout(timer)
  timer = setTimeout(search, 300)
})

const outdated = computed(() => rows.value.filter((p) => p.latest && p.latest !== p.versionId))
const have = computed(() => new Set(rows.value.map((p) => p.projectId)))
const shown = computed(() => (tab.value === 'updates' ? outdated.value : rows.value).filter((p) => !query.value || p.name.toLowerCase().includes(query.value.toLowerCase())))

async function install(u: UmodHit) {
  if (busy.value) return
  busy.value = u.projectId
  try {
    await contentApi.install(server, { kind: 'plugin', source: 'umod', projectId: u.projectId })
    await load()
    toast({ title: `Installed ${u.name}`, body: 'Oxide and Carbon load it right away, no restart needed' })
  } catch (e) {
    fail(e, `Could not install ${u.name}`)
  } finally {
    busy.value = null
  }
}

async function update(p: Item) {
  if (busy.value) return
  busy.value = p.projectId
  try {
    await contentApi.update(server, p.id, { versionId: null })
    await load()
    toast({ title: `Updated ${p.name}` })
    return true
  } catch (e) {
    fail(e, `Could not update ${p.name}`)
    return false
  } finally {
    busy.value = null
  }
}

async function checkUpdates() {
  try {
    const r = await contentApi.updates(server)
    for (const x of r.items) latest.value[x.id] = x.latestName
    await load()
  } catch (e) {
    fail(e, 'Could not check for updates')
  }
}

async function updateAll() {
  let ok = 0
  const list = [...outdated.value]
  for (const p of list) if (await update(p)) ok++
  toast({ title: `Updated ${ok} of ${list.length} plugins` })
}

async function remove() {
  const p = removing.value
  if (!p || removeBusy.value) return
  removeBusy.value = true
  try {
    await contentApi.remove(server, p.id)
    removing.value = null
    await load()
    toast({ title: `Removed ${p.name}`, body: 'Its config and data were kept' })
  } catch (e) {
    fail(e, `Could not remove ${p.name}`)
  } finally {
    removeBusy.value = false
  }
}
</script>

<template>
  <div class="grid grid-cols-1 gap-4 lg:grid-cols-[232px_minmax(0,1fr)]">
    <aside class="sheet h-max p-1.5 lg:sticky lg:top-[76px]">
      <div class="inset p-1.5">
        <button
          v-for="t in [
            { id: 'installed', label: 'Installed', icon: 'check', n: rows.length },
            { id: 'browse', label: 'Browse uMod', icon: 'search', n: tab === 'browse' ? total : undefined },
            { id: 'updates', label: 'Updates', icon: 'restart', n: outdated.length },
          ] as const"
          :key="t.id"
          class="flex h-8 w-full items-center gap-2.5 rounded-[var(--r-ctl)] px-2.5 text-[13px] font-medium transition-colors"
          :class="tab === t.id ? 'bg-ground text-ink shadow-[0_0_0_1px_var(--color-line),0_1px_2px_rgb(23_23_23/0.05)]' : 'text-ink-2 hover:text-ink'"
          @click="tab = t.id"
        >
          <Ico :name="t.icon" class="text-[15px]" :class="tab === t.id ? 'text-accent' : 'text-ink-2'" />
          {{ t.label }}
          <span v-if="t.n !== undefined" class="num ml-auto text-[12px]" :class="t.id === 'updates' && t.n ? 'font-semibold text-accent' : 'text-ink-2'">{{ t.n }}</span>
        </button>
      </div>
      <p class="px-3 pb-2 pt-4 text-[12px] leading-[17px] text-ink-2">Plugins need Oxide or Carbon on the server. They go in its plugins folder.</p>
    </aside>

    <div class="min-w-0">
      <Panel flush>
        <template #head>
          <label class="field field-wrap h-9 min-w-[220px] flex-1 text-ink-3">
            <Ico name="search" class="text-[15px]" />
            <input v-model="query" :placeholder="tab === 'browse' ? 'Search every Rust plugin on uMod' : 'Search your plugins'" class="text-[13px] text-ink placeholder:text-ink-3" />
            <button v-if="query" class="shrink-0 text-ink-3 hover:text-ink" @click="query = ''"><Ico name="close" class="text-[14px]" /></button>
          </label>
        </template>
        <template v-if="tab === 'updates'" #actions>
          <button class="btn btn-quiet h-8" @click="checkUpdates"><Ico name="update" class="text-[14px]" />Check for updates</button>
        </template>

        <div v-if="tab !== 'browse' && outdated.length" class="flex items-center gap-3 border-b border-line px-4 py-3 text-[13px]">
          <span class="text-ink-2">{{ outdated.length }} plugin{{ outdated.length === 1 ? ' has' : 's have' }} a newer version on uMod.</span>
          <button class="btn btn-primary ml-auto h-8" :disabled="!!busy || !can('content.install')" @click="updateAll"><Ico name="restart" class="text-[14px]" />Update all</button>
        </div>

        <template v-if="tab === 'browse'">
          <Empty v-if="searchError" title="Could not search uMod" :body="searchError" />
          <Empty v-else-if="!hits.length && !searching" :title="query ? `Nothing matches “${query}”` : 'Search uMod'" :body="query ? 'Try a shorter word, like kits or teleport.' : 'Type a plugin name or a word like kits.'" />
          <div class="divide-y divide-line">
            <div v-for="u in hits" :key="u.projectId" class="flex items-center gap-4 px-4 py-3.5">
              <div class="min-w-0 flex-1">
                <div class="flex items-baseline gap-2">
                  <a :href="webLink(u.url)" target="_blank" rel="noopener" class="truncate text-[13.5px] font-medium hover:underline">{{ u.name }}</a>
                  <span v-if="u.version" class="num text-[12px] text-ink-2">v{{ u.version }}</span>
                </div>
                <p class="truncate text-[12.5px] text-ink-2">{{ u.description }}</p>
                <p class="mt-0.5 text-[12px] text-ink-2">by {{ u.author }} · {{ compact(u.downloads) }} downloads</p>
              </div>
              <span v-if="have.has(u.projectId)" class="flex items-center gap-1 text-[12.5px] text-ink-2"><Ico name="check" class="text-[13px] text-good" />Installed</span>
              <button v-else class="btn btn-quiet h-8" :disabled="!!busy || !can('content.install')" @click="install(u)">
                <span v-if="busy === u.projectId" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
                {{ busy === u.projectId ? 'Installing' : 'Install' }}
              </button>
            </div>
          </div>
        </template>

        <template v-else>
          <Empty v-if="loadError" title="Can't load the plugins" :body="loadError">
            <button class="btn btn-quiet" @click="load">Try again</button>
          </Empty>
          <Rows v-else-if="!loaded" :n="4" />
          <Empty v-else-if="!shown.length" :title="tab === 'updates' ? 'Everything is up to date' : 'No plugins yet'" :body="tab === 'updates' ? 'Check again any time.' : 'Find some under Browse uMod.'" />
          <div class="divide-y divide-line">
            <div v-for="p in shown" :key="p.id" class="flex items-center gap-4 px-4 py-3.5">
              <div class="min-w-0 flex-1">
                <div class="flex items-baseline gap-2">
                  <span class="truncate text-[13.5px] font-medium">{{ p.name }}</span>
                  <span v-if="p.versionName" class="num text-[12px] text-ink-2">v{{ p.versionName }}</span>
                </div>
                <p class="truncate font-mono text-[12px] text-ink-2">{{ p.path }}</p>
                <p class="mt-0.5 text-[12px]" :class="p.latest && p.latest !== p.versionId ? 'text-accent' : 'text-ink-2'">
                  {{ p.source !== 'umod' ? 'Not from uMod, so updates are up to you' : p.latest && p.latest !== p.versionId ? `v${latest[p.id] ?? p.latestName ?? p.latest} is out` : 'Up to date' }}
                </p>
              </div>
              <button v-if="p.latest && p.latest !== p.versionId" class="btn btn-quiet h-8" :disabled="!!busy || !can('content.install')" @click="update(p)">
                <span v-if="busy === p.projectId" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
                Update
              </button>
              <button class="icon-btn" title="Remove" :aria-label="`Remove ${p.name}`" :disabled="!can('content.remove')" @click="removing = p"><Ico name="trash" class="text-[15px]" /></button>
            </div>
          </div>
        </template>
      </Panel>
    </div>

    <Modal v-if="removing" :title="`Remove ${removing.name}?`" body="The plugin unloads straight away. Its config and data files are kept." @close="removing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" :disabled="removeBusy" @click="remove"><Ico name="trash" class="text-[14px]" />Remove</button>
      </template>
    </Modal>
  </div>
</template>
