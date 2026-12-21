<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../Ico.vue'
import ServerIcon from '../ui/ServerIcon.vue'
import { gameLabel, games } from '../../lib/app/games'

const props = defineProps<{ current?: string; note?: (id: string) => string; only?: string[] }>()
const model = defineModel<string | null>({ required: true })
const q = ref('')
const list = computed(() => {
  const s = q.value.trim().toLowerCase()
  return games.filter((g) => !props.only || props.only.includes(g.id)).filter((g) => !s || gameLabel(g).toLowerCase().includes(s) || g.short.toLowerCase().includes(s))
})
</script>

<template>
  <div>
    <label class="field field-wrap mb-3 w-full max-w-[320px]">
      <Ico name="search" class="text-[14px] text-ink-3" />
      <input v-model="q" placeholder="Search games" spellcheck="false" />
    </label>
    <div class="grid grid-cols-2 gap-2 @[560px]:grid-cols-3 @[860px]:grid-cols-4">
      <button
        v-for="g in list"
        :key="g.id"
        type="button"
        class="flex min-w-0 items-center gap-3 rounded-[var(--r-inner)] bg-ground p-2.5 text-left transition-[box-shadow,transform] duration-150 active:scale-[0.99]"
        :class="model === g.id ? 'shadow-[0_0_0_1.5px_var(--color-accent)]' : 'shadow-[0_0_0_1px_var(--color-line)] hover:shadow-[0_0_0_1px_var(--color-edge)]'"
        :aria-pressed="model === g.id"
        @click="model = g.id"
      >
        <ServerIcon :game="g.id" :size="32" />
        <span class="min-w-0 flex-1">
          <span class="block truncate text-[13px] font-medium">{{ gameLabel(g) }}</span>
          <span class="block truncate text-[12px] text-ink-2">{{ props.note ? props.note(g.id) : g.id === current ? 'What it runs now' : g.short }}</span>
        </span>
        <Ico v-if="model === g.id" name="check" class="shrink-0 text-[14px] text-accent" />
      </button>
    </div>
    <p v-if="!list.length" class="py-6 text-center text-[13px] text-ink-2">{{ q ? `No game matches “${q}”.` : 'This panel has no other games yet.' }}</p>
  </div>
</template>
