<script setup lang="ts">
import type { Component } from 'vue'
import EulaPrompt from './prompts/EulaPrompt.vue'
import GsltPrompt from './prompts/GsltPrompt.vue'
import HytalePrompt from './prompts/HytalePrompt.vue'
import JavaPrompt from './prompts/JavaPrompt.vue'
import LicensePrompt from './prompts/LicensePrompt.vue'
import PidLimitPrompt from './prompts/PidLimitPrompt.vue'
import SteamDiskPrompt from './prompts/SteamDiskPrompt.vue'
import { can } from '../lib/api/settings'
import { prompt, type PromptKind } from '../lib/prompts'

const views: Record<PromptKind, Component> = {
  license: LicensePrompt,
  eula: EulaPrompt,
  java: JavaPrompt,
  gslt: GsltPrompt,
  steamDisk: SteamDiskPrompt,
  pidLimit: PidLimitPrompt,
  hytale: HytalePrompt,
}
</script>

<template>
  <component :is="views[prompt.open]" v-if="prompt.open && can('console.prompts')" :key="prompt.open + prompt.line" />
</template>
