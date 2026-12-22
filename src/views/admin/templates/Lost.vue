<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../../../components/Ico.vue'
import type { LostValue, TemplatePart } from '../../../lib/api/contract'

const props = defineProps<{ values: LostValue[]; keep?: TemplatePart[]; mine?: TemplatePart[] | null }>()
const kept = computed(() => !!props.keep?.includes('variables'))
const lost = computed(() => (kept.value && !props.mine ? [] : props.values.filter((v) => v.servers > 0)))
</script>

<template>
  <p v-if="lost.length" class="flex items-start gap-2 text-[13px] leading-[19px]"><Ico name="warning" class="mt-[2px] shrink-0 text-[14px] text-warn" /><span class="min-w-0 break-words">{{ lost.map((v) => v.name || v.env).join(', ') }} {{ lost.length === 1 ? 'is' : 'are' }} not in that version. {{ kept ? 'Unless you changed them yourself, what servers have set there is deleted' : 'What servers have set there is deleted' }}, and going back later does not bring it back.</span></p>
</template>
