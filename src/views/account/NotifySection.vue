<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import Card from '../../shell/ui/Card.vue'
import Check from '../../shell/ui/Check.vue'
import { toast } from '../../lib/toast'
import Loaded from '../../components/skel/Loaded.vue'
import Bone from '../../components/skel/Bone.vue'
import { message } from '../../lib/api/client'
import { accountApi, type NotifyPref } from '../../lib/api/account'

const cols = ['Email', 'Panel', 'Discord'] as const
type Col = (typeof cols)[number]
const rows = reactive<{ n: string; d: string; on: Record<Col, boolean>; event?: NotifyPref['event'] }[]>([])

const words: Record<NotifyPref['event'], [string, string]> = {
  crash: ['Server crashed', 'Stopped without being asked to'],
  backup: ['Backups', 'Finished and failed, scheduled and manual'],
  update: ['Update available', 'Server software and the panel'],
  login: ['New sign-in', 'From a browser we have not seen'],
  invite: ['Invites', 'Someone added you to a server'],
  node: ['Node offline', 'A machine your servers run on'],
}
const ready = ref(false)
let saveTimer: ReturnType<typeof setTimeout> | undefined

onMounted(async () => {
  try {
    const prefs = await accountApi.prefs()
    rows.splice(0, rows.length, ...prefs.map((p) => ({ n: words[p.event]?.[0] ?? p.event, d: words[p.event]?.[1] ?? '', event: p.event, on: { Email: p.email, Panel: p.push, Discord: p.discord } })))
    ready.value = true
  } catch (e) {
    toast({ title: 'Could not load your notification settings', body: message(e), tone: 'bad' })
    ready.value = true
  }
})

watch(
  rows,
  () => {
    if (!ready.value) return
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      const prefs = rows.filter((r) => r.event).map((r) => ({ event: r.event!, email: r.on.Email, push: r.on.Panel, discord: r.on.Discord }))
      accountApi.savePrefs(prefs).catch((e) => toast({ title: 'Could not save that', body: message(e), tone: 'bad' }))
    }, 500)
  },
  { deep: true },
)

function col(c: Col) {
  const all = rows.every((r) => r.on[c])
  rows.forEach((r) => (r.on[c] = !all))
}
</script>

<template>
  <div class="grid gap-4">
    <Loaded :until="ready">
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
                  <tr v-for="i in 6" :key="i">
                    <td class="py-3 pl-4 pr-2 sm:pl-5 sm:pr-3">
                      <div class="flex items-center text-[13px]">&#8203;<Bone class="h-3 w-32" /></div>
                      <div class="flex items-center text-[12px]">&#8203;<Bone class="h-2.5 w-44" /></div>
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
      </div>
    </Loaded>
  </div>
</template>
