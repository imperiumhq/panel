<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import Pick from './Pick.vue'
import { gameLabel, gamesIn, type Game } from '../../lib/app/games'
import { draft, pickTemplate } from '../../lib/app/newserver'
import { catalog, templatesFor } from '../../lib/api/create'
import { policy } from '../../lib/app/policy'
import { go } from '../../lib/app/route'

const q = ref('')
const all = computed(() => gamesIn(catalog.templates.map((t) => t.game)))
const found = computed(() => {
  const s = q.value.trim().toLowerCase()
  return s ? all.value.filter((g) => `${gameLabel(g)} ${g.short} ${templatesFor(g.id).map((t) => t.name).join(' ')}`.toLowerCase().includes(s)) : all.value
})
const main = computed(() => found.value.filter((g) => !g.kind || g.kind === 'game'))
const rest = computed(() => found.value.filter((g) => g.kind && g.kind !== 'game'))
const line = (g: Game) => {
  if (g.software.length) return g.short
  const list = templatesFor(g.id)
  return list.length === 1 ? list[0]!.name : `${list.length} templates`
}

function pick(g: Game) {
  const list = templatesFor(g.id)
  if (draft.game !== g.id) pickTemplate(list.find((t) => t.software === g.software[0]?.id) ?? list[0]!)
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-5">
    <label v-if="all.length > 9" class="field field-wrap w-full sm:max-w-[320px]">
      <Ico name="search" class="text-[14px] text-ink-2" />
      <input v-model="q" placeholder="Search games" spellcheck="false" />
    </label>

    <div v-if="main.length" class="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <Pick v-for="(g, i) in main" :key="g.id" :on="draft.game === g.id" :i="Math.min(i, 9)" @click="pick(g)">
        <img v-if="g.img" :src="g.img" alt="" draggable="false" class="size-10 select-none object-contain" :class="g.round && 'rounded-[22%]'" />
        <ServerIcon v-else :game="g.id" :size="40" />
        <span class="mt-3 block truncate text-[13.5px] font-medium leading-[18px]">{{ g.software.length ? g.name : gameLabel(g) }}</span>
        <span class="block truncate text-[12px] text-ink-2">{{ line(g) }}</span>
      </Pick>
    </div>

    <div v-if="rest.length" class="grid grid-cols-[minmax(0,1fr)] gap-2">
      <span v-if="main.length" class="text-[12.5px] font-medium text-ink-2">Not a game</span>
      <Pick v-for="(g, i) in rest" :key="g.id" row :on="draft.game === g.id" :i="Math.min(i + 6, 12)" @click="pick(g)">
        <ServerIcon :game="g.id" :size="28" />
        <span class="min-w-0 flex-1">
          <span class="block truncate text-[13.5px] font-medium leading-[18px]">{{ gameLabel(g) }}</span>
          <span class="block truncate text-[12px] text-ink-2">{{ line(g) }}</span>
        </span>
      </Pick>
    </div>

    <p v-if="!found.length" class="text-[13px] leading-[19px]">{{ q ? `No game matches “${q}”.` : 'This panel has no games yet.' }}</p>
    <p class="flex items-start gap-2 text-[12.5px] leading-[18px] text-ink-2">
      <Ico name="info" class="mt-px text-[14px]" />
      <span v-if="policy.admin">Looking for another game? <button type="button" class="font-medium text-accent hover:underline" @click="go('admin/store')">Find it in the template store</button></span>
      <span v-else>Looking for another game? An admin can add it.</span>
    </p>
  </div>
</template>
