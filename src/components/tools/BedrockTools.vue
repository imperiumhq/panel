<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../Ico.vue'
import Empty from '../ui/Empty.vue'
import Modal from '../ui/Modal.vue'
import Panel from '../ui/Panel.vue'
import Toggle from '../ui/Toggle.vue'
import RadioDot from '../../shell/ui/RadioDot.vue'
import { current } from '../../lib/app/data'
import { ago, size } from '../../lib/data'
import { bedrockWorldsFor, geyserFor, packsFor, type BedrockPack } from '../../lib/mcextra'
import { go } from '../../lib/nav'
import { toast } from '../../lib/toast'

const native = computed(() => current().loader === 'bedrock')
const geyser = computed(() => geyserFor(current().id))
const ready = computed(() => native.value || geyser.value.installed)
const packs = computed(() => packsFor(current().id))
const worlds = computed(() => bedrockWorldsFor(current().id))
const packDir = computed(() => {
  const l = current().loader
  if (l === 'velocity') return 'plugins/Geyser-Velocity/packs'
  if (l === 'fabric') return 'config/Geyser-Fabric/packs'
  if (l === 'neoforge') return 'config/Geyser-NeoForge/packs'
  return 'plugins/Geyser-Spigot/packs'
})
const shown = computed(() => (native.value ? packs.value : packs.value.filter((p) => p.type === 'resource')))

const MAX = 100 * 1024 * 1024
const exts = computed(() => (native.value ? ['.mcpack', '.mcaddon', '.mcworld', '.zip'] : ['.mcpack', '.zip']))
const input = ref<HTMLInputElement>()
const url = ref('')
const urlOk = computed(() => /^https?:\/\/[^\s/]+\.[^\s]+/.test(url.value.trim()))
const phase = ref<'idle' | 'upload' | 'unpack'>('idle')
const pct = ref(0)
type Result = { name: string; what: string; ok: boolean }
const results = ref<Result[] | null>(null)

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const pretty = (f: string) => f.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\w/, (c) => c.toUpperCase()) || 'New pack'

function pickFile(e: Event) {
  const el = e.target as HTMLInputElement
  const f = el.files?.[0]
  el.value = ''
  if (!f) return
  const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase()
  if (!exts.value.includes(ext)) return toast({ title: `${ext || 'That file'} can't be installed`, body: `Use ${exts.value.join(', ')}`, tone: 'bad' })
  if (f.size > MAX) return toast({ title: 'That file is too big', body: `It is ${size(f.size)}. The limit is 100 MB.`, tone: 'bad' })
  run(f.name, f.size)
}

function fromUrl() {
  if (!urlOk.value || phase.value !== 'idle') return
  const path = new URL(url.value.trim()).pathname
  const name = decodeURIComponent(path.split('/').pop() || 'pack.mcpack')
  const file = /\.[a-z]+$/i.test(name) ? name : `${name}.mcpack`
  const ext = file.slice(file.lastIndexOf('.')).toLowerCase()
  if (!exts.value.includes(ext)) return toast({ title: `${ext} can't be installed here`, body: `Use ${exts.value.join(', ')}`, tone: 'bad' })
  url.value = ''
  run(file, 6 * 1024 ** 2)
}

async function run(file: string, bytes: number) {
  if (phase.value !== 'idle') return
  results.value = null
  phase.value = 'upload'
  pct.value = 0
  while (pct.value < 100) {
    await wait(70)
    pct.value = Math.min(100, pct.value + 9 + Math.round(Math.random() * 8))
  }
  phase.value = 'unpack'
  await wait(900)
  const ext = file.slice(file.lastIndexOf('.')).toLowerCase()
  const base = pretty(file)
  const out: Result[] = []
  const add = (type: BedrockPack['type'], name: string) => {
    const folder = name.toLowerCase().replace(/\W+/g, '_')
    const had = packs.value.find((p) => p.folder === folder && p.type === type)
    if (!native.value && type === 'behavior') {
      out.push({ name, what: 'Skipped. Behavior packs only run on Bedrock servers', ok: false })
      return
    }
    if (had) had.version = [had.version[0] ?? 1, (had.version[1] ?? 0) + 1, 0]
    else packs.value.unshift({ type, folder, name, desc: `Installed from ${file}`, uuid: crypto.randomUUID?.() ?? folder, version: [1, 0, 0], enabled: true, size: Math.round(bytes / (ext === '.mcaddon' ? 2 : 1)) })
    out.push({ name, what: `${had ? 'Updated' : 'Installed'} ${type} pack`, ok: true })
  }
  if (ext === '.mcworld') {
    if (!worlds.value.worlds.some((w) => w.name === base)) worlds.value.worlds.push({ name: base, size: bytes, ago: 0 })
    out.push({ name: base, what: 'World imported. Make it active below to play it', ok: true })
  } else if (ext === '.mcaddon') {
    add('behavior', `${base} behavior`)
    add('resource', `${base} resources`)
  } else add(/behav|bp\b/i.test(file) ? 'behavior' : 'resource', base)
  results.value = out
  phase.value = 'idle'
  if (out.some((r) => r.ok)) toast({ title: 'Add-on installed', body: 'Restart the server to load it' })
}

function flip(p: BedrockPack) {
  toast({ title: `${p.name} turned ${p.enabled ? 'on' : 'off'}`, body: 'Restart the server to apply it', action: { label: 'Undo', run: () => (p.enabled = !p.enabled) } })
}

const removing = ref<BedrockPack | null>(null)
const removeBusy = ref(false)
async function remove() {
  const p = removing.value
  if (!p || removeBusy.value) return
  removeBusy.value = true
  await wait(500)
  const i = packs.value.indexOf(p)
  if (i >= 0) packs.value.splice(i, 1)
  removing.value = null
  removeBusy.value = false
  toast({ title: `${p.name} removed` })
}

const activating = ref<string | null>(null)
function activate() {
  const name = activating.value
  if (!name) return
  worlds.value.active = name
  activating.value = null
  toast({ title: `${name} is the active world`, body: 'The server loads it on the next restart' })
}
</script>

<template>
  <Panel v-if="!ready" flush>
    <template #head>
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Bedrock add-ons</h2>
    </template>
    <Empty title="Set up Bedrock players first" body="Bedrock resource packs are sent to players through Geyser. Install it in Settings, then come back here.">
      <button class="btn btn-quiet" @click="go('Settings', 'Minecraft')"><Ico name="settings" class="text-[14px]" />Open Minecraft settings</button>
    </Empty>
  </Panel>

  <template v-else>
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Bedrock add-ons</h2>
        <span class="text-[12.5px] text-ink-2">{{ native ? 'Behavior packs, resource packs and worlds' : 'Resource packs that Geyser sends to Bedrock players' }}</span>
      </template>

      <div class="grid gap-3 px-4 py-3.5">
        <div class="flex flex-wrap items-center gap-2">
          <input ref="input" type="file" class="hidden" :accept="exts.join(',')" @change="pickFile" />
          <button class="btn btn-quiet h-9" :disabled="phase !== 'idle'" @click="input?.click()"><Ico name="upload" class="text-[14px]" />Upload a file</button>
          <span class="text-[12.5px] text-ink-2">or</span>
          <label class="field field-wrap h-9 min-w-[200px] flex-1">
            <Ico name="link" class="text-[14px] text-ink-2" />
            <input v-model="url" placeholder="Paste a link to an add-on" class="font-mono text-[12.5px] placeholder:font-sans placeholder:text-ink-2" spellcheck="false" :disabled="phase !== 'idle'" @keydown.enter="fromUrl" />
          </label>
          <button class="btn btn-primary h-9" :disabled="!urlOk || phase !== 'idle'" @click="fromUrl">Install</button>
        </div>
        <p class="text-[12.5px] text-ink-2">{{ exts.join(', ') }}, up to 100 MB.{{ native ? ' A .mcaddon can hold both kinds of pack.' : ' Behavior packs only work on Bedrock servers, so Geyser skips them.' }}</p>
      </div>

      <div v-if="phase !== 'idle'" class="border-t border-line px-4 py-3.5">
        <div class="flex items-center justify-between text-[13px]">
          <span>{{ phase === 'upload' ? `Uploading… ${pct}%` : 'Unpacking on the server…' }}</span>
        </div>
        <div class="mt-2 h-1.5 overflow-hidden rounded-full well-fill">
          <span class="block h-full rounded-full bg-accent transition-[width] duration-100 ease-linear" :style="{ width: `${phase === 'upload' ? pct : 100}%` }" />
        </div>
      </div>
      <ul v-else-if="results" class="grid gap-2 border-t border-line px-4 py-3.5">
        <li v-for="r in results" :key="r.name" class="flex items-start gap-2.5 text-[13px]">
          <Ico :name="r.ok ? 'check' : 'info'" class="mt-[2px] shrink-0 text-[14px]" :class="r.ok ? 'text-good' : 'text-ink-2'" />
          <span class="min-w-0"><span class="font-medium">{{ r.name }}</span> <span class="text-ink-2">{{ r.what }}</span></span>
        </li>
      </ul>
    </Panel>

    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Installed packs</h2>
        <span class="text-[12.5px] text-ink-2">{{ native ? `For ${worlds.active}` : `In ${packDir}` }}</span>
      </template>
      <Empty v-if="!shown.length" title="No packs yet" body="Upload one above. It shows up here once it is unpacked." />
      <div v-else class="divide-y divide-line">
        <div v-for="p in shown" :key="p.type + p.folder" class="flex items-center gap-3 px-4 py-3">
          <span class="min-w-0 flex-1">
            <span class="flex items-baseline gap-2">
              <span class="truncate text-[13.5px] font-medium">{{ p.name }}</span>
              <span v-if="p.version.length" class="num shrink-0 font-mono text-[12px] text-ink-2">{{ p.version.join('.') }}</span>
            </span>
            <span v-if="p.broken" class="flex items-center gap-1.5 text-[12.5px] text-warn"><Ico name="warning" class="shrink-0 text-[13px]" />No valid manifest.json, so it is skipped</span>
            <span v-else class="block truncate text-[12.5px] text-ink-2">{{ p.desc || 'No description' }}</span>
            <span class="block truncate text-[12px] text-ink-2">{{ p.type === 'behavior' ? 'Behavior pack' : 'Resource pack' }} · {{ size(p.size) }} · <span class="font-mono">{{ p.folder }}</span></span>
          </span>
          <Toggle v-model="p.enabled" :disabled="p.broken" :aria-label="`${p.name} on or off`" @update:model-value="flip(p)" />
          <button class="icon-btn" :aria-label="`Remove ${p.name}`" title="Remove" @click="removing = p"><Ico name="trash" class="text-[15px]" /></button>
        </div>
      </div>
    </Panel>

    <Panel v-if="native" flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Worlds</h2>
        <span class="text-[12.5px] text-ink-2">The server plays one world at a time</span>
      </template>
      <div class="divide-y divide-line">
        <button v-for="w in worlds.worlds" :key="w.name" class="flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" @click="w.name !== worlds.active && (activating = w.name)">
          <RadioDot :on="w.name === worlds.active" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-[13.5px] font-medium">{{ w.name }}</span>
            <span class="block text-[12.5px] text-ink-2">{{ w.name === worlds.active ? 'Active' : 'Not active' }} · {{ size(w.size) }} · played {{ ago(w.ago) }}</span>
          </span>
        </button>
      </div>
    </Panel>

    <Modal v-if="removing" :title="`Remove ${removing.name}?`" body="The pack folder is deleted and it is taken off every world. Players lose what it added after the next restart." @close="removing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white shadow-[0_1px_2px_rgb(0_0_0/0.15)]" :disabled="removeBusy" @click="remove"><Ico name="trash" class="text-[14px]" />{{ removeBusy ? 'Removing…' : 'Remove' }}</button>
      </template>
    </Modal>
    <Modal v-if="activating" :title="`Make ${activating} the active world?`" :body="`The server plays ${activating} from the next restart. ${worlds.active} is kept, so you can switch back.`" @close="activating = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="activating = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="activate">Make active</button>
      </template>
    </Modal>
  </template>
</template>
