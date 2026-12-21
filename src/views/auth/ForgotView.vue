<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import Captcha from '../../shell/ui/Captcha.vue'
import Field from '../../shell/ui/Field.vue'
import Spin from '../../shell/ui/Spin.vue'
import { go } from '../../lib/app/route'
import { toast } from '../../lib/toast'
import { message } from '../../lib/api/client'
import { loadMethods, methods } from '../../lib/api/methods'
import { auth } from '../../lib/api/server'

const email = ref('')
const sent = ref(false)
const busy = ref(false)
const wait = ref(0)
const error = ref('')
const captcha = ref('')
const check = ref<InstanceType<typeof Captcha>>()
const blocked = computed(() => !!methods.value?.captcha && !captcha.value)
onMounted(loadMethods)
let t: ReturnType<typeof setInterval> | undefined

function cooldown() {
  wait.value = 30
  clearInterval(t)
  t = setInterval(() => wait.value > 0 ? wait.value-- : clearInterval(t), 1000)
}

async function ask() {
  try {
    await auth.forgot(email.value.trim(), captcha.value)
    return true
  } catch (e) {
    error.value = message(e)
    return false
  } finally {
    check.value?.reset()
  }
}

async function send() {
  if (!/^\S+@\S+\.\S+$/.test(email.value)) return
  busy.value = true
  error.value = ''
  const ok = await ask()
  busy.value = false
  if (ok) ((sent.value = true), cooldown())
}

async function resend() {
  if (blocked.value) return
  cooldown()
  if (!(await ask())) return toast({ title: 'Could not send another link', body: error.value, tone: 'bad' })
  toast({ title: 'Sent another link', body: email.value })
}
onBeforeUnmount(() => clearInterval(t))
</script>

<template>
  <AuthShell v-if="!sent" title="Reset your password" sub="Enter the email on your account and we will send you a link.">
    <template #top><button class="btn h-8 px-2.5 text-ink-2 hover:text-ink" @click="go('login')"><Ico name="arrowleft" class="text-[15px]" />Sign in</button></template>
    <form class="grid gap-4" @submit.prevent="send">
      <Field label="Email">
        <input v-model="email" class="field h-10 text-[13.5px]" placeholder="you@example.com" autocomplete="email" autofocus />
      </Field>
      <Captcha v-if="methods?.captcha" ref="check" v-model="captcha" :site-key="methods.captcha.siteKey" action="forgot" />
      <p v-if="error" class="flex items-start gap-2 text-[12.5px] leading-[18px] text-bad"><Ico name="info" class="mt-px text-[14px]" />{{ error }}</p>
      <button class="btn btn-primary h-10 w-full justify-center" :disabled="!/^\S+@\S+\.\S+$/.test(email) || busy || blocked"><Spin v-if="busy" />Send reset link</button>
    </form>
    <p class="mt-6 text-center text-[12.5px] text-ink-2">Remembered it? <button class="font-medium text-ink hover:text-accent" @click="go('login')">Sign in</button></p>
  </AuthShell>

  <AuthShell v-else title="Check your inbox">
    <template #top><button class="btn h-8 px-2.5 text-ink-2 hover:text-ink" @click="go('login')"><Ico name="arrowleft" class="text-[15px]" />Sign in</button></template>
    <template #art><Ico name="mail" class="mb-5 text-[26px] text-accent" /></template>
    <p class="-mt-5 text-[14px] leading-[21px] text-ink-2">If <span class="font-medium text-ink">{{ email }}</span> has an account, a reset link is on its way. It works for one hour.</p>
    <div class="mt-7 grid gap-3">
      <Captcha v-if="methods?.captcha" ref="check" v-model="captcha" :site-key="methods.captcha.siteKey" action="forgot" />
      <button class="btn btn-quiet h-10 w-full justify-center" :disabled="wait > 0 || blocked" @click="resend">
        <span class="num">{{ wait > 0 ? `Send again in ${wait}s` : 'Send again' }}</span>
      </button>
    </div>
    <p class="mt-6 text-[12.5px] leading-[19px] text-ink-3">Nothing yet? Check spam, or <button class="font-medium text-ink hover:text-accent" @click="sent = false">try another email</button>.</p>
  </AuthShell>
</template>
