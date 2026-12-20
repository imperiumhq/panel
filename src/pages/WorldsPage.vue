<script setup lang="ts">
import Bone from '../components/skel/Bone.vue'
import Line from '../components/skel/Line.vue'
import Loaded from '../components/skel/Loaded.vue'
import { computed, ref } from 'vue'
import Ico from '../components/Ico.vue'
import Menu, { type MenuItem } from '../components/ui/Menu.vue'
import Modal from '../components/ui/Modal.vue'
import Panel from '../components/ui/Panel.vue'
import Seg from '../components/ui/Seg.vue'
import Toggle from '../components/ui/Toggle.vue'
import WorldMap from '../components/ui/WorldMap.vue'
import { ago, size } from '../lib/data'
import { power, state } from '../lib/mock'
import { copy, worlds, type World } from '../lib/server'
import { toast } from '../lib/toast'

const dimLabel: Record<World['dim'], string> = { overworld: 'Overworld', nether: 'Nether', end: 'The End', custom: 'Extra world' }
const selId = ref(worlds[0]?.id ?? '')
const sel = computed(() => worlds.find((w) => w.id === selId.value) ?? worlds[0])
const total = computed(() => worlds.reduce((a, w) => a + w.size, 0))
const busy = ref<{ id: string; label: string } | null>(null)
const fileInput = ref<HTMLInputElement>()
const uploadFor = ref<World | null>(null)

const resetting = ref<World | null>(null)
const backupFirst = ref(true)
const regen = ref<World | null>(null)
const newSeed = ref('')
const genType = ref<'normal' | 'flat' | 'large' | 'amplified'>('normal')

function played(w: World) {
  if (state.power === 'running' && w.played < 5) return 'Being played now'
  return `Played ${ago(w.played)}`
}

function work(w: World, label: string, done: () => void) {
  busy.value = { id: w.id, label }
  setTimeout(() => {
    busy.value = null
    done()
  }, 2200)
}

function setDefault(w: World) {
  worlds.forEach((x) => (x.isDefault = x === w))
  toast({ title: `${w.name} is the main world`, body: 'Players spawn here after the next restart.', action: { label: 'Restart', run: () => power('restart') } })
}

function doReset() {
  const w = resetting.value
  if (!w) return
  resetting.value = null
  work(w, backupFirst.value ? 'Backing up, then resetting' : 'Resetting', () => {
    w.size = w.dim === 'end' ? 4 * 1024 ** 2 : 22 * 1024 ** 2
    w.played = 0
    toast({ title: `${w.name} was reset`, body: backupFirst.value ? 'The old one is in Backups if you need it.' : 'A fresh world with the same seed.' })
  })
}

function doRegen() {
  const w = regen.value
  if (!w) return
  regen.value = null
  const seed = newSeed.value.trim() || String(Math.floor((Math.random() - 0.5) * 2 ** 62))
  work(w, 'Making a new world', () => {
    w.seed = seed
    w.size = 22 * 1024 ** 2
    w.played = 0
    if (w.dim === 'custom') w.gen = genType.value === 'flat' ? 'Superflat' : genType.value === 'normal' ? undefined : genType.value === 'large' ? 'Large biomes' : 'Amplified'
    toast({ title: `New ${w.name} is ready`, body: `Seed ${seed}` })
  })
}

function upload(e: Event) {
  const w = uploadFor.value
  const f = (e.target as HTMLInputElement).files?.[0]
  if (!w || !f) return
  work(w, `Uploading ${f.name}`, () => toast({ title: `Replaced ${w.name}`, body: 'Your old world is in Backups.' }))
  ;(e.target as HTMLInputElement).value = ''
}

function pickUpload(w: World) {
  uploadFor.value = w
  fileInput.value?.click()
}

function randomSeed() {
  newSeed.value = String(Math.floor((Math.random() - 0.5) * 2 ** 62))
}

function items(w: World): MenuItem[] {
  return [
    { label: 'Download', icon: 'download', run: () => toast({ title: `Preparing ${w.name}.zip`, body: size(w.size) }) },
    { label: 'Upload and replace', icon: 'upload', run: () => pickUpload(w) },
    { label: 'Copy seed', icon: 'copy', run: () => copy(w.seed, 'Seed copied') },
    ...(w.dim === 'overworld' || w.dim === 'custom' ? (w.isDefault ? [] : [{ label: 'Make main world', icon: 'star' as const, run: () => setDefault(w) }]) : []),
    { sep: true, label: '' },
    { label: 'New seed…', icon: 'dice', run: () => ((regen.value = w), (newSeed.value = ''), (genType.value = 'normal')) },
    { label: 'Reset…', icon: 'restart', danger: true, run: () => ((resetting.value = w), (backupFirst.value = true)) },
  ]
}
</script>

<template>
  <div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Worlds</h2>
        <span class="num text-[12.5px] text-ink-3">{{ worlds.length }} worlds, {{ size(total) }}</span>
      </template>
      <template #actions>
        <button class="btn btn-quiet" @click="toast({ title: 'Pick a world folder or .zip', body: 'It shows up here as an extra world.' })"><Ico name="upload" class="text-[15px]" />Add a world</button>
      </template>

      <div class="grid grid-cols-[minmax(0,1.5fr)_90px_minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-4 border-b border-line px-4 py-2 text-[12px] text-ink-3">
        <span>World</span>
        <span class="text-right">Size</span>
        <span>Seed</span>
        <span>Last played</span>
        <span />
      </div>
      <Loaded id="srv-worlds">
        <template #skeleton>
          <div class="divide-y divide-line">
            <div v-for="(w, i) in worlds" :key="w.id" class="grid h-[64px] grid-cols-[minmax(0,1.5fr)_90px_minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-4 px-4 text-[13px]">
              <span class="flex min-w-0 items-center gap-3">
                <Bone class="size-9 shrink-0" />
                <span class="min-w-0 flex-1">
                  <Line class="text-[12.5px]" :style="{ width: `${45 + ((i * 29) % 35)}%` }" />
                  <Line class="w-2/5 text-[12px]" />
                </span>
              </span>
              <span class="flex justify-end text-[12.5px]"><Line class="w-14" /></span>
              <Line class="w-4/5 text-[12px]" />
              <Line class="w-3/5" />
              <span />
            </div>
          </div>
        </template>
      <div class="divide-y divide-line">
        <div
          v-for="w in worlds"
          :key="w.id"
          class="group grid h-[64px] cursor-pointer grid-cols-[minmax(0,1.5fr)_90px_minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-4 px-4 text-[13px] transition-colors"
          :class="selId === w.id ? 'bg-[color-mix(in_srgb,var(--color-accent)_5%,transparent)]' : 'hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]'"
          @click="selId = w.id"
        >
          <span class="flex min-w-0 items-center gap-3">
            <WorldMap :seed="w.seed" :dim="w.dim" :flat="w.gen === 'Superflat'" :size="36" :n="12" />
            <span class="min-w-0">
              <span class="flex items-center gap-1.5">
                <span class="truncate font-mono text-[12.5px] font-medium">{{ w.name }}</span>
                <Ico v-if="w.isDefault" name="star" class="text-[12px] text-accent" title="Main world" />
              </span>
              <span class="block truncate text-[12px] text-ink-3">{{ dimLabel[w.dim] }}{{ w.gen ? `, ${w.gen}` : '' }}</span>
            </span>
          </span>
          <span class="num text-right text-[12.5px] text-ink-2">{{ size(w.size) }}</span>
          <template v-if="busy?.id === w.id">
            <span class="col-span-2 flex items-center gap-2.5 text-[12.5px] text-ink-2"><span class="size-3.5 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />{{ busy.label }}</span>
          </template>
          <template v-else>
            <span class="num truncate font-mono text-[12px] text-ink-3">{{ w.seed }}</span>
            <span class="flex items-center gap-2 text-ink-2">
              <span class="size-1.5 shrink-0 rounded-full" :class="state.power === 'running' && w.played < 5 ? 'bg-good' : 'bg-edge'" />
              <span class="truncate">{{ played(w) }}</span>
            </span>
          </template>
          <span class="flex justify-end" @click.stop><Menu :items="items(w)" /></span>
        </div>
      </div>
      </Loaded>
      <div class="flex items-center gap-2 border-t border-line px-4 py-3 text-[12px] text-ink-3">
        <Ico name="info" class="text-[14px]" />
        The Nether and End follow the main world. Extra worlds need a plugin like Multiverse to visit.
      </div>
    </Panel>

    <Panel v-if="sel" flush class="h-max xl:sticky xl:top-[76px]">
      <template #head>
        <h2 class="font-mono text-[13px] font-semibold">{{ sel.name }}</h2>
        <span class="text-[12.5px] text-ink-3">{{ dimLabel[sel.dim] }}</span>
      </template>
      <Loaded id="srv-world-detail">
        <template #skeleton>
          <div class="p-4">
            <div class="relative"><Bone class="aspect-square w-full !rounded-[var(--r-inner)]" /></div>
            <div class="mt-1.5 flex justify-between text-[11.5px]">
              <Line class="w-40" />
              <Line class="w-12" />
            </div>
          </div>
          <div class="divide-y divide-line border-t border-line text-[13px]">
            <div v-for="l in ['Seed', 'Size', 'Main world']" :key="l" class="flex items-center justify-between gap-4 px-4 py-2.5">
              <span class="text-ink-2">{{ l }}</span>
              <Line class="w-24" />
            </div>
          </div>
        </template>
        <div class="p-4">
          <div class="relative">
            <WorldMap :seed="sel.seed" :dim="sel.dim" :flat="sel.gen === 'Superflat'" :n="40" :size="326" class="!size-full !rounded-[var(--r-inner)]" />
            <span class="absolute left-1/2 top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_2px_#171717]" title="Spawn" />
          </div>
          <div class="mt-1.5 flex justify-between text-[11.5px] text-ink-3">
            <span>Around spawn, 640 blocks across</span>
            <span class="flex items-center gap-1.5"><span class="size-1.5 rounded-full bg-white shadow-[0_0_0_1.5px_#171717]" />Spawn</span>
          </div>
        </div>
        <div class="divide-y divide-line border-t border-line text-[13px]">
          <div class="flex items-center justify-between gap-4 px-4 py-2.5">
            <span class="text-ink-2">Seed</span>
            <button class="num flex min-w-0 items-center gap-1.5 truncate font-mono text-[12px] hover:text-accent" @click="copy(sel.seed, 'Seed copied')">{{ sel.seed }}<Ico name="copy" class="shrink-0 text-[13px] text-ink-3" /></button>
          </div>
          <div class="flex items-center justify-between px-4 py-2.5">
            <span class="text-ink-2">Size</span>
            <span class="num">{{ size(sel.size) }}</span>
          </div>
          <div class="flex items-center justify-between px-4 py-2.5">
            <span class="text-ink-2">Main world</span>
            <span v-if="sel.isDefault" class="flex items-center gap-1.5"><Ico name="star" class="text-[13px] text-accent" />Yes</span>
            <button v-else-if="sel.dim === 'overworld' || sel.dim === 'custom'" class="text-accent hover:underline" @click="setDefault(sel)">Make it the main world</button>
            <span v-else class="text-ink-3">Follows the main world</span>
          </div>
        </div>
      </Loaded>
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="!!busy" @click="toast({ title: `Preparing ${sel.name}.zip`, body: size(sel.size) })"><Ico name="download" class="text-[14px]" />Download</button>
        <button class="btn btn-quiet h-8" :disabled="!!busy" @click="pickUpload(sel)"><Ico name="upload" class="text-[14px]" />Replace</button>
        <button class="btn btn-quiet ml-auto h-8 !text-bad" :disabled="!!busy" @click="((resetting = sel), (backupFirst = true))">Reset</button>
      </template>
    </Panel>

    <input ref="fileInput" type="file" accept=".zip,.tar.gz" class="hidden" @change="upload" />

    <Modal v-if="resetting" :title="`Reset ${resetting.name}?`" :body="`Everything built in ${dimLabel[resetting.dim].toLowerCase() === 'the end' ? 'the End' : dimLabel[resetting.dim].toLowerCase()} is wiped. It comes back fresh with the same seed. The server restarts.`" @close="resetting = null">
      <label class="flex cursor-pointer items-center gap-4 rounded-[var(--r-inner)] px-3.5 py-3 shadow-[0_0_0_1px_var(--color-line)]">
        <span class="min-w-0 flex-1">
          <span class="block text-[13px] font-medium">Back up first</span>
          <span class="block text-[12px] text-ink-3">Keeps a copy in Backups, {{ size(resetting.size) }}</span>
        </span>
        <Toggle v-model="backupFirst" />
      </label>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="resetting = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.15)]" @click="doReset"><Ico name="restart" class="text-[14px]" />Reset world</button>
      </template>
    </Modal>

    <Modal v-if="regen" :title="`New seed for ${regen.name}`" body="Makes a brand new world. The current one goes to Backups first." :width="440" @close="regen = null">
      <label class="block text-[13px] font-medium">Seed</label>
      <div class="mt-1.5 flex gap-2">
        <input v-model="newSeed" placeholder="Leave empty for a random one" spellcheck="false" class="field num flex-1 font-mono text-[12.5px]" @keydown.enter="doRegen" />
        <button class="btn btn-quiet h-8 px-2.5" title="Random seed" @click="randomSeed"><Ico name="dice" class="text-[15px]" /></button>
      </div>
      <p class="mt-1.5 text-[12px] text-ink-3">Words work too. Same seed, same world, on any server.</p>
      <template v-if="regen.dim === 'overworld' || regen.dim === 'custom'">
        <div class="mt-4 text-[13px] font-medium">World type</div>
        <Seg
          v-model="genType"
          size="md"
          class="mt-1.5"
          :options="[
            { id: 'normal', label: 'Normal' },
            { id: 'flat', label: 'Flat' },
            { id: 'large', label: 'Large biomes' },
            { id: 'amplified', label: 'Amplified' },
          ]"
        />
        <div class="mt-3 flex items-center gap-3">
          <WorldMap :seed="newSeed || 'preview'" :dim="regen.dim === 'custom' && genType !== 'flat' ? 'overworld' : regen.dim" :flat="genType === 'flat'" :n="12" :size="36" />
          <span class="text-[12px] leading-[17px] text-ink-3">{{ genType === 'flat' ? 'Grass on dirt, nothing else. Good for building.' : genType === 'large' ? 'Same as normal, with biomes four times as big.' : genType === 'amplified' ? 'Huge mountains. Heavier on the server.' : 'The usual Minecraft world.' }}</span>
        </div>
      </template>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="regen = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="doRegen"><Ico name="dice" class="text-[14px]" />Make new world</button>
      </template>
    </Modal>
  </div>
</template>
