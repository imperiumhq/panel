<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Bone from '../../components/skel/Bone.vue'
import Loaded from '../../components/skel/Loaded.vue'
import TimePicker from '../../components/ui/TimePicker.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Card from '../../shell/ui/Card.vue'
import Check from '../../shell/ui/Check.vue'
import Note from '../../shell/ui/Note.vue'
import Spin from '../../shell/ui/Spin.vue'
import { accountApi, type NotifyPref } from '../../lib/api/account'
import { attempt } from '../../lib/api/attempt'
import { message } from '../../lib/api/client'
import type { NoticeKind, NotificationSettings } from '../../lib/api/contract'
import { demo } from '../../lib/api/demo'
import { user } from '../../lib/api/session'
import { go } from '../../lib/app/route'
import { toast } from '../../lib/toast'

const cols = [{ id: 'push', n: 'Panel' }, { id: 'email', n: 'Email' }, { id: 'discord', n: 'Discord' }] as const
type Col = (typeof cols)[number]['id']

const words: Record<NoticeKind, [string, string]> = {
  crash: ['Crashes', 'A server stopped by itself'],
  backup: ['Backups', 'One failed, or did not reach the storage'],
  update: ['Finished and failed work', 'Installs, version changes, schedules and imports'],
  login: ['New sign-in', 'From a browser you have not used here before'],
  invite: ['Access', 'Someone invited you, or accepted your invite'],
  node: ['Machines', 'A server moved, or a node went away'],
  plugin: ['Plugins and webhooks', 'One was turned off because of a problem'],
}

const s = ref<NotificationSettings | null>(null)
const problem = ref('')
async function load() {
  problem.value = ''
  try {
    s.value = await accountApi.prefs()
  } catch (e) {
    problem.value = message(e)
  }
}
onMounted(load)

const usable = computed(() => ({ push: true, email: !!s.value?.email.ready, discord: !!s.value?.discord.set }))

async function keep(next: NotifyPref[], was: NotifyPref[]) {
  s.value!.prefs = next
  const r = await attempt('Could not save that', () => accountApi.savePrefs({ prefs: next.filter((p, i) => JSON.stringify(p) !== JSON.stringify(was[i])) }))
  if (!r) s.value!.prefs = was
}
const set = (event: NoticeKind, c: Col, on: boolean) => keep(s.value!.prefs.map((p) => (p.event === event ? { ...p, [c]: on } : p)), s.value!.prefs)
function flip(c: Col) {
  const all = s.value!.prefs.every((p) => p[c])
  keep(s.value!.prefs.map((p) => ({ ...p, [c]: !all })), s.value!.prefs)
}

const busy = ref('')
const hook = ref('')
const replacing = ref(false)
const errors = reactive<Record<string, string>>({})
async function saveHook(url: string | null) {
  busy.value = 'hook'
  const r = await attempt('Could not save the webhook', () => accountApi.savePrefs({ webhookUrl: url }), errors)
  busy.value = ''
  if (!r) return
  s.value = r
  hook.value = ''
  replacing.value = false
  if (url) toast({ title: 'Webhook saved', body: 'Tick what should go to Discord below.' })
}
async function test(channel: 'email' | 'discord') {
  busy.value = channel
  const r = await attempt('The test did not arrive', () => accountApi.testNotice(channel))
  busy.value = ''
  if (r) toast({ title: 'Test sent', body: channel === 'email' ? user.value?.email : 'Look in your Discord channel.' })
  if (channel === 'discord') load()
}

const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
async function quiet(v: { from: string; to: string } | null) {
  const r = await attempt('Could not save the quiet hours', () => accountApi.savePrefs({ quietHours: v && { ...v, tz: s.value?.quietHours?.tz ?? (user.value?.timeZone && user.value.timeZone !== 'UTC' ? user.value.timeZone : zone) } }))
  if (r) s.value = r
}
const from = computed({ get: () => s.value?.quietHours?.from ?? '22:00', set: (v) => quiet({ from: v, to: to.value }) })
const to = computed({ get: () => s.value?.quietHours?.to ?? '08:00', set: (v) => quiet({ from: from.value, to: v }) })
</script>

<template>
  <Note v-if="problem" tone="bad" title="Could not load your notification settings" :body="problem"><template #action><button class="btn btn-quiet h-8" @click="load">Try again</button></template></Note>
  <Loaded v-else :until="!!s">
    <template #skeleton><div class="sheet grid gap-4 p-5"><Bone v-for="i in 7" :key="i" class="h-7 w-full" /></div></template>
    <div v-if="s" class="grid gap-4">
      <Card title="Where they go" flush>
        <ul class="divide-y divide-line text-[13px]">
          <li class="flex flex-wrap items-center gap-3 px-5 py-3.5">
            <Ico name="mail" class="text-[15px] text-ink-3" />
            <div class="min-w-0 flex-1">
              <div class="font-medium">Email</div>
              <div class="truncate text-[12.5px] text-ink-2">{{ s.email.ready ? user?.email : s.email.reason === 'off' ? 'This panel can not send email yet.' : 'Confirm your email address first.' }}</div>
            </div>
            <button v-if="s.email.ready && !demo.on" class="btn btn-quiet h-8" :disabled="!!busy" @click="test('email')"><Spin v-if="busy === 'email'" />Send a test</button>
            <button v-else-if="s.email.reason === 'unverified'" class="btn btn-quiet h-8" @click="go('account/profile')">Open profile</button>
          </li>
          <li class="px-5 py-3.5">
            <div class="flex flex-wrap items-center gap-3">
              <Ico name="message" class="text-[15px] text-ink-3" />
              <div class="min-w-0 flex-1"><div class="font-medium">Discord</div><div class="text-[12.5px] text-ink-2">{{ s.discord.set ? 'Goes to the channel of your webhook.' : 'In a channel: Edit, Integrations, Webhooks, New, then copy its link.' }}</div></div>
              <template v-if="s.discord.set && !replacing && !demo.on">
                <button class="btn btn-quiet h-8" :disabled="!!busy" @click="test('discord')"><Spin v-if="busy === 'discord'" />Send a test</button>
                <button class="btn btn-quiet h-8" @click="replacing = true">Replace</button>
                <button class="btn h-8 text-ink-2 hover:text-ink" :disabled="!!busy" @click="saveHook(null)">Remove</button>
              </template>
            </div>
            <p v-if="s.discord.error" class="mt-2 flex items-start gap-1.5 text-[12.5px] leading-[18px] text-ink-2"><Ico name="warning" class="mt-0.5 shrink-0 text-[13px] text-bad" />{{ s.discord.error }}</p>
            <form v-if="(!s.discord.set || replacing) && !demo.on" class="mt-3 flex flex-wrap gap-2" @submit.prevent="hook.trim() && saveHook(hook.trim())">
              <input v-model="hook" type="password" class="field h-9 min-w-0 flex-1 font-mono text-[12.5px]" placeholder="https://discord.com/api/webhooks/..." autocomplete="off" spellcheck="false" aria-label="Discord webhook link" />
              <button class="btn btn-primary h-9" :disabled="!hook.trim() || !!busy"><Spin v-if="busy === 'hook'" />Save</button>
              <button v-if="replacing" type="button" class="btn btn-quiet h-9" @click="replacing = false">Cancel</button>
              <p v-if="errors.webhookUrl" class="w-full text-[12px] text-bad">{{ errors.webhookUrl }}</p>
            </form>
          </li>
        </ul>
      </Card>

      <Card title="What to send" flush>
        <div class="scroll-thin overflow-x-auto">
          <table class="w-full min-w-[340px] text-[13px]">
            <thead>
              <tr class="border-b border-line text-[12px] text-ink-2">
                <th class="py-2.5 pl-4 text-left font-normal sm:pl-5">Event</th>
                <th v-for="c in cols" :key="c.id" class="w-[60px] py-2.5 font-normal last:pr-2 sm:w-[84px] sm:last:pr-3">
                  <button class="rounded-[var(--r-sm)] px-1.5 py-0.5 hover:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)] hover:text-ink disabled:opacity-45" :disabled="!usable[c.id] || demo.on" :title="`All or none by ${c.n}`" @click="flip(c.id)">{{ c.n }}</button>
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              <tr v-for="p in s.prefs" :key="p.event">
                <td class="py-3 pl-4 pr-2 sm:pl-5 sm:pr-3"><div class="font-medium">{{ words[p.event][0] }}</div><div class="text-[12.5px] leading-[17px] text-ink-2">{{ words[p.event][1] }}</div></td>
                <td v-for="c in cols" :key="c.id" class="last:pr-2 sm:last:pr-3">
                  <div class="grid place-items-center"><Check :model-value="usable[c.id] && p[c.id]" :disabled="!usable[c.id] || demo.on" :aria-label="`${words[p.event][0]} by ${c.n}`" @update:model-value="(v: boolean) => set(p.event, c.id, v)" /></div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <template #foot><span class="text-[12.5px] text-ink-2">Saved as you go. When a lot happens at once, you get one message every five minutes.</span></template>
      </Card>

      <Card flush>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
          <div class="min-w-0 flex-1 basis-[220px]"><div class="text-[13px] font-medium">Quiet hours</div><div class="text-[12.5px] leading-[18px] text-ink-2">{{ s.quietHours ? `Email and Discord wait until they are over (${s.quietHours.tz}).` : 'Hold email and Discord back at night.' }}</div></div>
          <div v-if="s.quietHours" class="flex items-center gap-2 text-[13px]"><TimePicker v-model="from" />to<TimePicker v-model="to" /></div>
          <Toggle :model-value="!!s.quietHours" :disabled="demo.on" aria-label="Quiet hours" @update:model-value="(v: boolean) => quiet(v ? { from, to } : null)" />
        </div>
      </Card>
    </div>
  </Loaded>
</template>
