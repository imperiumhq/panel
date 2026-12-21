<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Modal from '../../../components/ui/Modal.vue'
import Field from '../../../shell/ui/Field.vue'

defineProps<{ names: string[] }>()
const emit = defineEmits<{ close: []; confirm: [reason: string] }>()
const reason = ref('')
</script>

<template>
  <Modal :title="names.length === 1 ? `Suspend ${names[0]}?` : `Suspend ${names.length} servers?`" :body="`${names.length === 1 ? 'It stops' : 'They stop'} right away and nobody can start ${names.length === 1 ? 'it' : 'them'}, also not a schedule. Files, backups and databases are kept.`" @close="emit('close')">
    <Field label="Reason" hint="Optional. The owner sees it on the server.">
      <input v-model="reason" class="field h-9 w-full" maxlength="500" placeholder="Unpaid invoice" @keydown.enter="emit('confirm', reason.trim())" />
    </Field>
    <template #foot>
      <button class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <button class="btn btn-primary ml-auto h-8" @click="emit('confirm', reason.trim())"><Ico name="ban" class="text-[14px]" />Suspend</button>
    </template>
  </Modal>
</template>
