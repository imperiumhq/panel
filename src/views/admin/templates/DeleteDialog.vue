<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Modal from '../../../components/ui/Modal.vue'
import Spin from '../../../shell/ui/Spin.vue'
import type { FullTemplate } from '../../../lib/admin/template-form'
import { count } from '../../../lib/api/admin-templates'
import { exportEgg, removeTemplate } from './actions'

const props = defineProps<{ template: FullTemplate }>()
const emit = defineEmits<{ close: []; move: []; gone: [] }>()
const busy = ref(false)

async function remove() {
  if (busy.value) return
  busy.value = true
  const ok = await removeTemplate(props.template)
  busy.value = false
  if (ok) emit('gone')
}
</script>

<template>
  <Modal v-if="template.servers" :title="`${template.name} is in use`" :body="`${count(template.servers, 'server')} ${template.servers === 1 ? 'uses' : 'use'} it. Move ${template.servers === 1 ? 'it' : 'them'} to another template first, then it can be deleted.`" @close="emit('close')">
    <template #foot>
      <button type="button" class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <button type="button" class="btn btn-primary ml-auto h-8" @click="emit('move')">Move servers</button>
    </template>
  </Modal>
  <Modal v-else :title="`Delete ${template.name}?`" body="Its variables, install script and earlier versions go with it. This can not be undone, so export it first if you may want it back." @close="emit('close')">
    <template #foot>
      <button type="button" class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <button type="button" class="btn btn-quiet h-8" @click="exportEgg(template)"><Ico name="download" class="text-[14px]" />Export</button>
      <button type="button" class="btn ml-auto h-8 !bg-bad !text-white" :disabled="busy" @click="remove"><Spin v-if="busy" />Delete</button>
    </template>
  </Modal>
</template>
