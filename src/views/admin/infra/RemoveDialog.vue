<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Modal from '../../../components/ui/Modal.vue'
import { message } from '../../../lib/api/client'

const props = withDefaults(defineProps<{ title: string; body: string; action?: string; again?: string; work: () => Promise<unknown> }>(), { action: 'Remove', again: 'Try again' })
const emit = defineEmits<{ close: []; done: [] }>()
const busy = ref(false)
const error = ref('')

async function go() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await props.work()
    emit('done')
  } catch (e) {
    error.value = message(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Modal :title="title" :body="body" @close="!busy && emit('close')">
    <p v-if="error" class="flex items-start gap-2 text-[13px] leading-[19px]" role="alert"><Ico name="warning" class="mt-[3px] text-[14px] text-bad" /><span class="min-w-0 break-words">{{ error }}</span></p>
    <template #foot>
      <button class="btn btn-quiet h-8" :disabled="busy" @click="emit('close')">Cancel</button>
      <button class="btn ml-auto h-8 !bg-bad !text-white" :disabled="busy" @click="go"><Ico name="trash" class="text-[14px]" />{{ busy ? 'Removing' : error ? again : action }}</button>
    </template>
  </Modal>
</template>
