<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import Dialog from '../../shell/ui/Dialog.vue'
import Field from '../../shell/ui/Field.vue'
import { confirms, promptError } from '../../lib/plugins/host'

const top = computed(() => confirms[0])
const prompt = computed(() => (top.value?.kind === 'prompt' ? top.value : null))
const value = ref('')
const touched = ref(false)
const input = ref<HTMLInputElement | HTMLTextAreaElement>()
const error = computed(() => (prompt.value && touched.value ? promptError(prompt.value.o, value.value) : null))

watch(
  () => top.value?.id,
  async () => {
    value.value = prompt.value?.o.value ?? ''
    touched.value = false
    await nextTick()
    input.value?.focus()
  },
  { immediate: true },
)

function submit() {
  const p = prompt.value
  if (!p) return
  touched.value = true
  if (promptError(p.o, value.value)) return
  p.done(value.value)
}

function opened() {
  const t = top.value
  if (t?.kind === 'link') setTimeout(() => t.done(true))
}

function cancel() {
  const t = top.value
  if (!t) return
  if (t.kind === 'prompt') t.done(null)
  else t.done(false)
}
</script>

<template>
  <Dialog v-if="top" :key="top.id" :title="top.o.title" :body="top.o.body" :width="420" @close="cancel">
    <form v-if="prompt" class="grid gap-3" @submit.prevent="submit">
      <Field :label="prompt.o.label" :hint="prompt.o.patternHint" :error="error ?? undefined">
        <textarea
          v-if="prompt.o.multiline"
          ref="input"
          v-model="value"
          :placeholder="prompt.o.placeholder"
          :maxlength="prompt.o.maxLength"
          rows="4"
          class="field w-full resize-y py-2 text-[13px]"
          @blur="touched = true"
        />
        <input
          v-else
          ref="input"
          v-model="value"
          :type="prompt.o.secret ? 'password' : 'text'"
          :autocomplete="prompt.o.secret ? 'new-password' : 'off'"
          :placeholder="prompt.o.placeholder"
          :maxlength="prompt.o.maxLength"
          spellcheck="false"
          class="field h-9 w-full"
          :class="prompt.o.secret && 'font-mono text-[12.5px]'"
          @blur="touched = true"
        />
      </Field>
    </form>
    <p v-if="top.kind === 'link'" class="max-h-40 overflow-y-auto break-all rounded-[var(--r-inner)] bg-surface px-3 py-2.5 font-mono text-[12px] leading-[18px] text-ink-2 shadow-[inset_0_0_0_1px_var(--color-line)]">{{ top.o.url }}</p>
    <p class="text-[12.5px] text-ink-2" :class="(prompt || top.kind === 'link') && 'mt-3'">Asked by {{ top.plugin }}</p>
    <template #foot>
      <button class="btn btn-quiet h-8" @click="cancel">Cancel</button>
      <button v-if="prompt" class="btn btn-primary ml-auto h-8" @click="submit">{{ prompt.o.confirm || 'Save' }}</button>
      <a v-else-if="top.kind === 'link'" :href="top.o.url" target="_blank" rel="noopener noreferrer" class="btn btn-primary ml-auto h-8" @click="opened">Open in a new tab</a>
      <button
        v-else
        class="btn ml-auto h-8"
        :class="top.kind === 'confirm' && top.o.danger ? 'bg-bad text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_0_0_1px_color-mix(in_srgb,var(--color-bad)_80%,#000)] hover:bg-[color-mix(in_srgb,var(--color-bad)_90%,#000)]' : 'btn-primary'"
        @click="top.kind === 'confirm' && top.done(true)"
      >
        {{ top.o.confirm || 'Confirm' }}
      </button>
    </template>
  </Dialog>
</template>
