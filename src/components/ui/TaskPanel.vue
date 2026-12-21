<script setup lang="ts">
import { computed } from 'vue'
import Panel from './Panel.vue'
import TaskSteps from './TaskSteps.vue'
import type { ServerTask } from '../../lib/api/contract'
import { closeTask, taskTitle } from '../../lib/api/tasks'

const props = defineProps<{ task: ServerTask | null; other?: ServerTask | null; lost?: boolean }>()
const blocked = computed(() => (props.other ? `${taskTitle(props.other)}. Wait for it to finish before you change anything here.` : ''))
</script>

<template>
  <Panel v-if="task" flush>
    <div class="p-4"><TaskSteps :task="task" :lost="lost" /></div>
    <template v-if="task.state !== 'running'" #foot>
      <button class="btn btn-quiet ml-auto h-8" @click="closeTask">Close</button>
    </template>
  </Panel>
  <Panel v-else-if="other" flush>
    <p class="flex items-start gap-2.5 px-4 py-3.5 text-[13px] leading-[19px]" role="status"><span class="mt-0.5 size-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />{{ blocked }}</p>
  </Panel>
</template>
