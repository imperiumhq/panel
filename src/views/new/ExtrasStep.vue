<script setup lang="ts">
import { computed } from 'vue'
import Check from '../../shell/ui/Check.vue'
import { gameOf } from '../../lib/app/games'
import { backupsHere } from '../../lib/api/limits'
import { draft } from '../../lib/app/newserver'

const g = computed(() => gameOf(draft.game)!)
const eula = () => window.open('https://aka.ms/MinecraftEULA', '_blank', 'noopener')
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-5">
    <div class="grid gap-4">
      <Check v-model="draft.start" label="Start it after creating" :hint="g.id === 'discord' ? 'It goes online as soon as your code is in.' : 'It starts once the install finishes.'" />
      <Check v-if="g.eula" v-model="draft.eula">
        I accept the <a href="https://aka.ms/MinecraftEULA" target="_blank" rel="noopener" class="underline decoration-edge underline-offset-2 hover:decoration-ink-3" @click.prevent="eula">Minecraft EULA</a>
        <template v-if="draft.start && !draft.eula"><span class="block text-[12px] leading-[17px] text-ink-3">Mojang asks for this before a server can start.</span></template>
      </Check>
      <Check v-if="backupsHere" v-model="draft.backup" label="Make a backup every night" hint="A schedule at 04:00. Change it in Automation." />
    </div>

  </div>
</template>
