<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../../components/Ico.vue'
import { gameOf, needsPort, nodes } from '../../lib/app/games'
import { draft } from '../../lib/app/newserver'

const g = computed(() => gameOf(draft.game)!)
const node = computed(() => nodes.find((n) => n.id === draft.node))
const where = computed(() => node.value?.name ?? 'the node')
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-3">
    <div class="flex items-start gap-3 text-[13px] leading-[19px]">
      <Ico name="check" class="mt-0.5 text-[15px] text-good" />
      <p class="text-ink-2">{{ needsPort(g) ? `The panel gives it the next free port on ${where}. You will see the full address once it is made.` : `Your bot only makes outgoing connections. Nothing is opened on ${where}.` }}</p>
    </div>
    <p v-if="needsPort(g)" class="text-[12.5px] leading-[18px] text-ink-2">Add a free address or more ports later from the server's Settings, under Network.</p>
  </div>
</template>
