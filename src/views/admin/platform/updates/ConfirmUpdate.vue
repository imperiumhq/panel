<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../../../../components/Ico.vue'
import Modal from '../../../../components/ui/Modal.vue'
import Field from '../../../../shell/ui/Field.vue'
import Password from '../../../../shell/ui/Password.vue'
import Spin from '../../../../shell/ui/Spin.vue'
import { message } from '../../../../lib/api/client'
import { proveWithPasskey, updates } from '../../../../lib/admin/updates'

const props = defineProps<{ title: string; body: string; action: string; run: (proof: { password: string } | { passkey: unknown }) => Promise<void> }>()
const emit = defineEmits<{ close: [] }>()

const password = ref('')
const error = ref('')
const busy = ref<'password' | 'passkey' | ''>('')

async function go(how: 'password' | 'passkey') {
  if (busy.value || (how === 'password' && !password.value)) return
  busy.value = how
  error.value = ''
  try {
    await props.run(how === 'password' ? { password: password.value } : await proveWithPasskey())
    emit('close')
  } catch (e) {
    error.value = (e as Error).name === 'NotAllowedError' ? 'The passkey was not used. Try again.' : message(e)
  } finally {
    busy.value = ''
  }
}
</script>

<template>
  <Modal :title="title" :body="body" :width="440" @close="emit('close')">
    <form v-if="updates.data?.confirm.password" @submit.prevent="go('password')">
      <Field label="Your password" :error="error"><Password v-model="password" :tall="false" /></Field>
    </form>
    <p v-else-if="error" class="flex items-start gap-1.5 text-[12.5px] leading-[18px] text-ink-2"><Ico name="warning" class="mt-px shrink-0 text-[14px] text-warn" />{{ error }}</p>
    <p v-else-if="!updates.data?.confirm.passkey" class="text-[13px] leading-[19px] text-ink-2">Your account has no password or passkey to confirm this with. Add one under Account, Security first.</p>
    <template #foot>
      <button class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <span class="ml-auto flex items-center gap-2">
        <button v-if="updates.data?.confirm.passkey" class="btn h-8" :class="updates.data.confirm.password ? 'btn-quiet' : 'btn-primary'" :disabled="!!busy" @click="go('passkey')">
          <Spin v-if="busy === 'passkey'" /><Ico v-else name="fingerprint" class="text-[14px]" />Use a passkey
        </button>
        <button v-if="updates.data?.confirm.password" class="btn btn-primary h-8" :disabled="!password || !!busy" @click="go('password')"><Spin v-if="busy === 'password'" />{{ action }}</button>
      </span>
    </template>
  </Modal>
</template>
