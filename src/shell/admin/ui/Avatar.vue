<script setup lang="ts">
import { initials } from '../../../lib/admin/ui'

withDefaults(defineProps<{ name: string; size?: number; dim?: boolean; strong?: boolean }>(), { size: 30 })
</script>

<template>
  <span
    class="grid shrink-0 place-items-center rounded-full font-semibold"
    :class="strong ? 'bg-ink text-ground' : dim ? 'text-ink-3 shadow-[inset_0_0_0_1px_var(--color-edge)]' : 'well-fill text-ink-2'"
    :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.38)}px` }"
  >{{ initials(name) }}</span>
</template>
