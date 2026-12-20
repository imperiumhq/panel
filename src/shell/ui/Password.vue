<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../../components/Ico.vue'
withDefaults(defineProps<{ placeholder?: string; autocomplete?: string; tall?: boolean }>(), { placeholder: 'Your password', autocomplete: 'current-password', tall: true })
const model = defineModel<string>({ required: true })
const show = ref(false)
</script>

<template>
  <label class="field field-wrap pr-1" :class="tall ? 'h-10' : ''">
    <input v-model="model" :type="show ? 'text' : 'password'" :placeholder="placeholder" :autocomplete="autocomplete" class="h-full text-[13.5px]" :class="show && 'font-mono text-[13px]'" />
    <button type="button" class="icon-btn size-8" :title="show ? 'Hide password' : 'Show password'" @click="show = !show">
      <Ico :name="show ? 'eyeoff' : 'eye'" class="text-[15px]" />
    </button>
  </label>
</template>
