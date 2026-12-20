<script setup lang="ts">
import Empty from './Empty.vue'

withDefaults(defineProps<{ title?: string; body?: string }>(), { title: 'Not available yet', body: 'The panel API does not support this yet. It shows up here once it does.' })
</script>

<template>
  <div class="sheet flow-root">
    <Empty :title="title" :body="body"><slot /></Empty>
  </div>
</template>
