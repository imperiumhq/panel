<script setup lang="ts">
import { Icon, addCollection } from '@iconify/vue'
import { computed } from 'vue'
import { collections, iconMap } from '../lib/icon-data'
import { tweaks } from '../lib/tweaks'

for (const c of collections) addCollection(c)

export type IconRole = keyof (typeof iconMap)['lucide']

const props = defineProps<{ name: IconRole }>()
const id = computed(() => iconMap[tweaks.icons][props.name])
</script>

<template>
  <Icon :icon="id" class="ico shrink-0" width="1em" height="1em" />
</template>
