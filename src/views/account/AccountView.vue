<script lang="ts">
import { defineAsyncComponent, type Component } from 'vue'
import type { IconRole } from '../../components/Ico.vue'
import { settings as registry } from '../../lib/plugins/registry'

const core: { id: string; n: string; i: IconRole; d: string; c: Component }[] = [
  { id: 'profile', n: 'Profile', i: 'players', d: 'Your name, picture and email.', c: defineAsyncComponent(() => import('./ProfileSection.vue')) },
  { id: 'security', n: 'Security', i: 'shield', d: 'Password, two-step sign-in, passkeys and where you are signed in.', c: defineAsyncComponent(() => import('./SecuritySection.vue')) },
  { id: 'api', n: 'API keys', i: 'key', d: 'Keys for bots and scripts that act as you.', c: defineAsyncComponent(() => import('./ApiSection.vue')) },
  { id: 'ssh', n: 'SSH keys', i: 'terminal', d: 'Sign in to SFTP without a password.', c: defineAsyncComponent(() => import('./SshSection.vue')) },
  { id: 'connections', n: 'Connected accounts', i: 'link', d: 'Sign in with Discord, GitHub or Google.', c: defineAsyncComponent(() => import('./ConnectionsSection.vue')) },
  { id: 'notifications', n: 'Notifications', i: 'bell', d: 'Choose what reaches you, and where.', c: defineAsyncComponent(() => import('./NotifySection.vue')) },
  { id: 'appearance', n: 'Appearance', i: 'palette', d: 'Theme, density and how the panel looks.', c: defineAsyncComponent(() => import('./AppearanceSection.vue')) },
  { id: 'activity', n: 'Activity', i: 'activity', d: 'Everything done with your account lately.', c: defineAsyncComponent(() => import('./ActivitySection.vue')) },
]

for (const s of core) registry.add({ id: s.id, area: 'account', title: s.n, icon: s.i, hint: s.d, mount: { kind: 'component', component: s.c } })
</script>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import PluginMount from '../../components/plugins/PluginMount.vue'
import SlotOutlet from '../../components/plugins/SlotOutlet.vue'
import AppShell from '../../shell/AppShell.vue'
import { go, parts } from '../../lib/app/route'
import { usePageTransition } from '../../lib/motion'
import { CORE, pages, sidebar, type Mount } from '../../lib/plugins/registry'

type Section = { id: string; n: string; i: IconRole; d: string; owner: string; mount?: Mount; entry?: (typeof pages.items)[number] }

const sections = computed<Section[]>(() => [
  ...registry.list((e) => e.area === 'account').map((e) => ({ id: e.id, n: e.title, i: e.icon, d: e.hint ?? '', owner: e.owner, mount: e.mount, entry: undefined })),
  ...sidebar
    .list((e) => e.area === 'account' && !!e.page)
    .map((e) => ({ id: e.page!, n: e.label, i: e.icon, d: '', owner: e.owner, entry: pages.find(e.page!) })),
])

const current = computed(() => sections.value.find((s) => s.id === parts.value[1]) ?? sections.value[0]!)
const nav = ref<HTMLElement>()
const reveal = () => nextTick(() => nav.value?.querySelector<HTMLElement>(`[data-id="${current.value.id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' }))
const pt = usePageTransition({ scroll: true })
type Lazy = { __asyncLoader?: () => Promise<unknown> }
onMounted(() => {
  reveal()
  core.forEach((v) => (v.c as Lazy).__asyncLoader?.())
})
watch(current, reveal)
</script>

<template>
  <AppShell :crumbs="['Account', current.n]">
    <section class="pb-6 pt-7 sm:pt-9">
      <h1 class="text-[26px] font-semibold leading-none tracking-[-0.03em]">Account</h1>
      <p class="mt-2.5 text-[13.5px] text-ink-2">Settings that follow you to every server.</p>
    </section>

    <div class="grid gap-6 md:grid-cols-[208px_minmax(0,1fr)] lg:gap-10">
      <nav ref="nav" class="scroll-thin -mx-4 -mt-1 flex gap-1 overflow-x-auto px-4 pt-1 pb-1 md:sticky md:top-[76px] md:mx-0 md:block md:self-start md:overflow-visible md:p-0">
        <button
          v-for="s in sections"
          :key="s.id"
          :data-id="s.id"
          class="mb-px flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-[var(--r-ctl)] px-2.5 text-[13px] font-medium transition-colors md:w-full md:px-2"
          :style="{ height: 'var(--nav-h)' }"
          :class="current.id === s.id ? 'bg-ground text-ink shadow-[inset_0_0_0_1px_var(--color-line)] md:bg-surface' : 'text-ink-2 hover:bg-[rgb(23_23_23/0.045)] hover:text-ink'"
          @click="go(`account/${s.id}`)"
        >
          <Ico :name="s.i" class="text-[16px]" :class="current.id === s.id ? 'text-accent' : 'text-ink-3'" />
          {{ s.n }}
        </button>
      </nav>

      <div class="min-w-0">
        <header class="mb-5">
          <h2 class="text-[18px] font-semibold tracking-[-0.02em]">{{ current.n }}</h2>
          <p v-if="current.d" class="mt-1 text-[13px] text-ink-2">{{ current.d }}</p>
        </header>
        <Transition v-bind="pt">
          <component :is="current.mount.component" v-if="current.owner === CORE && current.mount?.kind === 'component'" :key="current.id" />
          <PluginMount v-else-if="current.entry || current.mount" :key="current.id" :entry="current.entry ?? { id: current.id, owner: current.owner, mount: current.mount! }" />
          <PluginMount v-else :key="current.id" :missing="current.id" />
        </Transition>
        <SlotOutlet v-if="current.id === 'profile'" name="account.settings" class="mt-4" />
      </div>
    </div>
  </AppShell>
</template>
