<script setup lang="ts">
import Rows from '../components/skel/Rows.vue'
import Line from '../components/skel/Line.vue'
import Loaded from '../components/skel/Loaded.vue'
import { computed, onBeforeUnmount, ref } from 'vue'
import Ico from '../components/Ico.vue'
import Empty from '../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../components/ui/Menu.vue'
import Modal from '../components/ui/Modal.vue'
import Panel from '../components/ui/Panel.vue'
import Toggle from '../components/ui/Toggle.vue'
import { ago, backups as all, daysBack, size, type Backup } from '../lib/data'
import { limits, state } from '../lib/runtime'
import { onBack } from '../lib/api/health'
import { can } from '../lib/api/settings'
import { go } from '../lib/nav'
import { toast } from '../lib/toast'
import { currentId } from '../lib/app/data'
import { schedulesApi } from '../lib/api/automation'
import type { Schedule } from '../lib/api/contract'
import * as lb from '../lib/api/backups'

const server = currentId.value
const backups = computed(() => all.filter((b) => !b.making))
const asked = ref(false)
const running = computed(() => asked.value || all.some((b) => b.making))
const pct = computed(() => all.find((b) => b.making)?.pct ?? null)
const restoring = ref<{ id: number; step: number } | null>(null)
const confirm = ref<Backup | null>(null)
const wipe = ref(false)
const safety = ref(true)
const starting = ref(false)
const bName = ref('')
const bLock = ref(false)
const deleting = ref<Backup | null>(null)
const hover = ref<number | null>(null)
const plans = ref<Schedule[]>([])

const used = computed(() => backups.value.reduce((a, b) => a + b.size, 0))
const chrono = computed(() => [...backups.value].sort((a, b) => b.ago - a.ago))
const maxSize = computed(() => Math.max(1, ...backups.value.map((b) => b.size)))
const full = computed(() => limits.backups > 0 && backups.value.length >= limits.backups)
const nextPlan = computed(() => plans.value.filter((p) => p.enabled && p.nextRunAt && p.steps.some((x) => x.action === 'backup')).sort((a, b) => a.nextRunAt!.localeCompare(b.nextRunAt!))[0])
const nextIn = computed(() => {
  if (!nextPlan.value) return ''
  const m = Math.max(0, Math.round((new Date(nextPlan.value.nextRunAt!).getTime() - Date.now()) / 60000))
  return `${Math.floor(m / 60)}h ${m % 60}m`
})

const groups = computed(() => {
  const out: { name: string; items: Backup[] }[] = []
  for (const b of backups.value) {
    const d = daysBack(b.ago)
    const name = d === 0 ? 'Today' : d === 1 ? 'Yesterday' : `${d} days ago`
    const g = out.find((x) => x.name === name)
    if (g) g.items.push(b)
    else out.push({ name, items: [b] })
  }
  return out
})

lb.loadBackups(server)
schedulesApi
  .list(server)
  .then((x) => (plans.value = x))
  .catch(() => {})
onBack(() => lb.loadBackups(server))
const kept = computed(() => `${backups.value.length}${limits.backups ? ` of ${limits.backups}` : ''}`)

const poll = setInterval(() => document.visibilityState === 'visible' && (asked.value || lb.moving()) && !restoring.value && lb.refreshBackups(server), 4000)

async function make(name: string, lock: boolean) {
  asked.value = true
  const b = await lb.createBackup(name, lock, server)
  asked.value = false
  return b
}

function create(name = 'Manual backup', lock = false) {
  if (running.value) return
  make(name, lock).then((b) => b && toast({ title: 'Backup finished', body: b.upload ? `${size(b.size)}. It goes to ${b.upload.storage} next.` : `${size(b.size)}, stored on the node.` }))
}

const putting = computed(() => !!restoring.value || backups.value.some((b) => b.busy))

function restore() {
  const b = confirm.value
  if (!b) return
  confirm.value = null
  const run = async () => {
    restoring.value = { id: b.id, step: 0 }
    const ok = await lb.restoreBackup(b, wipe.value, server)
    restoring.value = null
    if (ok) toast({ title: `Restored ${b.name}`, body: `The server is back to ${ago(b.ago)}.` })
  }
  if (safety.value && !full.value) make('Before restoring', false).then((x) => x && run())
  else run()
}

function openStart() {
  bName.value = ''
  bLock.value = false
  starting.value = true
}

function start() {
  if (full.value) return
  starting.value = false
  create(bName.value.trim() || 'Manual backup', bLock.value)
}

function remove(b: Backup) {
  deleting.value = null
  lb.deleteBackup(b, server).then((ok) => ok && toast({ title: `Deleted ${b.name}`, tone: 'info' }))
}

function send(b: Backup) {
  lb.sendBackup(b, server)
}

function items(b: Backup): MenuItem[] {
  return [
    ...(b.upload?.state === 'waiting' && b.upload.retryAt ? [{ label: 'Send it now', icon: 'cloud' as const, run: () => send(b) }] : []),
    ...(can('backups.download') ? [{ label: 'Download', icon: 'download' as const, run: () => lb.downloadBackup(b, server) }] : []),
    ...(can('backups.delete') ? [{ label: b.locked ? 'Unlock' : 'Lock', icon: 'lock' as const, run: () => lb.lockBackup(b, !b.locked, server).then((ok) => ok && toast({ title: b.locked ? 'Locked' : 'Unlocked' })) }] : []),
    ...(b.locked || !can('backups.delete') ? [] : [{ sep: true, label: '' }, { label: 'Delete', icon: 'trash' as const, danger: true, run: () => (deleting.value = b) }]),
  ]
}

onBeforeUnmount(() => clearInterval(poll))
</script>

<template>
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
    <div class="flex min-w-0 flex-col gap-4">
      <Panel title="Backups" flush>
        <template #actions>
          <button v-if="can('backups.create')" class="btn btn-primary" :disabled="running || putting || !limits.backups" @click="openStart">
            <Ico v-if="!running" name="plus" class="text-[15px]" /><span v-else class="size-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />{{ running ? 'Backing up' : 'Back up now' }}
          </button>
        </template>

        <Loaded :until="lb.backupState.loaded || !!lb.backupState.error">
          <template #skeleton>
            <div class="grid grid-cols-2 divide-line md:grid-cols-4 md:divide-x">
              <div v-for="k in ['Last backup', 'Next scheduled', 'Kept', 'Storage']" :key="k" class="px-4 py-3.5">
                <div class="text-[12px] text-ink-2">{{ k }}</div>
                <Line class="mt-0.5 w-20 text-[17px]" />
              </div>
            </div>
          </template>
        <div class="grid grid-cols-2 divide-line border-b border-line md:grid-cols-4 md:divide-x">
          <div class="px-4 py-3.5">
            <div class="text-[12px] text-ink-2">Last backup</div>
            <div class="num mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">{{ backups[0] ? ago(backups[0].ago) : 'None yet' }}</div>
          </div>
          <div class="px-4 py-3.5">
            <div class="text-[12px] text-ink-2">Next scheduled</div>
            <div v-if="nextPlan" class="num mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">in {{ nextIn }}</div>
            <button v-else class="mt-0.5 text-[13px] font-medium text-ink-2 underline decoration-edge underline-offset-2 hover:text-ink" @click="go('Automation')">Not scheduled</button>
          </div>
          <div class="px-4 py-3.5">
            <div class="text-[12px] text-ink-2">Kept</div>
            <div class="num mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">{{ kept }} <span class="text-[13px] font-normal text-ink-2">{{ backups.filter((b) => b.locked).length }} locked</span></div>
          </div>
          <div class="px-4 py-3.5">
            <div class="text-[12px] text-ink-2">Storage</div>
            <div class="num mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">{{ size(used) }}</div>
          </div>
        </div>

        <div v-if="chrono.length" class="relative px-4 pb-3 pt-5">
          <div class="flex h-[128px] items-end gap-[6px]">
            <div v-for="b in chrono" :key="b.id" class="relative flex h-full flex-1 cursor-default flex-col justify-end" @mouseenter="hover = b.id" @mouseleave="hover = null">
              <span class="relative w-full overflow-hidden rounded-t-[4px] transition-[height] duration-500 ease-[var(--ease-out-soft)]" :style="{ height: `${(b.size / maxSize) * 100}%` }">
                <span class="absolute inset-0 transition-opacity" :class="['bg-accent', hover !== null && hover !== b.id && 'opacity-35']" />
                <span class="absolute inset-x-0 top-0 h-[2px] bg-accent transition-opacity" :class="hover !== null && hover !== b.id && 'opacity-35'" />
              </span>
              <Transition name="tip">
                <span v-if="hover === b.id" class="menu pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap px-2.5 py-1.5 text-[12px]">
                  <span class="block font-medium">{{ b.name }}</span>
                  <span class="num block text-ink-2">{{ size(b.size) }} · {{ ago(b.ago) }}</span>
                </span>
              </Transition>
            </div>
          </div>
          <div v-if="chrono.length" class="num mt-2.5 flex justify-between text-[11.5px] text-ink-2">
            <span>{{ ago(chrono[0]!.ago) }}</span>
            <span>Now</span>
          </div>
        </div>
        </Loaded>
      </Panel>

      <Panel title="All backups" flush>
        <Transition name="blur-in">
          <div v-if="running" class="flex items-center gap-4 border-b border-line px-4 py-3">
            <span class="size-4 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            <div class="min-w-0 flex-1">
              <div class="text-[13px] font-medium">Backing up the server</div>
              <span v-if="pct !== null" class="well-fill my-1.5 block h-1.5 overflow-hidden rounded-full"><span class="block h-full rounded-full bg-accent transition-[width] duration-150" :style="{ width: `${pct}%` }" /></span>
              <div class="num text-[12.5px] leading-[18px] text-ink-2">{{ pct === null ? '' : `${pct}% packed. ` }}{{ state.power === 'offline' ? '' : 'The server keeps running. ' }}Big servers take a few minutes, and you can leave this page.</div>
            </div>
          </div>
        </Transition>
        <Loaded :until="lb.backupState.loaded || !!lb.backupState.error">
          <template #skeleton><Rows :n="4" tall /></template>
        <Empty v-if="lb.backupState.error && !backups.length" title="Can't load backups" :body="lb.backupState.error">
          <button class="btn btn-quiet" :disabled="lb.backupState.loading" @click="lb.loadBackups(server)"><Ico name="restart" class="text-[15px]" />Try again</button>
        </Empty>
        <Empty v-else-if="!backups.length" :title="limits.backups ? 'No backups yet' : 'No backups on this plan'" :body="limits.backups ? 'Back up now to make the first one. The server keeps running while it copies.' : 'Ask your host for a plan with backups.'" />
        <p v-else-if="lb.backupState.error" class="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 text-[12.5px]" role="alert"><Ico name="warning" class="text-[14px] text-warn" /><span class="min-w-0 flex-1">{{ lb.backupState.error }} This is the list from before.</span><button class="btn btn-quiet h-7 text-[12px]" @click="lb.loadBackups(server)">Try again</button></p>
        <div v-for="(g, gi) in groups" :key="g.name">
          <div class="border-b border-line px-4 pb-1.5 text-[12px] font-medium text-ink-2" :class="gi ? 'pt-4' : 'pt-2.5'">{{ g.name }}</div>
          <TransitionGroup name="row" tag="div" class="divide-y divide-line border-b border-line">
            <div v-for="b in g.items" :key="b.id" class="group flex min-h-[60px] items-center gap-4 px-4 py-2.5" :class="(restoring?.id === b.id || b.busy) && 'bg-[color-mix(in_srgb,var(--color-accent)_5%,transparent)]'">
              <Ico :name="b.offsite ? 'cloud' : 'server'" class="text-[17px] text-ink-2" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 text-[13px] font-medium">
                  {{ b.name }}
                  <Ico v-if="b.locked" name="lock" class="text-[13px] text-ink-2" />
                </div>
                <div class="num text-[12px] text-ink-2">{{ ago(b.ago) }} · {{ b.kind }} · {{ lb.place(b) }}</div>
                <div v-if="b.upload?.error" class="mt-1 flex items-start gap-1.5 text-[12px] leading-[17px] text-ink-2">
                  <Ico name="warning" class="mt-px text-[13px]" :class="b.upload.state === 'failed' ? 'text-bad' : 'text-warn'" />
                  <span class="min-w-0 break-words">{{ b.upload.error }} <button v-if="b.upload.state === 'failed'" type="button" class="font-medium text-ink underline underline-offset-2" @click="send(b)">Try again</button></span>
                </div>
                <div v-if="b.restoreError" class="mt-1 flex items-start gap-1.5 text-[12px] leading-[17px] text-ink-2">
                  <Ico name="warning" class="mt-px text-[13px] text-bad" />
                  <span class="min-w-0 break-words">The last restore did not finish. {{ b.restoreError }}</span>
                </div>
              </div>
              <div v-if="restoring?.id === b.id || b.busy" class="flex items-center gap-2.5 text-[12.5px] text-ink-2">
                <span class="size-3.5 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
                Putting files back
              </div>
              <template v-else>
                <span class="num hidden w-20 text-right text-[12.5px] text-ink-2 sm:block">{{ size(b.size) }}</span>
                <div class="flex items-center sm:w-[124px] justify-end gap-1">
                  <button v-if="can('backups.restore')" class="btn btn-quiet h-8 transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:focus-visible:opacity-100 [@media(hover:hover)]:group-hover:opacity-100" :disabled="putting || running || state.power !== 'offline'" :title="state.power !== 'offline' ? 'Stop the server first' : undefined" @click="((confirm = b), (wipe = false), (safety = true))">Restore</button>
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
          <div class="text-[13px] font-medium">{{ nextPlan ? nextPlan.name : 'No backup schedule yet' }}</div>
          <div class="mt-0.5 text-[12px] leading-[17px] text-ink-2">{{ nextPlan ? `Runs next in ${nextIn}.` : 'Add a schedule with a backup step to back up on its own.' }}</div>
          <button class="btn btn-quiet mt-3 h-8" @click="go('Automation')"><Ico name="schedules" class="text-[14px]" />Open Automation</button>
        </div>
        <div v-if="limits.backups" class="px-4 py-3.5 text-[12.5px] leading-[18px] text-ink-2">This server can keep {{ limits.backups }} {{ limits.backups === 1 ? 'backup' : 'backups' }}. {{ full ? 'Delete one to make room for a new one.' : '' }}</div>
      </div>
    </Panel>

    <Modal v-if="confirm" :title="`Restore the backup from ${ago(confirm.ago)}?`" :body="`${confirm.name}, ${size(confirm.size)}. It stays off while files are put back.`" @close="confirm = null">
      <div class="divide-y divide-line rounded-[var(--r-inner)] shadow-[0_0_0_1px_var(--color-line)]">
        <label class="flex cursor-pointer items-center gap-4 px-3.5 py-3">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Back up first</span>
            <span class="block text-[12px] text-ink-2">{{ full ? 'All backup slots are used, so there is no room for one' : 'So you can undo this restore' }}</span>
          </span>
          <Toggle :model-value="safety && !full" :disabled="full" @update:model-value="safety = $event" />
        </label>
        <label class="flex cursor-pointer items-center gap-4 px-3.5 py-3">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Delete files made since</span>
            <span class="block text-[12px] text-ink-2">Off keeps new files the backup doesn't have</span>
          </span>
          <Toggle v-model="wipe" />
        </label>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="confirm = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="restore"><Ico name="backups" class="text-[14px]" />Restore</button>
      </template>
    </Modal>

    <Modal v-if="starting" title="Back up now" body="The server keeps running while it copies." :width="440" @close="starting = false">
      <label class="mb-1.5 block text-[12.5px] font-medium">Name</label>
      <input v-model="bName" class="field w-full" placeholder="Manual backup" maxlength="48" @keydown.enter="start" />
      <div class="mt-4 divide-y divide-line rounded-[var(--r-inner)] shadow-[0_0_0_1px_var(--color-line)]">
        <label class="flex cursor-pointer items-center gap-4 px-3.5 py-3">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Keep it forever</span>
            <span class="block text-[12px] text-ink-2">Locked backups can't be deleted until you unlock them</span>
          </span>
          <Toggle v-model="bLock" />
        </label>
      </div>
      <p v-if="full" class="mt-3 text-[12px] leading-[18px] text-bad">This server already has {{ limits.backups }} backups, its limit. Delete one first.</p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="starting = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="full" @click="start"><Ico name="backups" class="text-[14px]" />Back up</button>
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
