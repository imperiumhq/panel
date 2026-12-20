<script setup lang="ts">
import { computed } from 'vue'
import Dialog from '../../shell/ui/Dialog.vue'
import { confirms } from '../../lib/plugins/host'

const top = computed(() => confirms[0])
</script>

<template>
  <Dialog v-if="top" :key="top.id" :title="top.o.title" :body="top.o.body" :width="420" @close="top.done(false)">
    <p class="text-[12.5px] text-ink-2">Asked by {{ top.plugin }}</p>
    <template #foot>
      <button class="btn btn-quiet h-8" @click="top.done(false)">Cancel</button>
      <button class="btn ml-auto h-8" :class="top.o.danger ? 'bg-bad text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_0_0_1px_color-mix(in_srgb,var(--color-bad)_80%,#000)] hover:bg-[color-mix(in_srgb,var(--color-bad)_90%,#000)]' : 'btn-primary'" @click="top.done(true)">{{ top.o.confirm || 'Confirm' }}</button>
    </template>
  </Dialog>
</template>
