<script setup lang="ts">
import { computed, reactive, useSlots } from 'vue'
import Panel from '../ui/Panel.vue'
import PluginMount from './PluginMount.vue'
import { CORE, widgets } from '../../lib/plugins/registry'
import type { WidgetSlot } from '../../lib/plugins/sdk/protocol'

const props = defineProps<{ name: WidgetSlot }>()
const slots = useSlots()
const items = computed(() => widgets.list((e) => e.slot === props.name && (e.owner !== CORE || !!slots[e.id])))
const hidden = reactive(new Set<string>())
const anyShown = computed(() => items.value.some((w) => w.owner === CORE || !hidden.has(w.id)))
const setHidden = (id: string, v: boolean) => (v ? hidden.add(id) : hidden.delete(id))
</script>

<template>
  <div v-if="items.length" v-show="anyShown" class="grid grid-cols-1 gap-4 md:grid-cols-2">
    <template v-for="w in items" :key="w.id">
      <div v-if="w.owner === CORE" class="min-w-0 md:col-span-2"><slot :name="w.id" /></div>
      <Panel v-else v-show="!hidden.has(w.id)" :title="w.title" flush class="min-w-0" :class="w.size === 'full' && 'md:col-span-2'">
        <PluginMount :entry="w" @hidden="setHidden(w.id, $event)" />
      </Panel>
    </template>
  </div>
</template>
