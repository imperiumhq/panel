<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Modal from '../../../components/ui/Modal.vue'
import TypeConfirm from '../../../shell/admin/ui/TypeConfirm.vue'
import { ApiError, message } from '../../../lib/api/client'
import { serversApi, type ServerDetail } from '../../../lib/api/admin-servers'
import { poke } from '../../../lib/api/admin'
import { servers } from '../../../lib/admin/data'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'

const props = defineProps<{ server: ServerDetail }>()
const emit = defineEmits<{ close: [] }>()
const stuck = ref('')
const busy = ref(false)
const splits = computed(() => props.server.splits)
const body = computed(() => `Its files on ${props.server.node.name}, its databases, schedules and backups are deleted, also the backups in backup storage. ${props.server.owner.username} loses it. This can not be undone.`)

async function remove(force: boolean) {
  if (busy.value) return
  busy.value = true
  const { id, name, node } = props.server
  try {
    const r = await serversApi.remove(id, force)
    const gone = new Set([id, ...splits.value.map((x) => x.id)])
    for (let i = servers.length - 1; i >= 0; i--) if (gone.has(servers[i]!.id)) servers.splice(i, 1)
    poke.value++
    go('admin/servers')
    toast({ title: `Deleted ${name}`, body: r.waiting ? `${node.name} deletes its files when it answers again.` : undefined, tone: 'info' }, r.waiting ? 6000 : undefined)
    emit('close')
  } catch (e) {
    if (e instanceof ApiError && (e.status === 409 || e.status >= 500)) stuck.value = message(e)
    else toast({ title: `Could not delete ${name}`, body: message(e), tone: 'bad' }, 5200)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Modal v-if="stuck" title="The node did not delete it" :body="stuck" @close="emit('close')">
    <p class="text-[13px] leading-[20px] text-ink-2">Nothing was deleted yet. You can delete it from the panel anyway. {{ server.node.name }} then deletes the files as soon as it answers. If it never comes back, the files stay on that machine.</p>
    <template #foot>
      <button class="btn btn-quiet h-8" :disabled="busy" @click="emit('close')">Keep it</button>
      <button class="btn btn-quiet ml-auto h-8" :disabled="busy" @click="remove(false)">Try again</button>
      <button class="btn h-8 !bg-bad !text-white" :disabled="busy" @click="remove(true)"><Ico name="trash" class="text-[14px]" />{{ busy ? 'Deleting' : 'Delete anyway' }}</button>
    </template>
  </Modal>
  <TypeConfirm v-else :title="`Delete ${server.name}?`" :body="body" :word="server.name" :action="busy ? 'Deleting' : 'Delete server'" @close="emit('close')" @confirm="remove(false)">
    <p v-if="splits.length" class="mb-3 text-[13px] leading-[20px] text-ink-2">{{ splits.length === 1 ? 'The server split from it goes too' : 'The servers split from it go too' }}: {{ splits.map((x) => x.name).join(', ') }}.</p>
  </TypeConfirm>
</template>
