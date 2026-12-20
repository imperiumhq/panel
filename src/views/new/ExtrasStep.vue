<script setup lang="ts">
import { computed } from 'vue'
import Toggle from '../../components/ui/Toggle.vue'
import Check from '../../shell/ui/Check.vue'
import { gameOf, softwareOf } from '../../lib/app/games'
import { draft } from '../../lib/app/newserver'
import { live } from '../../lib/api/client'

const g = computed(() => gameOf(draft.game)!)
const sw = computed(() => softwareOf(g.value, draft.software))
const pack = computed(() => sw.value?.pack)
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
      <Check v-model="draft.backup" label="Make a backup every night" :hint="live ? 'A schedule at 04:00. Change it in Automation.' : 'At 04:00, kept for 7 days. Change it in Backups.'" />
    </div>

    <div v-if="pack && !live" class="grid gap-3 border-t border-line pt-5">
      <div class="flex items-start gap-3">
        <div class="min-w-0 flex-1 text-[13px] leading-[19px]">
          <p class="font-medium">Install {{ pack.name.toLowerCase() }}</p>
          <p class="text-[12px] leading-[17px] text-ink-3">A small set most {{ sw?.name }} servers end up adding anyway.</p>
        </div>
        <Toggle v-model="draft.pack" class="mt-0.5" />
      </div>
      <Transition name="pack">
        <ul v-if="draft.pack" class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12.5px] text-ink-2 sm:grid-cols-4">
          <li v-for="p in pack.items" :key="p" class="flex items-center gap-2"><span class="size-1 rounded-full bg-ink-3" />{{ p }}</li>
        </ul>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.pack-enter-active {
  transition:
    opacity 0.25s var(--ease-out-soft),
    transform 0.3s var(--ease-out-soft);
}
.pack-enter-from {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
