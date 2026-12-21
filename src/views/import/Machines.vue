<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import Cmd from '../../shell/ui/Cmd.vue'
import Field from '../../shell/ui/Field.vue'
import Spin from '../../shell/ui/Spin.vue'
import Ask from './Ask.vue'
import { commandsFor, im, moveServer, putBack, type Commands } from './store'
import type { ImportView, Machine } from './types'

const props = defineProps<{ view: ImportView }>()
type Server = Machine['servers'][number]

const shown = ref<string[]>([])
const commands = ref<Commands | null>(null)
const sending = ref<Server | null>(null)
const back = ref<Server | null>(null)
const target = ref('')

const toggle = (id: string) => (shown.value = shown.value.includes(id) ? shown.value.filter((x) => x !== id) : [...shown.value, id])
const targets = computed(() => (im.data?.targets ?? []).map((t) => ({ value: t.id, label: t.name })))
const here = (m: Machine) => m.servers.filter((s) => s.state === 'imperium' || s.state === 'elsewhere').length

function status(m: Machine): { text: string; tone: 'good' | 'warn' | 'busy' | 'idle' } {
  const t = m.takeover
  const count = `${here(m)} of ${m.servers.length} servers run on Imperium`
  if (!t) return m.linked ? { text: m.online ? 'Runs Imperium' : 'Runs Imperium, but it is offline right now', tone: m.online ? 'good' : 'warn' } : { text: 'Runs Wings', tone: 'idle' }
  if (t.state === 'waiting') return { text: 'Waiting for the command to run on the machine', tone: 'idle' }
  if (t.state === 'checked') return { text: 'Checked. Nothing has changed on it yet', tone: 'idle' }
  if (t.state === 'paired' || t.state === 'moving') return { text: `Moving, ${count}`, tone: 'busy' }
  if (t.state === 'rolling_back') return { text: 'Going back to Wings', tone: 'busy' }
  if (t.state === 'rolled_back') return { text: 'Back on Wings', tone: 'idle' }
  if (t.state === 'partly') return { text: `Not finished, ${count}`, tone: 'warn' }
  if (t.state === 'failed') return { text: 'Stopped', tone: 'warn' }
  return m.online ? { text: 'Runs Imperium', tone: 'good' } : { text: 'Moved, but it does not answer right now', tone: 'warn' }
}

const stateText: Record<Server['state'], string> = { wings: 'On Wings', moving: 'Moving', imperium: 'On Imperium', failed: 'Did not move', elsewhere: 'Moved' }
const mb = (n: number) => (n > 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} GB` : `${Math.round(n / 1024 ** 2)} MB`)

async function show(m: Machine) {
  commands.value = (await commandsFor(m.id)) ?? null
}

function startMove(s: Server) {
  target.value = targets.value[0]?.value ?? ''
  sending.value = s
}

async function move() {
  const s = sending.value
  if (!s || !target.value) return
  sending.value = null
  await moveServer(s.id, target.value)
}

async function putItBack() {
  const s = back.value
  back.value = null
  if (s) await putBack(s.id)
}

const canMove = (m: Machine, s: Server) => m.canSend && (s.state === 'wings' || s.state === 'failed') && targets.value.length > 0 && !!props.view.hasKey
</script>

<template>
  <Panel title="Move the machines" flush>
    <p class="border-b border-line px-4 py-3.5 text-[13px] leading-[19px] text-ink-2">
      Take one machine at a time. Files stay where they are, and each running server restarts once. Turn on maintenance mode in the old panel first, so nobody changes things there.
    </p>
    <div v-for="m in view.machines" :key="m.id" class="border-b border-line last:border-b-0">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5">
        <div class="flex min-w-0 flex-1 basis-[240px] items-start gap-3">
          <span class="grid size-[18px] shrink-0 place-items-center">
            <Spin v-if="status(m).tone === 'busy'" class="text-accent" />
            <Ico v-else :name="status(m).tone === 'good' ? 'check' : status(m).tone === 'warn' ? 'warning' : 'server'" class="text-[15px]" :class="{ 'text-good': status(m).tone === 'good', 'text-warn': status(m).tone === 'warn', 'text-ink-2': status(m).tone === 'idle' }" />
          </span>
          <div class="min-w-0">
            <div class="truncate text-[13.5px] font-medium leading-[18px]">{{ m.name }}</div>
            <p class="text-[13px] leading-[19px] text-ink-2">{{ status(m).text }}</p>
            <p v-if="m.takeover?.message && ['failed', 'partly'].includes(m.takeover.state)" class="mt-1 break-words text-[13px] leading-[19px]">{{ m.takeover.message }}</p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <button v-if="m.servers.length" class="btn btn-quiet h-8" :aria-expanded="shown.includes(m.id)" @click="toggle(m.id)">{{ shown.includes(m.id) ? 'Hide servers' : m.servers.length === 1 ? '1 server' : `${m.servers.length} servers` }}</button>
          <button v-if="m.takeover?.state !== 'done' && !(m.linked && !m.takeover)" class="btn h-8" :class="m.takeover ? 'btn-quiet' : 'btn-primary'" :disabled="!!im.busy" @click="show(m)">{{ m.takeover ? 'Show the command' : 'Move to Imperium' }}</button>
        </div>
      </div>
      <ul v-if="shown.includes(m.id)" class="border-t border-line">
        <li v-for="s in m.servers" :key="s.uuid" class="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-line py-2.5 pl-[46px] pr-4 text-[13px] leading-[19px] last:border-b-0">
          <div class="min-w-0 flex-1 basis-[200px]">
            <span class="block truncate">{{ s.name }}</span>
            <span v-if="s.note" class="block break-words text-ink-2">{{ s.note }}{{ s.state === 'moving' && s.bytes ? `, ${mb(s.bytes)} so far` : '' }}</span>
          </div>
          <span class="shrink-0">{{ stateText[s.state] }}</span>
          <button v-if="canMove(m, s)" class="btn btn-quiet h-7 shrink-0 text-[12.5px]" :disabled="!!im.busy" @click="startMove(s)">Send to another node</button>
          <button v-if="s.state === 'elsewhere'" class="btn btn-quiet h-7 shrink-0 text-[12.5px]" :disabled="!!im.busy" @click="back = s">Put back</button>
        </li>
      </ul>
    </div>
  </Panel>

  <Modal v-if="commands" :title="`Move ${commands.name} to Imperium`" body="Run these on that machine. The command works for 48 hours, and only for this machine." :width="620" @close="commands = null">
    <ol class="grid grid-cols-[minmax(0,1fr)] gap-4 text-[13px] leading-[19px]">
      <li class="grid grid-cols-[minmax(0,1fr)] gap-2"><p>1. Check it. This changes nothing.</p><Cmd :text="commands.check" /></li>
      <li class="grid grid-cols-[minmax(0,1fr)] gap-2"><p>2. Move it. It asks before the first server restarts. Add --only with a server id to try a single one.</p><Cmd :text="commands.takeover" /></li>
      <li class="grid grid-cols-[minmax(0,1fr)] gap-2"><p>To go back to Wings at any time:</p><Cmd :text="commands.rollback" /></li>
    </ol>
    <template #foot><button class="btn btn-primary ml-auto h-8" @click="commands = null">Done</button></template>
  </Modal>

  <Ask v-if="sending" :title="`Send ${sending.name} to another node?`" body="Wings stops the server and sends its files. It starts again on the new node if it was running. The old files stay on the old machine." action="Send it" @close="sending = null" @go="move">
    <Field label="New node"><Select v-model="target" :options="targets" /></Field>
    <p class="mt-3 text-[13px] leading-[19px] text-ink-2">Its address changes, so players and DNS records need the new one.</p>
  </Ask>

  <Ask v-if="back" :title="`Put ${back.name} back?`" body="The copy on the new node is deleted, with everything that changed since the move. The files on the old machine are used again. Restart Wings there afterwards, so it unlocks the server." action="Delete the copy" danger @close="back = null" @go="putItBack" />
</template>
