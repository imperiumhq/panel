<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import WizardShell from '../../shell/WizardShell.vue'
import SetupIntro from '../../shell/ui/SetupIntro.vue'
import AddressStep from './AddressStep.vue'
import AdminStep from './AdminStep.vue'
import CheckStep from './CheckStep.vue'
import DoneStep from './DoneStep.vue'
import MailStep from './MailStep.vue'
import NodeStep from './NodeStep.vue'
import ServerStep from './ServerStep.vue'
import WelcomeStep from './WelcomeStep.vue'
import { go, openServer } from '../../lib/app/route'
import { resetSetup, setup } from '../../lib/app/setup'
import { toast } from '../../lib/toast'

const INTRO = 'iq:intro-seen'
const force = new URLSearchParams(location.search).get('intro') === '1'
const intro = ref(force || !localStorage.getItem(INTRO))
const hold = ref(intro.value)
const reveal = ref(false)
const dns = ref<'idle' | 'checking' | 'ok' | 'bad'>('idle')

function onReveal() {
  hold.value = false
  reveal.value = true
  setTimeout(() => (reveal.value = false), 1600)
}
function onDone() {
  intro.value = false
  localStorage.setItem(INTRO, '1')
}

const a = setup.admin
const steps = computed(() => [
  { name: 'Welcome', title: 'Welcome to Imperium', body: 'A few short steps and your first server is running. It takes about five minutes.' },
  { name: 'System check', sub: setup.swapFixed ? 'All good' : 'One warning', title: 'Checking this machine', body: 'We look at the database, cache, disk and network before anything else.' },
  { name: 'Admin account', sub: a.email, title: 'Make your admin account', body: 'This account can change everything. You can add more people later.' },
  { name: 'Address and HTTPS', sub: setup.domain, title: 'Where the panel lives', body: 'Point a domain at this server and we handle HTTPS.' },
  { name: 'Email', sub: setup.mail === 'skip' ? 'Skipped' : setup.mail === 'resend' ? 'Resend' : 'SMTP', title: 'How the panel sends email', body: 'For password resets, invites and alerts.' },
  { name: 'First node', sub: setup.node.name, title: 'Add your first node', body: 'A node is the machine your game servers run on. It can be this one or another.' },
  { name: 'First server', sub: setup.server.name, title: 'Start your first server', body: 'Pick a template. You can switch versions and add mods later.' },
  { name: 'Done', title: "You're all set", body: 'Your panel is ready and your first server is installing.' },
])

const ok = computed(() => {
  switch (setup.step) {
    case 1:
      return setup.checks === 'done'
    case 2:
      return a.user.length >= 3 && /^\S+@\S+\.\S+$/.test(a.email) && a.pass.length >= 10
    case 3:
      return dns.value === 'ok' || (!!setup.domain && dns.value === 'idle' && setup.reached > 3)
    case 4:
      return setup.mail === 'skip' || (setup.mail === 'resend' ? setup.resendKey.length > 4 && !!setup.from : !!setup.smtp.host && !!setup.from)
    case 5:
      return setup.node.connected
    case 6:
      return !!setup.server.name && /^\d+$/.test(setup.server.port)
    default:
      return true
  }
})

const blocked = computed(() => {
  if (ok.value) return ''
  return ['', 'Running checks', 'Fill in the fields', dns.value === 'checking' ? 'Checking DNS' : 'Waiting for DNS', 'Fill in the fields', 'Waiting for your node', 'Fill in the fields', ''][setup.step]
})

function jump(i: number) {
  if (i <= setup.reached) setup.step = i
}
function next() {
  if (!ok.value) return
  setup.step++
  setup.reached = Math.max(setup.reached, setup.step)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
function back() {
  if (setup.step > 0) setup.step--
}
function finish() {
  toast({ title: `${setup.server.name} is ready`, body: 'Start it from the console.' })
  openServer()
}
function restart() {
  resetSetup()
  dns.value = 'idle'
}

const step = computed(() => steps.value[setup.step])
</script>

<template>
  <WizardShell label="First-run setup" :steps="steps" :at="setup.step" :reached="setup.reached" :title="step.title" :body="step.body" :hold="hold" :reveal="reveal" :hide-brand="intro" @jump="jump">
    <template #top>
      <button class="btn hidden h-8 px-2.5 text-[12.5px] text-ink-3 hover:text-ink sm:inline-flex" @click="restart"><Ico name="undo" class="text-[14px]" />Start over</button>
    </template>
    <template #rail>
      <div class="iq-rise mt-9 border-t border-line pt-4 text-[12px] leading-[18px] text-ink-3" style="--d: 520ms">
        Stuck? Read the <a href="#/404" class="text-ink-2 underline decoration-edge underline-offset-2 hover:text-ink">install guide</a> or ask in our Discord.
      </div>
    </template>

    <WelcomeStep v-if="setup.step === 0" />
    <CheckStep v-else-if="setup.step === 1" />
    <AdminStep v-else-if="setup.step === 2" />
    <AddressStep v-else-if="setup.step === 3" v-model:dns="dns" />
    <MailStep v-else-if="setup.step === 4" />
    <NodeStep v-else-if="setup.step === 5" />
    <ServerStep v-else-if="setup.step === 6" />
    <DoneStep v-else @jump="jump" />

    <template #foot>
      <span v-if="setup.step === 0" class="text-[12.5px] text-ink-3">About five minutes</span>
      <button v-else-if="setup.step < 7" class="btn btn-quiet" @click="back"><Ico name="arrowleft" class="text-[14px]" />Back</button>
      <button v-else class="btn btn-quiet" @click="go('home')">Go to home</button>
      <span v-if="blocked" class="ml-auto hidden text-[12.5px] text-ink-3 sm:block">{{ blocked }}</span>
      <button v-if="setup.step < 7" class="btn btn-primary" :class="['ml-auto', blocked && 'sm:ml-0']" :disabled="!ok" @click="next">
        {{ setup.step === 0 ? 'Get started' : setup.step === 6 ? 'Create server' : 'Continue' }}<Ico name="arrowright" class="text-[14px]" />
      </button>
      <button v-else class="btn btn-primary ml-auto" @click="finish">Open your server<Ico name="arrowright" class="text-[14px]" /></button>
    </template>
  </WizardShell>
  <SetupIntro v-if="intro" @reveal="onReveal" @done="onDone" />
</template>
