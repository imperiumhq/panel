<script setup lang="ts">
import Bone from '../components/skel/Bone.vue'
import Line from '../components/skel/Line.vue'
import Loaded from '../components/skel/Loaded.vue'
import { computed, onBeforeUnmount, ref } from 'vue'
import Ico from '../components/Ico.vue'
import Empty from '../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../components/ui/Menu.vue'
import Modal from '../components/ui/Modal.vue'
import Panel from '../components/ui/Panel.vue'
import Seg from '../components/ui/Seg.vue'
import Toggle from '../components/ui/Toggle.vue'
import { ago, backupSettings, backups, size, type Backup } from '../lib/data'
import { power } from '../lib/mock'
import { toast } from '../lib/toast'
import { live } from '../lib/api/client'
import * as lb from '../lib/api/backups'

const GiB = 1024 ** 3
const quota = 50 * GiB
const running = ref<{ pct: number } | null>(null)
const restoring = ref<{ id: number; step: number } | null>(null)
const confirm = ref<Backup | null>(null)
const wipe = ref(false)
const safety = ref(true)
const starting = ref(false)
const bName = ref('')
const bLock = ref(false)
const deleting = ref<Backup | null>(null)
const rotates = computed(() => !bLock.value && backups.filter((b) => !b.locked).length >= backupSettings.keep)
const oldest = computed(() => [...backups].filter((b) => !b.locked).sort((a, b) => b.ago - a.ago)[0])
const hover = ref<number | null>(null)
const filter = ref<'all' | 'B2' | 'Node'>('all')
let timer: ReturnType<typeof setInterval> | undefined

const used = computed(() => backups.reduce((a, b) => a + b.size, 0))
const chrono = computed(() => [...backups].sort((a, b) => b.ago - a.ago))
const maxSize = computed(() => Math.max(1, ...backups.map((b) => b.size)))
const shown = computed(() => backups.filter((b) => filter.value === 'all' || b.where === filter.value))
const nextIn = computed(() => {
  const m = Math.max(0, backupSettings.every * 60 - (backups[0]?.ago ?? 0))
  return `${Math.floor(m / 60)}h ${m % 60}m`
})

const groups = computed(() => {
  const out: { name: string; items: Backup[] }[] = []
  for (const b of shown.value) {
    const d = Math.floor(b.ago / 1440)
    const name = d === 0 ? 'Today' : d === 1 ? 'Yesterday' : `${d} days ago`
    const g = out.find((x) => x.name === name)
    if (g) g.items.push(b)
    else out.push({ name, items: [b] })
  }
  return out
})

if (live) lb.loadBackups()

async function createLive(name: string, lock: boolean) {
  running.value = { pct: 0 }
  timer = setInterval(() => running.value && (running.value.pct = Math.min(92, running.value.pct + (92 - running.value.pct) * 0.08)), 200)
  const b = await lb.createBackup(name, lock)
  clearInterval(timer)
  running.value = null
  return b
}

function create(name = 'Manual backup', kind: Backup['kind'] = 'Manual', then?: () => void, lock = false) {
  if (running.value) return
  if (live) {
    createLive(name, lock || !!then).then((b) => b && (then ? then() : toast({ title: 'Backup finished', body: `${size(b.size)}, stored on the node` })))
    return
  }
  running.value = { pct: 0 }
  timer = setInterval(() => {
    if (!running.value) return
    running.value.pct = Math.min(100, running.value.pct + 4 + Math.random() * 9)
    if (running.value.pct >= 100) {
      clearInterval(timer)
      backups.unshift({ id: Math.max(0, ...backups.map((b) => b.id)) + 1, name, ago: 0, size: 2.53 * GiB, kind, where: backupSettings.offsite ? 'B2' : 'Node', locked: !!then || lock })
      const unlocked = backups.filter((b) => !b.locked)
      if (unlocked.length > backupSettings.keep) {
        const idx = backups.findLastIndex((b: Backup) => !b.locked)
        if (idx >= 0) backups.splice(idx, 1)
      }
      running.value = null
      if (then) then()
      else toast({ title: 'Backup finished', body: `${size(2.53 * GiB)}, stored ${backupSettings.offsite ? 'on Backblaze B2' : 'on the node'}` })
    }
  }, 140)
}

const steps = ['Stopping the server', 'Putting files back', 'Starting up']

function restore() {
  const b = confirm.value
  if (!b) return
  confirm.value = null
  if (live) {
    const run = async () => {
      restoring.value = { id: b.id, step: 1 }
      const ok = await lb.restoreBackup(b, wipe.value)
      restoring.value = null
      if (ok) toast({ title: `Restored ${b.name}`, body: `The server is back to ${ago(b.ago)}.` })
    }
    if (safety.value) createLive('Before restoring', false).then((x) => x && run())
    else run()
    return
  }
  const go = () => {
    restoring.value = { id: b.id, step: 0 }
    const tick = () => {
      if (!restoring.value) return
      if (restoring.value.step < steps.length - 1) {
        restoring.value.step++
        setTimeout(tick, 1100)
      } else {
        setTimeout(() => {
          restoring.value = null
          toast({ title: `Restored ${b.name}`, body: `The server is back to ${ago(b.ago)}.` })
        }, 1100)
      }
    }
    power('restart')
    setTimeout(tick, 1100)
  }
  if (safety.value) create('Before restoring', 'Manual', go)
  else go()
}

function openStart() {
  bName.value = ''
  bLock.value = false
  starting.value = true
}

function start() {
  starting.value = false
  create(bName.value.trim() || 'Manual backup', 'Manual', undefined, bLock.value)
}

function remove(b: Backup) {
  deleting.value = null
  if (live) return void lb.deleteBackup(b).then((ok) => ok && toast({ title: `Deleted ${b.name}`, tone: 'info' }))
  const i = backups.indexOf(b)
  backups.splice(i, 1)
  toast({ title: `Deleted ${b.name}`, tone: 'info', action: { label: 'Undo', run: () => backups.splice(i, 0, b) } })
}

function items(b: Backup): MenuItem[] {
  return [
    { label: 'Download', icon: 'download', run: () => (live ? lb.downloadBackup(b) : toast({ title: `Downloading ${b.name}`, body: size(b.size) })) },
    { label: b.locked ? 'Unlock' : 'Lock', icon: 'lock', run: () => (live ? lb.lockBackup(b, !b.locked).then((ok) => ok && toast({ title: b.locked ? 'Locked' : 'Unlocked' })) : ((b.locked = !b.locked), toast({ title: b.locked ? 'Locked' : 'Unlocked', body: b.locked ? 'It will never be removed on its own.' : 'It can be rotated out again.' }))) },
    ...(live ? [] : [{ label: 'Copy link', icon: 'copy' as const, run: () => toast({ title: 'Link copied', body: 'Works for 24 hours' }) }]),
    ...(b.locked ? [] : [{ sep: true, label: '' }, { label: 'Delete', icon: 'trash' as const, danger: true, run: () => (deleting.value = b) }]),
  ]
}

onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
    <div class="flex min-w-0 flex-col gap-4">
      <Panel title="Backups" flush>
        <template #actions>
          <button class="btn btn-primary" :disabled="!!running || !!restoring" @click="openStart">
            <Ico name="plus" class="text-[15px]" />{{ running ? 'Backing up' : 'Back up now' }}
          </button>
        </template>

        <Loaded id="srv-backups-stats">
          <template #skeleton>
            <div class="grid grid-cols-2 divide-line border-b border-line md:grid-cols-4 md:divide-x">
              <div class="px-4 py-3.5">
                <div class="text-[12px] text-ink-3">Last backup</div>
                <div class="num relative mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">
                  <span class="invisible">{{ ago(backups[0]?.ago ?? 0) }}</span>
                  <span class="absolute inset-x-0 top-0 flex h-[1.5em] items-center"><Bone class="h-[0.62em] w-[50%]" /></span>
                </div>
              </div>
              <div class="px-4 py-3.5">
                <div class="text-[12px] text-ink-3">Next scheduled</div>
                <div class="num relative mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">
                  <span class="invisible">in {{ nextIn }}</span>
                  <span class="absolute inset-x-0 top-0 flex h-[1.5em] items-center"><Bone class="h-[0.62em] w-[56%]" /></span>
                </div>
              </div>
              <div class="px-4 py-3.5">
                <div class="text-[12px] text-ink-3">Kept</div>
                <div class="num relative mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">
                  <span class="invisible">{{ backups.filter((b) => !b.locked).length }} <span class="text-[13px] font-normal">of {{ backupSettings.keep }}, {{ backups.filter((b) => b.locked).length }} locked</span></span>
                  <span class="absolute inset-x-0 top-0 flex h-[1.5em] items-center"><Bone class="h-[0.62em] w-[40%]" /></span>
                </div>
              </div>
              <div class="px-4 py-3.5">
                <div class="text-[12px] text-ink-3">Storage</div>
                <div class="num relative mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">
                  <span class="invisible">{{ size(used) }} <span class="text-[13px] font-normal">of 50 GiB</span></span>
                  <span class="absolute inset-x-0 top-0 flex h-[1.5em] items-center"><Bone class="h-[0.62em] w-[62%]" /></span>
                </div>
                <Bone class="mt-2 h-1.5 w-full" />
              </div>
            </div>
            <div class="px-4 pb-3 pt-5">
              <div class="flex h-[128px] items-end gap-[6px]">
                <Bone v-for="(b, i) in chrono" :key="b.id" class="flex-1" :style="{ height: `${35 + ((i * 37) % 55)}%` }" />
              </div>
              <div class="num mt-2.5 flex justify-between text-[11.5px] text-ink-3">
                <span>3 days ago</span>
                <span class="flex items-center gap-3.5">
                  <span class="flex items-center gap-1.5"><span class="dots size-2.5 bg-accent" />Scheduled</span>
                  <span class="flex items-center gap-1.5"><span class="size-2 rounded-[2px] bg-accent" />Manual or before a change</span>
                </span>
                <span>Now</span>
              </div>
            </div>
          </template>
        <div class="grid grid-cols-2 divide-line border-b border-line md:grid-cols-4 md:divide-x">
          <div class="px-4 py-3.5">
            <div class="text-[12px] text-ink-3">Last backup</div>
            <div class="num mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">{{ ago(backups[0]?.ago ?? 0) }}</div>
          </div>
          <div class="px-4 py-3.5">
            <div class="text-[12px] text-ink-3">Next scheduled</div>
            <div class="num mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">in {{ nextIn }}</div>
          </div>
          <div class="px-4 py-3.5">
            <div class="text-[12px] text-ink-3">Kept</div>
            <div class="num mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">{{ backups.filter((b) => !b.locked).length }} <span class="text-[13px] font-normal text-ink-3">of {{ backupSettings.keep }}, {{ backups.filter((b) => b.locked).length }} locked</span></div>
          </div>
          <div class="px-4 py-3.5">
            <div class="text-[12px] text-ink-3">Storage</div>
            <div class="num mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">{{ size(used) }} <span class="text-[13px] font-normal text-ink-3">of 50 GiB</span></div>
            <div class="mt-2 flex h-1.5 gap-[2px]">
              <i v-for="i in 24" :key="i" class="flex-1 rounded-[1px]" :class="i / 24 <= used / quota ? 'bg-accent' : 'well-fill'" />
            </div>
          </div>
        </div>

        <div class="relative px-4 pb-3 pt-5">
          <div class="flex h-[128px] items-end gap-[6px]">
            <div v-for="b in chrono" :key="b.id" class="relative flex h-full flex-1 cursor-default flex-col justify-end" @mouseenter="hover = b.id" @mouseleave="hover = null">
              <span class="relative w-full overflow-hidden rounded-t-[4px] transition-[height] duration-500 ease-[var(--ease-out-soft)]" :style="{ height: `${(b.size / maxSize) * 100}%` }">
                <span class="absolute inset-0 transition-opacity" :class="[b.kind === 'Scheduled' ? 'dots bg-accent' : 'bg-accent', hover !== null && hover !== b.id && 'opacity-35']" />
                <span class="absolute inset-x-0 top-0 h-[2px] bg-accent transition-opacity" :class="hover !== null && hover !== b.id && 'opacity-35'" />
              </span>
              <Transition name="tip">
                <span v-if="hover === b.id" class="menu pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap px-2.5 py-1.5 text-[12px]">
                  <span class="block font-medium">{{ b.name }}</span>
                  <span class="num block text-ink-3">{{ size(b.size) }} · {{ ago(b.ago) }}</span>
                </span>
              </Transition>
            </div>
            <div v-if="running" class="flex h-full flex-1 flex-col justify-end">
              <span class="dots w-full animate-pulse rounded-t-[4px] bg-accent" :style="{ height: `${running.pct * 0.9}%` }" />
            </div>
          </div>
          <div class="num mt-2.5 flex justify-between text-[11.5px] text-ink-3">
            <span>3 days ago</span>
            <span class="flex items-center gap-3.5">
              <span class="flex items-center gap-1.5"><span class="dots size-2.5 bg-accent" />Scheduled</span>
              <span class="flex items-center gap-1.5"><span class="size-2 rounded-[2px] bg-accent" />Manual or before a change</span>
            </span>
            <span>Now</span>
          </div>
        </div>
        </Loaded>
      </Panel>

      <Panel flush>
        <template #head>
          <Seg
            v-model="filter"
            :options="[
              { id: 'all', label: 'All', count: backups.length },
              { id: 'B2', label: 'Offsite', count: backups.filter((b) => b.where === 'B2').length },
              { id: 'Node', label: 'On the node', count: backups.filter((b) => b.where === 'Node').length },
            ]"
          />
        </template>
        <Transition name="blur-in">
          <div v-if="running" class="flex items-center gap-4 border-b border-line px-4 py-3">
            <span class="size-4 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            <div class="min-w-0 flex-1">
              <div class="text-[13px] font-medium">Backing up the server</div>
              <div class="well-fill mt-1.5 h-1.5 overflow-hidden rounded-full"><span class="block h-full rounded-full bg-accent transition-[width] duration-150" :style="{ width: `${running.pct}%` }" /></div>
            </div>
            <span class="num w-10 text-right text-[12.5px] text-ink-2">{{ Math.round(running.pct) }}%</span>
          </div>
        </Transition>
        <Loaded id="srv-backups">
          <template #skeleton>
            <div v-for="(g, gi) in groups" :key="g.name">
              <div class="border-b border-line px-4 pb-1.5 text-[12px]" :class="gi ? 'pt-4' : 'pt-2.5'"><Line class="w-20" /></div>
              <div class="divide-y divide-line border-b border-line">
                <div v-for="(b, i) in g.items" :key="b.id" class="flex h-[60px] items-center gap-4 px-4">
                  <Bone class="size-[17px]" />
                  <div class="min-w-0 flex-1">
                    <Line class="text-[13px]" :style="{ width: `${24 + ((i * 31) % 25)}%` }" />
                    <Line class="w-2/5 text-[12px]" />
                  </div>
                  <span class="flex w-20 justify-end text-[12.5px]"><Line class="w-14" /></span>
                  <div class="w-[124px]" />
                </div>
              </div>
            </div>
          </template>
        <Empty v-if="live && lb.backupState.error && !shown.length" title="Can't load backups" :body="lb.backupState.error">
          <button class="btn btn-quiet" :disabled="lb.backupState.loading" @click="lb.loadBackups()"><Ico name="restart" class="text-[15px]" />Try again</button>
        </Empty>
        <Empty v-else-if="live && !shown.length" title="No backups yet" body="Back up now to make the first one. The server keeps running while it copies." />
        <Empty v-else-if="!shown.length" title="No backups here" body="Turn on offsite storage and new backups will land on Backblaze B2." />
        <div v-for="(g, gi) in groups" :key="g.name">
          <div class="border-b border-line px-4 pb-1.5 text-[12px] font-medium text-ink-3" :class="gi ? 'pt-4' : 'pt-2.5'">{{ g.name }}</div>
          <TransitionGroup name="row" tag="div" class="divide-y divide-line border-b border-line">
            <div v-for="b in g.items" :key="b.id" class="group flex h-[60px] items-center gap-4 px-4" :class="restoring?.id === b.id && 'bg-[color-mix(in_srgb,var(--color-accent)_5%,transparent)]'">
              <Ico :name="b.where === 'B2' ? 'cloud' : 'server'" class="text-[17px] text-ink-3" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 text-[13px] font-medium">
                  {{ b.name }}
                  <Ico v-if="b.locked" name="lock" class="text-[13px] text-ink-3" />
                </div>
                <div class="num text-[12px] text-ink-3">{{ ago(b.ago) }} · {{ b.kind }} · {{ b.where === 'B2' ? 'Backblaze B2' : 'Node disk' }}</div>
              </div>
              <div v-if="restoring?.id === b.id" class="flex items-center gap-2.5 text-[12.5px] text-ink-2">
                <span class="size-3.5 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
                {{ steps[restoring.step] }}
                <span class="num text-ink-3">{{ restoring.step + 1 }}/{{ steps.length }}</span>
              </div>
              <template v-else>
                <span class="num w-20 text-right text-[12.5px] text-ink-2">{{ size(b.size) }}</span>
                <div class="flex w-[124px] items-center justify-end gap-1">
                  <button class="btn btn-quiet h-8 opacity-0 transition-opacity group-hover:opacity-100" :disabled="!!restoring || !!running" @click="((confirm = b), (wipe = false), (safety = true))">Restore</button>
                  <Menu :items="items(b)" />
                </div>
              </template>
            </div>
          </TransitionGroup>
        </div>
        </Loaded>
      </Panel>
    </div>

    <Panel title="Schedule" flush class="h-max xl:sticky xl:top-[76px]">
      <div class="divide-y divide-line">
        <div class="px-4 py-3.5">
          <div class="mb-2 text-[13px] font-medium">Back up every</div>
          <Seg v-model="backupSettings.every" :options="[1, 3, 6, 12, 24].map((h) => ({ id: h, label: `${h}h` }))" />
        </div>
        <div class="px-4 py-3.5">
          <div class="flex items-baseline justify-between">
            <span class="text-[13px] font-medium">Keep the last</span>
            <span class="num text-[13px] font-semibold">{{ backupSettings.keep }}</span>
          </div>
          <input v-model.number="backupSettings.keep" type="range" min="2" max="30" class="range mt-3 w-full" :style="{ '--p': `${((backupSettings.keep - 2) / 28) * 100}%` }" />
          <div class="mt-2 text-[12px] leading-[17px] text-ink-3">About {{ Math.max(1, Math.round((backupSettings.keep * backupSettings.every) / 24)) }} {{ Math.round((backupSettings.keep * backupSettings.every) / 24) > 1 ? 'days' : 'day' }} of history. Locked backups don't count.</div>
        </div>
        <div class="flex items-center gap-4 px-4 py-3.5">
          <div class="min-w-0 flex-1">
            <div class="text-[13px] font-medium">Store offsite</div>
            <div class="text-[12px] leading-[17px] text-ink-3">Copies go to Backblaze B2, so a dead node loses nothing.</div>
          </div>
          <Toggle v-model="backupSettings.offsite" />
        </div>
        <div class="px-4 py-3.5">
          <div class="text-[13px] font-medium">Skip these paths</div>
          <div class="mb-2 text-[12px] text-ink-3">One per line or separated by commas</div>
          <textarea v-model="backupSettings.ignore" rows="3" spellcheck="false" class="field block h-auto w-full resize-none py-2 font-mono text-[12px] leading-[18px]" />
        </div>
      </div>
    </Panel>

    <Modal v-if="confirm" :title="`Restore the backup from ${ago(confirm.ago)}?`" :body="`${confirm.name}, ${size(confirm.size)}. The server stops for about a minute while files are put back.`" @close="confirm = null">
      <div class="divide-y divide-line rounded-[var(--r-inner)] shadow-[0_0_0_1px_var(--color-line)]">
        <label class="flex cursor-pointer items-center gap-4 px-3.5 py-3">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Back up first</span>
            <span class="block text-[12px] text-ink-3">So you can undo this restore</span>
          </span>
          <Toggle v-model="safety" />
        </label>
        <label class="flex cursor-pointer items-center gap-4 px-3.5 py-3">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Delete files made since</span>
            <span class="block text-[12px] text-ink-3">Off keeps new files the backup doesn't have</span>
          </span>
          <Toggle v-model="wipe" />
        </label>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="confirm = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="restore"><Ico name="backups" class="text-[14px]" />Restore</button>
      </template>
    </Modal>

    <Modal v-if="starting" title="Back up now" body="The server keeps running while it copies. It takes about a minute." :width="440" @close="starting = false">
      <label class="mb-1.5 block text-[12.5px] font-medium">Name</label>
      <input v-model="bName" class="field w-full" placeholder="Manual backup" maxlength="48" @keydown.enter="start" />
      <div class="mt-4 divide-y divide-line rounded-[var(--r-inner)] shadow-[0_0_0_1px_var(--color-line)]">
        <label class="flex cursor-pointer items-center gap-4 px-3.5 py-3">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Keep it forever</span>
            <span class="block text-[12px] text-ink-3">Locked backups are never rotated out</span>
          </span>
          <Toggle v-model="bLock" />
        </label>
      </div>
      <p v-if="rotates && oldest" class="mt-3 text-[12px] leading-[18px] text-ink-3">You keep {{ backupSettings.keep }}, so {{ oldest.name }} from {{ ago(oldest.ago) }} is removed to make room.</p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="starting = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="start"><Ico name="backups" class="text-[14px]" />Back up</button>
      </template>
    </Modal>

    <Modal v-if="deleting" :title="`Delete ${deleting.name}?`" :body="`${size(deleting.size)}, made ${ago(deleting.ago)}. This can't be undone.`" @close="deleting = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="deleting = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.15)]" @click="remove(deleting)"><Ico name="trash" class="text-[14px]" />Delete</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.row-move,
.row-enter-active,
.row-leave-active {
  transition:
    opacity 0.24s var(--ease-out-soft),
    transform 0.32s var(--ease-out-soft),
    filter 0.24s var(--ease-out-soft);
}
.row-enter-from,
.row-leave-to {
  opacity: 0;
  filter: blur(3px);
  transform: translateY(-4px);
}
.tip-enter-active,
.tip-leave-active {
  transition:
    opacity 0.16s var(--ease-out-soft),
    transform 0.2s var(--ease-out-soft);
}
.tip-enter-from,
.tip-leave-to {
  opacity: 0;
  transform: translate(-50%, 4px);
}
</style>
