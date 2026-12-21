<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Spin from '../../../shell/ui/Spin.vue'
import AnnouncementDialog from './AnnouncementDialog.vue'
import { platformApi } from '../../../lib/api/admin-platform'
import { loadAnnouncements } from '../../../lib/api/announcements'
import { attempt } from '../../../lib/api/attempt'
import { message } from '../../../lib/api/client'
import type { AdminAnnouncement } from '../../../lib/api/contract'
import { demo } from '../../../lib/api/demo'
import { toast } from '../../../lib/toast'

const list = ref<AdminAnnouncement[]>([])
const loaded = ref(false)
const problem = ref('')
async function load() {
  problem.value = ''
  try {
    list.value = await platformApi.announcements()
  } catch (e) {
    problem.value = message(e)
  }
  loaded.value = true
}
onMounted(load)

const open = ref<{ edit: AdminAnnouncement | null } | null>(null)
function saved(a: AdminAnnouncement) {
  toast({ title: a.state === 'planned' ? 'Planned' : 'Saved', body: a.title })
  open.value = null
  load()
  loadAnnouncements()
}

const dropping = ref<AdminAnnouncement | null>(null)
const busy = ref(false)
async function drop() {
  const a = dropping.value
  if (!a || busy.value) return
  busy.value = true
  const ok = await attempt('Could not delete it', () => platformApi.dropAnnouncement(a.id).then(() => true))
  busy.value = false
  if (!ok) return
  dropping.value = null
  load()
  loadAnnouncements()
}

const clock = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const at = (t: string) => clock.format(new Date(t))
const time = (a: AdminAnnouncement) => (a.state === 'planned' ? `Starts ${at(a.startsAt)}` : a.state === 'over' ? `Ended ${at(a.endsAt!)}` : a.endsAt ? `Until ${at(a.endsAt)}` : 'Until you remove it')
const who = (a: AdminAnnouncement) => (a.audience === 'staff' ? 'Staff' : a.audience === 'servers' ? (a.nodes.length || a.games.length ? 'Some people with servers' : 'People with servers') : 'Everyone')
const state = { planned: 'Planned', showing: 'Showing', over: 'Over' }
const icon = { planned: ['clock', 'text-ink-3'], showing: ['check', 'text-good'], over: ['stop', 'text-ink-3'] } as const
const cols = 'minmax(0,2fr) 110px minmax(0,1fr) minmax(0,1fr) 32px'
const menu = (a: AdminAnnouncement): MenuItem[] => [{ label: 'Edit', icon: 'edit', run: () => (open.value = { edit: a }) }, { sep: true, label: '' }, { label: 'Delete', icon: 'trash', danger: true, run: () => (dropping.value = a) }]
</script>

<template>
  <div>
    <PageHead title="Announcements" body="Short messages at the top of the panel, for everyone or only the people they matter to.">
      <button v-if="!demo.on" class="btn btn-primary" @click="open = { edit: null }"><Ico name="plus" class="text-[15px]" />New announcement</button>
    </PageHead>
    <Loaded :until="loaded">
      <template #skeleton><SkelTable :cols="cols" :n="5" :rows="4" :h="58" :toolbar="false" :lead="false" /></template>
      <Panel flush>
        <Empty v-if="problem" title="Could not load the announcements" :body="problem"><button class="btn btn-quiet" @click="load">Try again</button></Empty>
        <Empty v-else-if="!list.length" title="Nothing announced" body="Tell people about maintenance, a new game or a problem you are working on." />
        <template v-else>
          <div class="ahead h-9 items-center gap-4 border-b border-line px-4 text-[12px] text-ink-2" :style="{ '--cols': cols }"><span>Message</span><span>State</span><span>Who</span><span>When</span><span /></div>
          <div v-for="a in list" :key="a.id" class="arow items-center gap-4 border-b border-line px-4 py-3 text-[12.5px] last:border-b-0" :style="{ '--cols': cols }">
            <div class="min-w-0">
              <div class="truncate text-[13px] font-medium">{{ a.title }}</div>
              <div v-if="a.body" class="truncate text-ink-2">{{ a.body }}</div>
              <div class="text-ink-2 md:hidden">{{ state[a.state] }} · {{ who(a) }} · {{ time(a) }}</div>
            </div>
            <span class="flex items-center gap-1.5 max-md:hidden"><Ico :name="icon[a.state][0]" class="text-[13px]" :class="icon[a.state][1]" />{{ state[a.state] }}</span>
            <span class="min-w-0 text-ink-2 max-md:hidden"><span class="block truncate">{{ who(a) }}</span><span v-if="a.dismissed" class="num block">{{ a.dismissed }} closed it</span></span>
            <span class="num text-ink-2 max-md:hidden">{{ time(a) }}</span>
            <span class="flex justify-end"><Menu v-if="!demo.on" :items="menu(a)" /></span>
          </div>
        </template>
      </Panel>
    </Loaded>
    <AnnouncementDialog v-if="open" :edit="open.edit" @close="open = null" @saved="saved" />
    <Dialog v-if="dropping" title="Delete this announcement?" :body="`${dropping.title} disappears for everyone.`" @close="dropping = null">
      <template #foot><button class="btn btn-quiet h-8" @click="dropping = null">Cancel</button><button class="btn btn-primary ml-auto h-8" :disabled="busy" @click="drop"><Spin v-if="busy" />Delete</button></template>
    </Dialog>
  </div>
</template>
