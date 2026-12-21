<script setup lang="ts">
import { computed } from 'vue'
import AnnouncementRow from './AnnouncementRow.vue'
import { announcements, closeAnnouncement } from '../../lib/api/announcements'
import { root } from '../../lib/app/route'
import { user } from '../../lib/api/session'

const away = new Set(['login', 'signup', '2fa', 'forgot', 'reset', 'verify', 'invite', 'claim', 'setup', 'new', 'import', '404'])
const shown = computed(() => (user.value && !(root.value && away.has(root.value)) ? announcements.value : []))
</script>

<template>
  <section v-if="shown.length" class="mt-4 overflow-hidden rounded-[var(--r-card)] shadow-[0_0_0_1px_var(--color-line)]" aria-label="Announcements">
    <div class="divide-y divide-line"><AnnouncementRow v-for="a in shown" :key="a.id" :item="a" @close="closeAnnouncement(a)" /></div>
  </section>
</template>
