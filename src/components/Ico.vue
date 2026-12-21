<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { computed } from 'vue'
import { shownPack, type IconRole as Role } from '../lib/icon-data'

export type IconRole = Role

const props = defineProps<{ name: IconRole }>()
const id = computed(() => shownPack.value[props.name] ?? '')
</script>

<template>
  <Icon :icon="id" class="ico shrink-0" width="1em" height="1em" />
</template>
