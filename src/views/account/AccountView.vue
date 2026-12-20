<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onMounted, ref, watch } from 'vue'
import Ico, { type IconRole } from '../../components/Ico.vue'
import AppShell from '../../shell/AppShell.vue'
import { go, parts } from '../../lib/app/route'
import { usePageTransition } from '../../lib/motion'

const sections: { id: string; n: string; i: IconRole; d: string }[] = [
  { id: 'profile', n: 'Profile', i: 'players', d: 'Your name, picture and email.' },
  { id: 'security', n: 'Security', i: 'shield', d: 'Password, two-step sign-in, passkeys and where you are signed in.' },
  { id: 'api', n: 'API keys', i: 'key', d: 'Keys for bots and scripts that act as you.' },
  { id: 'ssh', n: 'SSH keys', i: 'terminal', d: 'Sign in to SFTP without a password.' },
  { id: 'connections', n: 'Connected accounts', i: 'link', d: 'Sign in with Discord, GitHub or Google.' },
  { id: 'notifications', n: 'Notifications', i: 'bell', d: 'Choose what reaches you, and where.' },
  { id: 'appearance', n: 'Appearance', i: 'palette', d: 'Theme, density and how the panel looks.' },
  { id: 'activity', n: 'Activity', i: 'activity', d: 'Everything done with your account lately.' },
]

const views: Record<string, ReturnType<typeof defineAsyncComponent>> = {
  profile: defineAsyncComponent(() => import('./ProfileSection.vue')),
  security: defineAsyncComponent(() => import('./SecuritySection.vue')),
  api: defineAsyncComponent(() => import('./ApiSection.vue')),
  ssh: defineAsyncComponent(() => import('./SshSection.vue')),
  connections: defineAsyncComponent(() => import('./ConnectionsSection.vue')),
  notifications: defineAsyncComponent(() => import('./NotifySection.vue')),
  appearance: defineAsyncComponent(() => import('./AppearanceSection.vue')),
  activity: defineAsyncComponent(() => import('./ActivitySection.vue')),
}

const current = computed(() => sections.find((s) => s.id === parts.value[1]) ?? sections[0])
const nav = ref<HTMLElement>()
const reveal = () => nextTick(() => nav.value?.querySelector<HTMLElement>(`[data-id="${current.value.id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' }))
const pt = usePageTransition({ scroll: true })
type Lazy = { __asyncLoader?: () => Promise<unknown> }
onMounted(() => {
  reveal()
  Object.values(views).forEach((v) => (v as Lazy).__asyncLoader?.())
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
          <p class="mt-1 text-[13px] text-ink-2">{{ current.d }}</p>
        </header>
        <Transition v-bind="pt">
          <component :is="views[current.id]" :key="current.id" />
        </Transition>
      </div>
    </div>
  </AppShell>
</template>
