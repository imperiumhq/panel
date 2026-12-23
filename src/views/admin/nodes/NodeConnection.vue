<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Modal from '../../../components/ui/Modal.vue'
import Panel from '../../../components/ui/Panel.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import ConfirmSelf from '../../../shell/admin/ui/ConfirmSelf.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { certificateWords, connectionWords, keyFixedWords, passwordWords, plainWords, printed } from '../../../lib/admin/node-connection'
import { canAdmin, run, type ApiNodeDetail } from '../../../lib/api/admin'
import { connectionApi } from '../../../lib/api/node-connection'
import type { Proof } from '../../../lib/api/proof'
import { toast } from '../../../lib/toast'

const props = defineProps<{ node: ApiNodeDetail }>()
const emit = defineEmits<{ changed: [] }>()

const c = computed(() => props.node.connection ?? null)
const words = computed(() => (c.value ? connectionWords(c.value) : null))
const passwords = computed(() => props.node.sftp?.passwords ?? 'safe')
const safeWay = computed(() => c.value?.state === 'encrypted' || c.value?.state === 'certificate')
const day = (at: string | null) => (at ? new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '')

const asking = ref<'key' | 'passwords' | 'http' | 'certificate' | null>(null)
const busy = ref(false)
async function work(title: string, call: () => Promise<unknown>, done: string) {
  asking.value = null
  if (busy.value) return
  busy.value = true
  const r = await run(title, async () => {
    await call()
    return true
  })
  busy.value = false
  if (!r) return
  toast({ title: done })
  emit('changed')
}
const changeKey = () => work('Could not change the key', () => connectionApi.changeKey(props.node.id), 'The node has a new key')
const setPasswords = (on: boolean) => work('Could not change that', () => connectionApi.allowPasswords(props.node.id, on), on ? 'SFTP takes passwords again' : 'SFTP takes no passwords over http')
const setHttp = (on: boolean) => work('Could not change that', () => connectionApi.allowHttp(props.node.id, on), on ? 'The panel uses http for it' : 'The panel uses no http for it')
const http = computed({ get: () => !!c.value?.plainAllowed, set: (on: boolean) => void (on ? (asking.value = 'http') : setHttp(false)) })
const compared = ref('')
function compare(fingerprint: string) {
  compared.value = fingerprint
  asking.value = 'certificate'
}
async function accept(proof: Proof) {
  await connectionApi.acceptCertificate(props.node.id, compared.value, proof)
  toast({ title: 'The panel took the new certificate' })
  emit('changed')
}
const allowed = computed({ get: () => passwords.value === 'allowed', set: (on: boolean) => void (on ? (asking.value = 'passwords') : setPasswords(false)) })
</script>

<template>
  <Panel v-if="c && words" title="Connection to the panel" flush :lock="!canAdmin('admin.nodes.edit')">
    <div class="divide-y divide-line">
      <Row label="Traffic">
        <div class="flex items-start gap-2.5 text-[13px] leading-[19px]">
          <Ico :name="words.tone === 'good' ? 'check' : 'warning'" class="mt-0.5 text-[14px]" :class="{ 'text-good': words.tone === 'good', 'text-warn': words.tone === 'warn', 'text-bad': words.tone === 'bad' }" />
          <div class="min-w-0"><p class="font-medium">{{ words.title }}</p><p class="mt-0.5 text-ink-2">{{ words.body }}</p></div>
        </div>
      </Row>
      <Row v-if="c.fingerprint" label="Fingerprint" hint="Of the certificate the node made for itself.">
        <p class="select-all break-words font-mono text-[12.5px] leading-[20px]">{{ printed(c.fingerprint) }}</p>
        <p class="mt-1.5 text-[12px] leading-[17px] text-ink-2">To compare it, run <code class="font-mono">imperiumd games fingerprint</code> on the machine.<template v-if="c.since"> Encrypted since {{ day(c.since) }}.</template></p>
      </Row>
      <Row v-if="c.offered" label="New certificate" hint="What answers at its address shows this one.">
        <p class="select-all break-words font-mono text-[12.5px] leading-[20px]">{{ printed(c.offered.fingerprint) }}</p>
        <p class="mt-1.5 text-[13px] leading-[19px] text-ink-2">{{ certificateWords.why }} {{ certificateWords.danger }}</p>
        <p class="mt-1.5 text-[13px] leading-[19px] text-ink-2">Run <code class="font-mono text-[12.5px]">imperiumd games fingerprint</code> on the machine itself. Only accept it when every character is the same.</p>
        <button v-if="canAdmin('admin')" type="button" class="btn btn-quiet mt-3 h-9" :disabled="busy" @click="compare(c.offered.fingerprint)">Accept this certificate</button>
        <p v-else class="mt-1.5 text-[13px] leading-[19px] text-ink-2">A full admin has to accept it.</p>
      </Row>
      <Row v-if="c.state === 'open' && c.proven" label="Use http" hint="Only for a proxy that can not pass encrypted connections."><Toggle v-model="http" type="button" :disabled="busy || !canAdmin('admin')" aria-label="Use http for this node" /></Row>
      <Row v-if="safeWay && canAdmin('admin.nodes.edit')" label="Node key" hint="Change it if someone may have seen it.">
        <div v-if="c.keyFixed" class="flex items-start gap-2.5 text-[13px] leading-[19px]">
          <Ico name="warning" class="mt-0.5 text-[14px] text-warn" />
          <div class="min-w-0"><p class="font-medium">{{ keyFixedWords.title }}</p><p class="mt-0.5 break-words text-ink-2">{{ keyFixedWords.body }}</p></div>
        </div>
        <template v-else>
          <button type="button" class="btn btn-quiet h-9" :disabled="busy || !node.online" @click="asking = 'key'"><Spin v-if="busy" /><Ico v-else name="key" class="text-[14px]" />Change key</button>
          <p class="mt-1.5 text-[12px] leading-[17px] text-ink-2">{{ !node.online ? 'The node has to be online for that.' : c.keyChangedAt ? `Last changed ${day(c.keyChangedAt)}.` : 'The panel changes the key from the pairing by itself.' }}</p>
        </template>
      </Row>
      <Row v-if="passwords !== 'safe'" label="SFTP passwords over http" :hint="passwordWords[passwords].body"><Toggle v-model="allowed" type="button" :disabled="busy || !canAdmin('admin')" aria-label="Allow SFTP passwords over http" /></Row>
    </div>
  </Panel>

  <Modal v-if="asking === 'key'" :title="`Change the key of ${node.name}?`" body="Servers keep running. Consoles that are open connect again, and download links made in the last minutes stop working." @close="asking = null">
    <template #foot>
      <button class="btn btn-quiet h-8" @click="asking = null">Cancel</button>
      <button class="btn btn-primary ml-auto h-8" @click="changeKey">Change key</button>
    </template>
  </Modal>
  <Modal v-if="asking === 'http'" :title="`Use http for ${node.name}?`" :body="plainWords" @close="asking = null">
    <template #foot>
      <button class="btn btn-quiet h-8" @click="asking = null">Keep it off</button>
      <button class="btn btn-primary ml-auto h-8" @click="setHttp(true)">Use http</button>
    </template>
  </Modal>
  <ConfirmSelf v-if="asking === 'certificate'" at="/admin/nodes/confirm" title="Accept the new certificate?" :body="`Go on only if the machine itself shows this fingerprint. ${certificateWords.danger}`" action="Accept" :run="accept" @close="asking = null">
    <p class="break-words font-mono text-[12.5px] leading-[20px]">{{ printed(compared) }}</p>
  </ConfirmSelf>
  <Modal v-if="asking === 'passwords'" title="Send SFTP passwords readable?" body="People sign in to SFTP with their panel password. The panel only has http, so anyone between this node and the panel can read those passwords and sign in to the panel with them." @close="asking = null">
    <template #foot>
      <button class="btn btn-quiet h-8" @click="asking = null">Keep them off</button>
      <button class="btn btn-primary ml-auto h-8" @click="setPasswords(true)">Allow it</button>
    </template>
  </Modal>
</template>
