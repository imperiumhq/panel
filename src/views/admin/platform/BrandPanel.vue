<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Panel from '../../../components/ui/Panel.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import DidNotLoad from '../../../shell/admin/ui/DidNotLoad.vue'
import EnterpriseNote from '../../../shell/admin/ui/EnterpriseNote.vue'
import LoginStylePanel from './LoginStylePanel.vue'
import { toast } from '../../../lib/toast'
import { applyBrand } from '../../../lib/brand'
import { ApiError, message } from '../../../lib/api/client'
import { adminApi } from '../../../lib/api/admin'

const ready = ref(false)
const licensed = ref(false)
const base = reactive({ accent: '', hide: false })
const d = reactive({ accent: '', hide: false })
const error = ref('')
const busy = ref(false)
const loadError = ref('')

async function load() {
  loadError.value = ''
  try {
    const b = await adminApi.branding()
    Object.assign(base, { accent: b.accent, hide: b.hideAttribution })
    Object.assign(d, base)
    licensed.value = b.hideAttributionLicensed
  } catch (e) {
    loadError.value = message(e)
  }
  ready.value = true
}
onMounted(load)

const valid = computed(() => !d.accent || /^#[0-9a-f]{6}$/i.test(d.accent.trim()))
const dirty = computed(() => d.accent.trim().toLowerCase() !== base.accent || d.hide !== base.hide)

async function save() {
  error.value = ''
  if (!valid.value) return (error.value = 'Use a colour like #2563ff.')
  if (busy.value) return
  busy.value = true
  try {
    const b = await adminApi.saveBranding({ accent: d.accent.trim(), ...(d.hide !== base.hide ? { hideAttribution: d.hide } : {}) })
    Object.assign(base, { accent: b.accent, hide: b.hideAttribution })
    Object.assign(d, base)
    applyBrand({ name: b.name || 'Imperium', logoUrl: b.logoUrl || null, accent: b.accent || null, hideAttribution: b.hideAttribution && b.hideAttributionLicensed, login: b.login })
    toast({ title: 'Branding saved' })
  } catch (e) {
    error.value = e instanceof ApiError && e.status === 402 ? 'Hiding the label needs an Enterprise license.' : message(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <DidNotLoad v-if="loadError" title="Can't load the branding" :body="loadError" @again="load" />
  <Panel v-else-if="ready" flush>
    <template #head><h2 class="h2">Branding</h2></template>
    <div class="divide-y divide-line">
      <Row label="Accent colour" hint="Buttons, links and highlights. Leave empty for Imperium blue.">
        <Field :error="error && !valid ? error : ''">
          <label class="field field-wrap h-9 w-44">
            <span class="size-4 shrink-0 rounded-[4px] shadow-[inset_0_0_0_1px_var(--color-line)]" :style="{ background: valid && d.accent ? d.accent : 'var(--color-accent)' }" />
            <input v-model="d.accent" class="font-mono text-[12.5px]" placeholder="#2563ff" spellcheck="false" />
          </label>
        </Field>
      </Row>
      <Row label="Powered by Imperium" hint="A small link in the sign-in footer and under the account menu.">
        <div class="grid gap-2">
          <label class="flex items-center gap-3 text-[13px]" :class="licensed ? 'cursor-pointer' : 'opacity-60'"><Toggle :model-value="!d.hide" :disabled="!licensed" @update:model-value="(v: boolean) => (d.hide = !v)" />{{ d.hide ? 'Hidden' : 'Shown' }}</label>
        </div>
      </Row>
    </div>
    <EnterpriseNote v-if="!licensed" class="border-t border-line" title="Hiding the label is part of Imperium Enterprise." body="Your name, logo and colour are free on every panel." />
    <template #foot>
      <span class="pl-2 text-[12px]" :class="error && valid ? 'text-bad' : 'text-ink-2'">{{ error && valid ? error : 'Name and logo are set above.' }}</span>
      <button class="btn btn-primary ml-auto h-8" :disabled="!dirty || busy" @click="save"><Spin v-if="busy" />Save branding</button>
    </template>
  </Panel>
  <LoginStylePanel v-if="ready && !loadError" />
</template>
