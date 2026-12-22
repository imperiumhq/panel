<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Modal from '../../../components/ui/Modal.vue'
import Panel from '../../../components/ui/Panel.vue'
import Cmd from '../../../shell/ui/Cmd.vue'
import Note from '../../../shell/ui/Note.vue'
import Spin from '../../../shell/ui/Spin.vue'
import TypeConfirm from '../../../shell/admin/ui/TypeConfirm.vue'
import { go } from '../../../lib/app/route'
import { adminApi, canAdmin, deleteNode, enrolToken, run, type ApiNodeDetail } from '../../../lib/api/admin'
import { hostsTiedTo } from '../../../lib/api/admin-infra'
import { nodeOf } from '../../../lib/admin/data'
import { commandWarning } from '../../../lib/admin/node-connection'
import { toast } from '../../../lib/toast'

const props = defineProps<{ node: ApiNodeDetail }>()
const emit = defineEmits<{ changed: [] }>()

const busy = ref(false)
async function maintenance(on: boolean) {
  if (busy.value) return
  busy.value = true
  const r = await run(`Could not save ${props.node.name}`, () => adminApi.updateNode(props.node.id, { maintenance: on }))
  busy.value = false
  if (!r) return
  toast({ title: on ? `${r.name} is in maintenance` : `${r.name} takes servers again` })
  emit('changed')
}

const command = ref('')
const open = ref(false)
const expires = ref('')
const asking = ref(false)
const making = ref(false)
async function reset() {
  asking.value = false
  if (making.value) return
  making.value = true
  const r = await enrolToken(props.node.id)
  making.value = false
  if (!r) return
  command.value = r.command
  open.value = !!r.panelOpen
  expires.value = new Date(r.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const removing = ref(false)
const tied = ref('')
async function askRemove() {
  tied.value = await hostsTiedTo({ node: props.node.id })
  removing.value = true
}
const losing = ref('')
async function remove(force = false) {
  const { id, name } = props.node
  const row = nodeOf(id)
  removing.value = false
  losing.value = ''
  if (!row) return
  const done = await deleteNode(row, force)
  if (typeof done === 'string') losing.value = done
  if (done !== true) return
  go('admin/nodes')
  toast({ title: `Removed ${name}`, body: 'The daemon is still on the machine. Uninstall it there.' })
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
    <Panel flush>
      <div class="divide-y divide-line">
        <section class="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
          <div class="flex gap-3">
            <Ico name="pause" class="mt-0.5 text-[16px] text-ink-3" />
            <div>
              <h2 class="text-[13.5px] font-medium">Maintenance</h2>
              <ul class="mt-1 grid gap-1 text-[12.5px] leading-[18px] text-ink-2">
                <li>No new servers are made on it, and none move to it.</li>
                <li>Servers that run keep running. Owners can stop theirs, but only staff can start them.</li>
                <li>The console and files keep working, and servers can move away.</li>
                <li>You get no notification when it goes offline.</li>
              </ul>
            </div>
          </div>
          <button v-if="canAdmin('admin.nodes.edit')" class="btn btn-quiet justify-self-start" :disabled="busy" @click="maintenance(!node.maintenance)"><Spin v-if="busy" />{{ node.maintenance ? 'Turn it off' : 'Turn it on' }}</button>
        </section>

        <section class="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
          <div class="flex gap-3">
            <Ico name="key" class="mt-0.5 text-[16px] text-ink-3" />
            <div>
              <h2 class="text-[13.5px] font-medium">{{ node.linked ? 'Connect it again' : 'Connect the machine' }}</h2>
              <p class="mt-1 text-[12.5px] leading-[18px] text-ink-2">{{ node.linked ? 'If its key leaked, or you moved it to a new machine. The old key stops working once the command ran.' : 'Make a one-time token and run the command on the machine. It works for an hour.' }}</p>
            </div>
          </div>
          <button v-if="canAdmin('admin.nodes.edit')" class="btn btn-quiet justify-self-start" :disabled="making" @click="node.linked ? (asking = true) : reset()"><Spin v-if="making" />Make a token</button>
          <div v-if="command" class="grid min-w-0 gap-1.5 sm:col-span-2 sm:pl-7"><Cmd :text="command" /><span class="text-[12px] text-ink-2">Works once, until {{ expires }}. Run it as root on the machine.</span><Note v-if="open" tone="warn" :title="commandWarning.title" :body="commandWarning.body" /></div>
        </section>

        <section class="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
          <div class="flex gap-3">
            <Ico name="trash" class="mt-0.5 text-[16px] text-bad" />
            <div>
              <h2 class="text-[13.5px] font-medium">Remove this node</h2>
              <p class="mt-1 text-[12.5px] leading-[18px] text-ink-2">{{ node.servers ? `${node.servers} ${node.servers === 1 ? 'server is' : 'servers are'} still on it. Move or delete ${node.servers === 1 ? 'it' : 'them'} first.` : 'The panel forgets it and its ports. Nothing on the machine is deleted.' }}</p>
            </div>
          </div>
          <button v-if="node.servers" class="btn btn-quiet justify-self-start" @click="go(`admin/nodes/${node.id}/servers`)">See its servers</button>
          <button v-else-if="canAdmin('admin.nodes.delete')" class="btn btn-quiet justify-self-start text-bad" @click="askRemove">Remove node</button>
        </section>
      </div>
    </Panel>

    <Modal v-if="asking" :title="`Connect ${node.name} again?`" body="Nothing changes until you run the command on the machine. Then the panel only talks to that machine, so do not run it on a different one while servers are still on the old one." @close="asking = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="asking = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="reset">Make a token</button>
      </template>
    </Modal>
    <TypeConfirm v-if="removing" :title="`Remove ${node.name}?`" :body="`The panel stops talking to it and forgets its ports. Uninstall the daemon on the machine afterwards.${tied ? ` ${tied}` : ''}`" :word="node.name" action="Remove node" @close="removing = false" @confirm="remove()" />
    <TypeConfirm v-if="losing" :title="`Lose backups with ${node.name}?`" :body="losing" :word="node.name" action="Remove node anyway" @close="losing = ''" @confirm="remove(true)" />
  </div>
</template>
