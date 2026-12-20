<script setup lang="ts">
import { current } from '../lib/app/data'
import NotYet from '../components/ui/NotYet.vue'
import CfxTools from '../components/tools/CfxTools.vue'
import FastDl from '../components/tools/FastDl.vue'
import GameConfigEditor from '../components/tools/GameConfigEditor.vue'
import RustTools from '../components/tools/RustTools.vue'
</script>

<template>
  <div class="grid gap-4">
    <CfxTools v-if="current().game === 'fivem'" />
    <RustTools v-else-if="current().game === 'rust'" />
    <NotYet v-else-if="current().game === 'minecraft'" title="Bedrock tools are not available yet" body="Uploading Bedrock packs and managing Bedrock worlds from the panel needs API support." />
    <template v-else>
      <FastDl />
      <GameConfigEditor />
    </template>
  </div>
</template>
