<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Panel from '../ui/Panel.vue'
import Password from '../../shell/ui/Password.vue'
import { toast } from '../../lib/toast'
import { can, errorText, loadSecrets, secretOf, setSecret, settingsFor } from '../../lib/api/settings'
import { currentId } from '../../lib/app/data'

const server = currentId.value
const settingsApi = settingsFor(server)

const t = reactive({ rcon: { port: 0, passwordSet: false } })
const rconErr = ref('')
const portVar = ref('')
const port = ref('')
const pass = ref('')
const saving = ref(false)
onMounted(async () => {
  try {
    await loadSecrets()
    t.rcon.passwordSet = !!secretOf('rcon_password')?.set
    const st = await settingsApi.startup()
    const v = st.variables.find((x) => /RCON.*PORT/i.test(x.env))
    if (v) {
      portVar.value = v.env
      t.rcon.port = Number(v.value || v.default) || 0
      port.value = t.rcon.port ? String(t.rcon.port) : ''
    }
  } catch (e) {
    rconErr.value = errorText(e)
  }
})
const portOk = computed(() => /^\d{2,5}$/.test(port.value) && Number(port.value) < 65536)
const dirty = computed(() => (!!portVar.value && port.value !== String(t.rcon.port || '')) || !!pass.value)

async function saveRcon() {
  if ((portVar.value && !portOk.value) || saving.value) return
  saving.value = true
  rconErr.value = ''
  try {
    if (portVar.value && port.value !== String(t.rcon.port || '')) await settingsApi.variables({ [portVar.value]: port.value })
    if (pass.value) await setSecret('rcon_password', pass.value, server)
    t.rcon.port = Number(port.value)
    if (pass.value) t.rcon.passwordSet = true
    pass.value = ''
    toast({ title: 'Remote console saved', body: 'It is used from the next restart.' })
  } catch (e) {
    rconErr.value = errorText(e)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Panel flush>
    <template #head>
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Remote console</h2>
    </template>
    <p class="border-b border-line px-4 py-3 text-[13px] leading-[19px] text-ink-2">Outside tools use this to run commands on the server. The port is the {{ portVar || 'RCON port' }} setting in Startup. The password is stored encrypted.</p>
    <form class="grid gap-3 px-4 py-3.5 sm:grid-cols-[120px_minmax(0,1fr)]" @submit.prevent="saveRcon">
      <label class="block">
        <span class="mb-1.5 block text-[12.5px] font-medium">Port</span>
        <input v-model="port" class="field w-full font-mono text-[13px]" inputmode="numeric" :class="port && !portOk && 'text-bad'" :disabled="!portVar || !can('startup.write')" />
      </label>
      <label class="block min-w-0">
        <span class="mb-1.5 block text-[12.5px] font-medium">Password</span>
        <Password v-model="pass" :tall="false" autocomplete="off" :placeholder="t.rcon.passwordSet ? 'Saved. Leave empty to keep it' : 'RCON password'" />
      </label>
      <div class="flex flex-wrap items-center gap-3 sm:col-span-2">
        <span class="min-w-0 flex-1 text-[12.5px] leading-[18px]" :class="rconErr ? 'text-bad' : 'text-ink-2'">{{ rconErr || 'Never share this password. It gives full control of the server.' }}</span>
        <button class="btn btn-primary h-8 shrink-0" :disabled="!dirty || (!!portVar && !portOk) || saving || !can('settings.secrets')">{{ saving ? 'Saving' : 'Save' }}</button>
      </div>
    </form>
  </Panel>
</template>
