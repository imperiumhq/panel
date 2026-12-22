<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../../../components/Ico.vue'
import { lostVariables } from '../../../lib/admin/lost-variables'
import type { TemplateChange, TemplatePart } from '../../../lib/api/contract'

const props = defineProps<{ changes: TemplateChange[]; servers: number; keep?: TemplatePart[]; mine?: TemplatePart[] | null }>()
const kept = computed(() => !!props.keep?.includes('variables'))
const lost = computed(() => (props.servers && !(kept.value && !props.mine) ? lostVariables(props.changes) : []))
</script>

<template>
  <p v-if="lost.length" class="flex items-start gap-2 text-[13px] leading-[19px]"><Ico name="warning" class="mt-[2px] shrink-0 text-[14px] text-warn" /><span class="min-w-0 break-words">{{ lost.join(', ') }} {{ lost.length === 1 ? 'is' : 'are' }} not in that version. {{ kept ? 'Unless you changed them yourself, what servers have set there is deleted' : 'What servers have set there is deleted' }}, and going back later does not bring it back.</span></p>
</template>
