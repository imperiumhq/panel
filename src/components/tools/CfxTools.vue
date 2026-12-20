<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Ico from '../Ico.vue'
import Modal from '../ui/Modal.vue'
import Panel from '../ui/Panel.vue'
import Spin from '../../shell/ui/Spin.vue'
import { go } from '../../lib/nav'
import { toast } from '../../lib/toast'
import { can, fail, loadSecrets, loadState, secretOf, setSecret } from '../../lib/api/settings'

const cfx = reactive({ txadmin: false, txPort: 40120, database: null as string | null })
const token = ref('')
const tokenSet = ref(false)
onMounted(() => {
  loadSecrets()
    .then(() => (tokenSet.value = !!secretOf('companion_token')?.set))
    .catch(() => {})
  loadState('cfx')
    .then((v) => {
      const f = v.fivem as Partial<typeof cfx> | undefined
      if (f && 'txadmin' in f) cfx.txadmin = !!f.txadmin
      if (f && 'txPort' in f) cfx.txPort = Number(f.txPort) || cfx.txPort
      if (f && 'database' in f) cfx.database = (f.database as string | null) ?? null
    })
    .catch(() => {})
})
const licenseOk = computed(() => !!secretOf('cfx_license')?.set)

type Row = { label: string; value: string; ok: boolean; to: () => void }
const setup = computed<Row[]>(() => [
  { label: 'License key', value: licenseOk.value ? 'Set' : 'Not set', ok: licenseOk.value, to: () => go('Settings', 'FiveM') },
  { label: 'txAdmin', value: cfx.txadmin ? `On, port ${cfx.txPort}` : 'Off', ok: true, to: () => go('Settings', 'FiveM') },
  { label: 'Database', value: cfx.database ?? 'Not linked', ok: !!cfx.database, to: () => go('Settings', 'FiveM') },
])

const copied = ref(false)
function copyToken() {
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
  navigator.clipboard?.writeText(token.value).catch(() => (copied.value = false))
}

const busy = ref(false)
const rolling = ref(false)
async function roll() {
  if (busy.value) return
  rolling.value = false
  busy.value = true
  const tok = `imp_cmp_${Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[b % 56]).join('')}`
  try {
    await setSecret('companion_token', tok)
    token.value = tok
    tokenSet.value = true
    toast({ title: 'New token made', body: 'Copy it now. It is only shown until you leave this page.' }, 6000)
  } catch (e) {
    fail(e, 'Could not make a new token')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
    <div class="grid h-max min-w-0 gap-4">
      <Panel flush>
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Panel companion</h2>
          <span class="font-mono text-[12.5px] text-ink-2">panel_map</span>
        </template>
        <div class="divide-y divide-line">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-[13px]">
            <span class="w-20 shrink-0 text-ink-2">Token</span>
            <span v-if="!token" class="min-w-0 flex-1 basis-[180px] text-ink-2">{{ tokenSet ? 'Set. Make a new one if you need to see it.' : 'Not set yet' }}</span>
            <button v-else class="copyable group flex min-w-0 flex-1 basis-[180px] items-center gap-2 font-mono text-[12.5px]" title="Copy token" @click="copyToken">
              <span class="truncate">{{ token.slice(0, 12) }}••••••••{{ token.slice(-4) }}</span>
              <Ico :name="copied ? 'check' : 'copy'" class="shrink-0 text-[14px] text-ink-2 group-hover:text-ink" />
            </button>
            <button class="btn btn-quiet h-8" :disabled="busy || !can('settings.secrets')" @click="rolling = true"><Spin v-if="busy" :size="13" /><Ico v-else name="key" class="text-[14px]" />New token</button>
          </div>
        </div>
        <p class="border-t border-line px-4 py-3 text-[12.5px] leading-[19px] text-ink-2">A small resource that lets the panel show a live map and act on players. Installing and updating it from the panel is not available yet, so add it to your resources yourself and give it this token.</p>
      </Panel>
    </div>

    <div class="grid h-max min-w-0 gap-4">
      <Panel title="Setup" flush>
        <div class="divide-y divide-line">
          <button v-for="r in setup" :key="r.label" class="group flex w-full items-center gap-3 px-4 py-3 text-left text-[13px] transition-[background-color,transform] duration-150 hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)] active:scale-[0.99]" @click="r.to">
            <Ico :name="r.ok ? 'check' : 'warning'" class="shrink-0 text-[14px]" :class="r.ok ? 'text-good' : 'text-warn'" />
            <span class="w-[92px] shrink-0 font-medium">{{ r.label }}</span>
            <span class="min-w-0 flex-1 truncate text-ink-2">{{ r.value }}</span>
            <Ico name="right" class="shrink-0 text-[13px] text-ink-2 group-hover:text-ink" />
          </button>
        </div>
      </Panel>
    </div>

    <Modal v-if="rolling" title="Make a new token?" body="Anything using the old token stops working until you update it in server.cfg." @close="rolling = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="rolling = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="roll">Make new token</button>
      </template>
    </Modal>
  </div>
</template>
