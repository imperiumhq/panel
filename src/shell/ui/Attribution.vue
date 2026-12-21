<script setup lang="ts">
import { brand } from '../../lib/brand'

defineProps<{ compact?: boolean }>()

const version = __IMPERIUM_VERSION__
</script>

<template>
  <a v-if="!brand.hideAttribution" href="https://imperiumpanel.com" target="_blank" rel="noopener" class="attribution text-[11.5px] text-ink-2 transition-colors hover:text-ink" :title="`Imperium ${version}`">
    {{ compact ? 'Imperium' : 'Powered by Imperium' }}
  </a>
</template>

<style scoped>
.attribution {
  transition-duration: 150ms;
}
.attribution:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
