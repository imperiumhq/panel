<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../Ico.vue'
import Panel from '../ui/Panel.vue'
import Select from '../ui/Select.vue'
import { serverActions, type AdminState, type Broadcast } from '../../lib/gameadmin'
import { toast } from '../../lib/toast'
import { currentId } from '../../lib/app/data'
import { live } from '../../lib/api/health'
import { can } from '../../lib/api/settings'
import { command, saveBroadcasts, say as sayAll } from '../../lib/api/players'

const server = currentId.value

const props = defineProps<{ state: AdminState }>()

const online = computed(() => props.state.players.filter((p) => p.online).length)
const message = ref('')
const sent = ref(false)
const sending = ref(false)
async function say() {
  const m = message.value.trim()
  if (!m || sending.value) return
  sending.value = true
  const ok = await sayAll(server, m)
  sending.value = false
  if (!ok) return
  message.value = ''
  sent.value = true
  setTimeout(() => (sent.value = false), 1400)
}

const draft = ref('')
const every = ref(30)
async function addBroadcast() {
  const m = draft.value.trim()
  if (!m) return
  if (!(await saveBroadcasts(props.state, [...props.state.broadcasts, { id: Date.now(), message: m, every: every.value }]))) return
  draft.value = ''
  toast({ title: 'Timed message added', body: `Sent every ${every.value} minutes while the server runs.` })
}
async function removeBroadcast(b: Broadcast) {
  const before = [...props.state.broadcasts]
  if (!(await saveBroadcasts(props.state, before.filter((x) => x !== b)))) return
  toast({ title: 'Timed message removed', action: { label: 'Undo', run: () => void saveBroadcasts(props.state, before) } })
}

const acts = computed(() => serverActions(props.state.game))
const running = ref<string | null>(null)
async function act(id: string) {
  const a = acts.value.find((x) => x.id === id)
  if (!a || running.value) return
  running.value = id
  if (!(await command(server, a.cmd))) return void (running.value = null)
  running.value = null
  toast({ title: `Sent: ${a.label}`, body: 'The console shows what the server says.' })
}
</script>

<template>
  <div class="grid h-max gap-4">
    <Panel title="Say to everyone" flush>
      <form class="flex gap-2 p-4" @submit.prevent="say">
        <input v-model="message" class="field min-w-0 flex-1" :disabled="!live() || !can('players.message')" :placeholder="!live() ? 'The server is not running' : online ? `${online} ${online === 1 ? 'player' : 'players'} will see this` : 'Say something in chat'" aria-label="Say to everyone" />
        <button class="btn btn-primary h-8" :disabled="!message.trim() || sending || !live() || !can('players.message')">{{ sent ? 'Sent' : 'Send' }}</button>
      </form>
    </Panel>

    <Panel title="Timed messages" flush>
      <div class="divide-y divide-line">
        <div v-for="b in state.broadcasts" :key="b.id" class="flex items-start gap-3 px-4 py-3">
          <Ico name="megaphone" class="mt-0.5 shrink-0 text-[14px] text-ink-2" />
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] leading-[19px]">{{ b.message }}</span>
            <span class="block text-[12px] text-ink-2">Every {{ b.every }} minutes</span>
          </span>
          <button class="icon-btn -mr-1.5 -mt-1" title="Remove" aria-label="Remove" :disabled="!can('players.message')" @click="removeBroadcast(b)"><Ico name="trash" class="text-[14px]" /></button>
        </div>
        <p v-if="!state.broadcasts.length" class="px-4 py-3 text-[12.5px] text-ink-2">Nothing yet. Add a message to send it on a loop.</p>
        <form class="grid gap-2 p-4" @submit.prevent="addBroadcast">
          <input v-model="draft" class="field w-full" placeholder="Join our Discord: discord.gg/…" />
          <div class="flex gap-2">
            <Select v-model="every" class="min-w-0 flex-1" :options="[10, 15, 30, 60, 120].map((m) => ({ value: m, label: `Every ${m} minutes` }))" />
            <button class="btn btn-quiet h-8" :disabled="!draft.trim() || !can('players.message')">Add</button>
          </div>
        </form>
      </div>
    </Panel>

    <Panel title="Server" flush>
      <div class="divide-y divide-line">
        <div v-for="a in acts" :key="a.id" class="flex items-center gap-3 px-4 py-2.5">
          <Ico :name="a.icon" class="shrink-0 text-[14px] text-ink-2" />
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">{{ a.label }}</span>
            <span class="block text-[12px] text-ink-2">{{ a.hint }}</span>
          </span>
          <button class="btn btn-quiet h-7 shrink-0 px-2.5 text-[12.5px]" :disabled="!!running || !live() || !can('console.send')" @click="act(a.id)">
            <span v-if="running === a.id" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            <template v-else>Run</template>
          </button>
        </div>
      </div>
    </Panel>
  </div>
</template>
