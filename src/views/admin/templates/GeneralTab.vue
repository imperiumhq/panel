<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import Field from '../../../shell/ui/Field.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import { newKey, type Problems, type TemplateForm } from '../../../lib/admin/template-form'
import { shelf } from '../../../lib/api/admin-templates'
import { kindIcon } from '../../../lib/app/games'
import { idFrom } from './words'

const props = defineProps<{ problems: Problems; isNew: boolean; show: boolean }>()
const f = defineModel<TemplateForm>({ required: true })

const OTHER = '+'
const custom = ref(false)
const gameOptions = computed(() => {
  const list = shelf.games.map((g) => ({ value: g.id, label: g.name, hint: g.id, icon: kindIcon[g.kind] }))
  if (f.value.game && !list.some((g) => g.value === f.value.game)) list.unshift({ value: f.value.game, label: f.value.game, hint: 'New on this panel', icon: 'gamepad' })
  return [...list, { value: OTHER, label: 'Another game', hint: 'Give it an id yourself' }]
})
const pickGame = (v: string | undefined) => {
  custom.value = v === OTHER
  f.value.game = v === OTHER ? '' : (v ?? '')
}
watch(
  () => f.value.name,
  (now, was) => {
    if (props.isNew && f.value.software === idFrom(was ?? '')) f.value.software = idFrom(now)
  },
)

const err = (k: string) => (props.show ? props.problems.general[k] : '')
function moveImage(i: number, by: number) {
  const list = f.value.images
  const j = i + by
  if (j >= 0 && j < list.length) list.splice(j, 0, ...list.splice(i, 1))
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
    <Panel flush>
      <div class="divide-y divide-line">
        <Row label="Name"><Field :error="err('name')"><input v-model="f.name" class="field h-9 w-full" maxlength="191" aria-label="Name" /></Field></Row>
        <Row label="Game" hint="Templates of one game are shown together.">
          <Field :error="err('game')">
            <div class="grid gap-2 sm:grid-cols-2">
              <Select :model-value="custom ? OTHER : f.game" class="h-9" :options="gameOptions" searchable placeholder="Pick a game" aria-label="Game" @update:model-value="pickGame" />
              <input v-if="custom" v-model="f.game" class="field h-9 font-mono text-[12.5px]" placeholder="my-game" maxlength="40" spellcheck="false" aria-label="Game id" />
            </div>
          </Field>
        </Row>
        <Row label="Software id" hint="Tells templates of one game apart, like paper or oxide."><Field :error="err('software')"><input v-model="f.software" class="field h-9 w-full font-mono text-[12.5px]" maxlength="40" spellcheck="false" aria-label="Software id" /></Field></Row>
        <Row label="Description" hint="Shown when someone picks a template."><textarea v-model="f.description" rows="3" class="field w-full resize-y py-2 leading-[19px]" aria-label="Description" /></Row>
        <Row label="Author"><input v-model="f.author" class="field h-9 w-full" maxlength="191" aria-label="Author" /></Row>
      </div>
    </Panel>

    <Panel flush>
      <template #head><h2 class="h2">Docker images</h2><span class="text-[12.5px] text-ink-2">The first one is used unless someone picks another</span></template>
      <template #actions><button type="button" class="btn h-7 px-2 text-[12.5px]" @click="f.images.push({ key: newKey(), label: '', image: '' })"><Ico name="plus" class="text-[13px]" />Add image</button></template>
      <div v-for="(im, i) in f.images" :key="im.key" class="grid grid-cols-[minmax(0,1fr)_28px_28px] items-center gap-x-3 gap-y-2 border-b border-line px-4 py-2.5 last:border-b-0 sm:grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)_28px_28px]">
        <input v-model="im.label" class="field h-8" placeholder="Java 21" aria-label="Label" maxlength="255" />
        <input v-model="im.image" class="field h-8 font-mono text-[12px] max-sm:col-span-3 max-sm:row-start-2" placeholder="ghcr.io/owner/image:tag" aria-label="Image" maxlength="255" spellcheck="false" />
        <button type="button" class="icon-btn size-7" title="Move up" :disabled="i === 0" @click="moveImage(i, -1)"><Ico name="down" class="rotate-180 text-[14px]" /></button>
        <button type="button" class="icon-btn size-7 hover:text-bad" title="Remove" :disabled="f.images.length === 1" @click="f.images.splice(i, 1)"><Ico name="trash" class="text-[14px]" /></button>
      </div>
      <p v-if="err('images')" class="border-t border-line px-4 py-2.5 text-[12.5px] text-bad">{{ err('images') }}</p>
    </Panel>

    <Panel flush>
      <template #head><h2 class="h2">Suggested size</h2><span class="text-[12.5px] text-ink-2">What a new server starts with. Leave empty to use the usual size of the game</span></template>
      <div class="grid gap-4 px-4 py-4 sm:grid-cols-3">
        <Field label="Memory in MB" :error="problems.general.memory"><input v-model.number="f.memory" type="number" min="1" class="field h-9" /></Field>
        <Field label="CPU in %, 100 is one core" :error="problems.general.cpu"><input v-model.number="f.cpu" type="number" min="1" class="field h-9" /></Field>
        <Field label="Disk in MB" :error="problems.general.disk"><input v-model.number="f.disk" type="number" min="1" class="field h-9" /></Field>
      </div>
    </Panel>

    <Panel flush>
      <template #head><h2 class="h2">Advanced</h2></template>
      <div class="divide-y divide-line">
        <Row label="Container user" hint="The user id games run as, like 988:988. Empty uses the usual one."><Field :error="problems.general.runAs"><input v-model="f.runAs" class="field h-9 w-full font-mono text-[12.5px]" placeholder="988:988" spellcheck="false" aria-label="Container user" /></Field></Row>
        <Row label="Protected files" hint="Files nobody can open or change through the panel or SFTP. One pattern per line, like *.sh."><textarea v-model="f.denylist" rows="3" class="field w-full resize-y py-2 font-mono text-[12.5px] leading-[19px]" spellcheck="false" aria-label="Protected files" /></Row>
        <Row label="Features" hint="One per line. Plugins use them to tell games apart, and Pterodactyl reads them from an export."><textarea :value="f.features.join('\n')" rows="3" class="field w-full resize-y py-2 font-mono text-[12.5px] leading-[19px]" spellcheck="false" aria-label="Features" @change="f.features = ($event.target as HTMLTextAreaElement).value.split('\n').map((x) => x.trim()).filter(Boolean)" /></Row>
      </div>
    </Panel>
  </div>
</template>
