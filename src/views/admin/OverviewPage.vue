<script setup lang="ts">
import StateIcon from '../../shell/admin/ui/StateIcon.vue'
import { computed } from 'vue'
import Ico, { type IconRole } from '../../components/Ico.vue'
import Bone from '../../components/skel/Bone.vue'
import Loaded from '../../components/skel/Loaded.vue'
import Empty from '../../components/ui/Empty.vue'
import Panel from '../../components/ui/Panel.vue'
import SlotOutlet from '../../components/plugins/SlotOutlet.vue'
import PageHead from '../../shell/admin/ui/PageHead.vue'
import Usage from '../../shell/admin/ui/Usage.vue'
import { go } from '../../lib/app/route'
import { ago } from '../../lib/app/data'
import { toAudit } from '../../lib/admin/audit'
import type { NodeStatus, ServerStatus } from '../../lib/admin/data'
import { adminState, canAdmin, loadAdmin, overview, type ApiOverviewNode } from '../../lib/api/admin'
import { brand } from '../../lib/brand'
import { goWith } from '../../lib/admin/nav'
import { auditIcon, beat, gb, nodeDot, nodeText, serverDot, serverText } from '../../lib/admin/ui'

const count = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`
const ov = computed(() => overview.value)
const total = computed(() => ov.value?.servers.total ?? 0)
const players = computed(() => ov.value?.servers.players ?? 0)
const people = computed(() => ov.value?.users)
const problems = computed(() => ov.value?.problems ?? [])
const byStatus = computed(() => {
  const s = ov.value?.servers
  if (!s) return []
  const b = s.byStatus
  const all: [ServerStatus, number][] = [
    ['running', s.live.running],
    ['starting', s.live.starting],
    ['stopping', s.live.stopping],
    ['installing', (b.installing ?? 0) + (b.restoring ?? 0)],
    ['moving', b.transferring ?? 0],
    ['offline', s.live.offline],
    ['crashed', s.live.crashed],
    ['failed', (b.install_failed ?? 0) + (b.reinstall_failed ?? 0)],
    ['suspended', b.suspended ?? 0],
    ['unknown', s.live.unknown],
  ]
  return all.map(([id, n]) => ({ s: id, n })).filter((x) => x.n)
})

type Row = ApiOverviewNode & { status: NodeStatus; seen: number; mem: number; full: number }
const pct = (x: { usedMiB: number; totalMiB: number }) => (x.totalMiB ? Math.round((x.usedMiB / x.totalMiB) * 100) : 0)
const nodes = computed<Row[]>(() =>
  (ov.value?.nodes.list ?? []).map((n) => ({
    ...n,
    status: n.maintenance ? 'maintenance' : !n.linked ? 'unlinked' : n.online ? 'online' : 'offline',
    seen: n.lastSeenAt ? Math.max(0, Math.round((Date.now() - new Date(n.lastSeenAt).getTime()) / 1000)) : -1,
    mem: pct(n.memory),
    full: pct(n.disk),
  })),
)
const online = computed(() => nodes.value.filter((n) => n.status === 'online').length)
const memAlloc = computed(() => nodes.value.reduce((a, n) => a + n.memory.usedMiB, 0) / 1024)
const memTotal = computed(() => nodes.value.reduce((a, n) => a + n.memory.totalMiB, 0) / 1024)
const since = (at: string | Date) => Math.max(1, Math.round((Date.now() - new Date(at).getTime()) / 60_000))
const about = computed(() => {
  const places = new Set(nodes.value.map((n) => n.location).filter(Boolean)).size
  return `${brand.name}. ${count(nodes.value.length, 'node')}${places ? ` in ${count(places, 'location')}` : ''}, ${count(total.value, 'server')} and ${count(people.value?.total ?? 0, 'person', 'people')}.`
})
const recent = computed(() => (ov.value?.audit ?? []).map(toAudit).filter((a) => !a.system).slice(0, 7))

const quick = computed(() => actions.filter((q) => canAdmin(q.perm)))
const actions: { n: string; d: string; i: IconRole; perm: 'admin.nodes.edit' | 'admin.servers.create' | 'admin.users.edit'; run: () => void }[] = [
  { n: 'Add a node', d: 'One command on a fresh machine', i: 'server', perm: 'admin.nodes.edit', run: () => go('admin/nodes/new') },
  { n: 'Create a server', d: 'For anyone, on any node', i: 'plus', perm: 'admin.servers.create', run: () => go('admin/servers/new') },
  { n: 'Invite someone', d: 'Users, support or admins', i: 'invite', perm: 'admin.users.edit', run: () => goWith('admin/users', { invite: true }) },
]

const problemIcon: Record<string, IconRole> = { crash: 'warning', node: 'server', backup: 'backups', disk: 'disk', update: 'update', ports: 'network', mail: 'mail' }
</script>

<template>
  <div>
    <PageHead title="Overview" :body="about">
      <button v-if="canAdmin('admin.nodes.edit')" class="btn btn-quiet" @click="go('admin/nodes/new')"><Ico name="server" class="text-[15px]" />Add node</button>
      <button v-if="canAdmin('admin.servers.create')" class="btn btn-primary" @click="go('admin/servers/new')"><Ico name="plus" class="text-[15px]" />Create server</button>
    </PageHead>

    <div v-if="!ov && adminState.error" class="sheet flow-root">
      <Empty title="The overview did not load" :body="adminState.error"><button class="btn btn-quiet" :disabled="adminState.loading" @click="loadAdmin()">Try again</button></Empty>
    </div>
    <Loaded v-else :until="!!ov">
      <template #skeleton>
        <div class="grid gap-4">
          <div class="sheet grid h-[86px] grid-cols-2 md:grid-cols-4">
            <div v-for="i in 4" :key="i" class="grid content-center gap-2 px-4"><Bone class="h-2.5 w-20" /><Bone class="h-5 w-16" /></div>
          </div>
          <div class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div class="sheet h-[380px] p-4"><Bone class="h-3 w-24" /><div class="mt-6 grid gap-6"><Bone v-for="i in 6" :key="i" class="h-6 w-full" /></div></div>
            <div class="sheet h-[380px] p-4"><Bone class="h-3 w-28" /><div class="mt-6 grid gap-6"><Bone v-for="i in 5" :key="i" class="h-8 w-full" /></div></div>
          </div>
        </div>
      </template>

      <div class="grid gap-4">
        <section class="frame p-1">
          <div class="raised grid grid-cols-2 md:grid-cols-4">
            <div class="border-b border-r border-line px-4 pb-3.5 pt-3.5 md:border-b-0">
              <div class="text-[12.5px] text-ink-3">Servers running</div>
              <div class="num mt-1 text-[24px] font-semibold tracking-[-0.03em]">{{ ov?.servers.live.running ?? 0 }}<span class="text-[14px] font-medium text-ink-3"> of {{ total }}</span></div>
              <div class="mt-2.5 flex h-1.5 gap-[2px] overflow-hidden rounded-full">
                <i v-for="b in byStatus" :key="b.s" class="h-full" :class="serverDot[b.s]" :style="{ flex: b.n }" :title="`${serverText[b.s]}: ${b.n}`" />
              </div>
              <div v-if="players" class="num mt-2 text-[12px] text-ink-2">{{ count(players, 'player') }} online</div>
            </div>
            <div class="border-b border-line px-4 pb-3.5 pt-3.5 md:border-b-0 md:border-r">
              <div class="text-[12.5px] text-ink-3">Nodes online</div>
              <div class="num mt-1 text-[24px] font-semibold tracking-[-0.03em]">{{ online }}<span class="text-[14px] font-medium text-ink-3"> of {{ nodes.length }}</span></div>
              <div class="mt-2.5 flex gap-1">
                <i v-for="n in nodes" :key="n.id" class="h-1.5 flex-1 rounded-full" :class="nodeDot[n.status]" :title="`${n.name}: ${nodeText[n.status]}`" />
              </div>
            </div>
            <div class="border-r border-line px-4 pb-3.5 pt-3.5">
              <div class="text-[12.5px] text-ink-3">Memory given out</div>
              <div class="num mt-1 text-[24px] font-semibold tracking-[-0.03em]">{{ gb(memAlloc) }}<span class="text-[14px] font-medium text-ink-3"> of {{ gb(memTotal) }}</span></div>
              <div class="mt-2.5 h-1.5 overflow-hidden rounded-full well-fill"><i class="block h-full rounded-full bg-ink-2" :style="{ width: `${memTotal ? Math.min(100, (memAlloc / memTotal) * 100) : 0}%` }" /></div>
            </div>
            <div class="px-4 pb-3.5 pt-3.5">
              <div class="text-[12.5px] text-ink-3">People</div>
              <div class="num mt-1 text-[24px] font-semibold tracking-[-0.03em]">{{ people?.total ?? 0 }}<span class="text-[14px] font-medium text-ink-3"> · {{ count(people?.admins ?? 0, 'admin') }}</span></div>
              <div v-if="people?.suspended" class="mt-1 text-[12px] text-ink-2">{{ people.suspended }} suspended</div>
            </div>
          </div>
        </section>

        <div class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Panel flush>
            <template #head>
              <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Nodes</h2>
            </template>
            <template #actions><button v-if="canAdmin('admin.nodes.read')" class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="go('admin/nodes')">All nodes<Ico name="right" class="text-[13px]" /></button></template>
            <div class="hidden grid-cols-[minmax(0,1.5fr)_repeat(2,minmax(0,1fr))_44px] items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-3 md:grid">
              <span>Node</span><span>Memory given out</span><span>Disk given out</span><span class="text-right">Servers</span>
            </div>
            <button
              v-for="n in nodes"
              :key="n.id"
              class="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-3 border-b border-line px-4 py-3 text-left last:border-b-0 hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)] md:grid-cols-[minmax(0,1.5fr)_repeat(2,minmax(0,1fr))_44px]"
              :disabled="!canAdmin('admin.nodes.read')"
              @click="go(`admin/nodes/${n.id}`)"
            >
              <span class="flex min-w-0 items-center gap-3">
                <StateIcon :tone="nodeDot[n.status]" />
                <span class="min-w-0">
                  <span class="block truncate text-[13px] font-medium">{{ n.name }}</span>
                  <span class="num block truncate text-[12px] text-ink-3"><template v-if="n.location">{{ n.location }} · </template><span :class="n.status === 'offline' || n.status === 'unlinked' ? 'text-bad' : ''">{{ n.status === 'online' ? `seen ${beat(n.seen)}` : nodeText[n.status].toLowerCase() + (n.status === 'offline' ? ` ${beat(n.seen)}` : '') }}</span></span>
                </span>
              </span>
              <span class="num text-[12.5px] text-ink-2 md:hidden">{{ count(n.servers, 'server') }}</span>
              <Usage class="max-md:hidden" :value="n.mem" :text="`${gb(n.memory.usedMiB / 1024)} of ${gb(n.memory.totalMiB / 1024)}`" />
              <Usage class="max-md:hidden" :value="n.full" :text="`${gb(n.disk.usedMiB / 1024)} of ${gb(n.disk.totalMiB / 1024)}`" />
              <span class="num text-right text-[13px] text-ink-2 max-md:hidden">{{ n.servers }}</span>
            </button>
          </Panel>

          <Panel flush class="h-max">
            <template #head>
              <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Needs attention</h2>
              <span class="num text-[12.5px] text-ink-3">{{ problems.length }}</span>
            </template>
            <div v-if="!problems.length" class="grid justify-items-center gap-1 px-6 py-10 text-center">
              <Ico name="check" class="text-[18px] text-good" />
              <div class="mt-1 text-[13px] font-medium">Nothing to look at</div>
              <div class="text-[12.5px] text-ink-2">Crashes, offline nodes and failing backups show up here.</div>
            </div>
            <button v-for="p in problems" :key="p.id" class="group flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left last:border-b-0 hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" @click="go(`admin/${p.to}`)">
              <Ico :name="problemIcon[p.kind]" class="mt-0.5 text-[15px]" :class="p.tone === 'bad' ? 'text-bad' : 'text-warn'" />
              <span class="min-w-0 flex-1">
                <span class="block text-[13px] font-medium leading-[19px]">{{ p.title }}</span>
                <span class="block text-[12.5px] leading-[18px] text-ink-3">{{ p.body }}</span>
              </span>
              <span v-if="p.at" class="num shrink-0 pt-px text-[11.5px] text-ink-3">{{ ago(since(p.at)).replace(' ago', '') }}</span>
            </button>
          </Panel>
        </div>

        <div class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Panel flush>
            <template #head><h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Recent admin activity</h2></template>
            <template #actions><button v-if="canAdmin('admin.audit')" class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="go('admin/audit')">Audit log<Ico name="right" class="text-[13px]" /></button></template>
            <div class="divide-y divide-line">
              <div v-if="!recent.length" class="px-4 py-6 text-[12.5px] text-ink-2">Nothing yet. Changes staff make show up here.</div>
              <div v-for="a in recent" :key="a.id" class="grid min-h-[48px] grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2 text-[13px]">
                <Ico :name="auditIcon[a.kind]" class="text-[15px] text-ink-3" />
                <span class="min-w-0 truncate">
                  <span class="font-medium">{{ a.who }}</span>
                  <span class="text-ink-2">{{ ' ' + a.text }}</span>
                  <span v-if="a.target" class="font-medium">{{ ' ' + a.target }}</span>
                </span>
                <span class="num text-[12px] text-ink-3">{{ ago(since(a.at)) }}</span>
              </div>
            </div>
          </Panel>

          <div class="grid h-max gap-4">
            <Panel title="Servers by status" flush>
              <div class="divide-y divide-line">
                <button v-for="b in byStatus" :key="b.s" class="flex h-10 w-full items-center gap-3 px-4 text-left text-[13px] hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" :disabled="!canAdmin('admin.servers.read')" @click="goWith('admin/servers', { status: b.s })">
                  <StateIcon :tone="serverDot[b.s]" />
                  <span class="flex-1">{{ serverText[b.s] }}</span>
                  <span class="num text-ink-2">{{ b.n }}</span>
                </button>
              </div>
            </Panel>
          </div>
        </div>

        <Panel v-if="quick.length" title="Quick actions" flush>
          <div class="grid sm:grid-cols-2 lg:grid-cols-3">
            <button v-for="(q, i) in quick" :key="q.n" class="group flex items-start gap-3 border-line px-4 py-3.5 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" :class="[i < quick.length - 1 && 'max-lg:border-b lg:border-r']" @click="q.run()">
              <Ico :name="q.i" class="mt-px text-[16px] text-ink-3 transition-colors group-hover:text-accent" />
              <span class="min-w-0">
                <span class="block text-[13px] font-medium">{{ q.n }}</span>
                <span class="block text-[12px] leading-[17px] text-ink-3">{{ q.d }}</span>
              </span>
            </button>
          </div>
        </Panel>
        <SlotOutlet name="admin.overview" />
      </div>
    </Loaded>
  </div>
</template>
