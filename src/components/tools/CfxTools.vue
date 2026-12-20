<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico, { type IconRole } from '../Ico.vue'
import Modal from '../ui/Modal.vue'
import Panel from '../ui/Panel.vue'
import Spin from '../../shell/ui/Spin.vue'
import { cfgChecks, cfgPassed, companion, companionPowers, fxserver, type CfgCheck } from '../../lib/cfx-tools'
import { artifacts, fivem, gameBuilds, recipes, resources } from '../../lib/fivem'
import { go } from '../../lib/nav'
import { power, state } from '../../lib/mock'
import { toast } from '../../lib/toast'
import { can, fail, live, loadSecrets, loadState, secretOf, setSecret } from '../../lib/api/settings'

const tokenSet = ref(false)
onMounted(() => {
  if (!live) return
  companion.token = ''
  loadSecrets()
    .then(() => (tokenSet.value = !!secretOf('companion_token')?.set))
    .catch(() => {})
  loadState('cfx')
    .then((v) => {
      const f = v.fivem as Partial<typeof fivem> | undefined
      if (f && 'txadmin' in f) fivem.txadmin = !!f.txadmin
      if (f && 'database' in f) fivem.database = (f.database as string | null) ?? null
    })
    .catch(() => {})
})
const licenseText = computed(() => (live ? (secretOf('cfx_license')?.set ? 'Set' : 'Not set') : fivem.licenseLast4 ? `Ends in ${fivem.licenseLast4}` : 'Not set'))
const licenseOk = computed(() => (live ? !!secretOf('cfx_license')?.set : !!fivem.licenseLast4))

const rec = artifacts.find((a) => a.channel === 'Recommended')!
const latest = artifacts.find((a) => a.channel === 'Latest')!
const chosen = computed(() => (fivem.artifact === 'recommended' ? rec.build : fivem.artifact === 'latest' ? latest.build : fivem.artifact))
const chosenLabel = computed(() => (fivem.artifact === 'recommended' ? 'Recommended' : fivem.artifact === 'latest' ? 'Latest' : 'Pinned'))
const behind = computed(() => chosen.value !== fxserver.installed)

const names = computed(() => new Set(resources.map((r) => r.name)))
const broken = computed(() => resources.filter((r) => !r.manifest || r.needs.some((n) => !names.value.has(n))).length)

type Row = { label: string; value: string; ok: boolean; to: () => void }
const setup = computed<Row[]>(() => [
  { label: 'License key', value: licenseText.value, ok: licenseOk.value, to: () => go('Settings', 'FiveM') },
  { label: 'Server build', value: `${chosenLabel.value}, ${chosen.value}`, ok: !behind.value, to: () => go('Content', 'Server build') },
  { label: 'Game build', value: fivem.gameBuild ? `${fivem.gameBuild}, ${gameBuilds.find((g) => g.value === fivem.gameBuild)?.hint ?? ''}` : 'Not enforced', ok: true, to: () => go('Content', 'Server build') },
  { label: 'txAdmin', value: fivem.txadmin ? `On, port ${fivem.txPort}` : 'Off', ok: true, to: () => go('Settings', 'FiveM') },
  { label: 'Database', value: fivem.database ?? 'Not linked', ok: !!fivem.database, to: () => go('Settings', 'FiveM') },
  { label: 'Framework', value: recipes.find((r) => r.id === fivem.installedRecipe)?.name ?? 'None', ok: true, to: () => go('Content', 'Recipes') },
  { label: 'Resources', value: broken.value ? `${resources.length}, ${broken.value} need a look` : `${resources.length}, all fine`, ok: !broken.value, to: () => go('Content', 'Resources') },
])

const open = computed(() => cfgChecks)
const fixing = ref<string | null>(null)
const scanning = ref(false)
const passedOpen = ref(false)

function fix(c: CfgCheck) {
  if (fixing.value) return
  fixing.value = c.id
  setTimeout(() => {
    const at = cfgChecks.findIndex((x) => x.id === c.id)
    if (at >= 0) cfgChecks.splice(at, 1)
    fixing.value = null
    toast({ title: c.done, body: 'Used from the next restart', action: { label: 'Undo', run: () => cfgChecks.splice(Math.min(at, cfgChecks.length), 0, c) } }, 6000)
  }, 600)
}

function rescan() {
  if (scanning.value) return
  scanning.value = true
  setTimeout(() => {
    scanning.value = false
    toast({ title: 'server.cfg checked', body: cfgChecks.length ? `${cfgChecks.length} thing${cfgChecks.length === 1 ? '' : 's'} to fix` : 'Nothing to fix' })
  }, 900)
}

const reinstalling = ref(false)
const stepText = ref('')
function reinstall() {
  if (fxserver.installing) return
  reinstalling.value = false
  fxserver.installing = true
  const build = chosen.value
  const steps = [`Downloading FXServer ${build}`, 'Unpacking fx.tar.xz', 'Keeping resources and server.cfg', 'Starting']
  steps.forEach((s, i) => setTimeout(() => (stepText.value = s), i * 800))
  if (state.power !== 'offline') power('stop')
  setTimeout(() => {
    fxserver.installed = build
    fxserver.installing = false
    fxserver.lastInstall = 'Just now'
    stepText.value = ''
    toast({ title: `FXServer ${build} installed`, body: 'Starting the server' })
    power('start')
  }, steps.length * 800)
}

const copied = ref(false)
function copyToken() {
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
  navigator.clipboard?.writeText(companion.token).catch(() => (copied.value = false))
}

const busy = ref<'update' | 'install' | 'token' | null>(null)
const rolling = ref(false)
async function rollLive() {
  busy.value = 'token'
  const tok = `imp_cmp_${Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[b % 56]).join('')}`
  try {
    await setSecret('companion_token', tok)
    companion.token = tok
    tokenSet.value = true
    toast({ title: 'New token made', body: 'Copy it now. It is only shown until you leave this page.' }, 6000)
  } catch (e) {
    fail(e, 'Could not make a new token')
  } finally {
    busy.value = null
  }
}

function companionAct(kind: 'update' | 'install' | 'token') {
  if (busy.value) return
  rolling.value = false
  if (live && kind === 'token') return void rollLive()
  busy.value = kind
  setTimeout(() => {
    busy.value = null
    if (kind === 'token') {
      companion.token = `imp_cmp_${Array.from({ length: 24 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 56)]).join('')}`
      toast({ title: 'New token made', body: 'Wrote it to server.cfg. The old one stopped working.' })
      return
    }
    companion.installed = true
    companion.version = companion.latest
    toast({ title: kind === 'install' ? 'Companion installed' : `Companion updated to ${companion.latest}`, body: 'Run ensure panel_map or restart to load it' })
  }, 900)
}

const level = (c: CfgCheck): { icon: IconRole; cls: string } => (c.level === 'bad' ? { icon: 'warning', cls: 'text-bad' } : { icon: 'info', cls: 'text-warn' })
</script>

<template>
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
    <div class="grid h-max min-w-0 gap-4">
      <Panel flush>
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">server.cfg check</h2>
          <span class="text-[12.5px] text-ink-2">{{ open.length ? `${open.length} thing${open.length === 1 ? '' : 's'} to fix` : 'All good' }}</span>
        </template>
        <template #actions>
          <button class="btn btn-quiet" :disabled="scanning" @click="rescan"><Spin v-if="scanning" :size="13" /><Ico v-else name="restart" class="text-[14px]" />{{ scanning ? 'Checking' : 'Check again' }}</button>
          <button class="btn btn-quiet max-sm:hidden" @click="go('Files')"><Ico name="edit" class="text-[14px]" />Edit</button>
        </template>
        <div class="divide-y divide-line">
          <div v-for="c in open" :key="c.id" class="grid grid-cols-[14px_minmax(0,1fr)] gap-x-3 px-4 py-3.5">
            <Ico :name="level(c).icon" class="mt-[3px] text-[14px]" :class="level(c).cls" />
            <div class="flex flex-wrap items-start gap-x-4 gap-y-2.5">
              <div class="min-w-0 flex-1 basis-[240px]">
                <p class="text-[13px] font-medium">{{ c.title }}</p>
                <p class="mt-0.5 text-[12.5px] leading-[19px] text-ink-2 [text-wrap:pretty]">{{ c.body }}</p>
              </div>
              <button class="btn btn-quiet h-8 shrink-0 max-sm:order-last" :disabled="!!fixing" @click="fix(c)">
                <Spin v-if="fixing === c.id" :size="13" />{{ c.fix }}
              </button>
              <p class="flex w-full min-w-0 gap-3 rounded-[var(--r-inner)] bg-well px-2.5 py-1.5 font-mono text-[12px]">
                <span class="num shrink-0 text-ink-2">{{ c.line }}</span>
                <span class="truncate">{{ c.text }}</span>
              </p>
            </div>
          </div>
          <div v-if="!open.length" class="flex items-center gap-3 px-4 py-3.5 text-[13px]">
            <Ico name="check" class="shrink-0 text-[14px] text-good" />
            Nothing to fix. FXServer will read this file without errors.
          </div>
          <div>
            <button class="flex w-full items-center gap-3 px-4 py-3 text-left text-[13px] transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" :aria-expanded="passedOpen" @click="passedOpen = !passedOpen">
              <Ico name="check" class="shrink-0 text-[14px] text-good" />
              <span class="flex-1">{{ cfgPassed.length }} checks passed</span>
              <Ico name="down" class="text-[13px] text-ink-2 transition-transform duration-200" :class="passedOpen && 'rotate-180'" />
            </button>
            <ul v-if="passedOpen" class="grid gap-1.5 px-4 pb-3.5 pl-[42px] text-[12.5px] leading-[19px] text-ink-2">
              <li v-for="p in cfgPassed" :key="p">{{ p }}</li>
            </ul>
          </div>
        </div>
      </Panel>

      <Panel flush>
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Panel companion</h2>
          <span class="font-mono text-[12.5px] text-ink-2">panel_map</span>
        </template>
        <template v-if="companion.installed">
          <div class="divide-y divide-line">
            <div class="flex items-center gap-4 px-4 py-3.5 text-[13px]">
              <span class="w-20 shrink-0 text-ink-2">Status</span>
              <span class="flex min-w-0 flex-1 items-center gap-2">
                <span class="size-2 shrink-0 rounded-full" :class="state.power === 'running' ? 'bg-good' : 'bg-edge'" />
                <span class="truncate">{{ state.power === 'running' ? `Connected, last heard ${companion.seen}s ago` : 'Waiting for the server to start' }}</span>
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-[13px]">
              <span class="w-20 shrink-0 text-ink-2">Version</span>
              <span class="min-w-0 flex-1"><span class="num font-mono">{{ companion.version }}</span><span v-if="companion.version !== companion.latest" class="text-ink-2">, {{ companion.latest }} is out</span></span>
              <button v-if="companion.version !== companion.latest" class="btn btn-quiet h-8" :disabled="!!busy" @click="companionAct('update')"><Spin v-if="busy === 'update'" :size="13" /><Ico v-else name="download" class="text-[14px]" />Update</button>
            </div>
            <div class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-[13px]">
              <span class="w-20 shrink-0 text-ink-2">Token</span>
              <span v-if="live && !companion.token" class="min-w-0 flex-1 basis-[180px] text-ink-2">{{ tokenSet ? 'Set. Make a new one if you need to see it.' : 'Not set yet' }}</span>
              <button v-else class="copyable group flex min-w-0 flex-1 basis-[180px] items-center gap-2 font-mono text-[12.5px]" title="Copy token" @click="copyToken">
                <span class="truncate">{{ companion.token.slice(0, 12) }}••••••••{{ companion.token.slice(-4) }}</span>
                <Ico :name="copied ? 'check' : 'copy'" class="shrink-0 text-[14px] text-ink-2 group-hover:text-ink" />
              </button>
              <button class="btn btn-quiet h-8" :disabled="!!busy || !can('settings.secrets')" @click="rolling = true"><Spin v-if="busy === 'token'" :size="13" /><Ico v-else name="key" class="text-[14px]" />New token</button>
            </div>
          </div>
          <p class="border-t border-line px-4 py-3 text-[12.5px] leading-[19px] text-ink-2">It powers {{ companionPowers }}. The panel talks to it on port {{ companion.port }}.</p>
        </template>
        <div v-else class="flex flex-wrap items-center gap-4 px-4 py-4">
          <p class="min-w-0 flex-1 basis-[260px] text-[13px] leading-[20px] text-ink-2">A small resource that lets the panel show a live map and act on players. It adds one ensure line and a token to server.cfg.</p>
          <button class="btn btn-primary" :disabled="!!busy" @click="companionAct('install')"><Spin v-if="busy === 'install'" :size="13" />Install</button>
        </div>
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

      <Panel title="FXServer">
        <template #actions>
          <button class="btn btn-quiet" @click="go('Content', 'Server build')">Change build</button>
        </template>
        <dl class="grid grid-cols-2 gap-3 text-[13px]">
          <div>
            <dt class="text-[12.5px] text-ink-2">Installed</dt>
            <dd class="num mt-0.5 font-mono text-[15px] font-medium">{{ fxserver.installed }}</dd>
          </div>
          <div>
            <dt class="text-[12.5px] text-ink-2">Chosen</dt>
            <dd class="num mt-0.5 font-mono text-[15px] font-medium" :class="behind && 'text-accent'">{{ chosen }}</dd>
          </div>
        </dl>
        <p class="mt-3 text-[12.5px] leading-[19px] text-ink-2 [text-wrap:pretty]">
          <template v-if="fxserver.installing">{{ stepText }}…</template>
          <template v-else-if="behind">Build {{ chosen }} is chosen but not downloaded yet. Reinstall to get it.</template>
          <template v-else>Up to date. Last installed {{ fxserver.lastInstall.toLowerCase() }}.</template>
        </p>
        <button class="btn mt-3 h-9 w-full justify-center" :class="behind ? 'btn-primary' : 'btn-quiet'" :disabled="fxserver.installing" @click="reinstalling = true">
          <Spin v-if="fxserver.installing" :size="13" /><Ico v-else name="download" class="text-[14px]" />{{ fxserver.installing ? 'Reinstalling' : behind ? `Install ${chosen}` : 'Reinstall FXServer' }}
        </button>
      </Panel>
    </div>

    <Modal v-if="reinstalling" :title="`Reinstall FXServer ${chosen}?`" :body="`The server stops, downloads build ${chosen} and starts again. Resources, server.cfg and txAdmin data are kept.`" @close="reinstalling = false">
      <p v-if="state.online.length" class="text-[12.5px] leading-[19px] text-ink-2">{{ state.online.length }} player{{ state.online.length === 1 ? ' is' : 's are' }} online and will be dropped.</p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="reinstalling = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="reinstall">Reinstall</button>
      </template>
    </Modal>

    <Modal v-if="rolling" title="Make a new token?" body="The companion gets the new token in server.cfg. Anything else using the old one stops working until you update it." @close="rolling = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="rolling = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="companionAct('token')">Make new token</button>
      </template>
    </Modal>
  </div>
</template>
