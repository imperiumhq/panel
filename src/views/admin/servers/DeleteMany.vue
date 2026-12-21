<script setup lang="ts">
import { computed, ref } from 'vue'
import Losses from '../../../components/cross/Losses.vue'
import TypeConfirm from '../../../shell/admin/ui/TypeConfirm.vue'
import { serversApi } from '../../../lib/api/admin-servers'
import type { AdminServer } from '../../../lib/admin/data'
import { topOnes, wordFor, type Loss } from '../../../lib/losses'

const props = defineProps<{ list: AdminServer[] }>()
const emit = defineEmits<{ close: []; confirm: [ids: string[], locked: boolean] }>()

const agreed = ref(false)
const losses = ref<Loss[] | null>(null)
const top = computed(() => topOnes(losses.value ?? []))
const word = computed(() => (losses.value?.length ? wordFor(losses.value) : ''))
const title = computed(() => (props.list.length === 1 ? `Delete ${props.list[0]!.name}?` : `Delete ${props.list.length} servers?`))
const gone = computed(() => (losses.value ? props.list.length - losses.value.length : 0))

function confirm() {
  if (top.value.length && agreed.value) emit('confirm', top.value.map((l) => l.server.id), agreed.value)
}
</script>

<template>
  <TypeConfirm :title="title" body="Their owners lose them, and this can not be undone. If one can not be deleted, the others still are." :word="word || '...'" :action="top.length === 1 ? 'Delete server' : `Delete ${top.length || list.length} servers`" :hold="!top.length || !agreed" @close="emit('close')" @confirm="confirm">
    <p class="mb-3 text-[13px] leading-[20px]">{{ list.map((s) => s.name).join(', ') }}</p>
    <Losses v-model="agreed" :load="() => serversApi.losses(list.map((s) => s.id))" @ready="(l) => (losses = l)" />
    <p v-if="gone" class="mb-3 text-[13px] leading-[20px] text-ink-2">{{ gone === 1 ? 'One of them is' : `${gone} of them are` }} gone already.</p>
  </TypeConfirm>
</template>
