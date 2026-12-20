<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../Ico.vue'
import PromptDialog from './PromptDialog.vue'
import { go } from '../../lib/nav'
import { limits, state } from '../../lib/runtime'
import { close, done } from '../../lib/prompts'

const free = computed(() => Math.max(0, limits.diskGiB - state.diskGiB))
const pct = computed(() => Math.min(100, (state.diskGiB / limits.diskGiB) * 100))

function files() {
  done()
  go('Files')
}
</script>

<template>
  <PromptDialog title="Steam couldn’t finish the update" body="SteamCMD needs at least 250 MB free to unpack an update. Free up some space, then start the server again." icon="disk" tone="bad" @later="close">
    <div class="rounded-[var(--r-inner)] px-3.5 py-3 shadow-[0_0_0_1px_var(--color-line)]">
      <div class="flex items-baseline justify-between gap-3 text-[13px]">
        <span class="font-medium">Disk</span>
        <span class="num text-ink-2">{{ state.diskGiB.toFixed(1) }} of {{ limits.diskGiB }} GiB used</span>
      </div>
      <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-well">
        <div class="h-full rounded-full bg-bad" :style="{ width: `${pct}%` }" />
      </div>
      <p class="num mt-2 text-[12.5px] text-ink-2">{{ (free * 1024).toFixed(0) }} MB free</p>
    </div>
    <ul class="mt-3 grid gap-1.5 text-[12.5px] leading-[19px] text-ink-2">
      <li class="flex gap-2"><Ico name="trash" class="mt-0.5 shrink-0 text-[13px]" />Old logs, crash dumps and backups in the server folder</li>
      <li class="flex gap-2"><Ico name="archive" class="mt-0.5 shrink-0 text-[13px]" />Zips you uploaded and already unpacked</li>
    </ul>
    <template #foot>
      <button class="btn btn-quiet h-8" @click="close">Close</button>
      <button class="btn btn-primary ml-auto h-8" @click="files"><Ico name="files" class="text-[14px]" />Open Files</button>
    </template>
  </PromptDialog>
</template>
