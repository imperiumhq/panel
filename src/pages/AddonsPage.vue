<script setup lang="ts">
import Check from '../shell/ui/Check.vue'
import Bone from '../components/skel/Bone.vue'
import Line from '../components/skel/Line.vue'
import Loaded from '../components/skel/Loaded.vue'
import AddonDrawer from '../components/AddonDrawer.vue'
import Empty from '../components/ui/Empty.vue'
import { power } from '../lib/mock'
import { toast } from '../lib/toast'
import { computed, ref, watch } from 'vue'
import AddonIcon from '../components/ui/AddonIcon.vue'
import LoaderIcon from '../components/ui/LoaderIcon.vue'
import Select from '../components/ui/Select.vue'
import { loadLive, searchLive, searching, status } from '../lib/live'
import Ico from '../components/Ico.vue'
import Panel from '../components/ui/Panel.vue'
import Pix from '../components/ui/Pix.vue'
import Seg from '../components/ui/Seg.vue'
import Toggle from '../components/ui/Toggle.vue'
import { compact, days, mods, plugins, type Addon } from '../lib/data'
import { go } from '../lib/nav'
import Modal from '../components/ui/Modal.vue'
import { current } from '../lib/app/data'
import { versionsOf } from '../lib/live'
import { ApiError, live as apiLive, message, nodeDown, titleFor } from '../lib/api/client'
import { addonKind, canInstall, contentApi, installed as liveInstalled, loadInstalled, needsOthers } from '../lib/api/content'

const open = ref<Addon | null>(null)
const props = defineProps<{ kind: 'plugins' | 'mods' }>()

const list = computed(() => (props.kind === 'plugins' ? plugins : mods))
const noun = computed(() => (props.kind === 'plugins' ? 'plugin' : 'mod'))
const sources = computed(() => (props.kind === 'plugins' ? ['All', 'Modrinth', 'Hangar'] : []))

const tab = ref<'browse' | 'installed' | 'updates'>('browse')
const source = ref('All')
const sort = ref<'popular' | 'updated' | 'name'>('popular')
const query = ref('')
const tags = ref<Set<string>>(new Set())
const busy = ref<Record<string, 'install' | 'update' | undefined>>({})
const disabled = ref<Set<string>>(new Set())

const allTags = computed(() => {
  const m = new Map<string, number>()
  for (const a of list.value) for (const t of a.tags) m.set(t, (m.get(t) ?? 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1])
})

const ck = computed(() => addonKind(props.kind))
const locked = computed(() => (apiLive ? !canInstall(props.kind, current().loader) : props.kind === 'mods'))
const software = computed(() => current().loader.charAt(0).toUpperCase() + current().loader.slice(1))
const liveError = computed(() => (apiLive ? liveInstalled.error[ck.value] : ''))
const isOff = (a: Addon) => (apiLive ? liveInstalled.links[a.id]?.enabled === false : disabled.value.has(a.id))
const refresh = () => loadInstalled(current().id, ck.value, list.value)
const fail = (e: unknown, what: string) => toast({ title: titleFor(e, what), body: nodeDown(e) ? 'The panel saved nothing. Try again once the node is back.' : message(e), tone: 'bad' }, 5200)

const installed = computed(() => list.value.filter((a) => a.installed))
const outdated = computed(() => installed.value.filter((a) => a.installed !== a.latest))

const remote = ref<Addon[] | null>(null)
let debounce: ReturnType<typeof setTimeout> | undefined
let seq = 0

watch(
  () => props.kind,
  (k) => {
    if (apiLive) {
      for (const a of list.value) if (!liveInstalled.links[a.id]) a.installed = undefined
      loadLive(k).finally(refresh)
    } else loadLive(k)
    remote.value = null
    query.value = ''
    tags.value = new Set()
    source.value = 'All'
  },
  { immediate: true },
)

watch([query, () => props.kind], ([q]) => {
  clearTimeout(debounce)
  if (!q.trim() || status[props.kind] === 'offline') {
    remote.value = null
    return
  }
  const mine = ++seq
  debounce = setTimeout(async () => {
    const res = await searchLive(props.kind, q.trim()).catch(() => null)
    if (mine !== seq || !res) return
    remote.value = res.map((r) => list.value.find((a) => a.name.toLowerCase() === r.name.toLowerCase()) ?? r)
  }, 280)
})

const loading = computed(() => status[props.kind] === 'loading' || status[props.kind] === 'idle')

const shown = computed(() => {
  const useRemote = tab.value === 'browse' && remote.value && query.value.trim()
  let l = useRemote ? remote.value! : tab.value === 'installed' ? installed.value : tab.value === 'updates' ? outdated.value : list.value
  if (source.value !== 'All') l = l.filter((a) => a.source === source.value)
  if (tags.value.size) l = l.filter((a) => a.tags.some((t) => tags.value.has(t)))
  if (query.value && !useRemote) {
    const q = query.value.toLowerCase()
    l = l.filter((a) => a.name.toLowerCase().includes(q) || a.desc.toLowerCase().includes(q))
  }
  if (useRemote && sort.value === 'popular') return l
  return [...l].sort((a, b) => (sort.value === 'popular' ? b.downloads - a.downloads : sort.value === 'updated' ? a.updated - b.updated : a.name.localeCompare(b.name)))
})

function toggleTag(t: string) {
  const s = new Set(tags.value)
  if (s.has(t)) s.delete(t)
  else s.add(t)
  tags.value = s
}

async function versionId(a: Addon, number: string) {
  if (!number || !a.api) return undefined
  const v = (await versionsOf(a, props.kind)).find((x) => x.number === number)
  return v?.id
}

async function actLive(a: Addon, what: 'install' | 'update', version: string, quiet: boolean) {
  if (busy.value[a.id]) return
  busy.value = { ...busy.value, [a.id]: what }
  try {
    const row = liveInstalled.links[a.id]
    const id = what === 'install' || version !== a.latest ? await versionId(a, version) : undefined
    let name = version
    if (row) {
      const r = await contentApi.update(current().id, row.id, { versionId: id ?? null })
      name = r.versionName ?? version
    } else {
      if (!a.api || !a.ref) throw new ApiError(422, 'unsupported', `${a.name} comes from ${a.source}, which the panel can't install from yet.`)
      const r = await contentApi.install(current().id, { kind: ck.value, source: a.api, projectId: a.ref, versionId: id })
      name = r.item.versionName ?? version
      if (r.dependencies.length && !quiet) toast({ title: `Also installed ${r.dependencies.map((d) => d.name).join(', ')}`, body: `${a.name} needs ${r.dependencies.length === 1 ? 'it' : 'them'} to run.` })
      if (r.missing.length && !quiet) toast({ title: `${a.name} needs ${r.missing.length} more`, body: 'Some of what it needs could not be found for this server. Check its page for what to add.', tone: 'info' }, 6000)
    }
    await refresh()
    if (!quiet) toast({ title: `${what === 'install' ? 'Installed' : 'Updated'} ${a.name} ${name}`.trim(), body: 'It loads on the next restart.', action: { label: 'Restart now', run: () => power('restart') } })
    return true
  } catch (e) {
    if (!quiet) fail(e, `Could not ${what} ${a.name}`)
    return false
  } finally {
    busy.value = { ...busy.value, [a.id]: undefined }
  }
}

function act(a: Addon, what: 'install' | 'update', version = a.latest, quiet = false) {
  if (apiLive) return actLive(a, what, version, quiet)
  busy.value = { ...busy.value, [a.id]: what }
  return new Promise<void>((done) =>
    setTimeout(() => {
      a.installed = version
      busy.value = { ...busy.value, [a.id]: undefined }
      if (!quiet) toast({ title: `${what === 'install' ? 'Installed' : 'Updated'} ${a.name} ${version}`, body: 'It loads on the next restart.', action: { label: 'Restart now', run: () => power('restart') } })
      done()
    }, 1300 + Math.random() * 700),
  )
}

async function updateAll() {
  const list = [...outdated.value]
  if (apiLive) {
    let ok = 0
    for (const a of list) if (await actLive(a, 'update', a.latest, true)) ok++
    if (ok === list.length) toast({ title: `Updated ${ok} ${noun.value}${ok === 1 ? '' : 's'}`, body: 'They load on the next restart.', action: { label: 'Restart now', run: () => power('restart') } })
    else toast({ title: `Updated ${ok} of ${list.length} ${noun.value}s`, body: 'The rest could not be updated. Try them one by one to see why.', tone: 'bad' }, 5200)
    return
  }
  await Promise.all(list.map((a) => act(a, 'update', a.latest, true)))
  toast({ title: `Updated ${list.length} ${noun.value}s`, body: 'A backup was taken first. They load on the next restart.', action: { label: 'Restart now', run: () => power('restart') } })
}

const forcing = ref<{ a: Addon; why: string } | null>(null)
const removingLive = ref(false)
async function removeLive(a: Addon, force = false) {
  const row = liveInstalled.links[a.id]
  if (!row || removingLive.value) return
  removingLive.value = true
  try {
    await contentApi.remove(current().id, row.id, force)
    forcing.value = null
    if (open.value === a) open.value = null
    await refresh()
    toast({ title: `Removed ${a.name}`, body: 'Its config folder is kept.', tone: 'info' })
  } catch (e) {
    if (needsOthers(e) && !force) forcing.value = { a, why: message(e) }
    else fail(e, `Could not remove ${a.name}`)
  } finally {
    removingLive.value = false
  }
}

const checking = ref(false)
async function checkUpdates() {
  if (checking.value) return
  checking.value = true
  try {
    const r = await contentApi.updates(current().id)
    for (const x of r.items) liveInstalled.names[x.id] = x.latestName
    await refresh()
    const n = r.items.filter((x) => x.kind === ck.value).length
    toast({ title: n ? `${n} ${noun.value}${n === 1 ? ' has' : 's have'} an update` : `Every ${noun.value} is up to date`, body: `Checked ${r.checked} installs.` })
  } catch (e) {
    fail(e, 'Could not check for updates')
  } finally {
    checking.value = false
  }
}

async function setEnabledLive(a: Addon, on: boolean) {
  const row = liveInstalled.links[a.id]
  if (!row) return
  try {
    await contentApi.update(current().id, row.id, { enabled: on })
    await refresh()
    toast({ title: `${a.name} turned ${on ? 'on' : 'off'}`, body: 'It changes on the next restart.' })
  } catch (e) {
    fail(e, `Could not turn ${a.name} ${on ? 'on' : 'off'}`)
  }
}

function remove(a: Addon) {
  if (apiLive) return removeLive(a)
  const was = a.installed
  a.installed = undefined
  if (open.value === a) open.value = null
  toast({ title: `Removed ${a.name}`, body: 'Its config folder is kept.', tone: 'info', action: { label: 'Undo', run: () => (a.installed = was) } })
}

function setEnabled(a: Addon, on: boolean) {
  if (apiLive) return setEnabledLive(a, on)
  const s = new Set(disabled.value)
  if (on) s.delete(a.id)
  else s.add(a.id)
  disabled.value = s
}
</script>

<template>
  <div class="grid grid-cols-1 gap-4 lg:grid-cols-[232px_minmax(0,1fr)]">
    <aside class="sheet h-max p-1.5 lg:sticky lg:top-[76px]">
      <div class="inset p-1.5">
        <button
          v-for="t in [
            { id: 'browse', label: 'Browse', icon: 'search', n: list.length },
            { id: 'installed', label: 'Installed', icon: 'check', n: installed.length },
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
      <div class="px-3 pb-1 pt-4 text-[12px] text-ink-3">Categories</div>
      <div class="px-1.5 pb-1.5">
        <div v-for="[t, n] in allTags.slice(0, 9)" :key="t" class="flex h-8 items-center rounded-[var(--r-ctl)] px-1.5">
          <Check :model-value="tags.has(t)" class="min-w-0 flex-1" @update:model-value="toggleTag(t)">{{ t }}</Check>
          <span class="num ml-auto text-[12px] text-ink-3">{{ n }}</span>
        </div>
      </div>
      <div class="mx-1.5 mb-1 mt-1 flex items-center gap-2 border-t border-line px-1.5 pt-3 text-[11.5px] leading-[16px] text-ink-3">
        <span class="size-1.5 shrink-0 rounded-full" :class="status[kind] === 'live' ? 'bg-good' : status[kind] === 'offline' ? 'bg-warn' : 'animate-pulse bg-accent'" />
        {{ status[kind] === 'live' ? (kind === 'plugins' ? 'Live from Modrinth and Hangar' : 'Live from Modrinth') : status[kind] === 'offline' ? 'Offline, showing a saved list' : 'Connecting to Modrinth' }}
      </div>
    </aside>

    <div class="min-w-0">
      <div v-if="locked" class="sheet mb-4 flex items-center gap-3 px-4 py-3 text-[13px]">
        <span class="flex -space-x-1.5"><template v-if="kind === 'mods'"><LoaderIcon name="fabric" :size="26" /><LoaderIcon name="neoforge" :size="26" /></template><LoaderIcon v-else name="paper" :size="26" /></span>
        <span class="text-ink-2">{{ kind === 'mods' ? 'Mods need Fabric or NeoForge.' : 'Plugins need Paper, Purpur or a proxy.' }} This server runs {{ apiLive ? software : 'Paper' }}, so you can browse but not install yet.</span>
        <button class="ml-auto whitespace-nowrap font-medium text-accent hover:underline" @click="go('Content', 'Versions')">Switch software</button>
      </div>

      <Panel flush>
        <template #head>
          <label class="field field-wrap h-9 min-w-[240px] flex-1 text-ink-3">
            <Ico name="search" class="text-[15px]" />
            <input v-model="query" :placeholder="kind === 'plugins' ? 'Search every plugin on Modrinth and Hangar' : 'Search Fabric mods on Modrinth'" class="text-[13px] text-ink placeholder:text-ink-3" />
            <span v-if="searching" class="size-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            <button v-else-if="query" class="shrink-0 text-ink-3 hover:text-ink" @click="query = ''"><Ico name="close" class="text-[14px]" /></button>
          </label>
        </template>
        <template #actions>
          <Seg v-if="sources.length" v-model="source" :options="sources.map((s) => ({ id: s, label: s }))" />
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

        <div v-if="tab === 'updates' && (outdated.length || apiLive)" class="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 text-[13px]">
          <span class="min-w-0 flex-1 text-ink-2">{{ outdated.length ? `${outdated.length} ${noun}${outdated.length === 1 ? ' has' : 's have'} a newer version.${apiLive ? '' : ' A backup is taken before updating.'}` : `Updates are checked when you open this page.` }}</span>
          <button v-if="apiLive" class="btn btn-quiet h-8" :disabled="checking" @click="checkUpdates"><Ico name="update" class="text-[14px]" :class="checking && 'animate-spin'" />{{ checking ? 'Checking…' : 'Check for updates' }}</button>
          <button v-if="outdated.length" class="btn btn-primary h-8" @click="updateAll"><Ico name="restart" class="text-[14px]" />Update all</button>
        </div>

        <Loaded :id="`srv-content-${kind}`">
          <template #skeleton>
            <div class="divide-y divide-line">
              <div v-for="i in loading && tab === 'browse' ? 7 : shown.length" :key="i" class="flex items-center gap-4 px-4 py-3.5">
                <Bone class="size-12 shrink-0" />
                <div class="min-w-0 flex-1">
                  <Line class="text-[14px]" :style="{ width: `${18 + ((i * 37) % 22)}%` }" />
                  <Line class="mt-0.5 text-[13px]" :style="{ width: `${44 + ((i * 53) % 30)}%` }" />
                  <Line class="mt-1 w-[28%] text-[12px]" />
                </div>
                <Bone class="h-8 w-[84px] shrink-0" />
              </div>
            </div>
          </template>
        <div v-if="loading && tab === 'browse'" class="divide-y divide-line">
          <div v-for="i in 7" :key="i" class="flex items-center gap-4 px-4 py-3.5" :style="{ opacity: 1 - i * 0.11 }">
            <span class="skel size-12 rounded-[calc(var(--r-inner)+2px)]" />
            <div class="flex-1 space-y-2">
              <span class="skel block h-3 rounded-full" :style="{ width: `${18 + ((i * 37) % 22)}%` }" />
              <span class="skel block h-2.5 rounded-full" :style="{ width: `${44 + ((i * 53) % 30)}%` }" />
              <span class="skel block h-2 w-[28%] rounded-full" />
            </div>
            <span class="skel h-8 w-[84px] rounded-[var(--r-ctl)]" />
          </div>
        </div>
        <Transition v-else name="swap" mode="out-in">
        <TransitionGroup :key="tab" name="row" tag="div" class="relative divide-y divide-line">
          <div v-for="a in shown" :key="a.id" class="flex cursor-pointer items-center gap-4 px-4 py-3.5 transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" @click="open = a">
            <AddonIcon :src="a.icon" :seed="a.id" :size="48" :class="isOff(a) && 'opacity-40'" />
            <div class="min-w-0 flex-1">
              <div class="flex items-baseline gap-2">
                <span class="text-[14px] font-semibold tracking-[-0.01em]">{{ a.name }}</span>
                <span class="truncate text-[12px] text-ink-3">by {{ a.author }}</span>
              </div>
              <p class="mt-0.5 truncate text-[13px] text-ink-2">{{ a.desc }}</p>
              <div class="num mt-1 flex flex-wrap items-center gap-x-3 text-[12px] text-ink-3">
                <template v-if="!a.id.startsWith('installed-')">
                  <span class="flex items-center gap-1"><Ico name="download" class="text-[12px]" />{{ compact(a.downloads) }}</span>
                  <span>Updated {{ days(a.updated) }}</span>
                </template>
                <span>{{ a.tags.join(' · ') }}</span>
                <span>{{ a.source }}</span>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-2" @click.stop>
              <template v-if="busy[a.id]">
                <span class="flex h-8 items-center gap-2 px-2 text-[12.5px] text-ink-2">
                  <span class="size-3.5 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
                  {{ busy[a.id] === 'install' ? 'Installing' : 'Updating' }}
                </span>
              </template>
              <template v-else-if="a.installed">
                <template v-if="tab === 'installed'">
                  <span class="num text-[12px] text-ink-3">{{ a.installed }}</span>
                  <Toggle :model-value="!isOff(a)" @update:model-value="(v: boolean) => setEnabled(a, v)" />
                  <button class="icon-btn" title="Remove" @click="remove(a)"><Ico name="trash" class="text-[15px]" /></button>
                </template>
                <button v-else-if="a.installed !== a.latest" class="btn btn-quiet h-8" @click="act(a, 'update')">
                  <span class="num">{{ a.installed }} <span class="text-ink-3">→</span> {{ a.latest }}</span>
                </button>
                <span v-else class="flex h-8 items-center gap-1.5 px-2 text-[12.5px] font-medium text-good"><Ico name="check" class="text-[14px]" />Installed</span>
              </template>
              <button v-else class="btn btn-quiet h-8" :disabled="locked" @click="act(a, 'install')"><Ico name="plus" class="text-[14px]" />Install</button>
            </div>
          </div>
        </TransitionGroup>
        </Transition>
        <Empty
          v-if="liveError && tab !== 'browse' && !shown.length"
          title="Could not load what is installed"
          :body="liveError"
        >
          <button class="btn btn-quiet" @click="refresh"><Ico name="update" class="text-[15px]" />Try again</button>
        </Empty>
        <Empty
          v-else-if="!shown.length"
          :title="tab === 'updates' ? `Every ${noun} is up to date` : tab === 'installed' ? `No ${noun}s yet` : `No ${noun}s match`"
          :body="tab === 'updates' ? 'We check every hour and tell you here when something new is out.' : tab === 'installed' ? `Find one in Browse and install it in a click.` : 'Try another word, or clear the categories.'"
        >
          <button v-if="tab !== 'browse'" class="btn btn-quiet" @click="tab = 'browse'"><Ico name="search" class="text-[15px]" />Browse {{ noun }}s</button>
          <button v-else-if="tags.size || query" class="btn btn-quiet" @click="((tags = new Set()), (query = ''))">Clear filters</button>
        </Empty>
        </Loaded>
      </Panel>
    </div>

    <AddonDrawer
      v-if="open"
      :addon="open"
      :kind="kind"
      :busy="busy[open.id]"
      :locked="locked"
      @close="open = null"
      @install="(v: string) => act(open!, open!.installed ? 'update' : 'install', v)"
      @remove="remove(open!)"
    />

    <Modal v-if="forcing" :title="`Remove ${forcing.a.name} anyway?`" :body="forcing.why.replace(/ Remove those first, or send force to remove it anyway\.$/, ' They may stop working without it.')" @close="forcing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="forcing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" :disabled="removingLive" @click="removeLive(forcing.a, true)"><Ico name="trash" class="text-[14px]" />{{ removingLive ? 'Removing…' : 'Remove anyway' }}</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.row-move,
.row-enter-active,
.row-leave-active {
  transition:
    opacity 0.2s,
    transform 0.3s var(--ease-out-soft);
}
.row-enter-from,
.row-leave-to {
  opacity: 0;
  transform: translateY(4px);
}
.row-leave-active {
  position: absolute;
  inset-inline: 0;
}
.swap-enter-active,
.swap-leave-active {
  transition:
    opacity 0.14s,
    transform 0.22s var(--ease-out-soft);
}
.swap-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.swap-leave-to {
  opacity: 0;
}
</style>
