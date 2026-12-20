<script setup lang="ts">
import Ico from '../../components/Ico.vue'
import Pick from './Pick.vue'
import { games } from '../../lib/app/games'
import { draft, pickGame } from '../../lib/app/newserver'

const main = games.filter((g) => g.id !== 'discord')
const bot = games.find((g) => g.id === 'discord')!
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-5">
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <Pick v-for="(g, i) in main" :key="g.id" :on="draft.game === g.id" :i="i" @click="pickGame(g.id)">
        <img :src="g.img" alt="" draggable="false" class="size-10 select-none object-contain" :class="g.round && 'rounded-[22%]'" />
        <span class="mt-3 block text-[13.5px] font-medium leading-[18px]">{{ g.name }}</span>
        <span class="block truncate text-[12px] text-ink-3">{{ g.short }}</span>
      </Pick>
    </div>

    <div class="grid gap-2">
      <span class="text-[12.5px] font-medium text-ink-2">Not a game</span>
      <Pick row :on="draft.game === 'discord'" :i="6" @click="pickGame('discord')">
        <img :src="bot.img" alt="" draggable="false" class="size-7 select-none object-contain" />
        <span class="min-w-0 flex-1">
          <span class="block text-[13.5px] font-medium leading-[18px]">{{ bot.name }}</span>
          <span class="block truncate text-[12px] text-ink-3">Node, Python or Go, kept online all day</span>
        </span>
      </Pick>
    </div>

    <p class="flex items-start gap-2 text-[12.5px] leading-[18px] text-ink-3"><Ico name="info" class="mt-px text-[14px]" />Looking for another game? Admins can add more from Templates.</p>
  </div>
</template>
