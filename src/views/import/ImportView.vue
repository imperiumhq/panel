<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import LoaderIcon from '../../components/ui/LoaderIcon.vue'
import Seg from '../../components/ui/Seg.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import WizardShell from '../../shell/WizardShell.vue'
import Check from '../../shell/ui/Check.vue'
import Field from '../../shell/ui/Field.vue'
import Note from '../../shell/ui/Note.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import { go } from '../../lib/app/route'
import { toast } from '../../lib/toast'

const at = ref(0)
const reached = ref(0)
const timers: ReturnType<typeof setTimeout | typeof setInterval>[] = []
onBeforeUnmount(() => timers.forEach((t) => clearTimeout(t as ReturnType<typeof setTimeout>)))

const src = reactive({ from: 'pterodactyl', via: 'db' as 'db' | 'api', host: '10.0.0.4', port: '3306', db: 'panel', user: 'pterodactyl', pass: '', url: 'https://panel.oldhost.net', key: '' })
const conn = ref<'idle' | 'busy' | 'ok' | 'bad'>('idle')
watch(src, () => conn.value === 'ok' || conn.value === 'bad' ? (conn.value = 'idle') : 0, { deep: true })

function test() {
  conn.value = 'busy'
  timers.push(setTimeout(() => (conn.value = (src.via === 'db' ? src.pass : src.key).length < 3 ? 'bad' : 'ok'), 1200))
}

const found = reactive([
  { k: 'People', n: 214, sub: '3 admins', icon: 'users' as const, got: -1 },
  { k: 'Servers', n: 38, sub: '31 Minecraft, 7 other games', icon: 'server' as const, got: -1 },
  { k: 'Nodes', n: 3, sub: 'All reachable', icon: 'cpu' as const, got: -1 },
  { k: 'Templates', n: 27, sub: 'Called eggs in Pterodactyl', icon: 'mods' as const, got: -1 },
  { k: 'Databases', n: 41, sub: 'On 2 database hosts', icon: 'databases' as const, got: -1 },
  { k: 'Schedules', n: 64, sub: 'Become automations', icon: 'schedules' as const, got: -1 },
])
function scan() {
  found.forEach((f, i) => {
    f.got = -1
    timers.push(setTimeout(() => (f.got = 0), 200 + i * 260))
    timers.push(setTimeout(() => (f.got = f.n), 700 + i * 260))
  })
}
const scanned = computed(() => found.every((f) => f.got === f.n))

const ours = [
  { value: 'paper', label: 'Paper', hint: 'Minecraft', icon: 'mods' as const },
  { value: 'purpur', label: 'Purpur', hint: 'Minecraft' },
  { value: 'fabric', label: 'Fabric', hint: 'Minecraft' },
  { value: 'forge', label: 'Forge', hint: 'Minecraft' },
  { value: 'neoforge', label: 'NeoForge', hint: 'Minecraft' },
  { value: 'vanilla', label: 'Vanilla', hint: 'Minecraft' },
  { value: 'velocity', label: 'Velocity', hint: 'Minecraft proxy' },
  { value: 'bungeecord', label: 'BungeeCord', hint: 'Minecraft proxy' },
  { value: 'rust', label: 'Rust with uMod', hint: 'Rust' },
  { value: 'node', label: 'Node.js app', hint: 'Bots and apps' },
  { value: 'keep', label: 'Bring it over as is', hint: 'Copies the egg unchanged' },
].map((o) => ({ value: o.value, label: o.label, hint: o.hint }))
const eggs = reactive([
  { egg: 'Paper', nest: 'Minecraft', servers: 14, to: 'paper', loader: 'paper', sure: true },
  { egg: 'Forge Enhanced', nest: 'Minecraft', servers: 6, to: 'forge', loader: 'forge', sure: true },
  { egg: 'Vanilla Minecraft', nest: 'Minecraft', servers: 4, to: 'vanilla', loader: '', sure: true },
  { egg: 'Sponge (SpongeVanilla)', nest: 'Minecraft', servers: 2, to: 'keep', loader: '', sure: false },
  { egg: 'Fabric', nest: 'Minecraft', servers: 3, to: 'fabric', loader: 'fabric', sure: true },
  { egg: 'Velocity', nest: 'Minecraft', servers: 2, to: 'velocity', loader: 'velocity', sure: true },
  { egg: 'Rust', nest: 'Rust', servers: 5, to: 'rust', loader: '', sure: true },
  { egg: 'discord.js generic', nest: 'Bots', servers: 2, to: 'node', loader: '', sure: false },
])

const opts = reactive({ resets: true, keepNodes: true, backups: true, schedules: true })
const backedUp = ref(false)

const run = reactive(found.map((f) => ({ k: f.k, n: f.n, done: 0, state: 'wait' as 'wait' | 'run' | 'ok' })))
const runDone = computed(() => run.every((r) => r.state === 'ok'))
function start() {
  let delay = 300
  run.forEach((r) => {
    const steps = 8
    timers.push(setTimeout(() => (r.state = 'run'), delay))
    for (let i = 1; i <= steps; i++) timers.push(setTimeout(() => (r.done = Math.round((r.n * i) / steps)), delay + i * 130))
    timers.push(setTimeout(() => (r.state = 'ok'), delay + steps * 130 + 80))
    delay += steps * 130 + 180
  })
}

const steps = computed(() => [
  { name: 'Connect', sub: src.via === 'db' ? `${src.host}:${src.port}` : src.url.replace('https://', ''), title: 'Connect to your old panel', body: 'Read-only. Nothing in Pterodactyl or Pelican is changed.' },
  { name: 'Scan', sub: '214 people, 38 servers', title: 'What we found', body: 'Everything here can come over.' },
  { name: 'Templates', sub: `${eggs.length} mapped`, title: 'Match eggs to templates', body: 'We matched most of them. Check the ones marked, then continue.' },
  { name: 'Confirm', title: 'Ready to import', body: 'Look this over once more. You can run the import again later if something is missed.' },
  { name: 'Import', title: runDone.value ? 'Import finished' : 'Importing', body: runDone.value ? 'Everything came over.' : "Keep this page open. It's usually done in a minute." },
  { name: 'Done', title: 'Welcome to Imperium', body: 'Your people, servers and templates are here. Your nodes are still on Pterodactyl for now.' },
])

const ok = computed(() => [conn.value === 'ok', scanned.value, true, backedUp.value, runDone.value, true][at.value])

function next() {
  if (!ok.value) return
  at.value++
  reached.value = Math.max(reached.value, at.value)
  if (at.value === 1 && !scanned.value) scan()
  if (at.value === 4 && !runDone.value) start()
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
function jump(i: number) {
  if (i <= reached.value && at.value !== 4) at.value = i
}
</script>

<template>
  <WizardShell label="Import" :steps="steps" :at="at" :reached="reached" :title="steps[at].title" :body="steps[at].body" @jump="jump">
    <template #top>
      <button class="btn hidden h-8 px-2.5 text-[12.5px] text-ink-3 hover:text-ink sm:inline-flex" @click="go('home')"><Ico name="close" class="text-[14px]" />Cancel</button>
    </template>

    <div v-if="at === 0" class="grid grid-cols-1 gap-5">
      <div class="flex flex-wrap items-center gap-3">
        <Seg v-model="src.via" size="md" :options="[{ id: 'db', label: 'Database' }, { id: 'api', label: 'API key' }]" />
        <Select v-model="src.from" class="h-8 w-[200px]" :options="[{ value: 'pterodactyl', label: 'Pterodactyl 1.11' }, { value: 'pelican', label: 'Pelican 1.0' }]" />
      </div>
      <template v-if="src.via === 'db'">
        <div class="grid grid-cols-[minmax(0,1fr)_96px] gap-3">
          <Field label="Database host"><input v-model="src.host" class="field h-9 font-mono text-[12.5px]" /></Field>
          <Field label="Port"><input v-model="src.port" class="field h-9 font-mono text-[12.5px]" /></Field>
        </div>
        <div class="grid gap-3 sm:grid-cols-3">
          <Field label="Database"><input v-model="src.db" class="field h-9 font-mono text-[12.5px]" /></Field>
          <Field label="User"><input v-model="src.user" class="field h-9 font-mono text-[12.5px]" /></Field>
          <Field label="Password"><Password v-model="src.pass" :tall="false" class="h-9" placeholder="" autocomplete="off" /></Field>
        </div>
        <p class="-mt-1 text-[12px] leading-[17px] text-ink-3">Find these in <span class="font-mono text-ink-2">/var/www/pterodactyl/.env</span>. The fastest way, and it brings passwords over.</p>
      </template>
      <template v-else>
        <Field label="Panel address"><input v-model="src.url" class="field h-9 font-mono text-[12.5px]" /></Field>
        <Field label="Application API key" hint="Admin → Application API. Read access is enough. People will need to reset their password.">
          <Password v-model="src.key" :tall="false" class="h-9" placeholder="ptla_…" autocomplete="off" />
        </Field>
      </template>
      <div class="flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <button class="btn btn-quiet" :disabled="conn === 'busy'" @click="test"><Spin v-if="conn === 'busy'" :size="13" /><Ico v-else name="link" class="text-[14px]" />Test connection</button>
        <span v-if="conn === 'ok'" class="flex items-center gap-1.5 text-[12.5px] text-good"><Ico name="check" class="text-[14px]" />Connected to Pterodactyl 1.11.7</span>
        <span v-else-if="conn === 'bad'" class="flex items-center gap-1.5 text-[12.5px] text-bad"><Ico name="info" class="text-[14px]" />Could not sign in. Check the password.</span>
      </div>
    </div>

    <div v-else-if="at === 1" class="grid grid-cols-2 overflow-hidden rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)] sm:grid-cols-3">
      <div v-for="(f, i) in found" :key="f.k" class="border-line px-4 py-3.5" :class="[i % 2 === 0 && 'max-sm:border-r', i < 4 && 'max-sm:border-b', i % 3 !== 2 && 'sm:border-r', i < 3 && 'sm:border-b']">
        <div class="flex items-center gap-2 text-[12.5px] text-ink-3"><Ico :name="f.icon" class="text-[14px]" />{{ f.k }}</div>
        <div class="num mt-1.5 flex h-8 items-center text-[24px] font-semibold tracking-[-0.03em]">
          <Spin v-if="f.got === 0" :size="16" class="text-ink-3" />
          <span v-else-if="f.got > 0" class="count">{{ f.got }}</span>
          <span v-else class="text-ink-3/50">–</span>
        </div>
        <div class="truncate text-[12px] text-ink-3" :class="f.got <= 0 && 'opacity-0'">{{ f.sub }}</div>
      </div>
    </div>

    <div v-else-if="at === 2" class="overflow-hidden rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
      <div class="hidden grid-cols-[minmax(0,1fr)_24px_220px] items-center gap-3 border-b border-line px-4 py-2 text-[12px] text-ink-3 sm:grid">
        <span>Pterodactyl egg</span><span /><span>Imperium template</span>
      </div>
      <div v-for="e in eggs" :key="e.egg" class="grid grid-cols-1 items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_24px_220px]">
        <div class="flex min-w-0 items-center gap-3">
          <LoaderIcon v-if="e.loader" :name="e.loader" :size="18" :tile="false" />
          <Ico v-else name="mods" class="text-[17px] text-ink-3" />
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 truncate text-[13px] font-medium">{{ e.egg }}<Ico v-if="!e.sure" name="warning" class="text-[13px] text-warn" /></div>
            <div class="text-[12px] text-ink-3">{{ e.nest }} · {{ e.servers }} servers</div>
          </div>
        </div>
        <Ico name="arrowright" class="hidden text-[14px] text-ink-3 sm:block" />
        <Select v-model="e.to" :options="ours" class="h-8" @update:model-value="e.sure = true" />
      </div>
    </div>

    <div v-else-if="at === 3" class="grid grid-cols-1 gap-5">
      <dl class="divide-y divide-line rounded-[var(--r-inner)] text-[13px] shadow-[inset_0_0_0_1px_var(--color-line)]">
        <div v-for="f in found" :key="f.k" class="flex items-center gap-4 px-4 py-2.5">
          <dt class="w-[96px] shrink-0 text-ink-3">{{ f.k }}</dt>
          <dd class="num flex-1">{{ f.n }}</dd>
        </div>
      </dl>
      <div class="grid gap-3.5">
        <label class="flex items-center justify-between gap-4 text-[13px]"><span><span class="block">Email people a link to set a new password</span><span class="block text-[12px] text-ink-3">Their old password works too, when imported from the database.</span></span><Toggle v-model="opts.resets" /></label>
        <label class="flex items-center justify-between gap-4 text-[13px]"><span><span class="block">Leave nodes on Pterodactyl for now</span><span class="block text-[12px] text-ink-3">Switch them one at a time later. Servers keep running.</span></span><Toggle v-model="opts.keepNodes" /></label>
        <label class="flex items-center justify-between gap-4 text-[13px]"><span><span class="block">Bring backups over</span><span class="block text-[12px] text-ink-3">The list and files on S3. Local backups stay on the node.</span></span><Toggle v-model="opts.backups" /></label>
      </div>
      <div class="border-t border-line pt-5">
        <Check v-model="backedUp" label="I have a backup of the old panel's database" hint="We only read from it, but it's good to be safe." />
      </div>
    </div>

    <div v-else-if="at === 4" class="overflow-hidden rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
      <div v-for="r in run" :key="r.k" class="flex h-12 items-center gap-3 border-b border-line px-4 last:border-b-0">
        <span class="grid size-[18px] place-items-center">
          <span v-if="r.state === 'wait'" class="size-1.5 rounded-full bg-edge" />
          <Spin v-else-if="r.state === 'run'" :size="15" class="text-accent" />
          <span v-else class="grid size-[18px] place-items-center rounded-full bg-good text-white"><Ico name="check" class="text-[11px]" /></span>
        </span>
        <span class="w-[92px] shrink-0 text-[13.5px]" :class="r.state === 'wait' && 'text-ink-3'">{{ r.k }}</span>
        <span class="relative h-1 min-w-0 flex-1 overflow-hidden rounded-full well-fill">
          <span class="absolute inset-y-0 left-0 rounded-full transition-[width] duration-150" :class="r.state === 'ok' ? 'bg-good' : 'bg-accent'" :style="{ width: `${(r.done / r.n) * 100}%` }" />
        </span>
        <span class="num w-[64px] text-right font-mono text-[12px] text-ink-3">{{ r.done }} / {{ r.n }}</span>
      </div>
    </div>

    <div v-else class="grid grid-cols-1 gap-5">
      <Note tone="good" title="38 servers, 214 people and 27 templates came over" body="People can sign in now. We sent 214 password links." />
      <div class="rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
        <p class="border-b border-line px-4 py-2.5 text-[12.5px] font-medium text-ink-2">Next, move your nodes</p>
        <div v-for="(n, i) in ['Falkenstein 1', 'Falkenstein 2', 'Helsinki 2']" :key="n" class="flex items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
          <Ico name="server" class="text-[16px] text-ink-3" />
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">{{ n }}</span>
            <span class="block text-[12px] text-ink-3">{{ [14, 15, 9][i] }} servers · still on Pterodactyl Wings</span>
          </span>
          <button class="btn btn-quiet h-8" @click="toast({ title: `Switching ${n}`, body: 'Servers restart once, about 20 seconds each.', tone: 'info' })">Switch</button>
        </div>
      </div>
    </div>

    <template #foot>
      <button v-if="at > 0 && at < 4" class="btn btn-quiet" @click="at--"><Ico name="arrowleft" class="text-[14px]" />Back</button>
      <span v-if="at === 0" class="text-[12.5px] text-ink-3">Read-only access</span>
      <button v-if="at < 5" class="btn btn-primary ml-auto" :disabled="!ok" @click="next">
        <Spin v-if="at === 4 && !runDone" :size="13" />
        {{ at === 3 ? 'Start import' : at === 4 ? (runDone ? 'Continue' : 'Importing') : 'Continue' }}
        <Ico v-if="at !== 4 || runDone" name="arrowright" class="text-[14px]" />
      </button>
      <button v-else class="btn btn-primary ml-auto" @click="go('home')">Go to home<Ico name="arrowright" class="text-[14px]" /></button>
    </template>
  </WizardShell>
</template>

<style scoped>
.count {
  animation: count 0.4s var(--ease-out-soft) both;
}
@keyframes count {
  from {
    opacity: 0;
    transform: translateY(6px);
    filter: blur(2px);
  }
}
</style>
