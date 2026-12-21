<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Ico from '../Ico.vue'
import Select from '../ui/Select.vue'
import Toggle from '../ui/Toggle.vue'
import Dialog from '../../shell/ui/Dialog.vue'
import Field from '../../shell/ui/Field.vue'
import Spin from '../../shell/ui/Spin.vue'
import { pluginsApi } from '../../lib/plugins/http'
import { act, type AdminPlugin } from '../../lib/plugins/admin'
import { settingHost } from '../../lib/plugins/manifest'
import type { SettingField } from '../../lib/plugins/sdk/protocol'

const props = defineProps<{ plugin: AdminPlugin }>()
const emit = defineEmits<{ close: [] }>()

type Value = string | number | boolean | null
const fields = computed<SettingField[]>(() => props.plugin.settingsSchema ?? [])
const sealed = (k: string) => {
  const v = props.plugin.settings[k]
  return !!v && typeof v === 'object' && (v as { set?: boolean }).set === true
}
const start = (f: SettingField): Value => {
  const v = props.plugin.settings[f.key] as Value | object | undefined
  if (f.type === 'secret') return ''
  if (v === undefined || v === null || typeof v === 'object') return (f.type === 'host' ? undefined : f.default) ?? (f.type === 'toggle' ? false : f.type === 'number' ? 0 : '')
  return v as Value
}
const d = reactive<Record<string, Value>>(Object.fromEntries(fields.value.map((f) => [f.key, start(f)])))
const replacing = reactive<Record<string, boolean>>({})
const clear = reactive<Record<string, boolean>>({})
const busy = ref(false)
const hexRe = /^#[0-9a-f]{6}$/i

const errors = computed(() => {
  const out: Record<string, string> = {}
  for (const f of fields.value) {
    const v = d[f.key]
    if (f.type === 'number' && (typeof v !== 'number' || Number.isNaN(v) || (f.min !== undefined && v < f.min) || (f.max !== undefined && v > f.max))) out[f.key] = f.min !== undefined && f.max !== undefined ? `Between ${f.min} and ${f.max}.` : 'Enter a number.'
    if (f.type === 'host' && typeof v === 'string' && v.trim() && !settingHost(v)) out[f.key] = 'Use a host like maps.example.com or an https address on it.'
    if (f.type === 'color' && typeof v === 'string' && v && !hexRe.test(v)) out[f.key] = 'Use a colour like #2563ff.'
  }
  return out
})

const uses = (list: readonly string[]) => (list.includes('network') && list.includes('images') ? 'reach and show pictures from' : list.includes('images') ? 'show pictures from' : 'reach')

async function save() {
  if (busy.value || Object.keys(errors.value).length) return
  busy.value = true
  const values: Record<string, Value | { set: true }> = {}
  for (const f of fields.value) {
    if (f.type === 'host') values[f.key] = String(d[f.key] ?? '').trim() || null
    else if (f.type !== 'secret') values[f.key] = d[f.key] ?? null
    else if (clear[f.key]) values[f.key] = null
    else if ((replacing[f.key] || !sealed(f.key)) && typeof d[f.key] === 'string' && d[f.key]) values[f.key] = d[f.key]
    else if (sealed(f.key)) values[f.key] = { set: true }
  }
  const ok = await act(() => pluginsApi.settings(props.plugin.id, values), `Saved ${props.plugin.name} settings`, 'Could not save the settings')
  busy.value = false
  if (ok) emit('close')
}
</script>

<template>
  <Dialog :title="`${plugin.name} settings`" body="Secrets are sealed like panel secrets and only reach the plugin's server side." :width="480" @close="emit('close')">
    <form class="grid gap-4" @submit.prevent="save">
      <p v-if="!fields.length" class="text-[13px] text-ink-2">This plugin has nothing to set.</p>
      <template v-for="f in fields" :key="f.key">
        <div v-if="f.type === 'toggle'" class="flex items-start gap-3">
          <div class="min-w-0 flex-1">
            <div class="text-[13px] font-medium">{{ f.label }}</div>
            <div v-if="f.description" class="text-[12.5px] leading-[18px] text-ink-2">{{ f.description }}</div>
          </div>
          <Toggle :model-value="!!d[f.key]" @update:model-value="d[f.key] = $event" />
        </div>
        <Field v-else :label="f.label" :hint="f.description" :error="errors[f.key]">
          <input v-if="f.type === 'text'" v-model="d[f.key] as string" class="field h-9 w-full" />
          <div v-else-if="f.type === 'host'" class="grid gap-1.5">
            <input v-model="d[f.key] as string" class="field h-9 w-full font-mono text-[12.5px]" placeholder="https://maps.example.com" autocomplete="off" spellcheck="false" />
            <p v-if="settingHost(d[f.key])" class="text-[12.5px] leading-[18px] text-ink-2">{{ plugin.name }} will be able to {{ uses(f.for) }} <span class="font-mono text-[12px] text-ink">{{ settingHost(d[f.key]) }}</span>.</p>
          </div>
          <input v-else-if="f.type === 'number'" v-model.number="d[f.key] as number" type="number" :min="f.min" :max="f.max" class="field num h-9 w-full" />
          <Select v-else-if="f.type === 'select'" :model-value="String(d[f.key] ?? '')" :options="f.options.map((o) => ({ value: o.value, label: o.label }))" @update:model-value="d[f.key] = $event ?? ''" />
          <div v-else-if="f.type === 'color'" class="flex items-center gap-2">
            <span class="size-9 shrink-0 rounded-[var(--r-ctl)] shadow-[inset_0_0_0_1px_var(--color-line)]" :style="{ background: hexRe.test(String(d[f.key])) ? String(d[f.key]) : 'transparent' }" />
            <input v-model="d[f.key] as string" class="field h-9 w-full font-mono text-[12.5px]" placeholder="#2563ff" spellcheck="false" />
          </div>
          <template v-else-if="f.type === 'secret'">
            <div v-if="sealed(f.key) && !replacing[f.key]" class="flex h-9 items-center gap-2 rounded-[var(--r-ctl)] bg-surface px-3 text-[12.5px] shadow-[inset_0_0_0_1px_var(--color-line)]">
              <Ico name="lock" class="text-[14px] text-ink-3" />
              <span class="flex-1" :class="clear[f.key] ? 'text-ink-2 line-through' : ''">Saved and sealed</span>
              <button type="button" class="text-[12.5px] font-medium text-accent hover:text-accent-deep" @click="replacing[f.key] = true">Replace</button>
              <button type="button" class="text-[12.5px] font-medium text-ink-2 hover:text-ink" @click="clear[f.key] = !clear[f.key]">{{ clear[f.key] ? 'Keep' : 'Clear' }}</button>
            </div>
            <input v-else v-model="d[f.key] as string" type="password" autocomplete="new-password" class="field h-9 w-full font-mono text-[12.5px]" placeholder="Paste it here" />
          </template>
        </Field>
      </template>
      <button class="hidden" />
    </form>
    <template #foot>
      <button class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <button class="btn btn-primary ml-auto h-8" :disabled="busy || !fields.length || Object.keys(errors).length > 0" @click="save"><Spin v-if="busy" />Save</button>
    </template>
  </Dialog>
</template>
