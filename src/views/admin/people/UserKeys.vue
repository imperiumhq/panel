<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Bone from '../../../components/skel/Bone.vue'
import Panel from '../../../components/ui/Panel.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { dropPersonKey, personKeys, since, type KeyKind } from '../../../lib/api/admin-people'
import { message } from '../../../lib/api/client'
import { user as me } from '../../../lib/api/session'
import type { PersonKeys } from '../../../lib/api/contract'
import { scopeText } from '../../../lib/app/scopes'
import { toast } from '../../../lib/toast'
import type { AdminUser } from '../../../lib/admin/data'

const props = defineProps<{ user: AdminUser; may: boolean }>()
type Line = { kind: KeyKind; id: string; name: string; about: string; used: string | null }

const keys = ref<PersonKeys | null>(null)
const problem = ref('')
async function load() {
  problem.value = ''
  try {
    keys.value = await personKeys(props.user.id)
  } catch (e) {
    problem.value = message(e)
  }
}
onMounted(load)

const groups = computed<{ name: string; none: string; lines: Line[] }[]>(() => {
  const k = keys.value
  if (!k) return []
  return [
    { name: 'Passkeys', none: 'No passkeys', lines: k.passkeys.map((x) => ({ kind: 'passkeys', id: x.id, name: x.name, about: '', used: x.usedAt })) },
    { name: 'API keys', none: 'No API keys', lines: k.apiKeys.map((x) => ({ kind: 'api-keys', id: x.id, name: x.name, about: `${x.application ? 'For the panel. ' : ''}${scopeText(x.scopes)}`, used: x.usedAt })) },
    { name: 'SSH keys', none: 'No SSH keys', lines: k.sshKeys.map((x) => ({ kind: 'ssh-keys', id: x.id, name: x.name, about: x.fingerprint, used: x.usedAt })) },
  ]
})

const usedText = (t: string | null) => {
  const when = since(t).toLowerCase()
  return when === 'never' ? 'Never used' : when === 'active now' ? 'Used just now' : `Used ${when}`
}
const self = computed(() => props.user.id === Number(me.value?.id))
const words: Record<KeyKind, { what: string; after: string }> = {
  passkeys: { what: 'passkey', after: 'They can not sign in with it any more. If it is their only way in, send them a password reset.' },
  'api-keys': { what: 'API key', after: 'Whatever uses it stops working right away.' },
  'ssh-keys': { what: 'SSH key', after: 'They can not use it for SFTP any more.' },
}
const asking = ref<Line | null>(null)
const busy = ref(false)
async function remove() {
  const l = asking.value
  if (!l || busy.value) return
  busy.value = true
  const ok = await dropPersonKey(props.user.id, l.kind, l.id)
  busy.value = false
  if (!ok) return
  asking.value = null
  toast({ title: `Removed ${l.name}`, body: self.value ? undefined : `${props.user.name} gets a notice about it.` })
  load()
}
</script>

<template>
  <Panel title="Keys" flush>
    <p v-if="problem" class="px-4 py-4 text-[12.5px] text-ink-2">{{ problem }} <button class="font-medium text-ink hover:text-accent" @click="load">Try again</button></p>
    <div v-else-if="!keys" class="grid gap-3 px-4 py-4"><Bone v-for="i in 3" :key="i" class="h-6 w-full" /></div>
    <div v-else class="divide-y divide-line text-[12.5px]">
      <section v-for="g in groups" :key="g.name" class="px-4 py-3">
        <h3 v-if="g.lines.length" class="text-ink-2">{{ g.name }}</h3>
        <p v-else class="text-ink-2">{{ g.none }}</p>
        <ul v-if="g.lines.length" class="mt-2 grid gap-3">
          <li v-for="l in g.lines" :key="l.id" class="flex items-center gap-3">
            <span class="min-w-0 flex-1">
              <span class="block truncate font-medium" :title="l.name">{{ l.name }}</span>
              <span v-if="l.about" class="block truncate text-ink-2" :class="l.kind === 'ssh-keys' && 'font-mono text-[11.5px]'" :title="l.about">{{ l.about }}</span>
              <span class="block text-ink-2">{{ usedText(l.used) }}</span>
            </span>
            <button v-if="may" class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" :aria-label="`Remove ${l.name}`" @click="asking = l">Remove</button>
          </li>
        </ul>
      </section>
    </div>
    <Dialog v-if="asking" :title="`Remove the ${words[asking.kind].what} ${asking.name}?`" :body="`${words[asking.kind].after}${self ? '' : ` ${user.name} gets a notice.`}`" @close="asking = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="asking = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="busy" @click="remove"><Spin v-if="busy" />Remove</button>
      </template>
    </Dialog>
  </Panel>
</template>
