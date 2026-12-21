<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Bone from '../../../components/skel/Bone.vue'
import Panel from '../../../components/ui/Panel.vue'
import { deviceName, endSession, since, userSessions, type AdminSession } from '../../../lib/api/admin-people'
import { endSessions } from '../../../lib/api/admin'
import { message } from '../../../lib/api/client'
import { toast } from '../../../lib/toast'
import type { AdminUser } from '../../../lib/admin/data'

const props = defineProps<{ user: AdminUser; may: boolean }>()
const list = ref<AdminSession[] | null>(null)
const problem = ref('')

async function load() {
  problem.value = ''
  try {
    list.value = await userSessions(props.user.id)
  } catch (e) {
    problem.value = message(e)
  }
}
onMounted(load)

async function end(s: AdminSession) {
  if (!(await endSession(props.user.id, s.id))) return
  list.value = list.value?.filter((x) => x.id !== s.id) ?? null
}
async function endAll() {
  const r = await endSessions(props.user)
  if (!r) return
  toast({ title: `Signed ${props.user.name} out everywhere`, body: `${r.ended} ${r.ended === 1 ? 'session' : 'sessions'} ended.` })
  load()
}
</script>

<template>
  <Panel title="Signed in" flush>
    <template v-if="may && list && list.length > 1" #actions><button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="endAll">End all</button></template>
    <p v-if="problem" class="px-4 py-4 text-[12.5px] text-ink-2">{{ problem }} <button class="font-medium text-ink hover:text-accent" @click="load">Try again</button></p>
    <div v-else-if="!list" class="grid gap-3 px-4 py-4"><Bone v-for="i in 2" :key="i" class="h-8 w-full" /></div>
    <p v-else-if="!list.length" class="px-4 py-4 text-[12.5px] text-ink-2">Not signed in anywhere.</p>
    <ul v-else class="divide-y divide-line text-[12.5px]">
      <li v-for="s in list" :key="s.id" class="flex items-center gap-3 px-4 py-3">
        <span class="min-w-0 flex-1">
          <span class="block truncate font-medium">{{ s.staff ? `${s.staff}, signed in as them` : deviceName(s.userAgent) }}</span>
          <span class="num block truncate text-ink-2">{{ [s.ip, since(s.seenAt)].filter(Boolean).join(' · ') }}</span>
        </span>
        <span v-if="s.current" class="text-ink-2">This one</span>
        <button v-else-if="may" class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="end(s)">End</button>
      </li>
    </ul>
  </Panel>
</template>
