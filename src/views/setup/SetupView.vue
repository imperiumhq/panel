<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import WizardShell from '../../shell/WizardShell.vue'
import Lockup from '../../shell/ui/Lockup.vue'
import Spin from '../../shell/ui/Spin.vue'
import AccessStep from './AccessStep.vue'
import BackupsStep from './BackupsStep.vue'
import EmailStep from './EmailStep.vue'
import FinishStep from './FinishStep.vue'
import GamesStep from './GamesStep.vue'
import NodeStep from './NodeStep.vue'
import PanelStep from './PanelStep.vue'
import { message } from '../../lib/api/client'
import type { SetupStepId } from '../../lib/api/contract'
import { demo } from '../../lib/api/demo'
import { user } from '../../lib/api/session'
import { loadSetup, saveSetup, setup } from '../../lib/api/setup'
import { gameOf } from '../../lib/app/games'
import { go } from '../../lib/app/route'
import { brand } from '../../lib/brand'
import { toast } from '../../lib/toast'
import { clearProblem, have, loadAll, saveStep, stepReady } from './draft'

const pages = { panel: PanelStep, access: AccessStep, email: EmailStep, node: NodeStep, backups: BackupsStep, games: GamesStep }
const text: Record<SetupStepId, { name: string; title: string; body: string }> = {
  panel: { name: 'Your panel', title: 'Make it yours', body: 'Your name, logo and colour show up across the panel and in emails.' },
  access: { name: 'Who can join', title: 'Who can join', body: 'You can add people yourself whatever you pick here.' },
  email: { name: 'Email', title: 'Set up email', body: 'The panel uses it for invites, password resets and alerts.' },
  node: { name: 'Your first node', title: 'Your first node', body: 'A node is a machine that runs your game servers.' },
  backups: { name: 'Backups', title: 'Where backups go', body: 'Every server can be backed up by hand or on a schedule.' },
  games: { name: 'Games', title: 'Games to offer', body: 'These are ready to install. Remove any you do not want.' },
}
const ids = Object.keys(text) as SetupStepId[]

const at = ref(0)
const busy = ref<'' | 'next' | 'skip' | 'leave'>('')
const id = computed(() => ids[at.value])
const finished = computed(() => setup.value?.state === 'finished')
const stateOf = (s: SetupStepId) => setup.value?.steps.find((x) => x.id === s)?.state ?? 'todo'
const steps = computed(() => [...ids.map((s) => ({ name: text[s].name, state: stateOf(s), sub: stateOf(s) === 'skipped' ? 'Skipped' : undefined })), { name: 'Finish', state: finished.value ? ('done' as const) : ('todo' as const) }])
const ok = computed(() => !id.value || stepReady[id.value]())
const title = computed(() => (id.value ? text[id.value].title : canCreate.value ? 'Your panel is ready' : 'What is set up so far'))
const body = computed(() => (id.value ? text[id.value].body : left.value ? 'You skipped a few things. They can wait.' : 'This is what you have now.'))
const left = computed(() => ids.some((s) => stateOf(s) !== 'done'))
const canCreate = computed(() => !!setup.value && setup.value.checks.nodesOnline > 0 && setup.value.checks.freePorts > 0 && setup.value.checks.templates > 0)

async function open() {
  await loadAll()
  const first = ids.findIndex((s) => stateOf(s) === 'todo')
  at.value = finished.value ? 0 : first < 0 ? ids.length : first
}

function failed(e: unknown) {
  toast({ title: 'Could not save the setup', body: message(e), tone: 'bad' })
}

async function jump(i: number) {
  if (busy.value) return
  clearProblem()
  if (i === ids.length) await loadSetup().catch(() => {})
  at.value = i
  window.scrollTo({ top: 0, behavior: 'instant' })
}

async function move(as: 'done' | 'skipped') {
  const s = id.value
  if (!s || busy.value || (as === 'done' && !ok.value)) return
  busy.value = as === 'done' ? 'next' : 'skip'
  try {
    if (as === 'done' && !(await saveStep[s]())) return
    if (as === 'done' || stateOf(s) !== 'done') await saveSetup({ steps: { [s]: as } })
    busy.value = ''
    await jump(at.value + 1)
  } catch (e) {
    failed(e)
  } finally {
    busy.value = ''
  }
}

async function leave(state: 'later' | 'finished', to: string) {
  if (busy.value) return
  busy.value = 'leave'
  const was = finished.value
  await saveSetup({ state }).catch(failed)
  busy.value = ''
  go(was && state === 'later' ? 'admin/settings' : to)
  if (!was && state === 'later') toast({ title: 'Setup left for later', body: 'Pick it up again under Admin, Settings.', tone: 'info' })
}

const firstServer = () => leave('finished', have.templates.some((t) => gameOf(t.game)) ? 'new?fresh' : 'admin/servers/new')

onMounted(() => {
  if (demo.on || !user.value?.admin) return go('home')
  open()
})
watch([title, () => brand.name], () => nextTick(() => (document.title = `${title.value} · ${brand.name}`)), { immediate: true })
</script>

<template>
  <WizardShell label="Setup" free focus-title :steps="steps" :at="at" :reached="ids.length" :title="title" :body="body" @jump="jump">
    <template #brand><Lockup :size="24" class="min-w-0 [&>span:last-child]:truncate" /></template>
    <template #top>
      <button v-if="id" type="button" class="btn h-8 whitespace-nowrap px-2.5 text-[13px] text-ink-2 hover:text-ink" :disabled="!!busy" @click="leave('later', 'home')">{{ finished ? 'Close' : 'Skip for now' }}</button>
    </template>

    <div v-if="have.error" class="grid justify-items-start gap-3 text-[13.5px]">
      <p class="flex items-start gap-2"><Ico name="warning" class="mt-[3px] text-[14px] text-bad" />{{ have.error }}</p>
      <button type="button" class="btn btn-quiet" @click="open">Try again</button>
    </div>
    <p v-else-if="!have.ready" class="flex items-center gap-2.5 text-[13.5px] text-ink-2"><Spin />Loading your panel</p>
    <form v-else-if="id" id="setup-step" novalidate @submit.prevent="move('done')"><component :is="pages[id]" /></form>
    <FinishStep v-else @open="(s) => jump(ids.indexOf(s))" />

    <template v-if="have.ready" #foot>
      <button v-if="at > 0" type="button" class="btn btn-quiet" :class="!id && 'max-sm:hidden'" :disabled="!!busy" @click="jump(at - 1)">Back</button>
      <template v-if="id">
        <button type="button" class="btn ml-auto text-ink-2 hover:text-ink" :disabled="!!busy" @click="move('skipped')"><Spin v-if="busy === 'skip'" />Skip this step</button>
        <button type="submit" form="setup-step" class="btn btn-primary" :disabled="!ok || !!busy"><Spin v-if="busy === 'next'" />Continue</button>
      </template>
      <template v-else>
        <button type="button" class="btn ml-auto" :class="canCreate ? 'text-ink-2 hover:text-ink' : 'btn-primary'" :disabled="!!busy" @click="leave('finished', 'home')">Go to the panel</button>
        <button v-if="canCreate" type="button" class="btn btn-primary" :disabled="!!busy" @click="firstServer">Create your first server</button>
      </template>
    </template>
  </WizardShell>
</template>
