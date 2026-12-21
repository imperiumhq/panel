<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Rows from '../../../components/skel/Rows.vue'
import Empty from '../../../components/ui/Empty.vue'
import Panel from '../../../components/ui/Panel.vue'
import Check from '../../../shell/ui/Check.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { canAdmin, run } from '../../../lib/api/admin'
import { serversApi, tellSent, type ServerDetail, type ServerMount } from '../../../lib/api/admin-servers'
import { message } from '../../../lib/api/client'
import { go } from '../../../lib/app/route'

const props = defineProps<{ server: ServerDetail }>()
const emit = defineEmits<{ changed: [] }>()
const items = ref<ServerMount[]>([])
const picked = ref<Record<string, boolean>>({})
const ready = ref(false)
const error = ref('')

function take(list: ServerMount[]) {
  items.value = list
  picked.value = Object.fromEntries(list.map((m) => [m.id, m.picked]))
}
async function load() {
  error.value = ''
  try {
    take((await serversApi.mounts(props.server.id)).items)
    ready.value = true
  } catch (e) {
    error.value = message(e)
  }
}
onMounted(load)

const dirty = computed(() => items.value.some((m) => !!picked.value[m.id] !== m.picked))
const refused = computed(() => new Map((props.server.nodeSays?.unmet ?? []).filter((u) => u.what.startsWith('mount ')).map((u) => [u.what.slice(6), u.reason])))
const saving = ref(false)
async function save() {
  if (saving.value) return
  saving.value = true
  const r = await run('Could not save the mounts', () => serversApi.saveMounts(props.server.id, items.value.filter((m) => picked.value[m.id]).map((m) => m.id)))
  saving.value = false
  if (!r) return
  take(r.items)
  tellSent(r, 'Mounts saved', 'The server gets them at its next start.')
  emit('changed')
}
</script>

<template>
  <Loaded :until="ready || !!error">
    <template #skeleton><Panel title="Mounts" flush><Rows :n="3" tall /></Panel></template>
    <Panel v-if="!ready" title="Mounts" flush>
      <Empty title="Can't load the mounts" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
    </Panel>
    <Panel v-else flush :lock="!canAdmin('admin.servers.edit')">
      <template #head><h2 class="h2">Mounts</h2></template>
      <template v-if="canAdmin('admin.resources.read')" #actions><button class="btn h-8 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="go('admin/mounts')">All mounts<Ico name="right" class="text-[13px]" /></button></template>
      <Empty v-if="!items.length" :title="`No mounts on ${server.node.name}`" body="A mount is a folder of the node that servers can use. Add one under Mounts and pick this node." />
      <div v-else class="divide-y divide-line">
        <div v-for="m in items" :key="m.id" class="px-4 py-3.5">
          <Check :model-value="m.always || !!picked[m.id]" :disabled="m.always" @update:model-value="(v: boolean) => (picked[m.id] = v)">{{ m.name }}</Check>
          <div class="mt-1 grid gap-0.5 pl-[25px] text-[12.5px] leading-[18px] text-ink-2">
            <p v-if="m.description">{{ m.description }}</p>
            <p><span class="break-all font-mono text-[12px]">{{ m.target }}</span>, {{ m.readOnly ? 'read only' : 'the server can change it' }}</p>
            <p v-if="m.always">Every server with this template gets it.</p>
            <p v-if="refused.has(m.target)" class="flex items-start gap-1.5"><Ico name="warning" class="mt-[2px] text-[12px] text-warn" /><span class="min-w-0 break-words">The node left it out: {{ refused.get(m.target) }}</span></p>
          </div>
        </div>
      </div>
      <template v-if="items.length" #foot>
        <span class="pl-2 text-[12px] text-ink-2">{{ dirty ? 'Not saved yet' : 'Up to date' }}</span>
        <button class="btn btn-quiet ml-auto h-8" :disabled="!dirty || saving" @click="take(items)">Discard</button>
        <button class="btn btn-primary h-8" :disabled="!dirty || saving" @click="save"><Spin v-if="saving" />Save</button>
      </template>
    </Panel>
  </Loaded>
</template>
