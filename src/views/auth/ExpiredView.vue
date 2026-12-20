<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import { go } from '../../lib/app/route'

const pass = ref('')
const busy = ref(false)
function back() {
  if (!pass.value) return
  busy.value = true
  setTimeout(() => go('home'), 800)
}
</script>

<template>
  <AuthShell title="Your session ended" sub="We sign you out after 12 hours away, to keep your servers safe. Pick up where you left off.">
    <template #art><Ico name="hourglass" class="mb-5 text-[26px] text-warn" /></template>
    <form class="grid gap-4" @submit.prevent="back">
      <div class="flex items-center gap-3 rounded-[var(--r-inner)] px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--color-line)]">
        <span class="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-[12px] font-semibold text-ground">LZ</span>
        <span class="min-w-0 flex-1">
          <span class="block text-[13.5px] font-medium">luckyz</span>
          <span class="block truncate text-[12.5px] text-ink-3">luckyz@example.net</span>
        </span>
        <button type="button" class="text-[12.5px] text-ink-3 hover:text-ink" @click="go('login')">Switch</button>
      </div>
      <Password v-model="pass" />
      <button class="btn btn-primary h-10 w-full justify-center" :disabled="!pass || busy"><Spin v-if="busy" />Continue as luckyz</button>
    </form>
    <div class="my-6 flex items-center gap-3 text-[12px] text-ink-3"><span class="h-px flex-1 bg-line" />or<span class="h-px flex-1 bg-line" /></div>
    <button class="btn btn-quiet h-10 w-full justify-center" @click="go('home')"><Ico name="fingerprint" class="text-[16px]" />Use a passkey</button>
  </AuthShell>
</template>
