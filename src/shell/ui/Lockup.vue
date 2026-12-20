<script setup lang="ts">
import Logo from '../../components/ui/Logo.vue'
import { brand } from '../../lib/brand'
import { themeState } from '../../lib/plugins/theme'
withDefaults(defineProps<{ size?: number }>(), { size: 26 })
</script>

<template>
  <span class="flex items-center gap-2.5">
    <img v-if="brand.logoUrl || themeState.logo" :src="(brand.logoUrl || themeState.logo)!" alt="" class="shrink-0 object-contain" :style="{ height: `${size}px`, maxWidth: `${size * 4}px` }" />
    <Logo v-else :size="size" />
    <span class="text-[15px] font-semibold tracking-[-0.02em]">{{ brand.name }}</span>
  </span>
</template>
