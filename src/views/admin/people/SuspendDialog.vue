<script setup lang="ts">
import { ref } from 'vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { updateUser } from '../../../lib/api/admin'
import { toast } from '../../../lib/toast'
import type { AdminUser } from '../../../lib/admin/data'

const props = defineProps<{ user: AdminUser }>()
const emit = defineEmits<{ close: [] }>()
const reason = ref('')
const busy = ref(false)

async function suspend() {
  busy.value = true
  const ok = await updateUser(props.user, { suspended: true, reason: reason.value.trim() || undefined })
  busy.value = false
  if (!ok) return
  toast({ title: `Suspended ${props.user.name}`, body: 'Signed out everywhere. Their servers keep running.' })
  emit('close')
}
</script>

<template>
  <Dialog :title="`Suspend ${user.name}?`" body="They are signed out everywhere and can not sign in again. Their servers stay as they are." :width="440" @close="emit('close')">
    <Field label="Reason" hint="Only staff see this."><input v-model="reason" class="field h-9" maxlength="500" @keydown.enter="suspend" /></Field>
    <template #foot>
      <button class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <button class="btn btn-primary ml-auto h-8" :disabled="busy" @click="suspend"><Spin v-if="busy" />Suspend</button>
    </template>
  </Dialog>
</template>
