<script setup lang="ts">
import Bone from '../components/skel/Bone.vue'
import Line from '../components/skel/Line.vue'
import Loaded from '../components/skel/Loaded.vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Ico from '../components/Ico.vue'
import Empty from '../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../components/ui/Menu.vue'
import Modal from '../components/ui/Modal.vue'
import Panel from '../components/ui/Panel.vue'
import Toggle from '../components/ui/Toggle.vue'
import { ago, backups, size, type Backup } from '../lib/data'
import { limits } from '../lib/runtime'
import { go } from '../lib/nav'
import { toast } from '../lib/toast'
import { currentId } from '../lib/app/data'
import { schedulesApi } from '../lib/api/automation'
import type { Schedule } from '../lib/api/contract'
import * as lb from '../lib/api/backups'

const running = ref<{ pct: number } | null>(null)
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
let timer: ReturnType<typeof setInterval> | undefined

const used = computed(() => backups.reduce((a, b) => a + b.size, 0))
const chrono = computed(() => [...backups].sort((a, b) => b.ago - a.ago))
const maxSize = computed(() => Math.max(1, ...backups.map((b) => b.size)))
const full = computed(() => limits.backups > 0 && backups.length >= limits.backups)
const nextPlan = computed(() => plans.value.filter((p) => p.enabled && p.nextRunAt && p.steps.some((x) => x.action === 'backup')).sort((a, b) => a.nextRunAt!.localeCompare(b.nextRunAt!))[0])
const nextIn = computed(() => {
  if (!nextPlan.value) return ''
  const m = Math.max(0, Math.round((new Date(nextPlan.value.nextRunAt!).getTime() - Date.now()) / 60000))
  return `${Math.floor(m / 60)}h ${m % 60}m`
})

const groups = computed(() => {
  const out: { name: string; items: Backup[] }[] = []
  for (const b of backups) {
    const d = Math.floor(b.ago / 1440)
    const name = d === 0 ? 'Today' : d === 1 ? 'Yesterday' : `${d} days ago`
    const g = out.find((x) => x.name === name)
    if (g) g.items.push(b)
    else out.push({ name, items: [b] })
  }
  return out
})

watch(
  currentId,
  (id) => {
    plans.value = []
    lb.loadBackups()
    schedulesApi.list(id).then((x) => currentId.value === id && (plans.value = x)).catch(() => {})
  },
  { immediate: true },
)

const poll = setInterval(() => document.visibilityState === 'visible' && lb.moving() && !restoring.value && lb.refreshBackups(), 4000)

async function make(name: string, lock: boolean) {
  running.value = { pct: 0 }
  timer = setInterval(() => running.value && (running.value.pct = Math.min(92, running.value.pct + (92 - running.value.pct) * 0.08)), 200)
  const b = await lb.createBackup(name, lock)
  clearInterval(timer)
  running.value = null
  return b
}

function create(name = 'Manual backup', lock = false) {
  if (running.value) return
  make(name, lock).then((b) => b && toast({ title: 'Backup finished', body: b.upload ? `${size(b.size)}. It goes to ${b.upload.storage} next.` : `${size(b.size)}, stored on the node.` }))
}

const putting = computed(() => !!restoring.value || backups.some((b) => b.busy))

function restore() {
  const b = confirm.value
  if (!b) return
  confirm.value = null
  const run = async () => {
    restoring.value = { id: b.id, step: 0 }
    const ok = await lb.restoreBackup(b, wipe.value)
    restoring.value = null
    if (ok) toast({ title: `Restored ${b.name}`, body: `The server is back to ${ago(b.ago)}.` })
  }
  if (safety.value) make('Before restoring', false).then((x) => x && run())
  else run()
}

function openStart() {
  bName.value = ''
  bLock.value = false
  starting.value = true
}

function start() {
  starting.value = false
  create(bName.value.trim() || 'Manual backup', bLock.value)
}

function remove(b: Backup) {
  deleting.value = null
  lb.deleteBackup(b).then((ok) => ok && toast({ title: `Deleted ${b.name}`, tone: 'info' }))
}

function send(b: Backup) {
  lb.sendBackup(b)
}

function items(b: Backup): MenuItem[] {
  return [
    ...(b.upload?.state === 'waiting' && b.upload.retryAt ? [{ label: 'Send it now', icon: 'cloud' as const, run: () => send(b) }] : []),
    { label: 'Download', icon: 'download', run: () => lb.downloadBackup(b) },
    { label: b.locked ? 'Unlock' : 'Lock', icon: 'lock', run: () => lb.lockBackup(b, !b.locked).then((ok) => ok && toast({ title: b.locked ? 'Locked' : 'Unlocked' })) },
    ...(b.locked ? [] : [{ sep: true, label: '' }, { label: 'Delete', icon: 'trash' as const, danger: true, run: () => (deleting.value = b) }]),
  ]
}

onBeforeUnmount(() => (clearInterval(timer), clearInterval(poll)))
</script>

<template>
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
    <div class="flex min-w-0 flex-col gap-4">
      <Panel title="Backups" flush>
        <template #actions>
          <button class="btn btn-primary" :disabled="!!running || putting" @click="openStart">
            <Ico name="plus" class="text-[15px]" />{{ running ? 'Backing up' : 'Back up now' }}
          </button>
        </template>

        <Loaded>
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
                  <span class="invisible">in 0h 00m</span>
                  <span class="absolute inset-x-0 top-0 flex h-[1.5em] items-center"><Bone class="h-[0.62em] w-[56%]" /></span>
                </div>
              </div>
              <div class="px-4 py-3.5">
                <div class="text-[12px] text-ink-3">Kept</div>
                <div class="num relative mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">
                  <span class="invisible">0 of 0</span>
                  <span class="absolute inset-x-0 top-0 flex h-[1.5em] items-center"><Bone class="h-[0.62em] w-[40%]" /></span>
                </div>
              </div>
              <div class="px-4 py-3.5">
                <div class="text-[12px] text-ink-3">Storage</div>
                <div class="num relative mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">
                  <span class="invisible">{{ size(used) }}</span>
                  <span class="absolute inset-x-0 top-0 flex h-[1.5em] items-center"><Bone class="h-[0.62em] w-[62%]" /></span>
                </div>
              </div>
            </div>
            <div class="px-4 pb-3 pt-5">
              <div class="flex h-[128px] items-end gap-[6px]">
                <Bone v-for="(b, i) in chrono" :key="b.id" class="flex-1" :style="{ height: `${35 + ((i * 37) % 55)}%` }" />
              </div>

            </div>
          </template>
        <div class="grid grid-cols-2 divide-line border-b border-line md:grid-cols-4 md:divide-x">
          <div class="px-4 py-3.5">
            <div class="text-[12px] text-ink-3">Last backup</div>
            <div class="num mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">{{ backups[0] ? ago(backups[0].ago) : 'None yet' }}</div>
          </div>
          <div class="px-4 py-3.5">
            <div class="text-[12px] text-ink-3">Next scheduled</div>
            <div v-if="nextPlan" class="num mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">in {{ nextIn }}</div>
            <button v-else class="mt-0.5 text-[13px] font-medium text-ink-2 underline decoration-edge underline-offset-2 hover:text-ink" @click="go('Automation')">Not scheduled</button>
          </div>
          <div class="px-4 py-3.5">
            <div class="text-[12px] text-ink-3">Kept</div>
            <div class="num mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">{{ backups.length }} <span class="text-[13px] font-normal text-ink-3">of {{ limits.backups }}, {{ backups.filter((b) => b.locked).length }} locked</span></div>
          </div>
          <div class="px-4 py-3.5">
            <div class="text-[12px] text-ink-3">Storage</div>
            <div class="num mt-0.5 text-[17px] font-semibold tracking-[-0.02em]">{{ size(used) }}</div>
          </div>
        </div>

        <div v-if="chrono.length || running" class="relative px-4 pb-3 pt-5">
          <div class="flex h-[128px] items-end gap-[6px]">
            <div v-for="b in chrono" :key="b.id" class="relative flex h-full flex-1 cursor-default flex-col justify-end" @mouseenter="hover = b.id" @mouseleave="hover = null">
              <span class="relative w-full overflow-hidden rounded-t-[4px] transition-[height] duration-500 ease-[var(--ease-out-soft)]" :style="{ height: `${(b.size / maxSize) * 100}%` }">
                <span class="absolute inset-0 transition-opacity" :class="['bg-accent', hover !== null && hover !== b.id && 'opacity-35']" />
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
          <div v-if="chrono.length" class="num mt-2.5 flex justify-between text-[11.5px] text-ink-3">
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
              <div class="well-fill mt-1.5 h-1.5 overflow-hidden rounded-full"><span class="block h-full rounded-full bg-accent transition-[width] duration-150" :style="{ width: `${running.pct}%` }" /></div>
            </div>
            <span class="num w-10 text-right text-[12.5px] text-ink-2">{{ Math.round(running.pct) }}%</span>
          </div>
        </Transition>
        <Loaded>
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
        <Empty v-if="lb.backupState.error && !backups.length" title="Can't load backups" :body="lb.backupState.error">
          <button class="btn btn-quiet" :disabled="lb.backupState.loading" @click="lb.loadBackups()"><Ico name="restart" class="text-[15px]" />Try again</button>
        </Empty>
        <Empty v-else-if="!backups.length" title="No backups yet" body="Back up now to make the first one. The server keeps running while it copies." />
        <div v-for="(g, gi) in groups" :key="g.name">
          <div class="border-b border-line px-4 pb-1.5 text-[12px] font-medium text-ink-3" :class="gi ? 'pt-4' : 'pt-2.5'">{{ g.name }}</div>
          <TransitionGroup name="row" tag="div" class="divide-y divide-line border-b border-line">
            <div v-for="b in g.items" :key="b.id" class="group flex min-h-[60px] items-center gap-4 px-4 py-2.5" :class="(restoring?.id === b.id || b.busy) && 'bg-[color-mix(in_srgb,var(--color-accent)_5%,transparent)]'">
              <Ico :name="b.offsite ? 'cloud' : 'server'" class="text-[17px] text-ink-3" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-2 text-[13px] font-medium">
                  {{ b.name }}
                  <Ico v-if="b.locked" name="lock" class="text-[13px] text-ink-3" />
                </div>
                <div class="num text-[12px] text-ink-3">{{ ago(b.ago) }} · {{ b.kind }} · {{ lb.place(b) }}</div>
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
                <span class="num w-20 text-right text-[12.5px] text-ink-2">{{ size(b.size) }}</span>
                <div class="flex w-[124px] items-center justify-end gap-1">
                  <button class="btn btn-quiet h-8 opacity-0 transition-opacity group-hover:opacity-100" :disabled="putting || !!running" @click="((confirm = b), (wipe = false), (safety = true))">Restore</button>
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
        <div class="px-4 py-3.5 text-[12.5px] leading-[18px] text-ink-2">This server can keep {{ limits.backups }} {{ limits.backups === 1 ? 'backup' : 'backups' }}. Delete one to make room for a new one.</div>
      </div>
    </Panel>

    <Modal v-if="confirm" :title="`Restore the backup from ${ago(confirm.ago)}?`" :body="`${confirm.name}, ${size(confirm.size)}. Stop the server first. It stays off while files are put back.`" @close="confirm = null">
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

    <Modal v-if="starting" title="Back up now" body="The server keeps running while it copies." :width="440" @close="starting = false">
      <label class="mb-1.5 block text-[12.5px] font-medium">Name</label>
      <input v-model="bName" class="field w-full" placeholder="Manual backup" maxlength="48" @keydown.enter="start" />
      <div class="mt-4 divide-y divide-line rounded-[var(--r-inner)] shadow-[0_0_0_1px_var(--color-line)]">
        <label class="flex cursor-pointer items-center gap-4 px-3.5 py-3">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Keep it forever</span>
            <span class="block text-[12px] text-ink-3">Locked backups can't be deleted until you unlock them</span>
          </span>
          <Toggle v-model="bLock" />
        </label>
      </div>
      <p v-if="full" class="mt-3 text-[12px] leading-[18px] text-bad">This server already has {{ limits.backups }} backups, its limit. Delete one first.</p>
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
