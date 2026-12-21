<script setup lang="ts">
import { computed } from 'vue'
import Ico, { type IconRole } from '../../components/Ico.vue'
import type { Note } from '../../lib/app/data'

const props = defineProps<{ kind: Note['kind'] }>()
const map: Record<Note['kind'], [IconRole, string]> = {
  crash: ['warning', 'text-bad'],
  invite: ['invite', 'text-accent'],
  backup: ['backups', 'text-good'],
  update: ['download', 'text-ink-2'],
  login: ['shield', 'text-warn'],
  node: ['server', 'text-ink-2'],
  plugin: ['plugins', 'text-ink-2'],
}
const v = computed(() => map[props.kind] ?? map.update)
</script>

<template>
  <Ico :name="v[0]" class="shrink-0 text-[16px]" :class="v[1]" />
</template>
