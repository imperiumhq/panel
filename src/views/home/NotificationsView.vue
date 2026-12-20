<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Empty from '../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../components/ui/Menu.vue'
import Seg from '../../components/ui/Seg.vue'
import AppShell from '../../shell/AppShell.vue'
import NoteIcon from '../../shell/ui/NoteIcon.vue'
import { ago, notes, servers, type Note } from '../../lib/app/data'
import { go, openServer } from '../../lib/app/route'
import { toast } from '../../lib/toast'
import { live } from '../../lib/api/client'
import { markAllRead, markRead } from '../../lib/api/notifications'

const filter = ref<'all' | 'unread'>('all')
const unread = computed(() => notes.filter((n) => !n.read).length)
const shown = computed(() => [...notes].filter((n) => filter.value === 'all' || !n.read).sort((a, b) => a.ago - b.ago))
const groups = computed(() =>
  [
    { name: 'Today', items: shown.value.filter((n) => n.ago < 1440) },
    { name: 'Earlier', items: shown.value.filter((n) => n.ago >= 1440) },
  ].filter((g) => g.items.length),
)

function remove(n: Note) {
  const i = notes.indexOf(n)
  notes.splice(i, 1)
  toast({ title: 'Notification deleted', action: { label: 'Undo', run: () => notes.splice(i, 0, n) } })
}

function items(n: Note): MenuItem[] {
  const s = servers.find((x) => x.id === n.server)
  if (live)
    return [
      ...(!n.read ? [{ label: 'Mark as read', icon: 'check' as const, run: () => markRead([n]) }] : []),
      ...(s ? [{ label: `Open ${s.name}`, icon: 'popout' as const, run: () => (markRead([n]), openServer(undefined, s.id)) }] : []),
    ]
  return [
    { label: n.read ? 'Mark as unread' : 'Mark as read', icon: n.read ? 'bell' : 'check', run: () => (n.read = !n.read) },
    ...(s
      ? [
          { label: `Open ${s.name}`, icon: 'popout' as const, run: () => openServer(undefined, s.id) },
          { label: 'Mute this server', icon: 'eyeoff' as const, run: () => toast({ title: `Muted ${s.name}`, body: 'You can turn it back on in settings.' }) },
        ]
      : []),
    { sep: true, label: '' },
    { label: 'Delete', icon: 'trash', danger: true, run: () => remove(n) },
  ]
}
</script>

<template>
  <AppShell :crumbs="['Notifications']">
    <section class="flex flex-wrap items-end gap-x-6 gap-y-4 pb-6 pt-7 sm:pt-9">
      <div class="min-w-0">
        <h1 class="text-[26px] font-semibold leading-none tracking-[-0.03em]">Notifications</h1>
        <p class="mt-2.5 text-[13.5px] text-ink-2">Crashes, backups, invites and sign-ins, all in one place.</p>
      </div>
      <button class="btn btn-quiet ml-auto" @click="go('account/notifications')"><Ico name="sliders" class="text-[15px]" />Settings</button>
    </section>

    <div class="mb-4 flex items-center gap-2">
      <Seg v-model="filter" :options="[{ id: 'all', label: 'All', count: notes.length }, { id: 'unread', label: 'Unread', count: unread }]" />
      <button class="btn ml-auto h-8 px-2.5 text-[12.5px] text-ink-2 hover:text-ink" :disabled="!unread" @click="markAllRead"><Ico name="check" class="text-[14px]" />Mark all as read</button>
    </div>

    <div v-if="!shown.length" class="sheet">
      <Empty :title="filter === 'unread' ? 'You are all caught up' : 'Nothing here yet'" body="New crashes, backups and invites will show up here.">
        <button v-if="filter === 'unread'" class="btn btn-quiet" @click="filter = 'all'">Show all</button>
      </Empty>
    </div>

    <div v-for="g in groups" :key="g.name" class="mb-6">
      <h2 class="mb-2.5 px-0.5 text-[12.5px] font-medium text-ink-2">{{ g.name }}</h2>
      <TransitionGroup tag="div" name="row" class="sheet overflow-hidden">
        <div v-for="n in g.items" :key="n.id" class="group flex items-start gap-3.5 border-b border-line px-4 py-3.5 last:border-b-0 sm:px-5">
          <NoteIcon :kind="n.kind" class="mt-0.5" />
          <button class="min-w-0 flex-1 text-left" @click="markRead([n])">
            <span class="block text-[13.5px] leading-[19px]" :class="n.read ? 'text-ink' : 'font-semibold text-ink'">{{ n.title }}</span>
            <span class="mt-0.5 block text-[13px] leading-[19px] text-ink-2">{{ n.body }}</span>
            <span class="mt-1 block text-[12px] text-ink-3">{{ ago(n.ago) }}</span>
          </button>
          <span v-if="!n.read" class="mt-2 size-1.5 shrink-0 rounded-full bg-accent" title="Unread" />
          <Menu v-if="items(n).length" :items="items(n)" class="-mr-1.5 -mt-1" />
          <span v-else class="size-7 shrink-0" />
        </div>
      </TransitionGroup>
    </div>
  </AppShell>
</template>

<style scoped>
.row-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s var(--ease-out-soft);
}
.row-leave-to {
  opacity: 0;
  transform: translateX(8px);
}
</style>
