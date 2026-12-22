<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Select from '../../../components/ui/Select.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import Check from '../../../shell/ui/Check.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import Changes from './Changes.vue'
import EggView from './EggView.vue'
import Lost from './Lost.vue'
import type { Item } from './import'
import { attempt, count, shelf, templatesApi } from '../../../lib/api/admin-templates'
import { gameLabel, gameOf, kindIcon } from '../../../lib/app/games'
import { go } from '../../../lib/app/route'

const item = defineModel<Item>({ required: true })
defineEmits<{ remove: [] }>()
const open = ref(false)
const comparing = ref(false)

const targets = computed(() => [
  { value: '', label: 'Add as a new template' },
  ...[...shelf.list].sort((a, b) => Number(b.id === item.value.match?.id) - Number(a.id === item.value.match?.id)).map((t) => ({ value: t.id, label: `Update ${t.name}`, hint: gameLabel(gameOf(t.game)!) })),
])
const games = computed(() => {
  const list = shelf.games.map((g) => ({ value: g.id, label: g.name, hint: g.id, icon: kindIcon[g.kind] }))
  return list.some((g) => g.value === item.value.game) ? list : [{ value: item.value.game, label: item.value.reading?.name ?? item.value.game, hint: `New game, ${item.value.game}`, icon: 'gamepad' as const }, ...list]
})
const clash = computed(() => !item.value.into && shelf.list.some((t) => t.game === item.value.game && t.software === item.value.software && t.name === item.value.title.trim()))
const starts = computed(() => !!item.value.match?.changes.some((c) => (c.part === 'startup' || c.part === 'images') && !item.value.keep.includes(c.part)))

let turn = 0
watch(
  () => item.value.into,
  async (id) => {
    if (!id || item.value.match?.id === id) return
    const mine = ++turn
    comparing.value = true
    const m = await attempt('Could not compare them', () => templatesApi.compare(id, item.value.egg))
    if (mine !== turn) return
    comparing.value = false
    if (!m) return void (item.value.into = '')
    item.value.match = m
    item.value.keep = (m.mine ?? []).filter((p) => m.changes.some((c) => c.part === p))
  },
)
</script>

<template>
  <section class="sheet">
    <div v-if="!item.reading" class="flex items-start gap-3 px-4 py-3.5 text-[13px] leading-[19px]">
      <Ico name="warning" class="mt-[2px] shrink-0 text-[15px] text-bad" />
      <p class="min-w-0 flex-1 break-words"><span class="block font-medium">{{ item.name }}</span>{{ item.error }}</p>
      <button type="button" class="icon-btn size-7" title="Remove" @click="$emit('remove')"><Ico name="close" class="text-[14px]" /></button>
    </div>
    <template v-else>
      <div class="flex items-center gap-3 px-4 py-3.5">
        <ServerIcon :game="item.game" :loader="item.software" :size="26" />
        <div class="min-w-0 flex-1 text-[13px] leading-[18px]">
          <div class="truncate font-medium">{{ item.reading.name }}</div>
          <div class="truncate text-[12.5px] text-ink-2">{{ item.name }}</div>
        </div>
        <button v-if="item.made" type="button" class="btn btn-quiet h-8" @click="go(`admin/templates/${item.made}`)"><Ico name="check" class="text-[14px] text-good" />Open</button>
        <Spin v-else-if="item.busy" />
        <button v-else type="button" class="icon-btn size-7" title="Leave this one out" @click="$emit('remove')"><Ico name="close" class="text-[14px]" /></button>
      </div>
      <p v-if="item.error" class="flex items-start gap-2 border-t border-line px-4 py-3 text-[13px] leading-[19px]"><Ico name="warning" class="mt-[2px] shrink-0 text-[14px] text-bad" /><span class="min-w-0 break-words">{{ item.error }}</span></p>

      <template v-if="!item.made">
        <div class="grid gap-3 border-t border-line px-4 py-4 sm:grid-cols-2">
          <Field class="sm:col-span-2" label="What to do with it"><Select v-model="item.into" class="h-9" :options="targets" searchable /></Field>
          <template v-if="!item.into">
            <Field label="Name" :error="clash ? 'There is one with this name. Update it instead, or pick another name.' : !item.title.trim() ? 'Give it a name.' : ''"><input v-model="item.title" class="field h-9" maxlength="191" /></Field>
            <Field label="Game"><Select v-model="item.game" class="h-9" :options="games" searchable /></Field>
          </template>
        </div>
        <template v-if="item.into">
          <div v-if="comparing || item.match?.id !== item.into" class="flex items-center gap-2 border-t border-line px-4 py-3 text-[13px]"><Spin />Comparing</div>
          <p v-else-if="!item.match.changes.length" class="border-t border-line px-4 py-3 text-[13px]">It is the same as {{ item.match.name }}, so nothing would change.</p>
          <template v-else>
            <p class="border-t border-line px-4 py-3 text-[13px] leading-[19px]">This is what changes in {{ item.match.name }}.{{ item.match.servers ? ` ${count(item.match.servers, 'server')} ${item.match.servers === 1 ? 'uses' : 'use'} it.` : '' }}{{ item.match.mine === null ? ' Tick what you want to keep as it is.' : item.match.mine.length ? ' What you changed yourself is kept, unless you untick it.' : '' }}</p>
            <div class="border-t border-line"><Changes v-model:keep="item.keep" :changes="item.match.changes" :mine="item.match.mine" choose /></div>
            <Lost class="border-t border-line px-4 py-3" :changes="item.match.changes" :servers="item.match.servers" :keep="item.keep" :mine="item.match.mine" />
            <div v-if="starts && item.match.servers" class="border-t border-line px-4 py-3"><Check v-model="item.apply" label="Also change the start command and image of servers that still use the old ones" /></div>
          </template>
        </template>
        <button type="button" class="hov flex w-full items-center gap-2 border-t border-line px-4 py-3 text-left text-[13px] font-medium last:rounded-b-[var(--r-card)]" :aria-expanded="open" @click="open = !open"><Ico name="right" class="text-[13px] transition-transform duration-200" :class="open && 'rotate-90'" />What is in it<span v-if="item.reading.notes.length" class="font-normal text-ink-2">{{ count(item.reading.notes.length, 'thing') }} to know</span></button>
        <div v-if="open" class="overflow-hidden rounded-b-[var(--r-card)] border-t border-line"><EggView :egg="item.reading" /></div>
      </template>
    </template>
  </section>
</template>
