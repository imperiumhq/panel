<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Select from '../../components/ui/Select.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Field from '../../shell/ui/Field.vue'
import Pick from './Pick.vue'
import { gameOf, softwareOf } from '../../lib/app/games'
import { loaderIcons } from '../../lib/loader-icons'
import { draft, pickTemplate } from '../../lib/app/newserver'
import { ruleOf } from '../../lib/rules'
import { asks, chosen, templatesFor, valueOf, wrongValue } from '../../lib/api/create'
import type { TemplateChoice } from '../../lib/api/contract'

type Variable = TemplateChoice['variables'][number]

const g = computed(() => gameOf(draft.game)!)
const list = computed(() => templatesFor(draft.game))
const drawn = (t: TemplateChoice) => !!loaderIcons[t.software] || !!softwareOf(g.value, t.software)?.img
const cards = computed(() => list.value.length > 1 && list.value.every(drawn))
const about = (t: TemplateChoice) => softwareOf(g.value, t.software)?.desc ?? t.description
const settings = computed(() => asks(chosen(draft)))
const all = ref(false)
watch(() => draft.template, () => (all.value = false))
const shown = computed(() => (all.value ? [...settings.value.first, ...settings.value.more] : settings.value.first))

const set = (v: Variable, value: string) => (draft.values = { ...draft.values, [v.env]: value })
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-6">
    <div v-if="cards" class="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <Pick v-for="(t, i) in list" :key="t.id" :on="draft.template === t.id" :i="Math.min(i, 9)" @click="pickTemplate(t)">
        <ServerIcon :game="t.game" :loader="t.software" :size="30" />
        <span class="mt-2.5 block text-[13.5px] font-medium leading-[18px]">{{ t.name }}</span>
        <span class="mt-0.5 line-clamp-3 text-[12px] leading-[16px] text-ink-2">{{ about(t) }}</span>
      </Pick>
    </div>
    <div v-else class="grid grid-cols-[minmax(0,1fr)] gap-2">
      <Pick v-for="(t, i) in list" :key="t.id" row :on="draft.template === t.id" :i="Math.min(i, 9)" @click="pickTemplate(t)">
        <span class="min-w-0 flex-1">
          <span class="block text-[13.5px] font-medium leading-[18px]">{{ t.name }}</span>
          <span v-if="about(t)" class="line-clamp-2 text-[12px] leading-[17px] text-ink-2">{{ about(t) }}</span>
        </span>
      </Pick>
    </div>

    <div v-if="settings.first.length || settings.more.length" class="grid grid-cols-[minmax(0,1fr)] gap-4 border-t border-line pt-5">
      <div v-if="shown.length" class="grid grid-cols-[minmax(0,1fr)] gap-x-4 gap-y-4 sm:grid-cols-2">
        <Field v-for="v in shown" :key="v.env" :label="v.name" :hint="v.description" :error="draft.values[v.env] !== undefined || valueOf(draft, v) !== '' ? wrongValue(draft, v) : ''">
          <template v-for="r in [ruleOf(v.rules, valueOf(draft, v))]" :key="r.kind">
            <Select v-if="r.kind === 'pick'" :model-value="valueOf(draft, v)" class="h-9" :options="r.options.map((o) => ({ value: o, label: o }))" @update:model-value="set(v, String($event))" />
            <span v-else-if="r.kind === 'bool'" class="flex h-9 items-center"><Toggle :model-value="valueOf(draft, v) === r.on" :aria-label="v.name" @update:model-value="set(v, $event ? r.on : r.off)" /></span>
            <input v-else :value="valueOf(draft, v)" class="field h-9" :inputmode="r.kind === 'number' ? 'numeric' : undefined" spellcheck="false" autocomplete="off" @input="set(v, ($event.target as HTMLInputElement).value)" />
          </template>
        </Field>
      </div>
      <button v-if="settings.more.length" type="button" class="flex w-max items-center gap-1.5 text-[12.5px] font-medium text-ink-2 hover:text-ink" :aria-expanded="all" @click="all = !all">
        <Ico name="down" class="text-[13px] transition-transform duration-200" :class="all && 'rotate-180'" />{{ all ? 'Show fewer settings' : `${settings.more.length} more ${settings.more.length === 1 ? 'setting' : 'settings'}` }}
      </button>
    </div>
  </div>
</template>
