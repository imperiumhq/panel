<script setup lang="ts">
import Ico from '../Ico.vue'
import Panel from '../ui/Panel.vue'
</script>

<template>
  <Panel flush class="min-w-0">
    <template #head>
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">FastDL</h2>
      <span class="text-[12.5px] text-ink-2">Players download maps and models over the web, not the game port</span>
    </template>
    <div class="flex items-start gap-2.5 px-4 py-3.5 text-[13px] leading-[19px]">
      <Ico name="info" class="mt-0.5 shrink-0 text-[14px] text-ink-2" />
      <span>This panel doesn't host FastDL yet. Point sv_downloadurl in server.cfg at your own web host for now.</span>
    </div>
  </Panel>
</template>
