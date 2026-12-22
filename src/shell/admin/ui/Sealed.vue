<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import { SET } from '../../../lib/api/admin'

const props = withDefaults(defineProps<{ placeholder?: string; hint?: string; mono?: boolean }>(), { placeholder: 'Paste it here', mono: true })
const model = defineModel<string>({ required: true })
const sealed = defineModel<boolean>('sealed', { required: true })
const emit = defineEmits<{ save: [] }>()
const draft = ref(!sealed.value && model.value !== SET ? model.value : '')
const before = ref(draft.value ? '' : model.value)
const show = ref(false)
const input = ref<HTMLInputElement>()

watch(draft, (v) => {
  if (!sealed.value) model.value = v.trim() || before.value
})
watch(model, (v) => {
  if (v === draft.value.trim()) return
  before.value = v
  draft.value = ''
})

function cancel() {
  draft.value = ''
  model.value = before.value
  sealed.value = true
}

function replace() {
  before.value = model.value
  sealed.value = false
  draft.value = ''
  nextTick(() => input.value?.focus())
}

function save() {
  if (!draft.value.trim()) return
  model.value = draft.value.trim()
  sealed.value = true
  show.value = false
  emit('save')
}

const tail = () => (model.value === SET ? '' : model.value.slice(-4))
void props
</script>

<template>
  <div v-if="sealed && model" class="field flex items-center gap-2.5 pr-1">
    <Ico name="lock" class="text-[13px] text-ink-3" />
    <span v-if="model === SET" class="min-w-0 flex-1 truncate text-[12.5px] text-ink-2">Set. Nobody can read it back.</span>
    <span v-else class="min-w-0 flex-1 truncate font-mono text-[12px] tracking-[0.08em] text-ink-2">••••••••••••{{ tail() }}</span>
    <span v-if="model !== SET" class="text-[11.5px] text-ink-3 max-sm:hidden">Sealed</span>
    <button type="button" class="btn h-6 px-2 text-[12px] text-ink-2 hover:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)] hover:text-ink" @click="replace">Replace</button>
  </div>
  <div v-else class="field field-wrap pr-1" :class="mono && 'font-mono'">
    <input ref="input" v-model="draft" :type="show ? 'text' : 'password'" :placeholder="placeholder" autocomplete="off" spellcheck="false" class="text-[12px]" @keydown.enter.prevent="save" />
    <button type="button" class="icon-btn size-6" :title="show ? 'Hide' : 'Show'" @click="show = !show"><Ico :name="show ? 'eyeoff' : 'eye'" class="text-[14px]" /></button>
    <button v-if="before" type="button" class="btn h-6 px-2 text-[12px] text-ink-3 hover:text-ink" @click="cancel">Cancel</button>
    <button type="button" class="btn btn-quiet h-6 px-2 text-[12px]" :disabled="!draft.trim()" @click="save">Seal</button>
  </div>
</template>
