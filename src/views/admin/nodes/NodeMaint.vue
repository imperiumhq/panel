<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import Cmd from '../../../shell/ui/Cmd.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Spin from '../../../shell/ui/Spin.vue'
import TypeConfirm from '../../../shell/admin/ui/TypeConfirm.vue'
import { go } from '../../../lib/app/route'
import { live } from '../../../lib/api/client'
import { enrolToken, updateNode } from '../../../lib/api/admin'
import { toast } from '../../../lib/toast'
import { latestDaemon, nodes, releases, serversOn, settings, updateHistory, type AdminNode } from '../../../lib/admin/data'

const props = defineProps<{ node: AdminNode }>()
const n = computed(() => props.node)
const timers: ReturnType<typeof setTimeout>[] = []
onBeforeUnmount(() => timers.forEach(clearTimeout))
const later = (ms: number, f: () => void) => timers.push(setTimeout(f, ms))

const list = computed(() => serversOn(n.value.id))
const targets = computed(() => nodes.filter((x) => x.id !== n.value.id && x.status === 'online'))
const draining = ref(false)
const target = ref(targets.value[0]?.id ?? '')
const moved = ref(0)
const moving = ref(false)

const busy = ref(false)
async function maintenance(on: boolean) {
  busy.value = true
  if (await updateNode(n.value, { maintenance: on })) toast({ title: on ? `${n.value.name} is in maintenance` : `${n.value.name} takes new servers again`, body: on ? 'No new servers are placed here. Servers already on it keep running.' : undefined })
  busy.value = false
}
function drain() {
  draining.value = false
  n.value.status = 'draining'
  n.value.public = false
  moving.value = true
  moved.value = 0
  const total = list.value.length
  const step = () => {
    if (moved.value >= total) {
      moving.value = false
      toast({ title: `${n.value.name} is empty`, body: 'Every server now runs somewhere else. It is safe to work on.' })
      return
    }
    moved.value++
    later(900, step)
  }
  later(700, step)
  toast({ title: `Draining ${n.value.name}`, body: `${total} servers will move to ${nodes.find((x) => x.id === target.value)?.name}.`, tone: 'info' })
}

function undrain() {
  n.value.status = 'online'
  n.value.public = true
  moving.value = false
  toast({ title: `${n.value.name} takes new servers again` })
}

const rebooting = ref<number | null>(null)
const askReboot = ref(false)
const rebootSteps = ['Stopping servers', 'Restarting the machine', 'Waiting for a heartbeat', 'Starting servers']
function reboot() {
  askReboot.value = false
  rebooting.value = 0
  const tick = () => {
    if (rebooting.value === null) return
    if (rebooting.value < rebootSteps.length - 1) {
      rebooting.value++
      later(1300, tick)
    } else
      later(1100, () => {
        rebooting.value = null
        n.value.uptime = 0
        toast({ title: `${n.value.name} is back`, body: 'Every server that was running has started again.' })
      })
  }
  later(1300, tick)
}

const log = ref<string[]>([])
const updating = ref(false)
const behind = computed(() => n.value.daemon !== latestDaemon)
function update() {
  const from = n.value.daemon
  updating.value = true
  n.value.status = 'updating'
  log.value = []
  const lines = [`Downloading imperiumd ${latestDaemon} for linux/amd64`, 'Checking the signature', 'Stopping the daemon. Servers keep running.', `Swapping ${from} for ${latestDaemon}`, 'Starting the daemon', `Reconnected to ${list.value.length} servers`, 'Done']
  lines.forEach((l, i) =>
    later(500 + i * 650, () => {
      log.value.push(l)
      if (i === lines.length - 1) {
        updating.value = false
        n.value.daemon = latestDaemon
        n.value.status = 'online'
        updateHistory.unshift({ id: Date.now(), what: n.value.name, from, to: latestDaemon, at: 'Just now', by: 'luckyz', ok: true, took: '5 s' })
        toast({ title: `Updated to ${latestDaemon}`, body: `${n.value.name} runs the newest daemon.` })
      }
    }),
  )
}

const token = ref('')
const command = ref('')
const expires = ref('')
async function reset() {
  if (live) {
    const r = await enrolToken(n.value.id)
    if (!r) return
    command.value = r.command
    expires.value = new Date(r.expiresAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    token.value = r.token
    return toast({ title: 'New token made', body: 'Run the command on the machine within an hour.', tone: 'info' })
  }
  token.value = 'imp_nd_' + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 10)
  toast({ title: 'New token made', body: 'The node disconnects until you run the command below.', tone: 'info' })
}

const removing = ref(false)
function remove() {
  const i = nodes.indexOf(n.value)
  const gone = n.value
  removing.value = false
  nodes.splice(i, 1)
  go('admin/nodes')
  toast({ title: `Removed ${gone.name}`, body: 'Uninstall the daemon on the machine when you get a chance.', action: { label: 'Undo', run: () => nodes.splice(i, 0, gone) } })
}

const notes = releases.find((r) => r.kind === 'daemon')
</script>

<template>
  <div class="grid gap-4">
    <Panel flush>
      <template #head><h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Maintenance</h2></template>
      <div class="divide-y divide-line">
        <section class="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div class="flex gap-3">
            <Ico name="pause" class="mt-0.5 text-[16px] text-ink-3" />
            <div>
              <div class="text-[13.5px] font-medium">{{ live ? 'Maintenance' : 'Drain' }}</div>
              <div class="text-[12.5px] leading-[18px] text-ink-2">{{ live ? 'Stop placing new servers here. Move the ones it has from each server’s admin page.' : 'Stop placing servers here and move the ones it has to another node. Do this before hardware work.' }}</div>
            </div>
          </div>
          <button v-if="live" class="btn btn-quiet justify-self-start" :disabled="busy" @click="maintenance(n.status !== 'maintenance')"><Spin v-if="busy" />{{ n.status === 'maintenance' ? 'Turn off maintenance' : 'Turn on maintenance' }}</button>
          <button v-else-if="n.status !== 'draining'" class="btn btn-quiet justify-self-start" :disabled="n.status === 'offline'" @click="draining = true">Drain node</button>
          <button v-else class="btn btn-quiet justify-self-start" @click="undrain">Stop draining</button>
          <div v-if="n.status === 'draining' && list.length" class="sm:col-span-2 sm:pl-7">
            <div class="flex items-center gap-3 text-[12.5px]">
              <Spin v-if="moving" :size="13" class="text-accent" />
              <Ico v-else name="check" class="text-[14px] text-good" />
              <span class="text-ink-2">{{ moving ? `Moving ${moved} of ${list.length} servers` : `New servers go elsewhere. ${list.length} still here until you move them.` }}</span>
            </div>
            <div class="mt-2 flex h-1.5 gap-[2px]">
              <i v-for="(s, i) in list" :key="s.id" class="flex-1 rounded-[1px] transition-colors duration-300" :class="i < moved ? 'bg-accent' : 'well-fill'" :title="s.name" />
            </div>
          </div>
        </section>

        <section v-if="!live" class="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div class="flex gap-3">
            <Ico name="restart" class="mt-0.5 text-[16px] text-ink-3" />
            <div>
              <div class="text-[13.5px] font-medium">Reboot the machine</div>
              <div class="text-[12.5px] leading-[18px] text-ink-3">Servers stop cleanly first and start again once the node is back. Usually two minutes.</div>
            </div>
          </div>
          <button class="btn btn-quiet justify-self-start" :disabled="rebooting !== null || n.status === 'offline'" @click="askReboot = true">Reboot</button>
          <div v-if="rebooting !== null" class="grid gap-1.5 sm:col-span-2 sm:pl-7">
            <div v-for="(s, i) in rebootSteps" :key="s" class="flex items-center gap-2.5 text-[12.5px]" :class="i > rebooting ? 'text-ink-3' : 'text-ink'">
              <Spin v-if="i === rebooting" :size="13" class="text-accent" />
              <Ico v-else-if="i < rebooting" name="check" class="text-[13px] text-good" />
              <span v-else class="grid size-[13px] place-items-center"><span class="size-1 rounded-full bg-edge" /></span>
              {{ s }}
            </div>
          </div>
        </section>

        <section v-if="!live" class="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div class="flex gap-3">
            <Ico name="update" class="mt-0.5 text-[16px]" :class="behind ? 'text-accent' : 'text-ink-3'" />
            <div>
              <div class="text-[13.5px] font-medium">Update the daemon</div>
              <div class="text-[12.5px] leading-[18px] text-ink-3">
                <template v-if="behind">Runs <span class="font-mono text-[12px] text-ink-2">{{ n.daemon }}</span>, and <span class="font-mono text-[12px] text-ink-2">{{ latestDaemon }}</span> is out. Servers keep running while it updates.</template>
                <template v-else>Runs <span class="font-mono text-[12px] text-ink-2">{{ n.daemon }}</span>, the newest version.</template>
              </div>
            </div>
          </div>
          <button class="btn justify-self-start" :class="behind ? 'btn-primary' : 'btn-quiet'" :disabled="updating || n.status === 'offline'" @click="update"><Spin v-if="updating" />{{ behind ? `Update to ${latestDaemon}` : 'Reinstall' }}</button>
          <div v-if="behind && notes && !log.length" class="sm:col-span-2 sm:pl-7">
            <ul class="grid gap-1 text-[12.5px] text-ink-2">
              <li v-for="x in notes.notes" :key="x.s" class="flex gap-2"><span class="w-14 shrink-0 text-ink-3">{{ x.t === 'new' ? 'New' : x.t === 'fix' ? 'Fixed' : 'Changed' }}</span>{{ x.s }}</li>
            </ul>
          </div>
          <div v-if="log.length" class="overflow-hidden rounded-[var(--r-inner)] bg-surface py-2 font-mono text-[12px] leading-[20px] shadow-[inset_0_0_0_1px_var(--color-line)] sm:col-span-2 sm:ml-7">
            <TransitionGroup name="line">
              <div v-for="(l, i) in log" :key="l" class="flex gap-3 px-3"><span class="num w-5 shrink-0 text-right text-ink-3">{{ i + 1 }}</span><span :class="l === 'Done' ? 'text-good' : 'text-ink'">{{ l }}</span></div>
            </TransitionGroup>
          </div>
        </section>

        <section class="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div class="flex gap-3">
            <Ico name="key" class="mt-0.5 text-[16px] text-ink-3" />
            <div>
              <div class="text-[13.5px] font-medium">{{ live && !n.linked ? 'Connect the machine' : 'Reset the token' }}</div>
              <div class="text-[12.5px] leading-[18px] text-ink-2">{{ live && !n.linked ? 'Make a one-time token and run the command on the machine. It works for an hour.' : 'If the config leaked, or you moved the daemon to a new machine.' }}</div>
            </div>
          </div>
          <button class="btn btn-quiet justify-self-start" @click="reset">{{ live && !n.linked ? 'Make a token' : 'Reset token' }}</button>
          <div v-if="token" class="grid min-w-0 gap-1.5 sm:col-span-2 sm:pl-7"><Cmd :text="command || `curl -fsSL ${settings.url}/install/node | sudo sh -s -- --token ${token} --reconfigure`" /><span v-if="expires" class="text-[12px] text-ink-2">Works until {{ expires }}, once.</span></div>
        </section>
      </div>
    </Panel>

    <Panel v-if="!live" flush>
      <div class="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div class="flex gap-3">
          <Ico name="trash" class="mt-0.5 text-[16px] text-bad" />
          <div>
            <div class="text-[13.5px] font-medium">Remove this node</div>
            <div class="text-[12.5px] leading-[18px] text-ink-3">{{ list.length ? `It still has ${list.length} servers. Drain it and move them first.` : 'The panel forgets it. Nothing on the machine is deleted.' }}</div>
          </div>
        </div>
        <button class="btn btn-quiet justify-self-start text-bad" :disabled="list.length > 0" @click="removing = true">Remove node</button>
      </div>
    </Panel>

    <Dialog v-if="draining" :title="`Drain ${n.name}?`" :body="`${list.length} servers move to another node, one at a time. Each one stops for about a minute while it switches over.`" :width="460" @close="draining = false">
      <label class="grid gap-1.5">
        <span class="text-[12.5px] font-medium text-ink-2">Move them to</span>
        <Select v-model="target" class="h-9" :options="targets.map((t) => ({ value: t.id, label: t.name, hint: `${t.memory - Math.round(t.mem)} GB memory free` }))" />
      </label>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="draining = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="drain"><Ico name="pause" class="text-[14px]" />Drain</button>
      </template>
    </Dialog>

    <Dialog v-if="askReboot" :title="`Reboot ${n.name}?`" :body="`${list.filter((s) => s.status === 'running').length} running servers stop and start again. Players are disconnected for a couple of minutes.`" @close="askReboot = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="askReboot = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="reboot"><Ico name="restart" class="text-[14px]" />Reboot</button>
      </template>
    </Dialog>

    <TypeConfirm v-if="removing" :title="`Remove ${n.name}?`" body="The panel stops talking to it. Uninstall the daemon on the machine afterwards." :word="n.name" action="Remove node" @close="removing = false" @confirm="remove" />
  </div>
</template>

<style scoped>
.line-enter-active {
  transition:
    opacity 0.3s var(--ease-out-soft),
    transform 0.3s var(--ease-out-soft);
}
.line-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
</style>
