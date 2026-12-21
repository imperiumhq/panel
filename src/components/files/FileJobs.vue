<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../Ico.vue'
import { dropJob, jobsOn, type Job, type JobKind } from '../../lib/api/filetools'
import { size } from '../../lib/data'

const props = defineProps<{ server: string }>()
const jobs = computed(() => jobsOn(props.server))

const doing: Record<JobKind, (n: string) => string> = {
  upload: (n) => `Uploading ${n}`,
  copy: (n) => `Copying ${n}`,
  archive: (n) => `Archiving ${n}`,
  unpack: (n) => `Unpacking ${n}`,
  pull: (n) => `Downloading ${n}`,
  bundle: (n) => `Packing ${n} for download`,
}
const broke: Record<JobKind, (n: string) => string> = {
  upload: (n) => `${n} did not upload`,
  copy: (n) => `${n} was not copied`,
  archive: () => 'The archive was not made',
  unpack: (n) => `${n} was not unpacked`,
  pull: (n) => `${n} was not downloaded`,
  bundle: () => 'The download was not packed',
}
const pct = (j: Job) => (j.total ? Math.min(100, Math.floor((j.done / j.total) * 100)) : 0)
</script>

<template>
  <ul v-if="jobs.length" class="divide-y divide-line border-b border-line">
    <li v-for="j in jobs" :key="j.id" class="flex items-start gap-3 px-3.5 py-2.5 text-[13px]" :role="j.state === 'failed' ? 'alert' : 'status'">
      <Ico v-if="j.state === 'failed'" name="warning" class="mt-0.5 text-[14px] text-bad" />
      <span v-else class="mt-0.5 size-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
      <span class="min-w-0 flex-1">
        <span class="block break-words font-medium">{{ (j.state === 'failed' ? broke : doing)[j.kind](j.name) }}</span>
        <span v-if="j.state === 'failed'" class="block break-words text-[12.5px] leading-[18px] text-ink-2">{{ j.error }}</span>
        <template v-else-if="j.kind === 'upload'">
          <span class="well-fill mt-1.5 block h-1.5 overflow-hidden rounded-full"><span class="block h-full rounded-full bg-accent transition-[width] duration-150" :style="{ width: `${pct(j)}%` }" /></span>
          <span class="num mt-1 block text-[12px] text-ink-2">{{ size(j.done) }} of {{ size(j.total) }}</span>
        </template>
        <span v-else class="block text-[12.5px] text-ink-2">The node does this on its own. You can leave this page.</span>
      </span>
      <button v-if="j.state === 'failed'" class="btn btn-quiet h-7 text-[12px]" @click="dropJob(j)">Close</button>
      <button v-else-if="j.stop" class="btn btn-quiet h-7 text-[12px]" @click="j.stop?.()">Stop</button>
    </li>
  </ul>
</template>
