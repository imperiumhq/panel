<script setup lang="ts">
import { computed, useSlots } from 'vue'
import Panel from '../ui/Panel.vue'
import PluginMount from './PluginMount.vue'
import { CORE, widgets } from '../../lib/plugins/registry'
import type { WidgetSlot } from '../../lib/plugins/sdk/protocol'

const props = defineProps<{ name: WidgetSlot }>()
const slots = useSlots()
const items = computed(() => widgets.list((e) => e.slot === props.name && (e.owner !== CORE || !!slots[e.id])))
</script>

<template>
  <div v-if="items.length" class="grid grid-cols-1 gap-4 md:grid-cols-2">
    <template v-for="w in items" :key="w.id">
      <div v-if="w.owner === CORE" class="min-w-0 md:col-span-2"><slot :name="w.id" /></div>
      <Panel v-else :title="w.title" flush class="min-w-0" :class="w.size === 'full' && 'md:col-span-2'">
        <PluginMount :entry="w" />
      </Panel>
    </template>
  </div>
</template>
