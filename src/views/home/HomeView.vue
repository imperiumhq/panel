<script setup lang="ts">
import { canCreate } from '../../lib/app/policy'
import { computed, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Spark from '../../components/Spark.vue'
import Empty from '../../components/ui/Empty.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import Menu from '../../components/ui/Menu.vue'
import Seg from '../../components/ui/Seg.vue'
import AppShell from '../../shell/AppShell.vue'
import Meter from '../../shell/ui/Meter.vue'
import NoteIcon from '../../shell/ui/NoteIcon.vue'
import { powerDot, powerMenu, powerText } from './power'
import { ago, cpuNow, folders, me, notes, playerTrail, ramPct, servers, type AppServer } from '../../lib/app/data'
import { setPower } from '../../lib/api/sync'
import { go, openServer } from '../../lib/app/route'
import { folder, palette, view } from '../../lib/app/ui'
import Modal from '../../shell/ui/Dialog.vue'
import Field from '../../shell/ui/Field.vue'
import Select from '../../components/ui/Select.vue'
import type { MenuItem } from '../../components/ui/Menu.vue'
import { placeServer, savedFolders, unsorted } from '../../lib/api/sync'
import { demo } from '../../lib/api/demo'
import FoldersDialog from './FoldersDialog.vue'
import Invites from './Invites.vue'

const editing = ref(false)

const placing = ref<AppServer | null>(null)
const placeFolder = ref('')
const newFolder = ref('')
const placeTags = ref('')
const NEW = '__new__'

function startPlace(s: AppServer) {
  placing.value = s
  placeFolder.value = s.folder
  newFolder.value = ''
  placeTags.value = s.tags.join(', ')
}

function savePlace() {
  const s = placing.value
  if (!s) return
  const f = placeFolder.value === NEW ? newFolder.value.trim() : placeFolder.value
  if (!f) return
  placing.value = null
  placeServer(s, { folder: f, tags: [...new Set(placeTags.value.split(',').map((t) => t.trim()).filter(Boolean))] })
}

const folderChoices = computed(() => [...[...new Set([...folders, ...savedFolders.value, unsorted])].map((f) => ({ value: f, label: f === unsorted ? 'No folder' : f })), { value: NEW, label: 'New folder', icon: 'plus' as const }])

function menuFor(s: AppServer): MenuItem[] {
  const base = powerMenu(s)
  return [
    { label: s.pinned ? 'Unpin' : 'Pin to the top', icon: 'pin', run: () => placeServer(s, { pinned: !s.pinned }) },
    { label: 'Folder and tags', icon: 'files', run: () => startPlace(s) },
    { sep: true, label: '' },
    ...base,
  ]
}

const q = ref('')
watch(view, (v) => localStorage.setItem('iq:view', v))

const list = computed(() => servers)
const shown = computed(() => {
  const t = q.value.trim().toLowerCase()
  return list.value.filter((s) => (folder.value === 'all' || s.folder === folder.value) && (!t || `${s.name} ${s.address} ${s.version} ${s.tags.join(' ')} ${s.node}`.toLowerCase().includes(t)))
})
const groups = computed(() => {
  const names = folder.value === 'all' ? [...folders] : [folder.value]
  return names.map((n) => ({ name: n, items: shown.value.filter((s) => s.folder === n).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned)) })).filter((g) => g.items.length)
})
const live = computed(() => list.value.filter((s) => s.power !== 'offline' && s.power !== 'unknown'))
const running = computed(() => list.value.filter((s) => s.power === 'running').length)
const players = computed(() => list.value.reduce((a, s) => a + (s.players ?? 0), 0))
const ramUsed = computed(() => list.value.reduce((a, s) => a + s.ram, 0))
const ramTotal = computed(() => list.value.reduce((a, s) => a + s.ramMax, 0))
const cpuAvg = computed(() => (live.value.length ? Math.round(live.value.reduce((a, s) => a + cpuNow(s) / s.cpuMax, 0) / live.value.length * 100) : 0))
const attention = computed(() => notes.filter((n) => !n.read && (n.kind === 'crash' || n.kind === 'invite')).slice(0, 2))
const hour = new Date().getHours()
const greet = hour < 5 ? 'Up late' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

const cpuPct = (s: AppServer) => Math.round((cpuNow(s) / s.cpuMax) * 100)
const folderOpts = computed(() => [{ id: 'all', label: 'All', count: list.value.length }, ...folders.map((f) => ({ id: f as string, label: f, count: list.value.filter((s) => s.folder === f).length }))])
</script>

<template>
  <AppShell :crumbs="['Home']">
    <section class="flex flex-wrap items-end gap-x-6 gap-y-4 pb-6 pt-7 sm:pt-9">
      <div class="min-w-0">
        <h1 class="text-[26px] font-semibold leading-none tracking-[-0.03em]">{{ greet }}, {{ me.name }}</h1>
        <p class="mt-2.5 text-[13.5px] text-ink-2">{{ list.length ? 'Here is how your servers are doing right now.' : 'Your servers will show up here.' }}</p>
      </div>
      <div class="ml-auto flex items-center gap-2">
        
        <button v-if="canCreate" class="btn btn-primary" @click="go('new')"><Ico name="plus" class="text-[15px]" />New server</button>
      </div>
    </section>

    <Invites v-if="!demo.on" />

    <div v-if="!list.length" class="sheet">
      <Empty title="No servers yet" :body="canCreate ? 'Create your first one in about a minute.' : 'Someone who runs this panel makes servers here. Yours show up once they do.'">
        <button v-if="canCreate" class="btn btn-primary" @click="go('new')"><Ico name="plus" class="text-[15px]" />Create a server</button>
      </Empty>
      <p class="border-t border-line px-6 py-4 text-center text-[12.5px] text-ink-3">Waiting on an invite? Servers shared with you show up here too.</p>
    </div>

    <template v-else>
      <section class="frame mb-4 p-1">
        <header class="flex items-center gap-2 px-3 pb-2 pt-1.5 text-[12.5px]">
          <span class="relative flex size-2"><span class="absolute inset-0 animate-ping rounded-full bg-good opacity-50" /><span class="relative size-2 rounded-full bg-good" /></span>
          <span class="font-medium">Live</span>
          <span class="text-ink-3">updates every few seconds</span>
        </header>
        <div class="raised grid grid-cols-2 lg:grid-cols-4">
          <div class="relative border-b border-r border-line px-4 pb-3 pt-3.5 lg:border-b-0">
            <div class="text-[12.5px] text-ink-3">Players online</div>
            <div class="num mt-1 text-[24px] font-semibold tracking-[-0.03em]">{{ players }}</div>
            <div class="relative mt-1 h-6"><Spark :values="playerTrail" :max="Math.max(...playerTrail) * 1.3" :h="24" /></div>
          </div>
          <div class="border-b border-line px-4 pb-3 pt-3.5 lg:border-b-0 lg:border-r">
            <div class="text-[12.5px] text-ink-3">Servers running</div>
            <div class="num mt-1 text-[24px] font-semibold tracking-[-0.03em]">{{ running }}<span class="text-[14px] font-medium text-ink-3"> of {{ list.length }}</span></div>
            <div class="mt-3 flex gap-1">
              <i v-for="s in list" :key="s.id" class="h-1.5 flex-1 rounded-full transition-colors" :class="powerDot[s.power]" :title="`${s.name}: ${powerText[s.power]}`" />
            </div>
          </div>
          <div class="border-r border-line px-4 pb-3.5 pt-3.5">
            <div class="text-[12.5px] text-ink-3">Average CPU</div>
            <div class="num mt-1 text-[24px] font-semibold tracking-[-0.03em]">{{ cpuAvg }}<span class="text-[14px] font-medium text-ink-3">%</span></div>
            <Meter class="mt-3.5" :value="cpuAvg" />
          </div>
          <div class="px-4 pb-3.5 pt-3.5">
            <div class="text-[12.5px] text-ink-3">Memory in use</div>
            <div class="num mt-1 text-[24px] font-semibold tracking-[-0.03em]">{{ ramUsed.toFixed(1) }}<span class="text-[14px] font-medium text-ink-3"> / {{ ramTotal }} GB</span></div>
            <Meter class="mt-3.5" :value="(ramUsed / ramTotal) * 100" />
          </div>
        </div>
        <div v-if="attention.length" class="mt-1 grid gap-px overflow-hidden rounded-[var(--r-inner)]">
          <button v-for="n in attention" :key="n.id" class="flex items-center gap-3 rounded-[calc(var(--r-inner)-2px)] px-3 py-2 text-left text-[12.5px] hover:bg-ground/70" @click="go('notifications')">
            <NoteIcon :kind="n.kind" class="!text-[14px]" />
            <span class="min-w-0 flex-1 truncate"><span class="font-medium">{{ n.title }}</span><span class="text-ink-3 max-sm:hidden"> · {{ n.body }}</span></span>
            <span class="hidden shrink-0 text-ink-3 sm:inline">{{ ago(n.ago) }}</span>
            <Ico name="right" class="shrink-0 text-[14px] text-ink-3" />
          </button>
        </div>
      </section>

      <div class="mb-5 mt-7 flex flex-wrap items-center gap-2">
        <label class="field field-wrap h-8 w-full sm:w-[260px]">
          <Ico name="search" class="text-[14px] text-ink-3" />
          <input v-model="q" placeholder="Search servers" />
          <button v-if="q" class="text-ink-3 hover:text-ink" title="Clear" @click="q = ''"><Ico name="close" class="text-[14px]" /></button>
        </label>
        <div class="scroll-thin -mx-1 max-w-full overflow-x-auto px-1 py-0.5"><Seg v-model="folder" :options="folderOpts" /></div>
        <button class="icon-btn size-8" title="Edit folders" aria-label="Edit folders" @click="editing = true"><Ico name="edit" class="text-[14px]" /></button>
        <div class="ml-auto flex items-center gap-2">
          <button class="btn hidden h-8 px-2 text-[12.5px] text-ink-3 hover:text-ink md:inline-flex" @click="palette = true">Jump to<span class="kbd kbd-combo">⌘K</span></button>
          <div class="flex rounded-[calc(var(--r-ctl)+1px)] p-0.5 well-fill">
            <button v-for="v in (['grid', 'list'] as const)" :key="v" class="grid h-6 w-7 place-items-center rounded-[calc(var(--r-ctl)-1px)] transition-colors" :class="view === v ? 'bg-ground text-ink shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-ink)_9%,transparent),0_1px_2px_color-mix(in_srgb,var(--color-ink)_14%,transparent)]' : 'text-ink-3 hover:text-ink'" :title="v === 'grid' ? 'Grid' : 'List'" @click="view = v">
              <Ico :name="v" class="text-[14px]" />
            </button>
          </div>
        </div>
      </div>

      <div v-if="!shown.length" class="sheet">
        <Empty title="Nothing matches" :body="`No server has “${q}” in its name, address or tags.`"><button class="btn btn-quiet" @click="((q = ''), (folder = 'all'))">Clear search</button></Empty>
      </div>

      <div v-for="g in groups" :key="g.name" class="mb-7">
        <h2 v-if="folder === 'all'" class="mb-2.5 flex items-center gap-2 px-0.5 text-[12.5px] font-medium text-ink-2">
          {{ g.name }}<span class="num text-ink-3">{{ g.items.length }}</span>
        </h2>

        <div v-if="view === 'grid'" class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <article v-for="s in g.items" :key="s.id" class="sheet group cursor-pointer p-1.5 transition-shadow hover:shadow-[0_0_0_1px_var(--color-edge),var(--lift)]" @click="openServer(undefined, s.id)">
            <div class="flex items-start gap-3 px-2.5 pb-3 pt-2.5">
              <ServerIcon :game="s.game" :loader="s.loader" :src="s.icon" :size="34" />
              <div class="min-w-0 flex-1">
                <h3 class="flex min-w-0 items-center gap-1.5 text-[14px] font-semibold tracking-[-0.015em]"><span class="truncate">{{ s.name }}</span><Ico v-if="s.pinned" name="pin" class="shrink-0 text-[12px] text-ink-2" /></h3>
                <p class="truncate text-[12.5px] text-ink-3">{{ s.version }} · {{ s.node }}</p>
              </div>
              <Menu :items="menuFor(s)" @click.stop />
            </div>
            <div class="inset grid gap-3 px-3.5 py-3">
              <div class="flex items-center gap-2 text-[12.5px]">
                <span class="relative flex size-2">
                  <span v-if="s.power === 'starting'" class="absolute inset-0 animate-ping rounded-full bg-warn opacity-60" />
                  <span class="relative size-2 rounded-full" :class="powerDot[s.power]" />
                </span>
                <span class="font-medium">{{ powerText[s.power] }}</span>
                <span v-if="s.power === 'running' && s.players === null" class="ml-auto text-ink-2">Players not known</span>
                <span v-else-if="s.power === 'running' && s.slots" class="num ml-auto text-ink-2"><span class="text-ink">{{ s.players }}</span> / {{ s.slots }} players</span>
              </div>
              <div v-if="s.power === 'offline'" class="flex h-10 items-center justify-between gap-3 border-y border-dashed border-line text-[12.5px] text-ink-3">
                Not running
                <button class="btn btn-quiet h-7 px-2.5 text-[12px]" @click.stop="setPower(s, 'start')"><Ico name="play" class="text-[12px]" />Start</button>
              </div>
              <div v-else-if="s.power === 'unknown'" class="flex h-10 items-center border-y border-dashed border-line text-[12.5px] text-ink-2">The node is not answering</div>
              <div v-else class="relative -mx-1">
                <Spark :values="s.cpu" :max="Math.max(...s.cpu) * 1.6" :h="40" />
              </div>
              <div class="grid grid-cols-2 gap-4 text-[12px]">
                <div>
                  <div class="mb-1.5 flex justify-between text-ink-3"><span>CPU</span><span class="num text-ink-2">{{ s.power === 'offline' || s.power === 'unknown' ? '–' : `${cpuPct(s)}%` }}</span></div>
                  <Meter :value="s.power === 'offline' || s.power === 'unknown' ? 0 : cpuPct(s)" />
                </div>
                <div>
                  <div class="mb-1.5 flex justify-between text-ink-3"><span>Memory</span><span class="num text-ink-2">{{ s.ram.toFixed(1) }} / {{ s.ramMax }} GB</span></div>
                  <Meter :value="ramPct(s)" />
                </div>
              </div>
            </div>
            <div class="flex items-center gap-2 px-2.5 pb-1 pt-2.5 text-[12px] text-ink-3">
              <span class="truncate font-mono">{{ s.address }}</span>
              <span v-if="s.owner" class="ml-auto shrink-0">Shared by {{ s.owner }}</span>
              <span v-else-if="s.tags.length" class="ml-auto shrink-0">{{ s.tags.join(', ') }}</span>
            </div>
          </article>
        </div>

        <div v-else class="sheet overflow-hidden">
          <div class="hidden grid-cols-[minmax(0,1fr)_110px_90px_130px_130px_32px] items-center gap-4 border-b border-line px-4 py-2 text-[12px] text-ink-3 md:grid">
            <span>Server</span><span>Status</span><span>Players</span><span>CPU</span><span>Memory</span><span />
          </div>
          <div
            v-for="s in g.items"
            :key="s.id"
            class="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-line px-4 py-3 last:border-b-0 hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)] md:grid-cols-[minmax(0,1fr)_110px_90px_130px_130px_32px]"
            @click="openServer(undefined, s.id)"
          >
            <div class="flex min-w-0 items-center gap-3">
              <ServerIcon :game="s.game" :loader="s.loader" :src="s.icon" :size="22" />
              <div class="min-w-0">
                <div class="flex min-w-0 items-center gap-1.5 text-[13.5px] font-medium"><span class="truncate">{{ s.name }}</span><Ico v-if="s.pinned" name="pin" class="shrink-0 text-[12px] text-ink-2" /></div>
                <div class="truncate font-mono text-[11.5px] text-ink-3">{{ s.address }}<template v-if="s.owner"> · Shared by {{ s.owner }}</template></div>
              </div>
            </div>
            <div class="flex items-center gap-2 text-[12.5px] max-md:hidden">
              <span class="size-1.5 rounded-full" :class="powerDot[s.power]" />{{ powerText[s.power] }}
            </div>
            <div class="num text-[12.5px] text-ink-2 max-md:hidden">{{ s.power === 'running' && s.players !== null ? (s.slots ? `${s.players} / ${s.slots}` : s.players) : '–' }}</div>
            <div class="relative h-6 max-md:hidden"><Spark v-if="s.power !== 'offline' && s.power !== 'unknown'" :values="s.cpu" :max="Math.max(...s.cpu) * 1.5" :h="24" mode="line" /><span v-else class="block h-px translate-y-3 bg-line" /></div>
            <div class="grid gap-1.5 max-md:hidden">
              <span class="num text-[11.5px] text-ink-3">{{ s.ram.toFixed(1) }} / {{ s.ramMax }} GB</span>
              <Meter :value="ramPct(s)" />
            </div>
            <div class="flex items-center gap-2">
              <span class="size-1.5 rounded-full md:hidden" :class="powerDot[s.power]" />
              <Menu :items="menuFor(s)" @click.stop />
            </div>
          </div>
        </div>
      </div>
    </template>
    <FoldersDialog v-if="editing" @close="editing = false" />
    <Modal v-if="placing" title="Folder and tags" :body="`Only you see where ${placing.name} sits.`" @close="placing = null">
      <form class="grid gap-4" @submit.prevent="savePlace">
        <Field label="Folder"><Select v-model="placeFolder" class="h-9 w-full" :options="folderChoices" /></Field>
        <Field v-if="placeFolder === NEW" label="New folder name"><input v-model="newFolder" class="field h-9" maxlength="48" placeholder="Community" /></Field>
        <Field label="Tags" hint="Separate them with commas."><input v-model="placeTags" class="field h-9" placeholder="Main, Whitelist" /></Field>
      </form>
      <template #foot>
        <button class="btn btn-quiet" @click="placing = null">Cancel</button>
        <button class="btn btn-primary ml-auto" :disabled="placeFolder === NEW && !newFolder.trim()" @click="savePlace">Save</button>
      </template>
    </Modal>
  </AppShell>
</template>
