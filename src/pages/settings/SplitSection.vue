<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Losses from '../../components/cross/Losses.vue'
import Menu from '../../components/ui/Menu.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import GamePicker from '../../components/cross/GamePicker.vue'
import { current, currentId } from '../../lib/app/data'
import { gameLabel, gameOf } from '../../lib/app/games'
import { toast } from '../../lib/toast'
import { can, detail, errorText, fail, fieldOf, isOwner, loadDetail, settingsFor, templates, type SplitLimits } from '../../lib/api/settings'
import { onBack } from '../../lib/api/health'
import type { TemplateChoice } from '../../lib/api/contract'
import { loadServers } from '../../lib/api/sync'

const settingsApi = settingsFor(currentId.value)

type Child = { id: string; name: string; game: string; loader: string; memory: number; cpu: number; disk: number; databases: number; backups: number }

const srv = computed(() => current())
const liveKids = ref<Child[]>([])
const limits = ref<SplitLimits | null>(null)
const parentOf = ref<string | null>(null)
const liveErr = ref('')
const fieldErr = ref('')
const kids = computed(() => liveKids.value)
const gib = (mib: number) => Math.round((mib / 1024) * 10) / 10
const toChild = (id: string, name: string, game: string, loader: string, l: { memoryMiB: number; cpuPct: number; diskMiB: number; databases?: number; backups?: number }): Child => ({
  id,
  name,
  game,
  loader,
  memory: gib(l.memoryMiB),
  cpu: l.cpuPct,
  disk: gib(l.diskMiB),
  databases: l.databases ?? 0,
  backups: l.backups ?? 0,
})

async function loadLive() {
  try {
    const d = await loadDetail(true)
    if (!d) {
      liveErr.value = detail.error
      return
    }
    liveErr.value = ''
    limits.value = { memoryMiB: d.limits.memoryMiB, diskMiB: d.limits.diskMiB, cpuPct: d.limits.cpuPct, databases: d.limits.databases, backups: d.limits.backups, ports: d.limits.ports }
    parentOf.value = d.parent
    const found = await Promise.all(d.children.map((x) => settingsApi.detail(x.id).catch(() => null)))
    liveKids.value = found.filter((x) => !!x).map((x) => toChild(x.id, x.name, x.game, x.software, x.limits))
  } catch (e) {
    liveErr.value = errorText(e)
  }
}
onMounted(loadLive)

const plan = computed(() => {
  const l = limits.value
  return l ? { memory: gib(l.memoryMiB), cpu: l.cpuPct, disk: gib(l.diskMiB), databases: l.databases, backups: l.backups } : { memory: 0, cpu: 0, disk: 0, databases: 0, backups: 0 }
})

const SAME = 'same'
const list = ref<TemplateChoice[]>([])
const listErr = ref('')
const loadList = () =>
  templates().then(
    (t) => ((list.value = t), (listErr.value = '')),
    (e) => (listErr.value = errorText(e)),
  )
onMounted(loadList)
onBack(() => (loadLive(), loadList()))
const only = computed(() => [...new Set([srv.value.game, ...list.value.map((t) => t.game)])])
const game = ref<string | null>(srv.value.game)
const tpl = ref(SAME)
const forGame = computed(() => list.value.filter((t) => t.game === game.value))
watch(game, (g) => (tpl.value = g === srv.value.game ? SAME : (forGame.value[0]?.id ?? '')))
const loader = computed(() => (tpl.value === SAME ? srv.value.loader : (forGame.value.find((t) => t.id === tpl.value)?.software ?? '')))
const swOptions = computed(() => [...(game.value === srv.value.game ? [{ value: SAME, label: 'Same as this server', hint: srv.value.version }] : []), ...forGame.value.map((t) => ({ value: t.id, label: t.name, hint: t.description.slice(0, 90) || undefined }))])

const name = ref('')
const r = reactive({ memory: 2, cpu: 100, disk: 10, databases: 1, backups: 2 })

type Key = keyof typeof r
const mins = computed(() => ({ memory: 0.5, cpu: 50, disk: 1 }))
const rows = computed(() => [
  { k: 'memory' as Key, label: 'Memory', unit: 'GiB', step: 0.5, min: mins.value.memory, max: plan.value.memory - mins.value.memory },
  ...(!plan.value.cpu ? [] : [{ k: 'cpu' as Key, label: 'CPU', unit: '%', step: 25, min: mins.value.cpu, max: plan.value.cpu - mins.value.cpu }]),
  { k: 'disk' as Key, label: 'Disk', unit: 'GiB', step: 1, min: mins.value.disk, max: plan.value.disk - mins.value.disk },
  { k: 'databases' as Key, label: 'Databases', unit: '', step: 1, min: 0, max: plan.value.databases },
  { k: 'backups' as Key, label: 'Backups', unit: '', step: 1, min: 0, max: plan.value.backups },
])
const canSplit = computed(() => !!limits.value && !parentOf.value && rows.value.filter((x) => x.k === 'memory' || x.k === 'cpu' || x.k === 'disk').every((x) => x.max >= x.min))

function clampAll() {
  for (const x of rows.value) r[x.k] = Math.max(x.min, Math.min(Math.max(x.min, x.max), Number(r[x.k]) || 0))
}
watch(rows, clampAll, { immediate: true })

const pct = (v: number, a: number, b: number) => `${b > a ? ((v - a) / (b - a)) * 100 : 0}%`
const fmt = (k: Key, v: number) => (k === 'memory' || k === 'disk' ? `${+v.toFixed(1)} GiB` : k === 'cpu' ? `${v}%` : String(v))
const nameOk = computed(() => name.value.trim().length >= 2)
const asking = ref(false)
const creating = ref(false)
const merging = ref<Child | null>(null)
const mergeBusy = ref(false)
const agreed = ref(false)
const looked = ref(false)
watch(merging, () => (agreed.value = looked.value = false))

async function createLive() {
  creating.value = true
  fieldErr.value = ''
  try {
    const res = await settingsApi.split({
      name: name.value.trim(),
      memoryMiB: Math.round(r.memory * 1024),
      diskMiB: Math.round(r.disk * 1024),
      cpuPct: plan.value.cpu ? r.cpu : 0,
      databases: r.databases,
      backups: r.backups,
      ...(tpl.value === SAME ? {} : { template: tpl.value }),
    })
    limits.value = res.parent
    liveKids.value = [...liveKids.value, toChild(res.child.id, res.child.name, res.child.game, res.child.software, res.child.limits)]
    asking.value = false
    toast({ title: `${res.child.name} is installing`, body: `Split from ${srv.value.name}. It shows up in your server list.` })
    name.value = ''
    loadServers().catch(() => {})
  } catch (e) {
    const f = fieldOf(e)
    if (f) fieldErr.value = errorText(e)
    else fail(e, 'Could not split the server')
    asking.value = false
  } finally {
    creating.value = false
    clampAll()
  }
}

function create() {
  if (creating.value) return
  createLive()
}

async function merge() {
  const k = merging.value
  if (!k || mergeBusy.value) return
  mergeBusy.value = true
  try {
    const res = await settingsApi.merge(k.id, isOwner() && agreed.value)
    limits.value = res.parent
    liveKids.value = liveKids.value.filter((x) => x !== k)
    merging.value = null
    toast({ title: `${k.name} deleted`, body: `${fmt('memory', k.memory)} memory and ${fmt('disk', k.disk)} disk went back to ${srv.value.name}.` })
    loadServers().catch(() => {})
  } catch (e) {
    fail(e, `Could not delete ${k.name}`)
  } finally {
    mergeBusy.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Split this server</h2>
        <span class="text-[12.5px] text-ink-2">Carve part of your plan into a second server, like a lobby or an event world.</span>
      </template>

      <div class="border-b border-line px-4 pb-4 pt-3.5">
        <div class="mb-3 text-[13px] font-medium">1. What it runs</div>
        <div class="@container"><GamePicker v-model="game" :current="srv.game" :only="only" /></div>
        <p v-if="listErr" class="mt-3 flex flex-wrap items-center gap-2 text-[12.5px]" role="alert"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ listErr }} You can still split into the same game.</span><button class="btn btn-quiet h-7 text-[12px]" @click="loadList">Try again</button></p>
        <label v-if="swOptions.length > 1" class="mt-3 block max-w-[320px]">
          <span class="mb-1.5 block text-[12.5px] text-ink-2">Software</span>
          <Select v-model="tpl" :options="swOptions" class="w-full" />
        </label>
      </div>

      <div class="px-4 pb-4 pt-3.5">
        <div class="mb-3 text-[13px] font-medium">2. Name and resources</div>
        <label class="block max-w-[320px]">
          <span class="mb-1.5 block text-[12.5px] text-ink-2">Name</span>
          <input v-model="name" class="field w-full" placeholder="Lobby" maxlength="40" />
        </label>
        <div v-if="canSplit" class="mt-4 space-y-3.5">
          <div v-for="x in rows" :key="x.k" class="grid grid-cols-[84px_minmax(0,1fr)_92px] items-center gap-3 @[640px]:grid-cols-[110px_minmax(0,1fr)_110px]">
            <span class="text-[13px] text-ink-2">{{ x.label }}</span>
            <input v-model.number="r[x.k]" type="range" :min="x.min" :max="Math.max(x.min, x.max)" :step="x.step" :disabled="x.max <= x.min" class="range min-w-0" :style="{ '--p': pct(r[x.k], x.min, x.max) }" />
            <label class="field field-wrap !gap-1 !pr-2">
              <input v-model.number="r[x.k]" type="number" :min="x.min" :max="x.max" :step="x.step" class="num w-0 font-mono text-[12.5px]" @blur="clampAll" />
              <span class="text-[12px] text-ink-2">{{ x.unit }}</span>
            </label>
          </div>
        </div>
        <p v-else-if="liveErr" class="mt-4 flex items-center gap-2 text-[13px] text-ink-2"><Ico name="warning" class="text-[14px] text-bad" />{{ liveErr }} <button class="font-medium text-ink underline underline-offset-2" @click="loadLive">Try again</button></p>
        <p v-else-if="!limits" class="mt-4 text-[13px] text-ink-2">Loading this server's plan…</p>
        <p v-else-if="parentOf" class="mt-4 flex items-center gap-2 text-[13px] text-ink-2">
          <Ico name="warning" class="text-[14px] text-warn" />This server was split from another one, so it can't be split again. Split the main server instead.
        </p>
        <p v-else class="mt-4 flex items-center gap-2 text-[13px] text-ink-2">
          <Ico name="warning" class="text-[14px] text-warn" />There is not enough left on this plan to split. Delete a split server or upgrade.
        </p>
        <p v-if="fieldErr" class="mt-3 flex items-center gap-2 text-[12.5px] text-bad"><Ico name="warning" class="text-[14px]" />{{ fieldErr }}</p>
      </div>

      <div v-if="canSplit" class="grid grid-cols-1 border-t border-line @[640px]:grid-cols-2 @[640px]:divide-x divide-line">
        <div v-for="side in ['this', 'new'] as const" :key="side" class="px-4 py-3.5" :class="side === 'new' && 'border-t border-line @[640px]:border-t-0'">
          <div class="mb-3 flex items-center gap-2.5">
            <ServerIcon :game="side === 'this' ? srv.game : game ?? srv.game" :loader="side === 'this' ? srv.loader : loader" :size="22" />
            <span class="min-w-0 flex-1 truncate text-[13px] font-medium">{{ side === 'this' ? srv.name : name.trim() || 'New server' }}</span>
            <span class="text-[12px] text-ink-2">{{ side === 'this' ? 'This server' : 'New server' }}</span>
          </div>
          <div class="space-y-2">
            <div v-for="x in rows" :key="x.k" class="grid grid-cols-[76px_minmax(0,1fr)_64px] items-center gap-3 text-[12.5px]">
              <span class="text-ink-2">{{ x.label }}</span>
              <span class="h-1.5 overflow-hidden rounded-full well-fill">
                <span class="block h-full rounded-full transition-[width] duration-300" :class="side === 'this' ? 'bg-ink-2' : 'bg-accent'" :style="{ width: `${(plan[x.k] ? (side === 'this' ? plan[x.k] - r[x.k] : r[x.k]) / plan[x.k] : 0) * 100}%` }" />
              </span>
              <span class="num text-right font-mono text-[12px]">{{ fmt(x.k, side === 'this' ? plan[x.k] - r[x.k] : r[x.k]) }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
        <span class="min-w-0 flex-1 text-[12.5px] text-ink-2">Same node and owner. It gets its own port and starts empty.</span>
        <button class="btn btn-primary" :disabled="!canSplit || !nameOk || !game || !tpl || creating || !can('settings.split')" @click="asking = true">
          <Ico name="plus" class="text-[14px]" />{{ creating ? 'Creating…' : 'Create server' }}
        </button>
      </div>
    </Panel>

    <Panel v-if="kids.length" flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Split from this server</h2>
        <span class="num text-[12.5px] text-ink-2">{{ kids.length }}</span>
      </template>
      <div class="divide-y divide-line">
        <div v-for="k in kids" :key="k.id" class="flex items-center gap-3 px-4 py-3">
          <ServerIcon :game="k.game" :loader="k.loader" :size="28" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-[13px] font-medium">{{ k.name }}</span>
            <span class="num block truncate text-[12.5px] text-ink-2">{{ gameOf(k.game) ? gameLabel(gameOf(k.game)!) : k.game }} · {{ fmt('memory', k.memory) }}{{ k.cpu ? ` · ${k.cpu}% CPU` : '' }} · {{ fmt('disk', k.disk) }}</span>
          </span>
          <Menu v-if="can('settings.split')" :items="[{ label: 'Delete and take back', icon: 'trash', danger: true, run: () => (merging = k) }]" :width="220" />
        </div>
      </div>
    </Panel>

    <Modal v-if="asking" :title="`Create ${name.trim()}?`" :body="`${srv.name} gives up ${fmt('memory', r.memory)} memory${plan.cpu ? `, ${r.cpu}% CPU` : ''} and ${fmt('disk', r.disk)} disk. Its own limits go down by that much.`" @close="asking = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="asking = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="creating" @click="create">{{ creating ? 'Creating…' : 'Create server' }}</button>
      </template>
    </Modal>

    <Modal v-if="merging" :title="`Delete ${merging.name}?`" :body="`Its files, databases, backups and DNS records are removed, and its resources go back to ${srv.name}. This cannot be undone.`" @close="!mergeBusy && (merging = null)">
      <Losses v-if="isOwner()" v-model="agreed" :load="async () => [await settingsApi.losses(merging!.id)]" @ready="looked = true" />
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="mergeBusy" @click="merging = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" :disabled="mergeBusy || (isOwner() && !(looked && agreed))" @click="merge"><Ico name="trash" class="text-[14px]" />{{ mergeBusy ? 'Deleting…' : 'Delete server' }}</button>
      </template>
    </Modal>
  </div>
</template>
