<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../Ico.vue'
import PromptDialog from './PromptDialog.vue'
import { close, deviceCode, done, inject, prompt } from '../../lib/prompts'
import { toast } from '../../lib/toast'

const code = deviceCode(prompt.line)
const url = 'https://oauth.accounts.hytale.com/device'
const copied = ref(false)
const busy = ref(false)
const error = ref('')
let tries = 0

function copy() {
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
  navigator.clipboard?.writeText(code).catch(() => (copied.value = false))
}

function check() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  setTimeout(() => {
    busy.value = false
    if (tries++ === 0) {
      error.value = 'Hytale hasn’t seen the code yet. Finish signing in on the page, then check again.'
      return
    }
    done()
    inject('INFO', '[HytaleServer] Signed in as luckyz. Token saved, the server keeps it after restarts.')
    toast({ title: 'Signed in to Hytale', body: 'The server is online now' })
  }, 1100)
}
</script>

<template>
  <PromptDialog
    title="Sign the server in to Hytale"
    body="Hytale servers sign in with a Hytale account once. Open the page, enter this code, then come back."
    icon="login"
    tone="accent"
    confirm="I signed in"
    busy-label="Checking"
    :busy="busy"
    :error="error"
    @later="close"
    @confirm="check"
  >
    <button class="copyable group !mx-0 flex w-full items-center gap-3 rounded-[var(--r-inner)] bg-well !px-3.5 !py-3" @click="copy">
      <span class="font-mono text-[20px] font-medium tracking-[0.12em]">{{ code }}</span>
      <span class="ml-auto flex items-center gap-1.5 text-[12.5px] text-ink-2 group-hover:text-ink"><Ico :name="copied ? 'check' : 'copy'" class="text-[14px]" />{{ copied ? 'Copied' : 'Copy' }}</span>
    </button>
    <a class="mt-3 inline-flex items-center gap-1 text-[13px] text-accent hover:underline" :href="url" target="_blank" rel="noopener">Open the sign-in page<Ico name="popout" class="text-[13px]" /></a>
  </PromptDialog>
</template>
