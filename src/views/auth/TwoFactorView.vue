<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import Check from '../../shell/ui/Check.vue'
import Otp from '../../shell/ui/Otp.vue'
import Spin from '../../shell/ui/Spin.vue'
import { go } from '../../lib/app/route'
import { ApiError, live } from '../../lib/api/client'
import { auth } from '../../lib/api/server'
import { enter } from '../../lib/api/session'

const mode = ref<'app' | 'recovery'>('app')
const state = ref<'idle' | 'busy' | 'bad' | 'good'>('idle')
const trust = ref(false)
const recovery = ref('')
const otp = ref<InstanceType<typeof Otp>>()
const tries = ref(0)
const note = ref('')

async function check(code: string) {
  state.value = 'busy'
  note.value = ''
  try {
    const r = await auth.twoFactor(code)
    if (r.twoFactor) return
    state.value = 'good'
    setTimeout(() => enter(r.user), 650)
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      state.value = 'idle'
      go('login')
      return
    }
    state.value = 'bad'
    note.value = e instanceof ApiError && e.field !== 'code' ? e.message : ''
    setTimeout(() => {
      if (mode.value === 'app') {
        state.value = 'idle'
        otp.value?.clear()
      }
    }, 900)
  }
}

function verify(code: string) {
  if (live) return check(code)
  state.value = 'busy'
  setTimeout(() => {
    if (code === '000000' || (tries.value === 0 && code === '123456')) {
      tries.value++
      state.value = 'bad'
      setTimeout(() => {
        state.value = 'idle'
        otp.value?.clear()
      }, 700)
      return
    }
    state.value = 'good'
    setTimeout(() => go('home'), 650)
  }, 800)
}

function useRecovery() {
  if (recovery.value.replace(/\W/g, '').length < 10) return
  if (live) return check(recovery.value.trim())
  state.value = 'busy'
  setTimeout(() => go('home'), 900)
}
</script>

<template>
  <AuthShell :title="mode === 'app' ? 'Two-step check' : 'Use a recovery code'" :sub="mode === 'app' ? 'Enter the 6-digit code from your authenticator app.' : 'Each code works once. You saved them when you turned on two-step sign-in.'">
    <template #top>
      <button class="btn h-8 px-2.5 text-ink-2 hover:text-ink" @click="go('login')"><Ico name="arrowleft" class="text-[15px]" />Back</button>
    </template>

    <div v-if="mode === 'app'" class="grid gap-5">
      <Otp ref="otp" :state="state" @done="verify" />
      <p class="flex h-5 items-center gap-2 text-[12.5px]" :class="state === 'bad' ? 'text-bad' : state === 'good' ? 'text-good' : 'text-ink-3'">
        <template v-if="state === 'busy'"><Spin :size="13" />Checking the code</template>
        <template v-else-if="state === 'bad'"><Ico name="info" class="text-[14px]" />{{ note || 'That code did not work. Try the newest one.' }}</template>
        <template v-else-if="state === 'good'"><Ico name="check" class="text-[14px]" />Verified. Taking you in.</template>
        <template v-else>You can paste the whole code into the first box.</template>
      </p>
      <Check v-model="trust" label="Trust this browser for 30 days" />
    </div>

    <form v-else class="grid gap-4" @submit.prevent="useRecovery">
      <input v-model="recovery" class="field h-11 text-center font-mono text-[15px] tracking-[0.12em]" placeholder="xxxxx-xxxxx" autofocus />
      <p v-if="state === 'bad'" class="flex items-start gap-2 text-[12.5px] leading-[18px] text-bad"><Ico name="info" class="mt-px text-[14px]" />{{ note || 'That code did not work. Check it and try again.' }}</p>
      <button class="btn btn-primary h-10 w-full justify-center" :disabled="recovery.replace(/\W/g, '').length < 10 || state === 'busy'">
        <Spin v-if="state === 'busy'" />Continue
      </button>
    </form>

    <div class="mt-8 grid gap-2 border-t border-line pt-6">
      <button class="btn btn-quiet h-10 w-full justify-center" @click="go(live ? 'login' : 'home')"><Ico name="fingerprint" class="text-[16px]" />Use a passkey instead</button>
      <button class="btn btn-quiet h-10 w-full justify-center" @click="((mode = mode === 'app' ? 'recovery' : 'app'), (state = 'idle'))">
        <Ico :name="mode === 'app' ? 'key' : 'phone'" class="text-[15px]" />
        {{ mode === 'app' ? 'Use a recovery code' : 'Use your authenticator app' }}
      </button>
    </div>
    <p class="mt-6 text-center text-[12.5px] leading-[19px] text-ink-3">Lost your phone and your codes? <a href="#/404" class="font-medium text-ink hover:text-accent">Ask an admin to reset it</a></p>
  </AuthShell>
</template>
