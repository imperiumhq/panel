<script setup lang="ts">
import Spin from '../../ui/Spin.vue'

defineProps<{ shown: number; what: string; next: string | null; loading: boolean; error: string }>()
const emit = defineEmits<{ more: []; again: [] }>()
</script>

<template>
  <span class="min-w-0 flex-1 pl-2 text-[12px] text-ink-2">
    <template v-if="error">{{ error }}</template>
    <span v-else class="num">{{ shown }}{{ next ? '+' : '' }} {{ what }}</span>
  </span>
  <button v-if="error" class="btn btn-quiet h-8" :disabled="loading" @click="emit('again')"><Spin v-if="loading" />Try again</button>
  <button v-else-if="next" class="btn btn-quiet h-8" :disabled="loading" @click="emit('more')"><Spin v-if="loading" />Load more</button>
</template>
