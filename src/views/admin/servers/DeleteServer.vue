<script setup lang="ts">
import { computed, ref } from 'vue'
import Losses from '../../../components/cross/Losses.vue'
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
const onWings = ref(false)
const refused = ref(false)
const busy = ref(false)
const agreed = ref(false)
const looked = ref(false)
const losses = ref<InstanceType<typeof Losses>>()
const splits = computed(() => props.server.splits)
const body = computed(() => `${props.server.owner.username} loses it, and this can not be undone.`)

async function remove(force: boolean) {
  if (busy.value) return
  busy.value = true
  const { id, name, node } = props.server
  try {
    const r = await serversApi.remove(id, { force, locked: agreed.value })
    const gone = new Set([id, ...splits.value.map((x) => x.id)])
    for (let i = servers.length - 1; i >= 0; i--) if (gone.has(servers[i]!.id)) servers.splice(i, 1)
    poke.value++
    go('admin/servers')
    toast({ title: `Deleted ${name}`, body: onWings.value ? 'It is only gone from this panel. It still runs on Wings.' : r.waiting ? `${node.name} deletes its files when it answers again.` : undefined, tone: 'info' }, r.waiting ? 6000 : undefined)
    emit('close')
  } catch (e) {
    if (e instanceof ApiError && e.code === 'locked_backups') losses.value?.look()
    else if (e instanceof ApiError && (e.status === 409 || e.status >= 500)) {
      onWings.value = e.code === 'still_on_wings'
      refused.value = e.code === 'node_offline' || (e.status === 409 && !splits.value.length)
      stuck.value = message(e)
    }
    else toast({ title: `Could not delete ${name}`, body: message(e), tone: 'bad' }, 5200)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Modal v-if="stuck" :title="onWings ? 'It still runs on Wings' : refused ? 'It was not deleted' : 'The node did not confirm it'" :body="stuck" @close="emit('close')">
    <p v-if="onWings" class="text-[13px] leading-[20px] text-ink-2">Nothing was deleted yet. The old panel and Wings do not notice when you remove it here.</p>
    <p v-else class="text-[13px] leading-[20px] text-ink-2">{{ refused ? 'Nothing was deleted yet.' : `${server.node.name} may still be deleting it, so ${splits.length ? 'files of it or its splits' : 'some of its files'} can be gone already.` }} You can delete it from the panel anyway. {{ server.node.name }} then deletes the rest as soon as it answers. If it never comes back, the files stay on that machine.</p>
    <template #foot>
      <button class="btn btn-quiet h-8" :disabled="busy" @click="emit('close')">{{ onWings || refused ? 'Keep it' : 'Close' }}</button>
      <button class="btn btn-quiet ml-auto h-8" :disabled="busy" @click="remove(false)">Try again</button>
      <button class="btn h-8 !bg-bad !text-white" :disabled="busy" @click="remove(true)"><Ico name="trash" class="text-[14px]" />{{ busy ? 'Deleting' : onWings ? 'Remove from this panel' : 'Delete anyway' }}</button>
    </template>
  </Modal>
  <TypeConfirm v-else :title="`Delete ${server.name}?`" :body="body" :word="server.name" :action="busy ? 'Deleting' : 'Delete server'" :hold="busy || !looked || !agreed" @close="emit('close')" @confirm="remove(false)">
    <Losses ref="losses" v-model="agreed" :load="() => serversApi.losses([server.id])" @ready="looked = true" />
  </TypeConfirm>
</template>
