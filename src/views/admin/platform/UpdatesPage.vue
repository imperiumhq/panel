<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Bone from '../../../components/skel/Bone.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Check from '../../../shell/ui/Check.vue'
import Cmd from '../../../shell/ui/Cmd.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import ConfirmUpdate from './updates/ConfirmUpdate.vue'
import ManualSteps from './updates/ManualSteps.vue'
import RunSteps from './updates/RunSteps.vue'
import { checkNow, outcome, saveChecks, toneOf, updateNodes, updatePanel, updates, watchUpdates } from '../../../lib/admin/updates'
import { message, titleFor } from '../../../lib/api/client'
import type { UpdateRun } from '../../../lib/api/contract'
import { toast } from '../../../lib/toast'

let stop = () => {}
onMounted(() => (stop = watchUpdates()))
onBeforeUnmount(() => stop())

const d = computed(() => updates.data)
const run = computed(() => d.value?.current ?? null)
const latest = computed(() => d.value?.latest ?? null)
const panelRun = computed(() => (run.value?.kind === 'panel' ? run.value : null))
const nodeRun = computed(() => (run.value?.kind === 'nodes' ? run.value : null))
const trouble = computed(() => {
  const last = d.value?.history.find((r) => r.kind === 'panel')
  return !run.value && last && ['rolled_back', 'stuck'].includes(last.state) ? last : null
})

const confirming = ref<'panel' | 'nodes' | null>(null)
const picked = ref<string[]>([])
const checking = ref(false)
const saving = ref(false)

const behind = computed(() => (d.value?.nodes ?? []).filter((n) => n.behind))
const canPick = (n: { online: boolean; selfUpdate: boolean; behind: boolean }) => n.behind && n.online && n.selfUpdate
const ready = computed(() => behind.value.filter(canPick))
const chosen = computed(() => ready.value.filter((n) => picked.value.includes(n.id)))
const byHand = computed(() => behind.value.filter((n) => !n.selfUpdate))
const allPicked = computed({
  get: () => ready.value.length > 0 && chosen.value.length === ready.value.length,
  set: (on: boolean) => (picked.value = on ? ready.value.map((n) => n.id) : []),
})

function pick(id: string, on: boolean) {
  picked.value = on ? [...new Set([...picked.value, id])] : picked.value.filter((x) => x !== id)
}

function nodeText(n: { online: boolean; selfUpdate: boolean; behind: boolean }) {
  if (!d.value?.nodeTarget) return 'Nothing to compare with yet'
  if (!n.behind) return 'Up to date'
  if (!n.selfUpdate) return 'Update it by hand once'
  if (!n.online) return 'Offline'
  return `${d.value.nodeTarget} is ready`
}

const when = (t: string) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
const date = (t: string) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const tone = (r: UpdateRun) => ({ good: ['check', 'text-good'], warn: ['warning', 'text-warn'], bad: ['warning', 'text-bad'] })[toneOf(r)] as ['check' | 'warning', string]

async function attempt(busy: { value: boolean }, what: string, f: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  try {
    await f()
  } catch (e) {
    toast({ title: titleFor(e, what), body: message(e), tone: 'bad' })
  } finally {
    busy.value = false
  }
}

const look = () => attempt(checking, 'Could not check for updates', checkNow)
const save = (b: Parameters<typeof saveChecks>[0]) => attempt(saving, 'Could not save that', () => saveChecks(b))
const reload = () => location.reload()
</script>

<template>
  <div>
    <PageHead title="Updates" :body="d ? `This panel runs Imperium ${d.installed}.` : 'Keep the panel and its nodes up to date.'">
      <button v-if="d?.checks.enabled" class="btn btn-quiet" :disabled="checking || !!run" @click="look"><Spin v-if="checking" />Check now</button>
    </PageHead>

    <div v-if="!d && !updates.error" class="sheet p-5"><Bone class="h-3 w-40" /><div class="mt-5 grid gap-4"><Bone v-for="i in 4" :key="i" class="h-3 w-full" /></div></div>
    <div v-else-if="!d" class="sheet flex items-start gap-2 p-5 text-[13px] leading-[19px]"><Ico name="warning" class="mt-px shrink-0 text-[15px] text-warn" />{{ updates.error }}</div>

    <div v-else class="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Panel title="Panel and API">
        <template v-if="panelRun">
          <h3 class="text-[14px] font-medium tracking-[-0.01em]">Updating to {{ panelRun.to }}</h3>
          <p class="mb-4 mt-1 text-[13px] leading-[19px] text-ink-2">
            {{ updates.away ? 'The panel is restarting, so it can not answer right now. This can take up to 15 minutes. If the new version does not start, the old one comes back by itself.' : panelRun.state === 'waiting' ? 'Waiting for the updater on the machine.' : 'You can leave this page open. It keeps up while the panel restarts.' }}
          </p>
          <RunSteps :run="panelRun" />
        </template>

        <template v-else>
          <div v-if="updates.reload" class="mb-4 flex flex-wrap items-center gap-3 border-b border-line pb-4">
            <Ico name="check" class="shrink-0 text-[15px] text-good" />
            <p class="min-w-0 flex-1 text-[13px] leading-[19px]">The panel runs {{ d.installed }} now. This page is still the old one until you reload it.</p>
            <button class="btn btn-primary h-8" @click="reload">Reload</button>
          </div>

          <div v-if="trouble" class="mb-4 grid grid-cols-[minmax(0,1fr)] gap-2 border-b border-line pb-4 text-[13px] leading-[19px]">
            <p class="flex items-start gap-2 font-medium"><Ico name="warning" class="mt-px shrink-0 text-[15px]" :class="tone(trouble)[1]" />{{ outcome(trouble) }}</p>
            <p v-if="trouble.message" class="break-words text-ink-2">{{ trouble.message }}</p>
            <template v-if="trouble.state === 'stuck'">
              <p class="text-ink-2">See what the updater knows, on the machine:</p>
              <Cmd text="sudo imperium-updater status" />
            </template>
            <template v-if="trouble.backup && (trouble.migrations.length || trouble.state === 'stuck')">
              <p class="text-ink-2">
                <template v-if="trouble.migrations.length">{{ trouble.migrations.length === 1 ? 'One database change' : `${trouble.migrations.length} database changes` }} had already run and stayed. {{ trouble.from }} usually works fine with that.</template>
                To put the database back to {{ when(trouble.backup.at) }}, someone has to run this on the machine. Everything changed in the panel since then is lost.
              </p>
              <Cmd text="sudo imperium-updater restore" />
            </template>
          </div>

          <p v-if="d.withdrawn" class="mb-4 flex items-start gap-2 border-b border-line pb-4 text-[13px] leading-[19px]">
            <Ico name="warning" class="mt-px shrink-0 text-[15px] text-warn" />
            <span class="min-w-0 break-words">{{ d.installed }} was withdrawn: {{ d.withdrawn }} {{ latest ? `Update to ${latest.version} soon.` : '' }}</span>
          </p>

          <template v-if="latest">
            <div class="flex flex-wrap items-start gap-x-6 gap-y-3">
              <div class="min-w-0 flex-1 basis-[260px]">
                <h3 class="text-[14px] font-medium tracking-[-0.01em]">Imperium {{ latest.version }} is out</h3>
                <p class="mt-0.5 text-[12.5px] text-ink-2">Published {{ date(latest.releasedAt) }}{{ latest.channel === 'beta' ? ', beta' : '' }}</p>
              </div>
              <button v-if="d.helper && !latest.needsInstaller" class="btn btn-primary" :disabled="!!run" @click="confirming = 'panel'">Update to {{ latest.version }}</button>
            </div>
            <p v-if="latest.notes" class="notes scroll-thin mt-4 max-h-[280px] overflow-y-auto whitespace-pre-wrap break-words text-[13px] leading-[20px]">{{ latest.notes }}</p>

            <template v-if="d.helper && !latest.needsInstaller">
              <p class="mt-4 border-t border-line pt-4 text-[13px] leading-[19px] text-ink-2">
                {{ d.panelHere ? 'The panel and the API restart' : 'The API restarts' }}, so nobody can use the panel from the backup until the new version is healthy. That is usually a few minutes, longer with a big database. Game servers keep running.
              </p>
              <p v-if="!d.panelHere" class="mt-2 text-[13px] leading-[19px] text-ink-2">The web panel runs on another machine. Run the installer again there afterwards.</p>
            </template>
            <div v-else class="mt-4 border-t border-line pt-4">
              <p class="mb-4 text-[13px] leading-[19px] text-ink-2">
                {{ d.helper ? 'This version changes how Imperium is set up on the machine, so it has to be installed there once.' : 'This panel was set up in a way that can not update itself from here. Update it on the machine that runs it.' }}
              </p>
              <Cmd v-if="d.helper" text="curl -fsSL https://rcon.sh | sudo sh" />
              <ManualSteps v-else :version="latest.version" />
            </div>
          </template>
          <p v-else class="flex items-start gap-2 text-[13px] leading-[19px]">
            <Ico :name="d.checks.checkedAt && !d.checks.error ? 'check' : 'info'" class="mt-px shrink-0 text-[15px]" :class="d.checks.checkedAt && !d.checks.error ? 'text-good' : 'text-ink-2'" />
            {{ d.checks.checkedAt ? (d.withdrawn ? 'Nothing newer is out yet.' : `${d.installed} is the newest version for you.`) : d.checks.enabled ? 'No check has finished yet.' : 'Checking for updates is off, so this page does not know about new versions.' }}
          </p>
        </template>
      </Panel>

      <Panel v-if="d.nodes.length" title="Nodes" flush>
        <template #actions>
          <button v-if="ready.length && !nodeRun" class="btn btn-primary h-8" :disabled="!chosen.length || !!run" @click="confirming = 'nodes'">{{ chosen.length > 1 ? `Update ${chosen.length} nodes` : 'Update' }}</button>
        </template>
        <div v-if="nodeRun" class="p-4">
          <h3 class="text-[14px] font-medium tracking-[-0.01em]">Updating nodes to {{ nodeRun.to }}</h3>
          <p class="mb-4 mt-1 text-[13px] leading-[19px] text-ink-2">One after another. It stops at the first one that fails. Game servers keep running.</p>
          <RunSteps :run="nodeRun" />
        </div>
        <template v-else>
          <div v-if="ready.length > 1" class="border-b border-line px-4 py-2.5"><Check v-model="allPicked" :indeterminate="chosen.length > 0" label="All that are ready" /></div>
          <div v-for="n in d.nodes" :key="n.id" class="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
            <Check v-if="canPick(n)" :model-value="picked.includes(n.id)" :disabled="!!run" :aria-label="`Pick ${n.name}`" @update:model-value="pick(n.id, $event)" />
            <div class="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-4">
              <div class="truncate text-[13.5px] font-medium sm:w-56 sm:shrink-0">{{ n.name }}</div>
              <div class="text-[12.5px] leading-[18px] text-ink-2">{{ nodeText(n) }}</div>
            </div>
            <span class="num shrink-0 font-mono text-[12px] text-ink-2">{{ n.version ?? 'Unknown' }}</span>
          </div>
          <div v-if="byHand.length" class="grid grid-cols-[minmax(0,1fr)] gap-2 border-t border-line px-4 py-3.5">
            <p class="text-[13px] leading-[19px] text-ink-2">{{ byHand.map((n) => n.name).join(', ') }}: this daemon is too old to update itself, or was not set up by the installer. Run this on the node once. Game servers keep running.</p>
            <Cmd text="curl -fsSL https://rcon.sh | sudo sh -s -- --yes" />
          </div>
        </template>
      </Panel>

      <Panel flush title="Checking for updates">
        <div class="divide-y divide-line">
          <div class="flex items-start gap-4 px-4 py-3.5">
            <div class="min-w-0 flex-1">
              <div class="text-[13.5px] font-medium">Look for new versions</div>
              <p class="mt-0.5 text-[12.5px] leading-[18px] text-ink-2">Reads the signed release list from GitHub every six hours. Nothing about this panel is sent, and nothing installs by itself.</p>
              <p v-if="d.checks.forcedOff" class="mt-1 flex items-center gap-1.5 text-[12.5px] text-ink-2"><Ico name="lock" class="shrink-0 text-[13px]" />Set by the server</p>
            </div>
            <Toggle :model-value="d.checks.enabled" :disabled="saving || d.checks.forcedOff" aria-label="Look for new versions" @update:model-value="save({ enabled: $event })" />
          </div>
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5">
            <div class="min-w-0 flex-1 basis-[220px]">
              <div class="text-[13.5px] font-medium">Versions to offer</div>
              <p class="mt-0.5 text-[12.5px] leading-[18px] text-ink-2">Betas come out earlier and break more often.</p>
            </div>
            <Seg :model-value="d.checks.channel" :options="[{ id: 'stable', label: 'Stable' }, { id: 'beta', label: 'Stable and beta' }]" @update:model-value="save({ channel: $event as 'stable' | 'beta' })" />
          </div>
          <p v-if="d.checks.checkedAt || d.checks.error" class="px-4 py-3 text-[12.5px] leading-[18px] text-ink-2">
            <span v-if="d.checks.checkedAt">Last checked {{ when(d.checks.checkedAt) }}.</span>
            <span v-if="d.checks.error" class="flex items-start gap-1.5"><Ico name="warning" class="mt-[2px] shrink-0 text-[13px] text-warn" />{{ d.checks.error }}</span>
          </p>
        </div>
      </Panel>

      <Panel v-if="d.history.length" title="History" flush>
        <div v-for="r in d.history" :key="r.id" class="flex items-start gap-3 border-b border-line px-4 py-3 last:border-b-0">
          <Ico :name="tone(r)[0]" class="mt-[3px] shrink-0 text-[14px]" :class="tone(r)[1]" />
          <div class="min-w-0 flex-1">
            <div class="text-[13px] leading-[19px]">{{ outcome(r) }}</div>
            <p v-if="r.message" class="break-words text-[12.5px] leading-[18px] text-ink-2">{{ r.message }}</p>
            <p class="text-[12.5px] leading-[18px] text-ink-2">{{ when(r.startedAt) }}{{ r.actor ? ` by ${r.actor}` : '' }}</p>
          </div>
        </div>
      </Panel>
    </div>

    <ConfirmUpdate
      v-if="confirming === 'panel' && latest"
      :title="`Update to ${latest.version}?`"
      body="The database is backed up first. If the new version does not come up healthy, the old one is started again."
      action="Update"
      :run="(proof) => updatePanel(latest!.version, proof)"
      @close="confirming = null"
    />
    <ConfirmUpdate
      v-if="confirming === 'nodes' && d?.nodeTarget"
      :title="chosen.length === 1 ? `Update ${chosen[0]!.name}?` : `Update ${chosen.length} nodes?`"
      :body="`Each daemon moves to ${d.nodeTarget} and restarts, one after another. Consoles and file transfers drop for a few seconds. Game servers keep running.`"
      action="Update"
      :run="(proof) => updateNodes(chosen.map((n) => n.id), proof)"
      @close="confirming = null"
    />
  </div>
</template>
