<script setup lang="ts">
import { ref } from 'vue'
import Modal from '../../../components/ui/Modal.vue'
import Select from '../../../components/ui/Select.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { attempt, refreshShelf, templatesApi } from '../../../lib/api/admin-templates'
import type { GameInfo, GameKind } from '../../../lib/api/contract'
import { gameOf, kindIcon, kindText } from '../../../lib/app/games'

const props = defineProps<{ game: GameInfo }>()
const emit = defineEmits<{ close: [] }>()
const name = ref(props.game.name)
const kind = ref<GameKind>(props.game.kind)
const drawn = !!gameOf(props.game.id)?.img
const kinds = (Object.keys(kindText) as GameKind[]).map((k) => ({ value: k, label: kindText[k], icon: kindIcon[k] }))
const busy = ref(false)

async function save() {
  if (busy.value) return
  busy.value = true
  const same = name.value.trim() === props.game.name && !props.game.ownName
  const r = await attempt('Could not save the game', () => templatesApi.game(props.game.id, { ...(same ? {} : { name: name.value.trim() }), ...(drawn ? {} : { kind: kind.value }) }))
  if (r) await refreshShelf()
  busy.value = false
  if (r) emit('close')
}
</script>

<template>
  <Modal title="Edit game" :body="`Its id is ${game.id}. Servers and templates keep that id.`" @close="emit('close')">
    <form class="grid gap-4" @submit.prevent="save">
      <Field label="Name" hint="Leave it empty to use the usual name."><input v-model="name" class="field h-9" maxlength="64" /></Field>
      <Field v-if="!drawn" label="Kind" hint="Decides the icon and where it shows up for people."><Select v-model="kind" class="h-9" :options="kinds" /></Field>
    </form>
    <template #foot>
      <button type="button" class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <button type="button" class="btn btn-primary ml-auto h-8" :disabled="busy" @click="save"><Spin v-if="busy" />Save</button>
    </template>
  </Modal>
</template>
