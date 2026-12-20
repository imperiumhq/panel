<script setup lang="ts">
import McServerIcon from './ui/McServerIcon.vue'
import { computed } from 'vue'
import Ico from './Ico.vue'
import Lockup from '../shell/ui/Lockup.vue'
import SideNav, { type NavGroup } from './side/SideNav.vue'
import { limits, state } from '../lib/mock'
import { current, me, servers } from '../lib/app/data'
import { live } from '../lib/api/client'
import { managePages, pagesFor } from '../lib/features'
import ServerIcon from './ui/ServerIcon.vue'
import { tweaks } from '../lib/tweaks'
import { go as goPage, page, type Page } from '../lib/nav'
import { go } from '../lib/app/route'
import { signOut } from '../lib/api/session'
import { policy } from '../lib/app/policy'
import { openCustomize } from '../lib/app/ui'
import Attribution from '../shell/ui/Attribution.vue'
import UserBar from '../shell/ui/UserBar.vue'
import type { MenuItem } from './ui/Menu.vue'

const open = defineModel<boolean>('open', { default: false })

const item = (n: Page, i: NavGroup['items'][number]['i'], extra: Partial<NavGroup['items'][number]> = {}) => ({
  id: n,
  n,
  i,
  on: page.value === n,
  run: () => (page.value = n),
  ...extra,
})

const icons: Record<Page, NavGroup['items'][number]['i']> = {
  Overview: 'grid',
  Console: 'console',
  Files: 'files',
  Content: 'mods',
  Players: 'players',
  Map: 'map',
  Performance: 'cpu',
  Tools: 'wrench',
  Backups: 'backups',
  Automation: 'schedules',
  Usage: 'disk',
  Settings: 'settings',
  Activity: 'activity',
}

const groups = computed<NavGroup[]>(() => [
  {
    name: 'Server',
    icon: 'server',
    items: pagesFor(current().game).map((p) => item(p, icons[p], live ? {} : p === 'Content' ? { c: 9 } : p === 'Players' ? { live: state.online.length } : {})),
  },
  {
    name: 'Manage',
    icon: 'settings',
    items: managePages.map((p) => item(p, icons[p], live ? {} : p === 'Backups' ? { c: 12 } : p === 'Automation' ? { c: 4 } : {})),
  },
])

const userMenu = computed<MenuItem[]>(() => [
  { label: 'Your account', icon: 'players', run: () => go('account/profile') },
  ...(policy.admin || policy.staff ? [{ label: 'Admin', icon: 'shield', run: () => go('admin') } as MenuItem] : []),
  { label: 'Customize', icon: 'palette', kbd: '.', run: openCustomize },
  { sep: true, label: '' },
  { label: 'Sign out', icon: 'logout', run: () => signOut() },
])
</script>

<template>
  <SideNav v-model:open="open" :groups="groups">
    <template #brand>
      <button class="min-w-0" @click="go('home')"><Lockup /></button>
    </template>

    <template #top="{ collapsed }">
      <button
        class="flex h-8 w-full items-center gap-2 whitespace-nowrap rounded-[var(--r-ctl)] bg-[var(--side-hover)] text-[12.5px] text-ink-3 shadow-[inset_0_0_0_1px_var(--color-line)] hover:text-ink-2"
        :class="collapsed ? 'justify-center' : 'pr-[7px] pl-2.5'"
        aria-label="Search"
      >
        <Ico name="search" class="text-[14px]" />
        <template v-if="!collapsed">
          Search
          <span class="kbd kbd-combo ml-auto">⌘K</span>
        </template>
      </button>

      <button
        class="mt-3 flex w-full items-center gap-2.5 rounded-[var(--r-inner)] text-left shadow-[0_0_0_1px_var(--color-line),0_1px_2px_rgb(23_23_23/0.05)] transition-colors hover:bg-[var(--side-hover)]"
        :class="[collapsed ? 'justify-center p-1.5' : 'p-2', tweaks.sidebar === 'dark' ? 'bg-white/[0.04]' : 'bg-ground/60']"
        title="All servers"
        @click="go('home')"
      >
        <McServerIcon v-if="current().game === 'minecraft'" class="size-8 rounded-[var(--r-sm)]" />
        <ServerIcon v-else :game="current().game" :loader="current().loader" :src="current().icon" :size="32" />
        <span v-if="!collapsed" class="min-w-0 flex-1">
          <span class="block truncate text-[13px] font-semibold">{{ current().name }}</span>
          <span class="num block truncate text-[11.5px] text-ink-3">
            {{ current().game !== 'minecraft' ? `${current().players} of ${current().slots} online` : state.power === 'running' ? `${state.online.length} of ${limits.slots} online` : state.power === 'offline' ? 'Offline' : 'Working' }}
          </span>
        </span>
        <Ico v-if="!collapsed" name="updown" class="text-[14px] text-ink-3" />
      </button>
    </template>

    <template #promo>
      <div class="rounded-[var(--r-card)] bg-[var(--side-hover)] p-3.5 shadow-[inset_0_0_0_1px_var(--color-line)]">
        <div class="flex items-center gap-2">
          <span class="grid grid-cols-4 gap-[2px]">
            <i v-for="i in 8" :key="i" class="size-[3px] rounded-[0.5px]" :class="i % 3 ? 'bg-accent' : 'bg-accent/30'" />
          </span>
          <span class="text-[13px] font-semibold tracking-[-0.01em]">Invite your team</span>
        </div>
        <p class="mt-1.5 text-[12px] leading-[17px] text-ink-2">Give friends the console, files or backups. You choose what each person can touch.</p>
        <button class="btn btn-quiet mt-3 h-7 w-full justify-center text-[12px]" @click="goPage('Settings', 'People')">Invite people</button>
      </div>
    </template>

    <template #foot="{ collapsed }">
      <UserBar :initials="me.initials" :name="me.name" :sub="`${me.role} · ${servers.length} ${servers.length === 1 ? 'server' : 'servers'}`" :items="userMenu" :compact="collapsed" />
      <div v-if="!collapsed" class="px-2 pb-0.5 pt-1.5"><Attribution /></div>
    </template>
  </SideNav>
</template>
