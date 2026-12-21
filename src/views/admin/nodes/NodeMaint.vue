<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Panel from '../../../components/ui/Panel.vue'
import Cmd from '../../../shell/ui/Cmd.vue'
import Spin from '../../../shell/ui/Spin.vue'
import TypeConfirm from '../../../shell/admin/ui/TypeConfirm.vue'
import { go } from '../../../lib/app/route'
import { deleteNode, enrolToken, updateNode } from '../../../lib/api/admin'
import { toast } from '../../../lib/toast'
import { serversOn, type AdminNode } from '../../../lib/admin/data'

const props = defineProps<{ node: AdminNode }>()
const n = computed(() => props.node)
const list = computed(() => serversOn(n.value.id))

const busy = ref(false)
async function maintenance(on: boolean) {
  busy.value = true
  if (await updateNode(n.value, { maintenance: on })) toast({ title: on ? `${n.value.name} is in maintenance` : `${n.value.name} takes new servers again`, body: on ? 'No new servers are placed here. Servers already on it keep running.' : undefined })
  busy.value = false
}

const token = ref('')
const command = ref('')
const expires = ref('')
async function reset() {
  const r = await enrolToken(n.value.id)
  if (!r) return
  command.value = r.command
  expires.value = new Date(r.expiresAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  token.value = r.token
  toast({ title: 'New token made', body: 'Run the command on the machine within an hour.', tone: 'info' })
}

const removing = ref(false)
const losing = ref('')
async function remove(force = false) {
  const gone = n.value
  removing.value = false
  losing.value = ''
  const done = await deleteNode(gone, force)
  if (typeof done === 'string') losing.value = done
  if (done !== true) return
  go('admin/nodes')
  toast({ title: `Removed ${gone.name}`, body: 'Uninstall the daemon on the machine when you get a chance.' })
}
</script>

<template>
  <div class="grid gap-4">
    <Panel flush>
      <template #head><h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Maintenance</h2></template>
      <div class="divide-y divide-line">
        <section class="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div class="flex gap-3">
            <Ico name="pause" class="mt-0.5 text-[16px] text-ink-3" />
            <div>
              <div class="text-[13.5px] font-medium">Maintenance</div>
              <div class="text-[12.5px] leading-[18px] text-ink-2">Stop placing new servers here. Move the ones it has from each server’s admin page.</div>
            </div>
          </div>
          <button class="btn btn-quiet justify-self-start" :disabled="busy" @click="maintenance(n.status !== 'maintenance')"><Spin v-if="busy" />{{ n.status === 'maintenance' ? 'Turn off maintenance' : 'Turn on maintenance' }}</button>
        </section>

        <section class="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <div class="flex gap-3">
            <Ico name="key" class="mt-0.5 text-[16px] text-ink-3" />
            <div>
              <div class="text-[13.5px] font-medium">{{ !n.linked ? 'Connect the machine' : 'Reset the token' }}</div>
              <div class="text-[12.5px] leading-[18px] text-ink-2">{{ !n.linked ? 'Make a one-time token and run the command on the machine. It works for an hour.' : 'If the config leaked, or you moved the daemon to a new machine.' }}</div>
            </div>
          </div>
          <button class="btn btn-quiet justify-self-start" @click="reset">{{ !n.linked ? 'Make a token' : 'Reset token' }}</button>
          <div v-if="token" class="grid min-w-0 gap-1.5 sm:col-span-2 sm:pl-7"><Cmd :text="command" /><span v-if="expires" class="text-[12px] text-ink-2">Works until {{ expires }}, once.</span></div>
        </section>
      </div>
    </Panel>

    <Panel flush>
      <div class="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div class="flex gap-3">
          <Ico name="trash" class="mt-0.5 text-[16px] text-bad" />
          <div>
            <div class="text-[13.5px] font-medium">Remove this node</div>
            <div class="text-[12.5px] leading-[18px] text-ink-3">{{ list.length ? `It still has ${list.length} servers. Move them to another node first.` : 'The panel forgets it. Nothing on the machine is deleted.' }}</div>
          </div>
        </div>
        <button class="btn btn-quiet justify-self-start text-bad" :disabled="list.length > 0" @click="removing = true">Remove node</button>
      </div>
    </Panel>

    <TypeConfirm v-if="removing" :title="`Remove ${n.name}?`" body="The panel stops talking to it. Uninstall the daemon on the machine afterwards." :word="n.name" action="Remove node" @close="removing = false" @confirm="remove()" />
    <TypeConfirm v-if="losing" :title="`Lose backups with ${n.name}?`" :body="losing" :word="n.name" action="Remove node anyway" @close="losing = ''" @confirm="remove(true)" />
  </div>
</template>
