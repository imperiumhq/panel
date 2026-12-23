<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Modal from '../../../components/ui/Modal.vue'
import Field from '../../ui/Field.vue'
import Password from '../../ui/Password.vue'
import Spin from '../../ui/Spin.vue'
import { message } from '../../../lib/api/client'
import { proofWays, provePasskey, type Proof } from '../../../lib/api/proof'

const props = defineProps<{ title: string; body: string; action: string; at: string; run: (proof: Proof) => Promise<unknown> }>()
const emit = defineEmits<{ close: [] }>()

const ways = ref<{ password: boolean; passkey: boolean; code: boolean } | null>(null)
const password = ref('')
const code = ref('')
const error = ref('')
const busy = ref<'typed' | 'passkey' | ''>('')
const typed = computed(() => (ways.value?.password ? password.value : code.value.trim()))

onMounted(async () => {
  try {
    ways.value = await proofWays()
  } catch (e) {
    error.value = message(e)
  }
})

async function go(how: 'typed' | 'passkey') {
  if (busy.value || (how === 'typed' && !typed.value)) return
  busy.value = how
  error.value = ''
  try {
    await props.run(how === 'passkey' ? await provePasskey(props.at) : ways.value?.password ? { password: password.value } : { code: typed.value })
    emit('close')
  } catch (e) {
    error.value = (e as Error).name === 'NotAllowedError' ? 'The passkey was not used. Try again.' : message(e)
  } finally {
    busy.value = ''
  }
}
</script>

<template>
  <Modal :title="title" :body="body" :width="460" @close="emit('close')">
    <div class="grid gap-4">
      <slot />
      <form v-if="ways?.password" @submit.prevent="go('typed')">
        <Field label="Your password" :error="error"><Password v-model="password" :tall="false" /></Field>
      </form>
      <form v-else-if="ways?.code" @submit.prevent="go('typed')">
        <Field label="A code from your authenticator app" :error="error"><input v-model="code" class="field h-9 font-mono" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="123456" /></Field>
      </form>
      <p v-else-if="error" class="flex items-start gap-1.5 text-[12.5px] leading-[18px] text-ink-2"><Ico name="warning" class="mt-px shrink-0 text-[14px] text-warn" />{{ error }}</p>
      <p v-else-if="ways && !ways.passkey" class="text-[13px] leading-[19px] text-ink-2">Your account has nothing to confirm this with. Add a password, a passkey or two-step sign-in under Account, Security first.</p>
    </div>
    <template #foot>
      <button class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <span class="ml-auto flex items-center gap-2">
        <button v-if="ways?.passkey" class="btn h-8" :class="ways.password || ways.code ? 'btn-quiet' : 'btn-primary'" :disabled="!!busy" @click="go('passkey')">
          <Spin v-if="busy === 'passkey'" /><Ico v-else name="fingerprint" class="text-[14px]" />Use a passkey
        </button>
        <button v-if="ways?.password || ways?.code" class="btn btn-primary h-8" :disabled="!typed || !!busy" @click="go('typed')"><Spin v-if="busy === 'typed'" />{{ action }}</button>
      </span>
    </template>
  </Modal>
</template>
