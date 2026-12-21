<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Ico from '../Ico.vue'
import Panel from '../ui/Panel.vue'
import { onBack } from '../../lib/api/health'
import { can, errorText, loadSecrets, nsOf, secretOf } from '../../lib/api/settings'
import { go } from '../../lib/nav'

const cfx = reactive({ txadmin: false, database: null as string | null })
const ready = ref(false)
const error = ref('')

async function load() {
  error.value = ''
  try {
    const [f] = await Promise.all([nsOf('cfx', 'fivem'), can('settings.secrets') ? loadSecrets() : null])
    cfx.txadmin = f.txadmin === true
    cfx.database = typeof f.database === 'string' ? f.database : null
    ready.value = true
  } catch (e) {
    error.value = errorText(e)
  }
}
onMounted(load)
onBack(() => !ready.value && load())

const licensed = computed(() => !!secretOf('cfx_license')?.set)
const open = () => go('Settings', 'FiveM')
const rows = computed(() => [
  { label: 'License key', value: licensed.value ? 'Set' : 'Not set, so the server will not start', ok: licensed.value },
  { label: 'txAdmin', value: cfx.txadmin ? 'On' : 'Off', ok: true },
  { label: 'Database', value: cfx.database ?? 'Not linked', ok: true },
])
</script>

<template>
  <Panel title="Setup" flush>
    <p v-if="error" class="flex flex-wrap items-center gap-2 px-4 py-3.5 text-[13px]" role="alert"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ error }}</span><button class="btn btn-quiet h-8" @click="load">Try again</button></p>
    <p v-else-if="!ready" class="px-4 py-3.5 text-[13px] text-ink-2" role="status">Loading</p>
    <div v-else class="divide-y divide-line">
      <button v-for="r in rows" :key="r.label" class="group flex w-full items-center gap-3 px-4 py-3 text-left text-[13px] transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" @click="open">
        <Ico :name="r.ok ? 'check' : 'warning'" class="shrink-0 text-[14px]" :class="r.ok ? 'text-good' : 'text-warn'" />
        <span class="w-[92px] shrink-0 font-medium">{{ r.label }}</span>
        <span class="min-w-0 flex-1 truncate text-ink-2">{{ r.value }}</span>
        <Ico name="right" class="shrink-0 text-[13px] text-ink-2" />
      </button>
    </div>
  </Panel>
</template>
