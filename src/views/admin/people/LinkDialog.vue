<script setup lang="ts">
import Cmd from '../../../shell/ui/Cmd.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Note from '../../../shell/ui/Note.vue'

defineProps<{ what: 'invite' | 'reset'; name: string; reason: string; url?: string }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <Dialog title="The email did not go out" :width="520" @close="emit('close')">
    <Note tone="warn" :title="reason" :body="url ? `You can send ${name} this link yourself. It works once, for ${what === 'invite' ? '7 days' : 'one hour'}.` : 'Ask a full admin to check the mail settings.'" />
    <Cmd v-if="url" class="mt-3" :text="url" prompt="" />
    <p v-if="url" class="mt-3 text-[12.5px] leading-[18px] text-ink-2">Whoever opens it can {{ what === 'invite' ? 'take over this account' : 'choose a new password for this account' }}, so only send it to {{ name }}.</p>
    <template #foot><button class="btn btn-primary ml-auto h-8" @click="emit('close')">Done</button></template>
  </Dialog>
</template>
