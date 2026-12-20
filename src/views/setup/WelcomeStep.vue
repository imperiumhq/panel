<script setup lang="ts">
import Ico, { type IconRole } from '../../components/Ico.vue'
import Select from '../../components/ui/Select.vue'
import Field from '../../shell/ui/Field.vue'
import { go } from '../../lib/app/route'
import { setup } from '../../lib/app/setup'

const plan: { i: IconRole; n: string }[] = [
  { i: 'shield', n: 'Check this machine' },
  { i: 'players', n: 'Make your admin account' },
  { i: 'lock', n: 'Set the address and HTTPS' },
  { i: 'mail', n: 'Connect email' },
  { i: 'server', n: 'Add your first node' },
  { i: 'gamepad', n: 'Start your first server' },
]
const langs = [
  { value: 'en', label: 'English' },
  { value: 'de', label: 'Deutsch' },
  { value: 'fr', label: 'Français' },
  { value: 'es', label: 'Español' },
  { value: 'pt', label: 'Português' },
  { value: 'nl', label: 'Nederlands' },
]
const zones = ['Europe/Berlin', 'Europe/London', 'Europe/Helsinki', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Asia/Singapore', 'Australia/Sydney'].map((z) => ({ value: z, label: z.replace('_', ' ').replace('/', ' / ') }))
</script>

<template>
  <div class="grid gap-6">
    <ul class="iq-rise grid gap-x-6 gap-y-2.5 sm:grid-cols-2" style="--d: 290ms">
      <li v-for="(p, i) in plan" :key="p.n" class="flex items-center gap-2.5 text-[13px] text-ink-2">
        <span class="num w-4 text-right font-mono text-[11.5px] text-ink-3">{{ i + 1 }}</span>
        <Ico :name="p.i" class="text-[15px] text-ink-3" />
        {{ p.n }}
      </li>
    </ul>
    <div class="iq-rise grid gap-4 border-t border-line pt-5 sm:grid-cols-2" style="--d: 330ms">
      <Field label="Language"><Select v-model="setup.lang" :options="langs" class="h-9" /></Field>
      <Field label="Time zone" hint="Used for schedules and logs."><Select v-model="setup.tz" :options="zones" class="h-9" /></Field>
    </div>
    <div class="iq-rise flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[var(--r-inner)] px-4 py-3.5 shadow-[inset_0_0_0_1px_var(--color-line)]" style="--d: 370ms">
      <Ico name="swap" class="text-[16px] text-accent" />
      <div class="min-w-0 flex-1 basis-[200px] text-[13px] leading-[19px]">
        <p class="font-medium">Importing from Pterodactyl or Pelican?</p>
        <p class="text-ink-2">Bring your users, servers and eggs over. Your old nodes keep running.</p>
      </div>
      <button class="btn btn-quiet" @click="go('import')">Import instead</button>
    </div>
  </div>
</template>
