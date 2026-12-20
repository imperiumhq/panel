<script setup lang="ts">
import Ico, { type IconRole } from '../components/Ico.vue'
import { section, settingsSections, type SettingsSection } from '../lib/nav'
import DangerSection from './settings/DangerSection.vue'
import FivemSection from './settings/FivemSection.vue'
import MinecraftSection from './settings/MinecraftSection.vue'
import SteamSection from './settings/SteamSection.vue'
import GameSection from './settings/GameSection.vue'
import GithubSection from './settings/GithubSection.vue'
import SplitSection from './settings/SplitSection.vue'
import ImportSection from './settings/ImportSection.vue'
import { sectionsFor } from '../lib/features'
import { computed, ref, watchEffect } from 'vue'
import { useGlide } from '../lib/glide'
import { current } from '../lib/app/data'
import DatabasesSection from './settings/DatabasesSection.vue'
import GeneralSection from './settings/GeneralSection.vue'
import NetworkSection from './settings/NetworkSection.vue'
import PeopleSection from './settings/PeopleSection.vue'
import SftpSection from './settings/SftpSection.vue'
import StartupSection from './settings/StartupSection.vue'

const icons: Record<SettingsSection, IconRole> = {
  General: 'settings',
  Minecraft: 'gamepad',
  FiveM: 'tools',
  Steam: 'update',
  Game: 'swap',
  GitHub: 'code',
  Split: 'move',
  Import: 'download',
  Startup: 'startup',
  Network: 'network',
  Databases: 'databases',
  People: 'users',
  SFTP: 'key',
  'Danger zone': 'warning',
}

const shownSections = computed(() => sectionsFor(current().game, settingsSections))
const side = ref<HTMLElement>()
const at = computed(() => shownSections.value.indexOf(section.value))
const g = useGlide(side, '[data-glide]', at)

watchEffect(() => {
  if (!shownSections.value.includes(section.value)) section.value = 'General'
})
</script>

<template>
  <div class="grid grid-cols-1 gap-4 lg:grid-cols-[196px_minmax(0,1fr)]">
    <nav ref="side" class="relative -m-1 flex gap-0.5 overflow-x-auto p-1 [scrollbar-width:none] lg:sticky lg:top-[72px] lg:h-max lg:flex-col" :class="g.cls.value" @pointerleave="g.leave">
      <span class="glide-shade rounded-[var(--r-ctl)]" :style="g.shade.value" />
      <span class="glide-pill rounded-[var(--r-ctl)] bg-ground shadow-[0_0_0_1px_var(--color-line),0_1px_2px_rgb(23_23_23/0.05)]" :style="at < 0 ? { opacity: 0 } : g.pill.value" />
      <template v-for="(s, i) in shownSections" :key="s">
        <span v-if="s === 'Danger zone'" class="mx-2 my-1.5 hidden h-px bg-line lg:block" />
        <button
          data-glide
          class="glide-item flex h-8 shrink-0 items-center gap-2.5 rounded-[var(--r-ctl)] px-2.5 text-left text-[13px] font-medium transition-colors"
          :class="section === s ? 'text-ink' : 'text-ink-2 hover:text-ink'"
          @pointerenter="g.over($event, i)"
          @pointerdown="g.down(i)"
          @click="section = s"
        >
          <Ico :name="icons[s]" class="text-[15px]" :class="section === s ? (s === 'Danger zone' ? 'text-bad' : 'text-accent') : 'text-ink-3'" />
          {{ s }}
        </button>
      </template>
    </nav>
    <div class="@container min-w-0">
      <Transition name="tab" mode="out-in">
        <GeneralSection v-if="section === 'General'" key="General" />
        <MinecraftSection v-else-if="section === 'Minecraft'" key="Minecraft" />
        <FivemSection v-else-if="section === 'FiveM'" key="FiveM" />
        <SteamSection v-else-if="section === 'Steam'" key="Steam" />
        <GameSection v-else-if="section === 'Game'" key="Game" />
        <GithubSection v-else-if="section === 'GitHub'" key="GitHub" />
        <SplitSection v-else-if="section === 'Split'" key="Split" />
        <ImportSection v-else-if="section === 'Import'" key="Import" />
        <StartupSection v-else-if="section === 'Startup'" key="Startup" />
        <NetworkSection v-else-if="section === 'Network'" key="Network" />
        <DatabasesSection v-else-if="section === 'Databases'" key="Databases" />
        <PeopleSection v-else-if="section === 'People'" key="People" />
        <SftpSection v-else-if="section === 'SFTP'" key="SFTP" />
        <DangerSection v-else key="Danger" />
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.tab-enter-active,
.tab-leave-active {
  transition:
    opacity 0.16s,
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
