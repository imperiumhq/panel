<script setup lang="ts">
import { computed, watch } from 'vue'
import Logo from '../components/ui/Logo.vue'
import ServerIcon from '../components/ui/ServerIcon.vue'
import { canChange } from '../lib/customize'
import ThemeSwitch from '../components/ui/ThemeSwitch.vue'
import Attribution from './ui/Attribution.vue'
import Dither from './ui/Dither.vue'
import Lockup from './ui/Lockup.vue'
import { go } from '../lib/app/route'
import { gameOf } from '../lib/app/games'
import { apiUrl } from '../lib/api/client'
import type { LoginStyle } from '../lib/api/contract'
import { brand, loadPublicServers, publicServers } from '../lib/brand'
import { themeState } from '../lib/plugins/theme'

const props = withDefaults(defineProps<{ title?: string; sub?: string; width?: number; center?: boolean; look?: LoginStyle }>(), { width: 380 })

const style = computed<LoginStyle>(() => props.look ?? brand.login.style)
const art = computed(() => (brand.login.background ? apiUrl(brand.login.background) : ''))
const logo = computed(() => brand.logoUrl || themeState.logo || '')
const aside = computed(() => style.value === 'split' || style.value === 'showcase')
const sheet = computed(() => style.value === 'bleed' || style.value === 'console')
const lined = computed(() => style.value === 'centered' || style.value === 'console')
const tagline = computed(() => brand.login.tagline || 'Game servers, run from one place.')
const host = computed(() => (typeof location === 'undefined' ? 'panel' : location.host || 'panel'))
const servers = computed(() => (style.value === 'showcase' && brand.login.showServers ? publicServers.items : []))

watch(
  () => [style.value, brand.login.showServers] as const,
  ([s, on]) => {
    if (s === 'showcase' && on) loadPublicServers()
  },
  { immediate: true },
)

const gameName = (g: string) => gameOf(g)?.name ?? g
const state = (s: { status: string; players: number | null }) => (s.status === 'online' ? (s.players === null ? 'Online' : `${s.players} online`) : s.status === 'starting' ? 'Starting' : 'Offline')
</script>

<template>
  <div class="auth-root relative flex overflow-hidden text-ink" :class="`look-${style}`">
    <div v-if="style === 'bleed'" class="absolute inset-0">
      <img v-if="art" :src="art" alt="" class="size-full object-cover" />
      <Dither v-else animate :cell="5" fade="none" :strength="0.9" class="bleed-dither" />
    </div>

    <div class="auth-col-wrap relative flex min-w-0 flex-1 flex-col" :class="style === 'centered' && 'auth-frame mx-auto w-full max-w-[1180px] bg-ground'">
      <header class="auth-head flex h-14 shrink-0 items-center gap-3 px-5 sm:px-8" :class="[lined && 'border-b border-line', style === 'bleed' && 'frost border-b border-line']">
        <button class="rounded-[var(--r-ctl)]" @click="go('login')"><Lockup v-if="style !== 'minimal'" /><img v-else-if="logo" :src="logo" alt="" class="h-[26px] max-w-[104px] object-contain" /><Logo v-else :size="26" /></button>
        <div class="ml-auto flex items-center gap-3">
          <slot name="top" />
          <ThemeSwitch v-if="canChange('mode')" />
        </div>
      </header>

      <main class="auth-main relative flex min-h-0 flex-1 overflow-y-auto">
        <div v-if="style === 'centered'" class="auth-col pointer-events-none absolute inset-y-0 left-1/2 hidden -translate-x-1/2 border-x border-line sm:block" :style="{ width: `${width + 96}px` }" />
        <div class="auth-pad relative m-auto w-full px-5 py-6 sm:py-8" :style="{ maxWidth: `${width + (sheet ? 96 : 40)}px` }">
          <div :class="sheet && 'auth-sheet overflow-hidden rounded-[16px]'">
            <div v-if="style === 'console'" class="flex h-8 items-center gap-2 border-b border-line px-4 font-mono text-[11.5px] text-ink-2">
              <span class="truncate">{{ host }}</span>
              <span class="ml-auto shrink-0">tty1</span>
            </div>
            <div :class="[sheet && 'auth-sheet-pad p-6 sm:p-7', style === 'console' && 'console-body']">
              <Transition name="auth" mode="out-in" appear>
                <div :key="title" :class="center && 'text-center'">
                  <slot name="art" />
                  <h1 v-if="title" class="auth-title text-[26px] font-semibold leading-[1.15] tracking-[-0.035em] sm:text-[30px]">
                    <span v-if="style === 'console'" class="mr-2 text-ink-2" aria-hidden="true">&gt;</span>{{ title }}<span v-if="style === 'console'" class="caret" aria-hidden="true" />
                  </h1>
                  <p v-if="sub" class="mt-2 text-[14px] leading-[21px] text-ink-2"><slot name="sub">{{ sub }}</slot></p>
                  <div class="auth-slot mt-6"><slot /></div>
                </div>
              </Transition>
            </div>
          </div>
        </div>
      </main>

      <footer class="flex h-11 shrink-0 items-center gap-4 px-5 text-[12px] text-ink-2 sm:px-8" :class="[lined && 'border-t border-line', style === 'bleed' && 'frost border-t border-line', style === 'console' && 'font-mono']">
        <Attribution />
        <span class="ml-auto flex items-center gap-4">
          <a href="#/404" class="hover:text-ink">Status</a>
          <a href="#/404" class="hover:text-ink">Privacy</a>
          <a href="#/404" class="hover:text-ink">Help</a>
        </span>
      </footer>
    </div>

    <aside v-if="aside" class="relative hidden shrink-0 p-3 pl-0 lg:flex lg:w-[50%] xl:w-[54%]">
      <div class="aside-sheet relative flex flex-1 flex-col overflow-hidden rounded-[16px] bg-surface">
        <img v-if="style === 'split' && art" :src="art" alt="" class="absolute inset-0 size-full object-cover" />
        <Dither v-else :fade="style === 'split' ? 'left' : 'none'" :strength="style === 'split' ? 1 : 0.55" class="absolute inset-0" :class="style === 'showcase' && 'opacity-60'" />

        <div v-if="style === 'split'" class="relative mt-auto p-8">
          <div class="brand-card max-w-[420px] rounded-[14px] bg-ground p-6">
            <img v-if="logo" :src="logo" alt="" class="h-11 max-w-[176px] object-contain" />
            <Logo v-else :size="44" />
            <h2 class="mt-5 text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] text-balance">{{ brand.name }}</h2>
            <p class="mt-2 text-[14.5px] leading-[22px] text-ink-2 text-pretty">{{ tagline }}</p>
          </div>
        </div>

        <div v-else class="relative flex min-h-0 flex-1 flex-col gap-4 p-8">
          <div class="brand-card rounded-[14px] bg-ground p-6">
            <div class="flex items-center gap-4">
              <img v-if="logo" :src="logo" alt="" class="h-10 max-w-[160px] shrink-0 object-contain" />
              <Logo v-else :size="40" />
              <div class="min-w-0">
                <h2 class="truncate text-[24px] font-semibold leading-[1.15] tracking-[-0.03em]">{{ brand.name }}</h2>
                <p class="mt-0.5 text-[13.5px] leading-[20px] text-ink-2 text-pretty">{{ tagline }}</p>
              </div>
            </div>
          </div>
          <div v-if="servers.length" class="brand-card min-h-0 overflow-hidden rounded-[14px] bg-ground">
            <div class="flex h-11 items-center border-b border-line px-5 text-[13px] font-semibold">Servers</div>
            <ul class="divide-y divide-line">
              <li v-for="(s, i) in servers" :key="i" class="flex items-center gap-3 px-5 py-3">
                <ServerIcon :game="s.game" :size="24" />
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-[13.5px] font-medium">{{ s.name }}</span>
                  <span class="block truncate text-[12px] text-ink-2">{{ gameName(s.game) }}</span>
                </span>
                <span class="flex shrink-0 items-center gap-2 text-[12.5px] tabular-nums" :class="s.status === 'offline' ? 'text-ink-2' : 'text-ink'">
                  <span class="size-1.5 rounded-full" :class="s.status === 'online' ? 'bg-good' : s.status === 'starting' ? 'bg-warn' : 'bg-edge'" />
                  {{ state(s) }}
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.auth-root {
  height: calc(100dvh - var(--demo-bar, 0px));
  overscroll-behavior: none;
  background-color: var(--page);
}
.look-centered {
  background-image: repeating-linear-gradient(-45deg, color-mix(in srgb, var(--color-ink) 7%, transparent) 0 1px, transparent 1px 7px);
}
.look-split,
.look-showcase {
  background-color: var(--color-ground);
}
.look-console {
  background-image:
    repeating-linear-gradient(0deg, color-mix(in srgb, var(--color-ink) 3.5%, transparent) 0 1px, transparent 1px 3px),
    radial-gradient(color-mix(in srgb, var(--color-ink) 11%, transparent) 1px, transparent 1.3px);
  background-size:
    auto,
    12px 12px;
}
.auth-main {
  overscroll-behavior: contain;
}
.auth-frame {
  box-shadow:
    1px 0 0 var(--color-line),
    -1px 0 0 var(--color-line);
}
.auth-sheet {
  background: var(--color-ground);
  box-shadow: 0 0 0 1px var(--color-line);
}
.look-bleed .auth-sheet {
  background: color-mix(in srgb, var(--color-ground) 82%, transparent);
  -webkit-backdrop-filter: blur(18px) saturate(1.2);
  backdrop-filter: blur(18px) saturate(1.2);
}
.frost {
  background: color-mix(in srgb, var(--color-ground) 78%, transparent);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
}
.bleed-dither {
  opacity: 0.32;
}
:root[data-theme='dark'] .bleed-dither {
  opacity: 0.26;
}
.aside-sheet,
.brand-card {
  box-shadow: 0 0 0 1px var(--color-line);
}
.auth-title {
  text-wrap: balance;
}
.console-body {
  font-family: var(--font-mono);
}
.console-body .auth-title {
  font-size: 24px;
  letter-spacing: -0.02em;
}
.caret {
  display: inline-block;
  width: 0.5em;
  height: 0.95em;
  margin-left: 0.18em;
  vertical-align: -0.1em;
  background: var(--color-accent);
  animation: caret 1.1s steps(1, end) infinite;
}
@keyframes caret {
  50% {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .caret {
    animation: none;
  }
}
@media (max-height: 800px) {
  .auth-head {
    height: 48px;
  }
  .auth-pad {
    padding-top: 12px;
    padding-bottom: 12px;
  }
  .auth-sheet-pad {
    padding: 20px;
  }
  .auth-slot {
    margin-top: 20px;
  }
}
@media (max-width: 420px) {
  .look-console .auth-pad,
  .look-bleed .auth-pad {
    padding-left: 12px;
    padding-right: 12px;
  }
  .look-console .auth-sheet-pad,
  .look-bleed .auth-sheet-pad {
    padding: 18px;
  }
  .look-console .auth-pad {
    padding-top: 8px;
    padding-bottom: 8px;
  }
  .look-console .auth-sheet-pad {
    padding: 16px 14px;
  }
  .look-console .auth-slot {
    margin-top: 16px;
  }
  .console-body {
    letter-spacing: -0.02em;
  }
}
.auth-enter-active,
.auth-leave-active {
  transition:
    opacity 0.28s var(--ease-out-soft),
    filter 0.28s var(--ease-out-soft),
    transform 0.36s var(--ease-out-soft);
}
.auth-enter-from {
  opacity: 0;
  filter: blur(3px);
  transform: translateY(8px);
}
.auth-leave-to {
  opacity: 0;
  filter: blur(2px);
}
</style>
