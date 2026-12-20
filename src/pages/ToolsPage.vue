<script setup lang="ts">
import { current } from '../lib/app/data'
import BedrockTools from '../components/tools/BedrockTools.vue'
import CfxTools from '../components/tools/CfxTools.vue'
import FastDl from '../components/tools/FastDl.vue'
import GameConfigEditor from '../components/tools/GameConfigEditor.vue'
import ModInstaller from '../components/tools/ModInstaller.vue'
import RustTools from '../components/tools/RustTools.vue'
</script>

<template>
  <div class="grid gap-4">
    <CfxTools v-if="current().game === 'fivem'" />
    <RustTools v-else-if="current().game === 'rust'" />
    <BedrockTools v-else-if="current().game === 'minecraft'" />
    <template v-else>
      <ModInstaller />
      <FastDl />
      <GameConfigEditor />
    </template>
  </div>
</template>
