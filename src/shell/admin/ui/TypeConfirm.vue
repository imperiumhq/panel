<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico, { type IconRole } from '../../../components/Ico.vue'
import Dialog from '../../ui/Dialog.vue'

const props = withDefaults(defineProps<{ title: string; body?: string; word: string; action: string; danger?: boolean; hold?: boolean; icon?: IconRole }>(), { danger: true, icon: 'trash' })
const emit = defineEmits<{ close: []; confirm: [] }>()
const typed = ref('')
const ok = computed(() => !props.hold && typed.value.trim() === props.word)
</script>

<template>
  <Dialog :title="title" :body="body" :width="440" @close="emit('close')">
    <slot />
    <label class="mt-1 grid gap-1.5">
      <span class="text-[12.5px] text-ink-2">Type <span class="select-all font-mono text-[12px] font-medium text-ink">{{ word }}</span> to confirm</span>
      <input v-model="typed" class="field h-9 font-mono" spellcheck="false" autocomplete="off" @keydown.enter="ok && emit('confirm')" />
    </label>
    <template #foot>
      <button class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <button class="btn ml-auto h-8" :class="danger ? 'bg-bad text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_0_0_1px_color-mix(in_srgb,var(--color-bad)_80%,#000)] hover:bg-[color-mix(in_srgb,var(--color-bad)_90%,#000)]' : 'btn-primary'" :disabled="!ok" @click="emit('confirm')">
        <Ico v-if="danger" :name="icon" class="text-[14px]" />{{ action }}
      </button>
    </template>
  </Dialog>
</template>
