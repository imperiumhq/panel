<script setup lang="ts">
import Modal from '../../components/ui/Modal.vue'

defineProps<{ title: string; body: string; action: string; danger?: boolean }>()
const emit = defineEmits<{ close: []; go: [] }>()
</script>

<template>
  <Modal :title="title" :body="body" :width="440" @close="emit('close')">
    <slot />
    <template #foot>
      <button class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <button class="btn ml-auto h-8" :class="danger ? '!bg-bad !text-white' : 'btn-primary'" @click="emit('go')">{{ action }}</button>
    </template>
  </Modal>
</template>
