<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../../components/Ico.vue'
import type { SetupStepId } from '../../lib/api/contract'
import { setup } from '../../lib/api/setup'
import { gameLabel, gameOf } from '../../lib/app/games'
import { loginStyles } from '../../lib/brand'
import { have } from './draft'

const emit = defineEmits<{ open: [step: SetupStepId] }>()

const c = computed(() => setup.value!.checks)
const skipped = (id: SetupStepId) => setup.value!.steps.find((s) => s.id === id)?.state !== 'done'
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`

const rows = computed(() => {
  const b = have.branding!
  const s = have.settings!
  const join = { open: 'Anyone can sign up', invite: 'Sign-up needs an invite', off: 'Only admins can make accounts' }[s.registration]
  const games = [...new Set(have.templates.map((t) => gameOf(t.game)).map((g, i) => (g ? gameLabel(g) : have.templates[i]!.name)))]
  const shown = games.slice(0, 3).join(', ')
  return [
    { id: 'panel' as const, name: 'Your panel', ok: !skipped('panel'), text: skipped('panel') ? `Skipped. It is called ${b.name} and uses the ${loginStyles[b.login.style]} sign-in page.` : `${b.name}, with the ${loginStyles[b.login.style]} sign-in page.` },
    { id: 'access' as const, name: 'Who can join', ok: !skipped('access'), text: skipped('access') ? 'Skipped. Only admins can make accounts and servers for now.' : `${join}. ${s.creation === 'anyone' ? 'Anyone with an account can create servers.' : 'Only admins create servers.'}` },
    { id: 'email' as const, name: 'Email', ok: c.value.mail && !skipped('email'), text: c.value.mail && skipped('email') ? 'There are mail settings, but this step was skipped. Send a test to be sure they work.' : c.value.mail ? `Sent from ${s.mail.from || 'the address set on the server'}.` : 'Not set up. Invites and password resets are not sent until it is.' },
    {
      id: 'node' as const,
      name: 'Your first node',
      ok: c.value.nodesOnline > 0 && c.value.freePorts > 0,
      text: !c.value.nodes ? 'No node is connected, so there is nowhere to run servers yet.' : `${many(c.value.nodesOnline, 'node')} online, ${c.value.freePorts ? `${many(c.value.freePorts, 'free port')}.` : 'no free ports. Servers need at least one.'}`,
    },
    {
      id: 'backups' as const,
      name: 'Backups',
      ok: !skipped('backups'),
      text: c.value.storage ? `Sent to ${have.storages.find((d) => d.isDefault)?.name ?? 'cloud storage'}${skipped('backups') ? ', but this step was skipped. Test it to be sure it works' : ''}.` : 'Kept on the node that runs the server. If the machine is lost, they are lost too.',
    },
    { id: 'games' as const, name: 'Games', ok: c.value.templates > 0, text: c.value.templates ? `${shown}${games.length > 3 ? ` and ${games.length - 3} more` : ''}.` : 'None yet. Add one before you create a server.' },
  ]
})
</script>

<template>
  <div>
    <ul class="divide-y divide-line rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
      <li v-for="r in rows" :key="r.id" class="flex items-start gap-3 py-3 pl-4 pr-2">
        <Ico :name="r.ok ? 'check' : 'info'" class="mt-[3px] text-[14px]" :class="r.ok ? 'text-good' : 'text-ink-2'" />
        <span class="min-w-0 flex-1">
          <span class="block text-[13.5px] font-medium">{{ r.name }}</span>
          <span class="block text-[12.5px] leading-[18px] text-ink-2">{{ r.text }}</span>
        </span>
        <button type="button" class="btn h-8 px-2.5 text-ink-2 hover:text-ink" :aria-label="`${r.ok ? 'Change' : 'Set up'}: ${r.name}`" @click="emit('open', r.id)">{{ r.ok ? 'Change' : 'Set up' }}</button>
      </li>
    </ul>
    <p class="mt-4 text-[12.5px] leading-[18px] text-ink-2">Everything here can be changed later under Admin.</p>
  </div>
</template>
