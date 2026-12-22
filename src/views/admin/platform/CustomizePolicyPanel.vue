<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Check from '../../../shell/ui/Check.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import ThemeSwatch from '../../../components/plugins/ThemeSwatch.vue'
import DidNotLoad from '../../../shell/admin/ui/DidNotLoad.vue'
import { adminApi } from '../../../lib/api/admin'
import { message } from '../../../lib/api/client'
import type { CustomizeGroup, CustomizePolicy } from '../../../lib/api/contract'
import { applyCustomize, live, openPolicy, previewCustomize } from '../../../lib/customize'
import { demo } from '../../../lib/api/demo'
import { go } from '../../../lib/app/route'
import { themeState } from '../../../lib/plugins/theme'
import { toast } from '../../../lib/toast'
import { accents, options } from '../../../lib/tweaks'

const copy = (p: CustomizePolicy): CustomizePolicy => JSON.parse(JSON.stringify(p))
const ready = ref(false)
const base = ref<CustomizePolicy>(copy(live.policy))
const d = ref<CustomizePolicy>(copy(live.policy))
const busy = ref(false)
const error = ref('')
const loadError = ref('')
const resetting = ref(false)
const resetBusy = ref(false)

async function load() {
  loadError.value = ''
  try {
    const p = await adminApi.customize()
    base.value = copy({ ...openPolicy(), ...p })
    d.value = copy(base.value)
  } catch (e) {
    loadError.value = message(e)
  }
  ready.value = true
}
onMounted(load)

const dirty = computed(() => JSON.stringify(d.value) !== JSON.stringify(base.value))
watch(d, () => previewCustomize(dirty.value ? d.value : null), { deep: true })
onBeforeUnmount(() => previewCustomize(null))

const rows: { id: CustomizeGroup; n: string; hint: string }[] = [
  { id: 'mode', n: 'Theme', hint: 'Light, dark or match the device.' },
  { id: 'layout', n: 'Layout', hint: 'Sidebar or top bar.' },
  { id: 'accent', n: 'Accent colour', hint: 'Buttons, links and highlights.' },
  { id: 'fonts', n: 'Fonts', hint: 'The text font and the mono font for code and IDs.' },
  { id: 'shape', n: 'Density and corners', hint: 'How tall rows are and how round corners are.' },
  { id: 'consoleBar', n: 'Console bar', hint: 'The bar at the bottom of each server page.' },
  { id: 'themes', n: 'Theme packages', hint: 'Installed themes people can pick in Appearance.' },
  { id: 'look', n: 'Everything else', hint: 'Sidebar style, icons, motion, charts and console colours.' },
]

const cap = (v: string) => v.charAt(0).toUpperCase() + v.slice(1)
const fontNames: Record<string, string> = { geist: 'Geist', inter: 'Inter', manrope: 'Manrope', jakarta: 'Plus Jakarta Sans', dyslexic: 'Dyslexia friendly' }
const monoNames: Record<string, string> = { geist: 'Geist Mono', jetbrains: 'JetBrains Mono', plex: 'IBM Plex Mono' }
const fonts = options.font.map((v) => ({ value: v, label: fontNames[v] ?? cap(v) }))
const monos = options.mono.map((v) => ({ value: v, label: monoNames[v] ?? cap(v) }))
const corners = options.radius.map((v) => ({ value: v, label: cap(v) }))

const installed = computed(() => themeState.all)
const fallback = computed(() => themeState.fallback)
const pickable = computed(() => installed.value.filter((t) => t.id !== fallback.value?.id))
const allThemes = computed({
  get: () => !d.value.themes.length,
  set: (v: boolean) => (d.value.themes = v ? [] : pickable.value.map((t) => t.id)),
})
function allow(id: string, on: boolean) {
  const now = d.value.themes.length ? d.value.themes : pickable.value.map((t) => t.id)
  const next = on ? [...new Set([...now, id])] : now.filter((x) => x !== id)
  d.value.themes = next.length === pickable.value.length ? [] : next
}
const allowed = (id: string) => !d.value.themes.length || d.value.themes.includes(id)

const free = (g: CustomizeGroup) => d.value.enabled && d.value.groups[g]
const lockedCount = computed(() => (d.value.enabled ? rows.filter((r) => !d.value.groups[r.id]).length : rows.length))
const summary = computed(() => {
  if (!d.value.enabled) return 'Customize is hidden. Everyone gets the values below.'
  if (!lockedCount.value) return 'People can change everything. The values below are where they start.'
  return `${lockedCount.value} of ${rows.length} locked. Changes show on this panel as a preview until you save.`
})

async function save() {
  if (!dirty.value || busy.value) return
  error.value = ''
  busy.value = true
  try {
    const p = await adminApi.saveCustomize({ enabled: d.value.enabled, groups: d.value.groups, values: d.value.values, themes: d.value.themes })
    base.value = copy({ ...openPolicy(), ...p })
    d.value = copy(base.value)
    previewCustomize(null)
    applyCustomize(p)
    toast({ title: 'Personalization saved' })
  } catch (e) {
    error.value = message(e)
  } finally {
    busy.value = false
  }
}

function discard() {
  d.value = copy(base.value)
}

async function reset() {
  if (resetBusy.value) return
  resetBusy.value = true
  try {
    const r = await adminApi.resetCustomize()
    const { cleared, ...p } = r
    base.value = copy({ ...openPolicy(), ...p, enabled: base.value.enabled, groups: base.value.groups, values: base.value.values, themes: base.value.themes })
    d.value = copy({ ...d.value, version: p.version })
    applyCustomize(p)
    resetting.value = false
    toast({ title: 'Choices reset', body: cleared === 1 ? 'One person’s saved look was cleared.' : `${cleared} people’s saved looks were cleared.` })
  } catch (e) {
    toast({ title: 'Could not reset', body: message(e), tone: 'bad' })
  } finally {
    resetBusy.value = false
  }
}
</script>

<template>
  <DidNotLoad v-if="loadError && !demo.on" title="Can't load the personalization settings" :body="loadError" @again="load" />
  <div v-else-if="ready" class="grid gap-4">
    <p v-if="demo.on" class="text-[13px] text-ink-2">In the demo, changes here only preview in this browser. Saving is off.</p>
    <Panel flush>
      <template #head><h2 class="h2">Let people customize the panel</h2></template>
      <template #actions><Toggle v-model="d.enabled" aria-label="Let people customize the panel" /></template>
      <div class="divide-y divide-line">
        <Row v-for="r in rows" :key="r.id" :label="r.n" :hint="r.hint">
          <div class="grid gap-3">
            <label class="flex w-max items-center gap-3 text-[13px]" :class="d.enabled ? 'cursor-pointer' : 'opacity-45'">
              <Toggle v-model="d.groups[r.id]" :disabled="!d.enabled" :aria-label="`People can change ${r.n.toLowerCase()}`" />
              {{ free(r.id) ? 'People can change it' : 'Locked for everyone' }}
            </label>

            <Field v-if="r.id === 'mode'" :label="free(r.id) ? 'Starts as' : 'Everyone gets'">
              <Seg v-model="d.values.theme" size="md" :options="[{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }, { id: 'system', label: 'Match device' }]" />
            </Field>

            <Field v-else-if="r.id === 'layout'" :label="free(r.id) ? 'Starts as' : 'Everyone gets'">
              <Seg v-model="d.values.layout" size="md" :options="[{ id: 'side', label: 'Sidebar' }, { id: 'top', label: 'Top bar' }]" />
            </Field>

            <Field v-else-if="r.id === 'accent'" :label="free(r.id) ? 'Starts as' : 'Everyone gets'">
              <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Accent colour">
                <button
                  v-for="a in options.accent"
                  :key="a"
                  role="radio"
                  :aria-checked="d.values.accent === a"
                  :title="cap(a)"
                  class="swatch size-7 rounded-full"
                  :class="d.values.accent === a && 'on'"
                  :style="{ '--sw': accents[a][0] }"
                  @click="d.values.accent = a"
                />
              </div>
            </Field>

            <div v-else-if="r.id === 'fonts'" class="grid gap-3 sm:grid-cols-2">
              <Field :label="free(r.id) ? 'Text starts as' : 'Text font'"><Select v-model="d.values.font" :options="fonts" /></Field>
              <Field :label="free(r.id) ? 'Mono starts as' : 'Mono font'"><Select v-model="d.values.mono" :options="monos" /></Field>
            </div>

            <div v-else-if="r.id === 'shape'" class="grid gap-3 sm:grid-cols-[max-content_minmax(0,1fr)]">
              <Field :label="free(r.id) ? 'Density starts as' : 'Density'"><Seg v-model="d.values.density" size="md" :options="[{ id: 'compact', label: 'Compact' }, { id: 'cozy', label: 'Cozy' }, { id: 'roomy', label: 'Roomy' }]" /></Field>
              <Field :label="free(r.id) ? 'Corners start as' : 'Corners'"><Select v-model="d.values.radius" :options="corners" /></Field>
            </div>

            <Field v-else-if="r.id === 'consoleBar'" :label="free(r.id) ? 'Starts as' : 'Everyone gets'">
              <Seg :model-value="d.values.consoleBar ? 'on' : 'off'" size="md" :options="[{ id: 'on', label: 'Shown' }, { id: 'off', label: 'Hidden' }]" @update:model-value="(v: string) => (d.values.consoleBar = v === 'on')" />
            </Field>

            <template v-else-if="r.id === 'themes'">
              <p v-if="!free(r.id)" class="text-[12.5px] leading-[18px] text-ink-2">
                Everyone gets the default theme{{ fallback ? `, ${fallback.name}` : '' }}. Pick it in <button class="font-medium text-accent hover:text-accent-deep" @click="go('admin/themes')">Themes</button>.
              </p>
              <p v-else-if="!pickable.length" class="text-[12.5px] leading-[18px] text-ink-2">No other themes are installed. Add some in <button class="font-medium text-accent hover:text-accent-deep" @click="go('admin/themes')">Themes</button>.</p>
              <div v-else class="grid gap-2.5">
                <Check v-model="allThemes">Every installed theme</Check>
                <ul class="grid gap-2 pl-0.5">
                  <li v-for="t in pickable" :key="t.id" class="flex items-center gap-2.5">
                    <Check :model-value="allowed(t.id)" @update:model-value="(v: boolean) => allow(t.id, v)"><span class="flex items-center gap-2"><ThemeSwatch :theme="t" />{{ t.name }}</span></Check>
                  </li>
                </ul>
              </div>
            </template>

            <p v-else-if="r.id === 'look'" class="text-[12.5px] leading-[18px] text-ink-2">
              {{ free(r.id) ? 'People pick these in Customize.' : 'Everyone gets the panel default, or what the default theme sets.' }}
            </p>
          </div>
        </Row>
      </div>
      <template #foot>
        <span class="min-w-0 flex-1 pl-2 text-[12px] leading-[17px]" :class="error ? 'text-bad' : 'text-ink-2'">{{ error || summary }}</span>
        <button v-if="dirty" class="btn btn-quiet h-8" @click="discard">Discard</button>
        <button class="btn btn-primary h-8" :disabled="!dirty || busy || demo.on" @click="save"><Spin v-if="busy" />Save</button>
      </template>
    </Panel>

    <Panel flush>
      <Row label="Reset everyone’s choices" hint="Clears what each person picked in Customize and Appearance. They get the values above the next time they open the panel.">
        <div class="flex sm:justify-end">
          <button class="btn btn-quiet h-9" :disabled="demo.on" @click="resetting = true">Reset choices</button>
        </div>
      </Row>
    </Panel>

    <Dialog v-if="resetting" title="Reset everyone’s choices?" body="Every person’s Customize and Appearance picks go back to the panel defaults, yours too. This can’t be undone." @close="resetting = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="resetting = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="resetBusy" @click="reset"><Spin v-if="resetBusy" />Reset for everyone</button>
      </template>
    </Dialog>
  </div>
</template>

<style scoped>
.swatch {
  background: var(--sw);
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.1);
  transition: box-shadow 0.15s, transform 0.15s cubic-bezier(0.23, 1, 0.32, 1);
}
.swatch:active {
  transform: scale(0.94);
}
.swatch.on {
  box-shadow:
    0 0 0 2px var(--color-ground),
    0 0 0 4px var(--sw);
}
.swatch:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 4px;
}
</style>
