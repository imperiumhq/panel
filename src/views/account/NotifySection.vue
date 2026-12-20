<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import TimePicker from '../../components/ui/TimePicker.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Card from '../../shell/ui/Card.vue'
import Check from '../../shell/ui/Check.vue'
import Field from '../../shell/ui/Field.vue'
import Spin from '../../shell/ui/Spin.vue'
import { toast } from '../../lib/toast'
import Loaded from '../../components/skel/Loaded.vue'
import Bone from '../../components/skel/Bone.vue'
import { live, message } from '../../lib/api/client'
import { accountApi, type NotifyPref } from '../../lib/api/account'

const cols = ['Email', 'Panel', 'Discord'] as const
type Col = (typeof cols)[number]
const rows = reactive<{ n: string; d: string; on: Record<Col, boolean>; event?: NotifyPref['event'] }[]>([
  { n: 'Server crashed', d: 'Stopped without being asked to', on: { Email: true, Panel: true, Discord: true } },
  { n: 'Backup finished', d: 'Scheduled and manual', on: { Email: false, Panel: true, Discord: false } },
  { n: 'Backup failed', d: 'Includes offsite uploads', on: { Email: true, Panel: true, Discord: true } },
  { n: 'Update available', d: 'Server software and the panel', on: { Email: false, Panel: true, Discord: false } },
  { n: 'New sign-in', d: 'From a browser we have not seen', on: { Email: true, Panel: true, Discord: false } },
  { n: 'Invites', d: 'Someone added you to a server', on: { Email: true, Panel: true, Discord: false } },
  { n: 'Node offline', d: 'A machine your servers run on', on: { Email: true, Panel: true, Discord: true } },
  { n: 'Weekly summary', d: 'Players, uptime and usage', on: { Email: true, Panel: false, Discord: false } },
])

const words: Record<NotifyPref['event'], [string, string]> = {
  crash: ['Server crashed', 'Stopped without being asked to'],
  backup: ['Backups', 'Finished and failed, scheduled and manual'],
  update: ['Update available', 'Server software and the panel'],
  login: ['New sign-in', 'From a browser we have not seen'],
  invite: ['Invites', 'Someone added you to a server'],
  node: ['Node offline', 'A machine your servers run on'],
}
const ready = ref(!live)
if (live) rows.splice(0)
let saveTimer: ReturnType<typeof setTimeout> | undefined

onMounted(async () => {
  if (!live) return
  try {
    const prefs = await accountApi.prefs()
    rows.splice(0, rows.length, ...prefs.map((p) => ({ n: words[p.event]?.[0] ?? p.event, d: words[p.event]?.[1] ?? '', event: p.event, on: { Email: p.email, Panel: p.push, Discord: p.discord } })))
    ready.value = true
  } catch (e) {
    toast({ title: 'Could not load your notification settings', body: message(e), tone: 'bad' })
  }
})

watch(
  rows,
  () => {
    if (!live || !ready.value) return
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      const prefs = rows.filter((r) => r.event).map((r) => ({ event: r.event!, email: r.on.Email, push: r.on.Panel, discord: r.on.Discord }))
      accountApi.savePrefs(prefs).catch((e) => toast({ title: 'Could not save that', body: message(e), tone: 'bad' }))
    }, 500)
  },
  { deep: true },
)

const hook = ref('https://discord.com/api/webhooks/1204…/Xk9q')
const testing = ref(false)
const quiet = ref(true)
const from = ref('23:00')
const to = ref('07:30')

function test() {
  testing.value = true
  setTimeout(() => {
    testing.value = false
    toast({ title: 'Test sent to Discord', body: 'Check #server-alerts.' })
  }, 900)
}

function col(c: Col) {
  const all = rows.every((r) => r.on[c])
  rows.forEach((r) => (r.on[c] = !all))
}
</script>

<template>
  <div class="grid gap-4">
    <Loaded id="acct-notify">
      <template #skeleton>
        <div class="grid gap-4">
          <Card title="What to send, and where" body="Crashes and failed backups always show in the panel." flush>
            <div class="overflow-hidden">
              <table class="w-full min-w-[340px] text-[13px]">
                <thead>
                  <tr class="border-b border-line text-[12px] text-ink-3">
                    <th class="py-2.5 pl-4 text-left font-normal sm:pl-5">Event</th>
                    <th v-for="c in cols" :key="c" class="w-[60px] py-2.5 font-normal last:pr-2 sm:w-[84px] sm:last:pr-3"><span class="px-1.5 py-0.5">{{ c }}</span></th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-line">
                  <tr v-for="r in rows" :key="r.n">
                    <td class="py-3 pl-4 pr-2 sm:pl-5 sm:pr-3">
                      <div class="font-medium">{{ r.n }}</div>
                      <div class="text-[12px] text-ink-3">{{ r.d }}</div>
                    </td>
                    <td v-for="c in 3" :key="c" class="last:pr-2 sm:last:pr-3">
                      <div class="grid place-items-center"><Bone class="size-4" /></div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <template #foot>
              <span class="text-[12.5px] text-ink-3">Changes save as you go.</span>
            </template>
          </Card>
          <Card title="Discord" body="Post alerts to a channel with a webhook.">
            <Field label="Webhook URL" hint="Channel settings, Integrations, Webhooks, New webhook.">
              <div class="flex gap-2">
                <div class="field flex h-9 min-w-0 flex-1 items-center"><Bone class="h-3 w-3/4" /></div>
                <button class="btn btn-quiet h-9 shrink-0" tabindex="-1"><Ico name="send" class="text-[14px]" />Send test</button>
              </div>
            </Field>
          </Card>
          <Card title="Quiet hours" body="Hold emails and Discord posts overnight. Crashes and node outages still come through.">
            <div class="flex flex-wrap items-center gap-3">
              <Bone class="h-5 w-[34px] !rounded-full" />
              <span class="flex items-center text-[13px]">&#8203;<Bone class="h-3 w-6" /></span>
              <div class="flex items-center gap-2 sm:ml-auto">
                <span class="text-[12.5px] text-ink-3">From</span>
                <Bone class="h-9 w-[78px]" />
                <span class="text-[12.5px] text-ink-3">to</span>
                <Bone class="h-9 w-[78px]" />
              </div>
            </div>
          </Card>
        </div>
      </template>
      <div class="grid gap-4">
        <Card title="What to send, and where" body="Crashes and failed backups always show in the panel." flush>
          <div class="scroll-thin overflow-x-auto">
            <table class="w-full min-w-[340px] text-[13px]">
              <thead>
                <tr class="border-b border-line text-[12px] text-ink-3">
                  <th class="py-2.5 pl-4 text-left font-normal sm:pl-5">Event</th>
                  <th v-for="c in cols" :key="c" class="w-[60px] py-2.5 font-normal last:pr-2 sm:w-[84px] sm:last:pr-3">
                    <button class="rounded-[var(--r-sm)] px-1.5 py-0.5 hover:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)] hover:text-ink" :title="`Toggle all ${c}`" @click="col(c)">{{ c }}</button>
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-line">
                <tr v-for="r in rows" :key="r.n">
                  <td class="py-3 pl-4 pr-2 sm:pl-5 sm:pr-3">
                    <div class="font-medium">{{ r.n }}</div>
                    <div class="text-[12px] text-ink-3">{{ r.d }}</div>
                  </td>
                  <td v-for="c in cols" :key="c" class="last:pr-2 sm:last:pr-3">
                    <div class="grid place-items-center"><Check v-model="r.on[c]" :aria-label="`${r.n} by ${c}`" /></div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <template #foot>
            <span class="text-[12.5px] text-ink-3">Changes save as you go.</span>
          </template>
        </Card>

        <Card v-if="!live" title="Discord" body="Post alerts to a channel with a webhook.">
          <Field label="Webhook URL" hint="Channel settings, Integrations, Webhooks, New webhook.">
            <div class="flex gap-2">
              <input v-model="hook" class="field h-9 min-w-0 flex-1 font-mono text-[12px]" placeholder="https://discord.com/api/webhooks/…" />
              <button class="btn btn-quiet h-9 shrink-0" :disabled="!hook || testing" @click="test"><Spin v-if="testing" /><Ico v-else name="send" class="text-[14px]" />Send test</button>
            </div>
          </Field>
        </Card>

        <Card v-if="!live" title="Quiet hours" body="Hold emails and Discord posts overnight. Crashes and node outages still come through.">
          <div class="flex flex-wrap items-center gap-3">
            <Toggle v-model="quiet" />
            <span class="text-[13px]" :class="quiet ? 'text-ink' : 'text-ink-3'">{{ quiet ? 'On' : 'Off' }}</span>
            <div class="flex items-center gap-2 transition-opacity sm:ml-auto" :class="!quiet && 'pointer-events-none opacity-40'">
              <span class="text-[12.5px] text-ink-3">From</span>
              <TimePicker v-model="from" class="h-9" />
              <span class="text-[12.5px] text-ink-3">to</span>
              <TimePicker v-model="to" class="h-9" />
            </div>
          </div>
        </Card>
      </div>
    </Loaded>
  </div>
</template>
