<script setup lang="ts">
import { current } from '../../lib/app/data'
import Head from './Head.vue'
import Pix from './Pix.vue'

withDefaults(defineProps<{ name: string; size?: number }>(), { size: 28 })
</script>

<template>
  <Head v-if="['minecraft', 'bedrock'].includes(current().game)" :name="name" :size="size" />
  <Pix v-else :seed="name" :size="size" />
</template>
