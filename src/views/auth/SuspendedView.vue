<script setup lang="ts">
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import { go } from '../../lib/app/route'

const rows = [
  ['Account', 'luckyz'],
  ['Since', '14 December 2026'],
  ['Reason', 'Unpaid invoice #1042'],
  ['Your servers', 'Stopped, files kept for 30 days'],
]
</script>

<template>
  <AuthShell title="Your account is paused" sub="An admin suspended it. You can't start servers or open files until it is lifted.">
    <template #art><Ico name="ban" class="mb-5 text-[26px] text-bad" /></template>
    <dl class="divide-y divide-line rounded-[var(--r-inner)] text-[13px] shadow-[inset_0_0_0_1px_var(--color-line)]">
      <div v-for="[k, v] in rows" :key="k" class="flex gap-4 px-3.5 py-2.5">
        <dt class="w-[104px] shrink-0 text-ink-3">{{ k }}</dt>
        <dd class="min-w-0 text-ink">{{ v }}</dd>
      </div>
    </dl>
    <div class="mt-7 flex gap-2">
      <button class="btn btn-quiet h-10 justify-center px-4" @click="go('login')"><Ico name="logout" class="text-[15px]" />Sign out</button>
      <a href="mailto:support@example.net" class="btn btn-primary h-10 flex-1 justify-center"><Ico name="mail" class="text-[15px]" />Contact support</a>
    </div>
    <p class="mt-6 text-[12.5px] leading-[19px] text-ink-3">Paid already? It can take a few minutes to lift. <button class="font-medium text-ink hover:text-accent" @click="go('home')">Check again</button></p>
  </AuthShell>
</template>
