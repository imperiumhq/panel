<script setup lang="ts">
import StateIcon from '../../shell/admin/ui/StateIcon.vue'
import { computed } from 'vue'
import Ico, { type IconRole } from '../../components/Ico.vue'
import Bone from '../../components/skel/Bone.vue'
import Loaded from '../../components/skel/Loaded.vue'
import Panel from '../../components/ui/Panel.vue'
import PageHead from '../../shell/admin/ui/PageHead.vue'
import Usage from '../../shell/admin/ui/Usage.vue'
import { go } from '../../lib/app/route'
import { ago } from '../../lib/app/data'
import { audit, cpuNow, diskPct, latestDaemon, locationOf, memPct, nodes, panel, problems, servers, serversOn, settings, users, type ServerStatus } from '../../lib/admin/data'
import { goWith } from '../../lib/admin/nav'
import { auditIcon, beat, nodeDot, nodeText, serverDot, serverText } from '../../lib/admin/ui'
import { live } from '../../lib/api/client'

const order: ServerStatus[] = ['running', 'starting', 'installing', 'moving', 'offline', 'crashed', 'suspended']
const byStatus = computed(() => order.map((s) => ({ s, n: servers.filter((x) => x.status === s).length })).filter((x) => x.n))
const online = computed(() => nodes.filter((n) => n.status !== 'offline' && n.status !== 'unlinked').length)
const memAlloc = computed(() => servers.reduce((a, s) => a + s.memory, 0))
const memTotal = computed(() => nodes.reduce((a, n) => a + n.memory, 0))
const memText = (v: number) => String(Math.round(v * 10) / 10)
const behind = computed(() => nodes.filter((n) => n.daemon !== latestDaemon))
const recent = computed(() => audit.filter((a) => a.who !== 'System').slice(0, 7))

const quickAll: { n: string; d: string; i: IconRole; run: () => void }[] = [
  { n: 'Add a node', d: 'One command on a fresh machine', i: 'server', run: () => go('admin/nodes/new') },
  { n: 'Create a server', d: 'For anyone, on any node', i: 'plus', run: () => go('new') },
  { n: 'Invite someone', d: 'Users, support or admins', i: 'invite', run: () => goWith('admin/users', { invite: true }) },
  { n: 'Post an announcement', d: 'A banner across the panel', i: 'megaphone', run: () => goWith('admin/announcements', { add: true }) },
  { n: 'Import from Pterodactyl', d: 'Users, servers and eggs, nodes keep running', i: 'swap', run: () => go('import') },
]

const quick = live ? quickAll.filter((q) => q.n !== 'Post an announcement' && q.n !== 'Import from Pterodactyl') : quickAll

const problemIcon: Record<string, IconRole> = { crash: 'warning', node: 'server', backup: 'backups', disk: 'disk', update: 'update' }
</script>

<template>
  <div>
    <PageHead title="Overview" :body="`${settings.name}. ${nodes.length} nodes in ${new Set(nodes.map((n) => n.location)).size} locations, ${servers.length} servers and ${users.length} people.`">
      <button class="btn btn-quiet" @click="go('admin/nodes/new')"><Ico name="server" class="text-[15px]" />Add node</button>
      <button class="btn btn-primary" @click="go('new')"><Ico name="plus" class="text-[15px]" />Create server</button>
    </PageHead>

    <Loaded id="admin-overview">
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
              <div class="num mt-1 text-[24px] font-semibold tracking-[-0.03em]">{{ servers.filter((s) => s.status === 'running').length }}<span class="text-[14px] font-medium text-ink-3"> of {{ servers.length }}</span></div>
              <div class="mt-2.5 flex h-1.5 gap-[2px] overflow-hidden rounded-full">
                <i v-for="b in byStatus" :key="b.s" class="h-full" :class="serverDot[b.s]" :style="{ flex: b.n }" :title="`${serverText[b.s]}: ${b.n}`" />
              </div>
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
              <div class="num mt-1 text-[24px] font-semibold tracking-[-0.03em]">{{ memText(memAlloc) }}<span class="text-[14px] font-medium text-ink-3"> / {{ memText(memTotal) }} GB</span></div>
              <div class="mt-2.5 h-1.5 overflow-hidden rounded-full well-fill"><i class="block h-full rounded-full bg-ink-2" :style="{ width: `${memTotal ? Math.min(100, (memAlloc / memTotal) * 100) : 0}%` }" /></div>
            </div>
            <div v-if="live" class="px-4 pb-3.5 pt-3.5">
              <div class="text-[12.5px] text-ink-3">People</div>
              <div class="num mt-1 text-[24px] font-semibold tracking-[-0.03em]">{{ users.length }}<span class="text-[14px] font-medium text-ink-3"> · {{ users.filter((u) => u.role).length }} {{ users.filter((u) => u.role).length === 1 ? 'admin' : 'admins' }}</span></div>
              <div v-if="users.some((u) => u.status === 'suspended')" class="mt-1 text-[12px] text-ink-2">{{ users.filter((u) => u.status === 'suspended').length }} suspended</div>
            </div>
            <div v-else class="px-4 pb-3.5 pt-3.5">
              <div class="text-[12.5px] text-ink-3">Panel</div>
              <div class="num mt-1 text-[24px] font-semibold tracking-[-0.03em]">{{ panel.version }}</div>
              <button v-if="panel.latest !== panel.version" class="mt-1 flex items-center gap-1.5 text-[12px] font-medium text-accent hover:underline" @click="go('admin/updates')"><Ico name="update" class="text-[13px]" />{{ panel.latest }} is ready</button>
              <div v-else class="mt-1 text-[12px] text-ink-3">Up to date</div>
            </div>
          </div>
        </section>

        <div class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Panel flush>
            <template #head>
              <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Node health</h2>
              <span class="flex items-center gap-1.5 text-[12px] text-ink-3">Live</span>
            </template>
            <template #actions><button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="go('admin/nodes')">All nodes<Ico name="right" class="text-[13px]" /></button></template>
            <div class="hidden grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))_44px] items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-3 md:grid">
              <span>Node</span><span>CPU</span><span>Memory</span><span>Disk</span><span class="text-right">Servers</span>
            </div>
            <button
              v-for="n in nodes"
              :key="n.id"
              class="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-3 border-b border-line px-4 py-3 text-left last:border-b-0 hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)] md:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))_44px]"
              @click="go(`admin/nodes/${n.id}`)"
            >
              <span class="flex min-w-0 items-center gap-3">
                <StateIcon :tone="nodeDot[n.status]" />
                <span class="min-w-0">
                  <span class="block truncate text-[13px] font-medium">{{ n.name }}</span>
                  <span class="num block truncate text-[12px] text-ink-3">{{ locationOf(n.location)?.name }} · <span :class="n.status === 'offline' || n.status === 'unlinked' ? 'text-bad' : ''">{{ n.status === 'online' ? `seen ${beat(n.heartbeat)}` : nodeText[n.status].toLowerCase() + (n.status === 'offline' ? ` ${beat(n.heartbeat)}` : '') }}</span></span>
                </span>
              </span>
              <span class="num text-[12.5px] text-ink-2 md:hidden">{{ serversOn(n.id).length }} servers</span>
              <Usage class="max-md:hidden" :value="cpuNow(n)" :text="`${cpuNow(n)}%`" :off="live || n.status === 'offline'" />
              <Usage class="max-md:hidden" :value="memPct(n)" :text="`${memText(n.mem)} / ${n.memory} GB`" :off="!live && n.status === 'offline'" />
              <Usage class="max-md:hidden" :value="diskPct(n)" :text="`${diskPct(n)}%`" />
              <span class="num text-right text-[13px] text-ink-2 max-md:hidden">{{ serversOn(n.id).length }}</span>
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
              <div class="text-[12.5px] text-ink-2">{{ live ? 'Crashes and offline nodes show up here.' : 'Crashes, offline nodes and failed backups show up here.' }}</div>
            </div>
            <button v-for="p in problems" :key="p.id" class="group flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left last:border-b-0 hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" @click="go(`admin/${p.to}`)">
              <Ico :name="problemIcon[p.kind]" class="mt-0.5 text-[15px]" :class="p.tone === 'bad' ? 'text-bad' : 'text-warn'" />
              <span class="min-w-0 flex-1">
                <span class="block text-[13px] font-medium leading-[19px]">{{ p.title }}</span>
                <span class="block text-[12.5px] leading-[18px] text-ink-3">{{ p.body }}</span>
              </span>
              <span v-if="!live || p.ago" class="num shrink-0 pt-px text-[11.5px] text-ink-3">{{ ago(p.ago).replace(' ago', '') }}</span>
            </button>
          </Panel>
        </div>

        <div class="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <Panel flush>
            <template #head><h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Recent admin activity</h2></template>
            <template #actions><button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="go('admin/audit')">Audit log<Ico name="right" class="text-[13px]" /></button></template>
            <div class="divide-y divide-line">
              <div v-for="a in recent" :key="a.id" class="grid min-h-[48px] grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2 text-[13px]">
                <Ico :name="auditIcon[a.kind]" class="text-[15px] text-ink-3" />
                <span class="min-w-0 truncate">
                  <span class="font-medium">{{ a.who }}</span>
                  <span class="text-ink-2">{{ ' ' + a.text }}</span>
                  <span v-if="a.target" class="font-medium">{{ ' ' + a.target }}</span>
                </span>
                <span class="num text-[12px] text-ink-3">{{ ago(a.at) }}</span>
              </div>
            </div>
          </Panel>

          <div class="grid h-max gap-4">
            <Panel title="Servers by status" flush>
              <div class="divide-y divide-line">
                <button v-for="b in byStatus" :key="b.s" class="flex h-10 w-full items-center gap-3 px-4 text-left text-[13px] hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" @click="goWith('admin/servers', { status: b.s })">
                  <StateIcon :tone="serverDot[b.s]" />
                  <span class="flex-1">{{ serverText[b.s] }}</span>
                  <span class="num text-ink-2">{{ b.n }}</span>
                </button>
              </div>
            </Panel>
            <Panel v-if="!live" title="Versions" flush>
              <div class="divide-y divide-line text-[13px]">
                <div class="flex h-11 items-center gap-3 px-4">
                  <span class="flex-1">Panel</span>
                  <span class="num font-mono text-[12px] text-ink-2">{{ panel.version }}</span>
                  <span v-if="panel.latest !== panel.version" class="flex items-center gap-1 text-[12px] text-accent"><Ico name="arrowright" class="text-[12px]" /><span class="num font-mono">{{ panel.latest }}</span></span>
                </div>
                <div class="flex h-11 items-center gap-3 px-4">
                  <span class="flex-1">Node daemons</span>
                  <span class="num text-[12.5px] text-ink-2">{{ nodes.length - behind.length }} of {{ nodes.length }} on <span class="font-mono text-[12px]">{{ latestDaemon }}</span></span>
                </div>
              </div>
              <template #foot><button class="btn btn-quiet ml-auto h-8" @click="go('admin/updates')"><Ico name="update" class="text-[14px]" />Updates</button></template>
            </Panel>
          </div>
        </div>

        <Panel title="Quick actions" flush>
          <div class="grid sm:grid-cols-2" :class="live ? 'lg:grid-cols-3' : 'lg:grid-cols-5'">
            <button v-for="(q, i) in quick" :key="q.n" class="group flex items-start gap-3 border-line px-4 py-3.5 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" :class="[i < quick.length - 1 && 'max-lg:border-b lg:border-r']" @click="q.run()">
              <Ico :name="q.i" class="mt-px text-[16px] text-ink-3 transition-colors group-hover:text-accent" />
              <span class="min-w-0">
                <span class="block text-[13px] font-medium">{{ q.n }}</span>
                <span class="block text-[12px] leading-[17px] text-ink-3">{{ q.d }}</span>
              </span>
            </button>
          </div>
        </Panel>
      </div>
    </Loaded>
  </div>
</template>
