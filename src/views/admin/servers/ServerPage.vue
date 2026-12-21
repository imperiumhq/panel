<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Bone from '../../../components/skel/Bone.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelHead from '../../../shell/admin/ui/SkelHead.vue'
import Tabs from '../../../shell/admin/ui/Tabs.vue'
import ServerActivity from './ServerActivity.vue'
import ServerDatabases from './ServerDatabases.vue'
import ServerLimits from './ServerLimits.vue'
import ServerMounts from './ServerMounts.vue'
import ServerMove from './ServerMove.vue'
import ServerNotes from './ServerNotes.vue'
import ServerOverview from './ServerOverview.vue'
import ServerPorts from './ServerPorts.vue'
import ServerStartup from './ServerStartup.vue'
import SuspendDialog from './SuspendDialog.vue'
import { canAdmin, run } from '../../../lib/api/admin'
import { serversApi, tellSent, useServer } from '../../../lib/api/admin-servers'
import { go, openServer } from '../../../lib/app/route'
import { statusFrom } from '../../../lib/admin/live'
import { sub, tab } from '../../../lib/admin/nav'
import { signalsFor, type NoteAct, type Signal } from '../../../lib/admin/server-notes'
import { serverDot, serverText, softwareName } from '../../../lib/admin/ui'
import { toast } from '../../../lib/toast'

const id = sub.value
const { server: s, error, gone, load } = useServer(id)

const views = { overview: ServerOverview, limits: ServerLimits, startup: ServerStartup, ports: ServerPorts, databases: ServerDatabases, mounts: ServerMounts, move: ServerMove, activity: ServerActivity }
type T = keyof typeof views
const tabs: { id: T; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'limits', label: 'Limits' },
  { id: 'startup', label: 'Startup' },
  { id: 'ports', label: 'Ports' },
  { id: 'databases', label: 'Databases' },
  { id: 'mounts', label: 'Mounts' },
  ...(canAdmin('admin.servers.edit') ? [{ id: 'move' as const, label: 'Move' }] : []),
  { id: 'activity', label: 'Activity' },
]
const current = computed<T>({
  get: () => tabs.find((t) => t.id === tab.value)?.id ?? 'overview',
  set: (t) => go(`admin/servers/${id}${t === 'overview' ? '' : `/${t}`}`),
})

const status = computed(() => (s.value ? statusFrom(s.value.status, s.value.live?.power) : 'unknown'))
const signals = computed(() => (s.value && canAdmin('admin.servers.power') ? signalsFor(s.value.status, s.value.live?.power ?? 'unknown') : []))
const full = computed(() => canAdmin('admin'))
const may = { power: canAdmin('admin.servers.power'), edit: canAdmin('admin.servers.edit'), suspend: canAdmin('admin.servers.suspend'), remove: canAdmin('admin.servers.delete') }
const mayAct: Record<NoteAct, boolean> = { unsuspend: may.suspend, again: may.remove, installed: may.edit, send: may.edit, start: may.power, restart: may.power, console: full.value }

const busy = ref(false)
async function act(what: string, work: () => Promise<unknown>) {
  if (busy.value) return
  busy.value = true
  await run(what, work)
  await load()
  busy.value = false
}

const said: Record<Signal, string> = { start: 'Starting', stop: 'Stopping', restart: 'Restarting', kill: 'Force stopping' }
const verb: Record<Signal, string> = { start: 'Start', stop: 'Stop', restart: 'Restart', kill: 'Force stop' }
const icon = { start: 'play', stop: 'stop', restart: 'restart', kill: 'ban' } as const
const power = (signal: Signal) => act(`Could not ${verb[signal].toLowerCase()} ${s.value?.name}`, () => serversApi.power(id, signal).then(() => toast({ title: `${said[signal]} ${s.value?.name}`, tone: 'info' })))
const more = computed<MenuItem[]>(() => signals.value.slice(1).map((x) => ({ label: verb[x], icon: icon[x], danger: x === 'kill', run: () => power(x) })))

const suspending = ref(false)
const unsuspend = () => act(`Could not unsuspend ${s.value?.name}`, () => serversApi.suspend(id, false).then((r) => tellSent(r, `Unsuspended ${r.name}`, 'It can be started again.')))
async function suspend(reason: string) {
  suspending.value = false
  await act(`Could not suspend ${s.value?.name}`, () => serversApi.suspend(id, true, reason).then((r) => tellSent(r, `Suspended ${r.name}`, 'It was stopped, and nobody can start it.')))
}

const acts: Record<NoteAct, () => unknown> = {
  unsuspend,
  again: () => act('Could not install it again', () => serversApi.reinstall(id).then(() => toast({ title: 'Installing again', tone: 'info' }))),
  installed: () => act('Could not mark it as installed', () => serversApi.installed(id).then(() => toast({ title: 'Marked as installed', body: 'It can be started now.' }))),
  send: () => act('Could not send the changes', () => serversApi.send(id).then((r) => (r.synced ? toast({ title: 'The node has the changes now' }) : toast({ title: 'Still waiting', body: r.error ?? 'The node does not answer.', tone: 'bad' }, 5200)))),
  start: () => power('start'),
  restart: () => power('restart'),
  console: () => openServer('console', id),
}
</script>

<template>
  <div>
    <div v-if="gone" class="sheet mt-9">
      <Empty title="That server is gone" body="It was deleted, or the link is wrong."><button class="btn btn-quiet" @click="go('admin/servers')">Back to servers</button></Empty>
    </div>
    <div v-else-if="!s && error" class="sheet mt-9">
      <Empty title="Can't load this server" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
    </div>
    <Loaded v-else :until="!!s">
      <template #skeleton>
        <SkelHead back icon :actions="3" />
        <div class="flex h-10 items-end gap-5 border-b border-line pb-3"><Bone v-for="i in 7" :key="i" class="h-2.5 w-14" /></div>
        <div class="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div class="grid grid-cols-[minmax(0,1fr)] gap-4"><div v-for="i in 2" :key="i" class="sheet p-5"><Bone class="h-3 w-28" /><div class="mt-6 grid gap-5"><Bone v-for="j in 3" :key="j" class="h-8 w-full" /></div></div></div>
          <div class="grid content-start gap-4"><div v-for="i in 2" :key="i" class="sheet h-[180px] p-5"><Bone class="h-3 w-20" /></div></div>
        </div>
      </template>

      <template v-if="s">
        <PageHead :title="s.name" :back="{ n: 'Servers', to: 'admin/servers' }">
          <template #icon><ServerIcon :game="s.game" :loader="s.software" :size="30" /></template>
          <template #status>
            <span class="flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium text-ink-2"><StateIcon :tone="serverDot[status]" />{{ serverText[status] }}</span>
          </template>
          <template #body>
            {{ softwareName(s.game, s.software) }} {{ s.version }} on {{ s.node.name }}, owned by
            <button v-if="canAdmin('admin.users.read')" class="font-medium text-ink hover:underline" @click="go(`admin/users/${s.owner.id}`)">{{ s.owner.username }}</button>
            <span v-else class="font-medium text-ink">{{ s.owner.username }}</span>
          </template>
          <button v-if="signals.length" class="btn btn-quiet" :disabled="busy" @click="power(signals[0]!)"><Ico :name="icon[signals[0]!]" class="text-[14px]" />{{ verb[signals[0]!] }}</button>
          <Menu v-if="more.length" :items="more">
            <template #default="{ toggle, open }"><button class="btn btn-quiet px-2" aria-label="More power actions" title="More power actions" aria-haspopup="menu" :aria-expanded="open" :disabled="busy" @click.stop="toggle"><Ico name="down" class="text-[14px]" /></button></template>
          </Menu>
          <template v-if="may.suspend">
          <button v-if="s.status === 'suspended'" class="btn btn-quiet" :disabled="busy" @click="unsuspend"><Ico name="play" class="text-[14px]" />Unsuspend</button>
          <button v-else class="btn btn-quiet" :disabled="busy || s.status === 'transferring'" @click="suspending = true"><Ico name="ban" class="text-[14px]" />Suspend</button>
          </template>
          <button v-if="full" class="btn btn-primary" @click="openServer('console', s.id)"><Ico name="console" class="text-[15px]" />Open console</button>
        </PageHead>

        <ServerNotes :server="s" :lost="error" :busy="busy" :may="mayAct" @act="(a) => acts[a]()" />

        <Tabs v-model="current" :options="tabs" />
        <div class="mt-5">
          <Transition name="tab" mode="out-in">
            <component :is="views[current]" :key="current" :server="s" @changed="load" />
          </Transition>
        </div>
      </template>
    </Loaded>
    <SuspendDialog v-if="suspending && s" :names="[s.name]" @close="suspending = false" @confirm="suspend" />
  </div>
</template>

<style scoped>
.tab-enter-active,
.tab-leave-active {
  transition:
    opacity 0.16s var(--ease-out-soft),
    transform 0.24s var(--ease-out-soft);
}
.tab-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.tab-leave-to {
  opacity: 0;
}
</style>
