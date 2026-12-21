<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Spin from '../../shell/ui/Spin.vue'
import { api } from '../../lib/api/client'
import { attempt } from '../../lib/api/attempt'
import type { MyInvite } from '../../lib/api/contract'
import { loadServers } from '../../lib/api/sync'
import { toast } from '../../lib/toast'

const list = ref<MyInvite[]>([])
const busy = ref('')
const load = () =>
  api
    .get<MyInvite[]>('/me/invites')
    .then((r) => (list.value = r))
    .catch(() => {})
void load()

async function answer(i: MyInvite, yes: boolean) {
  if (busy.value) return
  busy.value = i.id
  const ok = await attempt(yes ? 'Could not accept the invite' : 'Could not decline the invite', () => (yes ? api.post(`/me/invites/${i.id}/accept`) : api.del(`/me/invites/${i.id}`)).then(() => true))
  busy.value = ''
  if (!ok) return void load()
  list.value = list.value.filter((x) => x.id !== i.id)
  if (!yes) return void toast({ title: `Declined ${i.server}`, tone: 'info' })
  toast({ title: `You joined ${i.server}`, body: 'It is in your server list now.' })
  loadServers().catch(() => {})
}
const left = (t: string) => {
  const days = Math.ceil((Date.parse(t) - Date.now()) / 864e5)
  return days <= 1 ? 'Ends today' : `${days} days left`
}
</script>

<template>
  <section v-if="list.length" class="sheet mb-4 divide-y divide-line" aria-label="Invites">
    <div v-for="i in list" :key="i.id" class="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-4 py-3 text-[13px]">
      <Ico name="invite" class="shrink-0 text-[15px] text-accent" />
      <p class="min-w-0 flex-1 basis-[200px] leading-[19px] [overflow-wrap:anywhere]"><span class="font-medium">{{ i.by ?? 'Someone' }}</span> invited you to help run <span class="font-medium">{{ i.server }}</span>. <span class="text-ink-2">{{ left(i.expiresAt) }}.</span></p>
      <div class="flex gap-2">
        <button class="btn btn-quiet h-8" :disabled="!!busy" @click="answer(i, false)">Decline</button>
        <button class="btn btn-primary h-8" :disabled="!!busy" @click="answer(i, true)"><Spin v-if="busy === i.id" />Accept</button>
      </div>
    </div>
  </section>
</template>
