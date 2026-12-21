<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../Ico.vue'
import type { ServerTask } from '../../lib/api/contract'
import { stepText, taskTitle } from '../../lib/api/tasks'

const props = defineProps<{ task: ServerTask; lost?: boolean }>()
const at = computed(() => (props.task.state === 'done' ? props.task.steps.length : Math.max(0, props.task.steps.indexOf(props.task.step ?? ''))))
</script>

<template>
  <div role="status">
    <p class="flex items-start gap-2 text-[13px] font-medium">
      <Ico v-if="task.state !== 'running'" :name="task.state === 'done' ? 'check' : 'warning'" class="mt-0.5 shrink-0 text-[14px]" :class="task.state === 'done' ? 'text-good' : 'text-bad'" />
      <span class="min-w-0 break-words">{{ taskTitle(task) }}</span>
    </p>
    <ol v-if="task.state !== 'failed'" class="mt-3 grid gap-2.5">
      <li v-for="(s, i) in task.steps" :key="s" class="flex items-center gap-2.5 text-[13px]" :class="i > at && 'text-ink-2'">
        <Ico v-if="i < at" name="check" class="text-[14px] text-good" />
        <span v-else-if="i === at" class="size-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
        <span v-else class="grid size-3.5 shrink-0 place-items-center"><span class="size-1.5 rounded-full bg-edge" /></span>
        <span>{{ stepText(s) }}</span>
      </li>
    </ol>
    <p v-if="task.state === 'failed'" class="mt-1.5 break-words text-[12.5px] leading-[19px] text-ink-2">{{ task.error }}</p>
    <p v-else-if="task.state === 'running'" class="mt-3 text-[12.5px] leading-[19px] text-ink-2">{{ lost ? 'The panel is not answering. This page keeps asking.' : 'You can leave this page. It goes on without you, and the server stays off until it is done.' }}</p>
  </div>
</template>
