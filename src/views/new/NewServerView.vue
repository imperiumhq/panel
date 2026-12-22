<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import WizardShell from '../../shell/WizardShell.vue'
import SetupIntro from '../../shell/ui/SetupIntro.vue'
import GameStep from './GameStep.vue'
import SoftwareStep from './SoftwareStep.vue'
import LookStep from './LookStep.vue'
import ResourcesStep from './ResourcesStep.vue'
import NetworkStep from './NetworkStep.vue'
import ExtrasStep from './ExtrasStep.vue'
import ReviewStep from './ReviewStep.vue'
import { go } from '../../lib/app/route'
import { gameLabel, gameOf, needsPort, nodes } from '../../lib/app/games'
import { draft, pickTemplate, resetDraft } from '../../lib/app/newserver'
import Spin from '../../shell/ui/Spin.vue'
import { message } from '../../lib/api/client'
import { left, loadMyLimits, myLimits } from '../../lib/api/limits'
import { asks, catalog, chosen, loadCatalog, templatesFor, wrongValue } from '../../lib/api/create'

onMounted(() => {
  Promise.all([loadCatalog(), loadMyLimits()])
    .then(() => {
      if (myLimits.value && !myLimits.value.canCreate) catalog.error = 'Only staff make servers on this panel. Ask them for one.'
      else if (left('servers') < 1) catalog.error = `You already made ${myLimits.value!.used.servers === 1 ? 'the one server' : `all ${myLimits.value!.used.servers} servers`} you may make here. Ask an admin for more.`
      const first = draft.game && !chosen(draft) ? templatesFor(draft.game).find((t) => t.software === draft.software) ?? templatesFor(draft.game)[0] : undefined
      if (first) pickTemplate(first)
      else if (draft.game && !chosen(draft)) resetDraft()
      if (nodes.length && !nodes.some((n) => n.id === draft.node)) draft.node = nodes[0]!.id
    })
    .catch((e) => {
      catalog.error = message(e)
      catalog.ready = true
    })
})
const waiting = computed(() => (!catalog.ready || !!catalog.error || !nodes.some((n) => n.id === draft.node)))

const query = location.hash.split('?')[1] ?? ''
if (new URLSearchParams(query).has('fresh') || new URLSearchParams(location.search).has('fresh')) {
  resetDraft()
  history.replaceState(null, '', `${location.pathname}${location.search}#/new`)
}

const intro = ref(true)
const hold = ref(intro.value)
const reveal = ref(false)

function onReveal() {
  hold.value = false
  reveal.value = true
  setTimeout(() => (reveal.value = false), 1600)
}

const g = computed(() => gameOf(draft.game))
const sw = computed(() => chosen(draft))
const wrong = computed(() => (sw.value ? sw.value.variables.filter((v) => v.userEditable && wrongValue(draft, v)) : []))
const node = computed(() => nodes.find((n) => n.id === draft.node) ?? nodes[0] ?? { id: '', name: 'the node', where: '', memory: 0, memUsed: 0, cpu: 0, cpuUsed: 0, disk: 0, diskUsed: 0, ports: [] as number[] })
const mc = computed(() => !!g.value?.eula)
const fits = computed(() => draft.memory <= node.value.memory - node.value.memUsed && draft.cpu <= node.value.cpu - node.value.cpuUsed && draft.disk <= node.value.disk - node.value.diskUsed)
const allowed = computed(() => draft.memory * 1024 <= left('memoryMiB') && draft.cpu * 100 <= left('cpuPct') && draft.disk * 1024 <= left('diskMiB'))
const cores = (n: number) => `${n} ${n === 1 ? 'core' : 'cores'}`

const steps = computed(() => [
  { name: 'Game', sub: g.value ? gameLabel(g.value) : undefined, title: 'What are you running?', body: 'Pick a game. You can add mods, plugins and other versions later.' },
  { name: 'Software', sub: sw.value?.name, title: g.value?.id === 'discord' ? 'Pick a runtime' : 'Pick the software', body: g.value?.id === 'minecraft' ? 'Each one runs Minecraft a little differently. Paper suits most servers.' : g.value?.id === 'discord' ? 'Pick the language your bot is written in.' : asks(sw.value).first.length ? 'Choose what it runs, then fill in what it needs.' : 'Choose what it runs.' },
  { name: 'Name and look', sub: draft.name, title: 'Name your server', body: 'This is what you and your players see in the panel.' },
  { name: 'Resources', sub: `${draft.memory} GB · ${cores(draft.cpu)}`, title: 'How much power it gets', body: `We picked a starting point for ${sw.value?.name ?? 'this game'}. You can change it any time without reinstalling.` },
  { name: 'Network', sub: needsPort(g.value) ? 'Next free port' : 'No port needed', title: 'How players connect', body: needsPort(g.value) ? 'The panel picks a free port for it.' : 'Bots connect out to Discord, so there is nothing to open.' },
  { name: 'Extras', sub: draft.start ? 'Starts when ready' : 'Stays off', title: 'A few extras', body: 'Small things that save you a trip to the settings later.' },
  { name: 'Review', title: draft.phase === 'edit' ? 'Check and create' : draft.phase === 'installing' ? `Setting up ${draft.name}` : `${draft.name} is ready`, body: draft.phase === 'edit' ? 'Everything here can be changed after it is created.' : draft.phase === 'installing' ? 'How long this takes depends on the size of the game.' : 'Taking you to its overview.' },
])

const ok = computed(() => {
  switch (draft.step) {
    case 0:
      return !!g.value && !!sw.value
    case 1:
      return !!sw.value && !wrong.value.length
    case 2:
      return draft.name.trim().length >= 2
    case 3:
      return fits.value && allowed.value
    case 5:
      return !(mc.value && draft.start && !draft.eula)
    default:
      return true
  }
})

const blocked = computed(() => {
  if (ok.value) return ''
  if (draft.step === 1 && wrong.value.length) return `Check ${wrong.value[0]!.name}`
  return ['Pick a game', 'Pick the software', 'Give it a name', allowed.value ? `Too much for ${node.value.name}` : 'More than you may use', '', 'Accept the EULA to start it', ''][draft.step]
})

const step = computed(() => steps.value[draft.step])

function jump(i: number) {
  if (draft.phase !== 'edit') return
  if (i <= draft.reached) draft.step = i
}
function next() {
  if (!ok.value) return
  draft.step++
  draft.reached = Math.max(draft.reached, draft.step)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
function back() {
  if (draft.step > 0) draft.step--
}
function create() {
  draft.phase = 'installing'
}
function restart() {
  resetDraft()
}
</script>

<template>
  <WizardShell label="New server" :steps="steps" :at="draft.step" :reached="draft.phase === 'edit' ? draft.reached : -1" :title="step.title" :body="step.body" :hold="hold" :reveal="reveal" :hide-brand="intro" @jump="jump">
    <template #top>
      <button v-if="draft.phase === 'edit' && draft.game" class="btn hidden h-8 px-2.5 text-[12.5px] text-ink-3 hover:text-ink sm:inline-flex" @click="restart"><Ico name="undo" class="text-[14px]" />Start over</button>
      <button class="btn h-8 px-2.5 text-[12.5px] text-ink-3 hover:text-ink" @click="go('home')"><Ico name="close" class="text-[14px]" /><span class="hidden sm:inline">Cancel</span></button>
    </template>
    <template #rail>
      <Transition name="rail">
        <div v-if="g" class="iq-rise mt-9 border-t border-line pt-4" style="--d: 520ms">
          <div class="flex items-center gap-3">
            <ServerIcon :game="draft.game" :loader="draft.software" :src="draft.icon" :size="28" />
            <div class="min-w-0">
              <div class="truncate text-[13px] font-medium">{{ draft.name || 'Untitled' }}</div>
              <div class="truncate text-[12px] text-ink-3">{{ sw?.name }}</div>
            </div>
          </div>
          <p class="num mt-3 font-mono text-[11.5px] leading-[17px] text-ink-3">{{ draft.memory }} GB · {{ cores(draft.cpu) }} · {{ draft.disk }} GB<br />{{ node.name }}</p>
        </div>
      </Transition>
    </template>

    <div v-if="waiting" class="flex items-center gap-2.5 text-[13px] text-ink-2">
      <template v-if="catalog.error"><Ico name="info" class="text-[15px] text-bad" />{{ catalog.error }}</template>
      <template v-else><Spin :size="14" />Loading templates and nodes</template>
    </div>
    <GameStep v-else-if="draft.step === 0" />
    <SoftwareStep v-else-if="draft.step === 1" />
    <LookStep v-else-if="draft.step === 2" />
    <ResourcesStep v-else-if="draft.step === 3" />
    <NetworkStep v-else-if="draft.step === 4" />
    <ExtrasStep v-else-if="draft.step === 5" />
    <ReviewStep v-else @jump="jump" />

    <template v-if="draft.phase === 'edit' && !waiting" #foot>
      <span v-if="draft.step === 0" class="text-[12.5px] text-ink-3">Seven short steps</span>
      <button v-else class="btn btn-quiet" @click="back"><Ico name="arrowleft" class="text-[14px]" />Back</button>
      <span v-if="blocked" class="ml-auto hidden text-[12.5px] text-ink-3 sm:block">{{ blocked }}</span>
      <button v-if="draft.step < 6" class="btn btn-primary" :class="['ml-auto', blocked && 'sm:ml-0']" :disabled="!ok" @click="next">Continue<Ico name="arrowright" class="text-[14px]" /></button>
      <button v-else class="btn btn-primary ml-auto" @click="create"><Ico name="plus" class="text-[14px]" />Create server</button>
    </template>
  </WizardShell>
  <SetupIntro v-if="intro" short @reveal="onReveal" @done="intro = false" />
</template>

<style scoped>
.rail-enter-active {
  transition:
    opacity 0.3s var(--ease-out-soft),
    transform 0.4s var(--ease-out-soft);
}
.rail-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
</style>
