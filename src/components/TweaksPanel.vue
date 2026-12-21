<script setup lang="ts">
import { promptSettings } from '../lib/prompts'
import Check from '../shell/ui/Check.vue'
import { Icon } from '@iconify/vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { loadPack, packs } from '../lib/icon-data'
import { applyPreset, defaults, options, presets, randomize, tweaks, type Tweaks } from '../lib/tweaks'
import { toast } from '../lib/toast'
import { toastPlaces, toastPrefs, toastStyles } from '../lib/toastprefs'
import SideThumb from './side/SideThumb.vue'
import ToastThumb from './side/ToastThumb.vue'
import { root } from '../lib/app/route'
import { canChange, canCustomize, customizeGroups, groupKeys } from '../lib/customize'

const open = ref(new URLSearchParams(location.search).has('customize'))
const copied = ref(false)

type Key = keyof typeof options

const names: Record<string, string> = {
  lucide: 'Lucide',
  tabler: 'Tabler',
  phosphor: 'Phosphor',
  'phosphor-duotone': 'Phosphor duo',
  'phosphor-fill': 'Phosphor fill',
  'solar-linear': 'Solar',
  'solar-duotone': 'Solar duo',
  heroicons: 'Heroicons',
  iconoir: 'Iconoir',
  mingcute: 'MingCute',
  hugeicons: 'Hugeicons',
  fontawesome: 'Font Awesome',
  'fontawesome-regular': 'FA regular',
  reicon: 'Reicon',
  jakarta: 'Jakarta',
  dyslexic: 'Dyslexia friendly',
  jetbrains: 'JetBrains',
  plex: 'Plex',
  rail: 'Compact rail',
  dual: 'Dual pane',
  text: 'Ink',
  blur: 'Blur-fade',
  tint: 'Tint',
}

const sideNotes: Record<string, string> = {
  classic: 'Classic',
  rail: 'Compact rail',
  floating: 'Floating',
  minimal: 'Minimal',
  dual: 'Dual pane',
  glass: 'Glass',
  inset: 'Inset',
  dark: 'Dark',
}

const label = (v: string) => names[v] ?? v.charAt(0).toUpperCase() + v.slice(1)

const sections: { title: string; rows: { key: Key; label: string; cols?: number }[] }[] = [
  {
    title: 'Look',
    rows: [
      { key: 'background', label: 'Background', cols: 3 },
      { key: 'glass', label: 'Glass', cols: 3 },
      { key: 'font', label: 'Font', cols: 4 },
      { key: 'mono', label: 'Mono font', cols: 3 },
    ],
  },
  {
    title: 'Shape',
    rows: [
      { key: 'radius', label: 'Corners', cols: 5 },
      { key: 'border', label: 'Edges', cols: 4 },
      { key: 'shadow', label: 'Depth', cols: 3 },
      { key: 'edges', label: 'Borders on buttons and inputs', cols: 2 },
    ],
  },
  {
    title: 'Sidebar',
    rows: [
      { key: 'sideWidth', label: 'Width', cols: 3 },
      { key: 'sidePos', label: 'Position', cols: 2 },
      { key: 'active', label: 'Active item', cols: 5 },
      { key: 'density', label: 'Density', cols: 3 },
    ],
  },
  {
    title: 'Motion',
    rows: [
      { key: 'transition', label: 'Page transition', cols: 5 },
      { key: 'speed', label: 'Speed', cols: 3 },
      { key: 'switcher', label: 'Switchers', cols: 3 },
    ],
  },
  { title: 'Icons', rows: [{ key: 'icons', label: 'Library', cols: 3 }] },
  { title: 'Notifications', rows: [] },
  {
    title: 'Charts',
    rows: [
      { key: 'timeline', label: 'Timeline', cols: 4 },
      { key: 'cpu', label: 'CPU', cols: 5 },
      { key: 'memory', label: 'Memory', cols: 4 },
      { key: 'network', label: 'Network', cols: 3 },
    ],
  },
  { title: 'Console', rows: [{ key: 'console', label: 'Theme', cols: 4 }] },
]

const groupOf = (k: keyof Tweaks) => customizeGroups.find((g) => groupKeys[g].includes(k)) ?? 'look'
const rowOk = (k: keyof Tweaks) => canChange(groupOf(k))
const look = computed(() => canChange('look'))
const someLocked = computed(() => customizeGroups.some((g) => !canChange(g)))
const secOk = (sec: (typeof sections)[number]) => {
  if (sec.title === 'Notifications') return true
  if (sec.title === 'Sidebar' || sec.title === 'Look' || sec.title === 'Icons') return look.value || sec.rows.some((r) => rowOk(r.key))
  if (sec.title === 'Console') return look.value || canChange('consoleBar')
  return sec.rows.some((r) => rowOk(r.key))
}

const openSec = ref<string | null>(null)
const q = ref('')
const search = ref<HTMLInputElement>()
const extra: Record<string, string> = {
  Look: 'glass blur font mono typeface dyslexia dyslexic opendyslexic readable accessibility',
  Shape: 'border borders outline buttons inputs radius rounded',
  Sidebar: 'style labels counts tip card width position active menu',
  Motion: 'animation transition speed switchers tabs glide hover',
  Icons: 'stroke library font awesome',
  Notifications: 'toast toasts position preview style console prompts pop-ups popups eula java license gslt steam',
  Charts: 'graph cpu memory network timeline',
  Console: 'terminal text size timestamps bar bottom',
}
const norm = (t: string) => t.toLowerCase()
const hit = (t: string) => norm(t).includes(norm(q.value.trim()))
const shownSecs = computed(() => {
  const ok = sections.filter(secOk).map((sec) => ({ ...sec, rows: sec.rows.filter((r) => rowOk(r.key)) }))
  if (!q.value.trim()) return ok
  return ok.filter((sec) => hit(sec.title) || hit(extra[sec.title] ?? '') || sec.rows.some((r) => hit(r.label) || options[r.key].some((v) => hit(label(v)))))
})
const showPresets = computed(() => look.value && (!q.value.trim() || hit('presets theme studio frosted midnight blueprint soft aurora')))
const showLayout = computed(() => canChange('layout') && (!q.value.trim() || hit('layout sidebar top bar navigation')))
const showAccent = computed(() => canChange('accent') && (!q.value.trim() || hit('accent colour color blue teal green orange rose graphite')))
const isOpen = (title: string) => (q.value.trim() ? true : openSec.value === title)

watch(canCustomize, (v) => !v && (open.value = false))
watch(open, (v) => v && options.icons.forEach((n) => loadPack(n).catch(() => {})), { immediate: true })
watch(open, (v) => {
  if (v) setTimeout(() => search.value?.focus({ preventScroll: true }), 60)
  else q.value = ''
})

const past = ref<string[]>([])
function remember() {
  past.value.push(JSON.stringify(tweaks))
  if (past.value.length > 30) past.value.shift()
}
function shuffle() {
  remember()
  randomize()
}
function back() {
  const prev = past.value.pop()
  if (prev) Object.assign(tweaks, JSON.parse(prev))
}
function preset(t: Partial<Tweaks>) {
  remember()
  applyPreset(t)
}
const val = (k: Key) => label(String((tweaks as Record<string, unknown>)[k]))

function summary(title: string) {
  if (title === 'Sidebar' && !look.value) return val('density')
  if (title === 'Console' && !look.value) return tweaks.consoleBar ? 'Bar on' : 'Bar hidden'
  if (title === 'Sidebar') return `${sideNotes[tweaks.sidebar]} · ${val('sideWidth')}`
  if (title === 'Notifications') return `${toastStyles.find((t) => t.value === toastPrefs.style)?.label ?? ''} · ${toastPlaces.find((t) => t.value === toastPrefs.place)?.label ?? ''}`
  if (title === 'Console') return `${val('console')} · ${tweaks.consoleBar ? 'Bar on' : 'Bar hidden'}`
  const sec = shownSecs.value.find((x) => x.title === title)
  return (sec?.rows ?? []).slice(0, 2).map((r) => val(r.key)).join(' · ')
}

const layouts = [
  { id: 'side', n: 'Sidebar' },
  { id: 'top', n: 'Top bar' },
] as const

const swatch: Record<string, string> = {
  blue: '#2563ff',
  cobalt: '#3b5bdb',
  teal: '#0d9488',
  emerald: '#16a34a',
  orange: '#ea580c',
  rose: '#e11d48',
  graphite: '#3f3f46',
}

function set(key: Key, v: string) {
  ;(tweaks as Record<string, unknown>)[key] = v
}

function copy() {
  const diff = Object.fromEntries(Object.entries(tweaks).filter(([k, v]) => defaults[k as keyof Tweaks] !== v))
  navigator.clipboard?.writeText(JSON.stringify(diff, null, 2)).catch(() => {})
  copied.value = true
  setTimeout(() => (copied.value = false), 1400)
}

function onKey(e: KeyboardEvent) {
  if ((e.target as HTMLElement).closest('input, textarea')) {
    if (e.key === 'Escape') {
      if (q.value) q.value = ''
      else if ((e.target as HTMLElement).closest('.tp-search')) open.value = false
    }
    return
  }
  if (e.key === '.' && canCustomize.value) open.value = !open.value
  if (e.key === 'Escape') open.value = false
  if (e.key === 'r' && open.value && look.value) shuffle()
  if (e.key === '/' && open.value) {
    e.preventDefault()
    nextTick(() => search.value?.focus())
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

function previewToasts() {
  toast({ title: 'Backup finished', body: '2.4 GiB in 41s' })
  setTimeout(() => toast({ title: 'Paper 1.21.5 is out', body: 'Update from Content when you are ready.', tone: 'info' }), 260)
  setTimeout(() => toast({ title: 'Server crashed', body: 'Out of memory. It restarted on its own.', tone: 'bad', action: { label: 'Restart', run: () => {} } }), 520)
}

const placeDot: Record<string, string> = {
  bottom: 'bottom-[4px] left-1/2 -translate-x-1/2',
  'bottom-right': 'bottom-[4px] right-[4px]',
  top: 'top-[9px] left-1/2 -translate-x-1/2',
  'top-right': 'top-[9px] right-[4px]',
}

const previewIcons = ['console', 'files', 'settings', 'users'] as const
</script>

<template>
  <button
    v-if="canCustomize && root !== 'setup' && root !== 'claim'"
    class="fixed bottom-[60px] right-5 z-[60] flex h-9 items-center gap-2 rounded-[10px] bg-[#171717]/92 ring-1 ring-white/10 px-3.5 text-[12.5px] font-medium text-white shadow-[0_12px_32px_-12px_rgb(0_0_0/0.5)] backdrop-blur transition-transform active:scale-95"
    @click="open = !open"
  >
    <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></svg>
    Customize
    <span class="font-mono text-[10.5px] text-white/40">.</span>
  </button>

  <Transition name="drawer">
    <section
      v-if="open && canCustomize"
      class="tp fixed bottom-3 right-3 top-3 z-[70] flex w-[372px] flex-col overflow-hidden rounded-[14px] bg-white text-[#171717] shadow-[0_0_0_1px_rgb(23_23_23/0.08),0_32px_64px_-24px_rgb(23_23_23/0.4)]"
    >
      <header class="flex h-14 shrink-0 items-center gap-2 border-b border-[#ececea] px-4">
        <h2 class="text-[14px] font-semibold tracking-[-0.01em]">Customize</h2>
        <span class="text-[12px] text-[#8a8a8a]">{{ someLocked ? 'Some options are set by your admin' : 'Saved as you go' }}</span>
        <button class="tp-icon ml-auto" title="Close" @click="open = false">
          <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </header>

      <div class="shrink-0 border-b border-[#ececea] px-4 py-2.5">
        <label class="tp-search">
          <svg class="size-3.5 shrink-0 text-[#8a8a8a]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref="search" v-model="q" placeholder="Search settings" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#9a9a96]" />
          <button v-if="q" class="text-[#8a8a8a] hover:text-[#171717]" title="Clear" @click="q = ''">
            <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
          <span v-else class="font-mono text-[10.5px] text-[#9a9a96]">/</span>
        </label>
      </div>

      <div class="tp-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <div v-if="showPresets" class="pt-4">
          <div class="mb-2 text-[12.5px] font-semibold">Presets</div>
          <div class="grid grid-cols-2 gap-1.5">
            <button
              v-for="p in presets"
              :key="p.name"
              class="rounded-[9px] bg-[#f7f7f6] px-3 py-2.5 text-left shadow-[inset_0_0_0_1px_#ececea] transition-colors hover:bg-[#f0f0ee]"
              @click="preset(p.t)"
            >
              <span class="block text-[12.5px] font-medium">{{ p.name }}</span>
              <span class="block text-[11.5px] text-[#8a8a8a]">{{ p.note }}</span>
            </button>
          </div>
        </div>

        <div v-if="showLayout" class="mt-5">
          <div class="mb-2 text-[12.5px] font-semibold">Layout</div>
          <div class="grid grid-cols-2 gap-1.5">
            <button v-for="l in layouts" :key="l.id" class="tp-thumb" :class="tweaks.layout === l.id && 'on'" @click="tweaks.layout = l.id">
              <span class="relative block h-[38px] w-full overflow-hidden rounded-[5px] bg-[#f1f1ef] shadow-[inset_0_0_0_1px_#e6e6e3]">
                <i v-if="l.id === 'side'" class="absolute bottom-[3px] left-[3px] top-[3px] w-[18px] rounded-[3px] bg-white shadow-[0_0_0_1px_#e3e3e0]" />
                <i v-else class="absolute left-[3px] right-[3px] top-[3px] h-[7px] rounded-[3px] bg-white shadow-[0_0_0_1px_#e3e3e0]" />
              </span>
              <span>{{ l.n }}</span>
            </button>
          </div>
        </div>

        <div v-if="showAccent" class="mt-5">
          <div class="mb-2 text-[12.5px] font-semibold">Accent</div>
          <div class="flex gap-2">
            <button
              v-for="v in options.accent"
              :key="v"
              :title="label(v)"
              class="size-7 rounded-full"
              :style="{ background: swatch[v], boxShadow: tweaks.accent === v ? `0 0 0 2px #fff, 0 0 0 4px ${swatch[v]}` : 'inset 0 0 0 1px rgb(0 0 0 / 0.1)' }"
              @click="set('accent', v)"
            />
          </div>
        </div>

        <div v-if="shownSecs.length" class="mt-6 mb-1 text-[12.5px] font-semibold">Fine-tune</div>
        <p v-if="q.trim() && !shownSecs.length && !showPresets && !showLayout && !showAccent" class="py-10 text-center text-[12.5px] text-[#8a8a8a]">Nothing matches “{{ q.trim() }}”</p>
        <div v-for="sec in shownSecs" :key="sec.title" class="tp-acc" :class="isOpen(sec.title) && 'is-open'">
          <button class="tp-acc-head" :aria-expanded="isOpen(sec.title)" @click="openSec = openSec === sec.title ? null : sec.title">
            <span class="text-[12.5px] font-medium">{{ sec.title }}</span>
            <span class="ml-auto truncate pl-3 text-[12px] text-[#8a8a8a]">{{ summary(sec.title) }}</span>
            <svg class="tp-chev size-3.5 shrink-0 text-[#8a8a8a]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div class="tp-acc-body">
            <div class="min-h-0 overflow-hidden">
              <div class="pb-3 pt-1">
                <div v-if="sec.title === 'Sidebar' && look" class="mb-3.5">
                  <div class="mb-1.5 text-[12px] text-[#5c5c5c]">Style</div>
                  <div class="grid grid-cols-4 gap-1.5">
                    <button v-for="v in options.sidebar" :key="v" class="tp-thumb" :class="tweaks.sidebar === v && 'on'" @click="set('sidebar', v)">
                      <SideThumb :kind="v" />
                      <span>{{ sideNotes[v] }}</span>
                    </button>
                  </div>
                </div>

                <template v-if="sec.title === 'Notifications'">
                  <div class="mb-3.5">
                    <div class="mb-1.5 text-[12px] text-[#5c5c5c]">Toast style</div>
                    <div class="grid grid-cols-5 gap-1.5">
                      <button v-for="t in toastStyles" :key="t.value" class="tp-thumb" :class="toastPrefs.style === t.value && 'on'" :title="t.hint" @click="toastPrefs.style = t.value">
                        <ToastThumb :kind="t.value" />
                        <span>{{ t.value === 'bar' ? 'Bar' : t.label }}</span>
                      </button>
                    </div>
                  </div>
                  <div class="mb-3.5">
                    <div class="mb-1.5 text-[12px] text-[#5c5c5c]">Position</div>
                    <div class="grid grid-cols-4 gap-1.5">
                      <button v-for="pl in toastPlaces" :key="pl.value" class="tp-thumb" :class="toastPrefs.place === pl.value && 'on'" @click="toastPrefs.place = pl.value">
                        <span class="relative block h-[34px] w-full rounded-[5px] bg-[#f1f1ef] shadow-[inset_0_0_0_1px_#e6e6e3]">
                          <i class="absolute inset-x-0 top-0 h-[5px] rounded-t-[5px] border-b border-[#e3e3e0] bg-white" />
                          <i class="absolute h-[5px] w-[14px] rounded-[1.5px] bg-[#2563ff]" :class="placeDot[pl.value]" />
                        </span>
                        <span>{{ pl.label.replace(' centre', '') }}</span>
                      </button>
                    </div>
                  </div>
                  <button class="tp-btn w-full" @click="previewToasts">Show a preview</button>
                  <div class="mt-4 mb-1.5 flex items-center justify-between text-[12px] text-[#5c5c5c]">
                    Console pop-ups
                    <Check v-model="promptSettings.enabled" class="tp-check">On</Check>
                  </div>
                </template>
                <div v-for="row in sec.rows" :key="row.key" class="mb-3.5">
                  <div class="mb-1.5 text-[12px] text-[#5c5c5c]">{{ row.label }}</div>

                  <div v-if="row.key === 'icons'" class="grid grid-cols-3 gap-1.5">
                    <button
                      v-for="v in options.icons"
                      :key="v"
                      class="tp-opt flex-col !items-start gap-1.5 !py-2"
                      :class="tweaks.icons === v && 'on'"
                      @click="set('icons', v)"
                    >
                      <span class="flex gap-1.5 text-[15px]">
                        <template v-for="ic in previewIcons" :key="ic"><Icon v-if="packs[v]?.[ic]" :icon="packs[v][ic]" class="ico" /><i v-else class="block size-[1em]" /></template>
                      </span>
                      <span>{{ label(v) }}</span>
                    </button>
                  </div>

                  <div v-else class="grid gap-1" :style="{ gridTemplateColumns: `repeat(${row.cols ?? 3}, minmax(0, 1fr))` }">
                    <button
                      v-for="v in options[row.key]"
                      :key="v"
                      class="tp-opt"
                      :class="(tweaks as Record<string, unknown>)[row.key] === v && 'on'"
                      @click="set(row.key, v)"
                    >
                      {{ label(v) }}
                    </button>
                  </div>
                </div>

                <template v-if="sec.title === 'Look' && look && tweaks.glass !== 'off'">
                  <label class="tp-range"><span>Blur</span><input v-model.number="tweaks.glassBlur" type="range" min="4" max="40" /><span class="num">{{ tweaks.glassBlur }}px</span></label>
                </template>
                <template v-if="sec.title === 'Sidebar' && look">
                  <Check v-model="tweaks.sidebarLabels" class="tp-check">Section labels</Check>
                  <Check v-model="tweaks.sidebarCounts" class="tp-check">Counts</Check>
                  <Check v-model="tweaks.sidebarPromo" class="tp-check">Tip card</Check>
                </template>
                <template v-if="sec.title === 'Icons' && look">
                  <label class="tp-range"><span>Stroke</span><input v-model.number="tweaks.iconStroke" type="range" min="1" max="2.5" step="0.25" /><span class="num">{{ tweaks.iconStroke }}</span></label>
                </template>
                <template v-if="sec.title === 'Console'">
                  <template v-if="look">
                    <label class="tp-range"><span>Text size</span><input v-model.number="tweaks.consoleSize" type="range" min="11" max="14" step="0.5" /><span class="num">{{ tweaks.consoleSize }}px</span></label>
                    <Check v-model="tweaks.timestamps" class="tp-check">Timestamps</Check>
                  </template>
                  <Check v-if="canChange('consoleBar')" v-model="tweaks.consoleBar" class="tp-check">Console bar at the bottom of each page</Check>
                </template>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer class="flex shrink-0 items-center gap-2 border-t border-[#ececea] bg-[#f7f7f6] px-4 py-3">
        <button class="tp-btn" @click="preset({})">Reset</button>
        <button class="tp-btn" @click="copy">{{ copied ? 'Copied' : 'Copy settings' }}</button>
        <button class="tp-btn ml-auto" :disabled="!past.length" title="Undo the last shuffle, preset or reset" @click="back">
          <svg class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>Back
        </button>
        <button v-if="look" class="tp-btn tp-primary" @click="shuffle">Shuffle <span class="font-mono text-[10.5px] opacity-60">R</span></button>
      </footer>
    </section>
  </Transition>
</template>

<style scoped>
.tp-search {
  display: flex;
  height: 32px;
  align-items: center;
  gap: 8px;
  padding-inline: 10px;
  border-radius: 8px;
  background: #f2f2f0;
  font-size: 12.5px;
}
.tp-search:focus-within {
  background: #fff;
  box-shadow:
    0 0 0 1px #2563ff,
    0 0 0 4px rgb(37 99 255 / 0.14);
}
.tp-acc {
  border-top: 1px solid #ececea;
}
.tp-acc-head {
  display: flex;
  width: 100%;
  height: 42px;
  align-items: center;
  gap: 6px;
  text-align: left;
}
.tp-chev {
  transition: transform 0.3s var(--ease-out-soft);
}
.is-open .tp-chev {
  transform: rotate(180deg);
}
.tp-acc-body {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.32s var(--ease-out-soft);
}
.is-open .tp-acc-body {
  grid-template-rows: 1fr;
}
.tp {
  font-family: "Geist Variable", system-ui, sans-serif;
}
.tp-scroll {
  scrollbar-width: thin;
  scrollbar-color: #dcdcd8 transparent;
}
.tp-icon {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 7px;
  color: #8a8a8a;
}
.tp-icon:hover {
  color: #171717;
  background: #f2f2f0;
}
.tp-opt {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  min-height: 30px;
  padding: 0 9px;
  border-radius: 7px;
  font-size: 12px;
  font-weight: 500;
  color: #5c5c5c;
  background: #f7f7f6;
  box-shadow: inset 0 0 0 1px #ececea;
  transition:
    background-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.tp-opt:hover {
  color: #171717;
  background: #f0f0ee;
}
.tp-opt.on {
  color: #171717;
  background: #fff;
  box-shadow:
    inset 0 0 0 1px #2563ff,
    0 0 0 3px #e6edff;
}
.tp-thumb {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 4px 4px 6px;
  border-radius: 9px;
  font-size: 11px;
  font-weight: 500;
  color: #5c5c5c;
  text-align: center;
  line-height: 13px;
  transition: box-shadow 0.15s, color 0.15s;
}
.tp-thumb:hover {
  color: #171717;
  box-shadow: inset 0 0 0 1px #e3e3e0;
}
.tp-thumb.on {
  color: #171717;
  box-shadow:
    inset 0 0 0 1px #2563ff,
    0 0 0 3px #e6edff;
}
.tp-range {
  display: grid;
  grid-template-columns: 70px 1fr 44px;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  font-size: 12px;
  color: #5c5c5c;
}
.tp-range input {
  accent-color: #2563ff;
}
.tp-range span:last-child {
  text-align: right;
  color: #171717;
}
.tp-check {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12.5px;
  color: #171717;
}
.tp-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 11px;
  border-radius: 7px;
  font-size: 12.5px;
  font-weight: 500;
  background: #fff;
  box-shadow:
    0 0 0 1px #d6d6d2,
    0 1px 2px rgb(23 23 23 / 0.05);
}
.tp-btn:hover:not(:disabled) {
  background: #fafaf9;
}
.tp-btn:disabled {
  opacity: 0.4;
}
.tp-primary {
  color: #fff;
  background: #171717;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.2);
}
.tp-primary:hover:not(:disabled) {
  background: #262626;
}
.drawer-enter-active,
.drawer-leave-active {
  transition:
    opacity 0.2s,
    transform 0.32s cubic-bezier(0.23, 1, 0.32, 1);
}
.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
  transform: translateX(24px);
}
</style>
