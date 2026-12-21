<script setup lang="ts">
import { reactive, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import KeyDialog from '../../../components/keys/KeyDialog.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import More from '../../../shell/admin/ui/More.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { since } from '../../../lib/api/admin-people'
import { platformApi } from '../../../lib/api/admin-platform'
import { attempt } from '../../../lib/api/attempt'
import type { AdminApiKey } from '../../../lib/api/contract'
import { demo } from '../../../lib/api/demo'
import { usePaged } from '../../../lib/api/paged'
import { addressLines, adminScopes, scopeText } from '../../../lib/app/scopes'
import { toast } from '../../../lib/toast'

const kind = ref<'application' | 'personal'>('application')
const q = ref('')
const { items, next, loading, loaded, error, more, again } = usePaged<AdminApiKey>((cursor) => platformApi.keys({ kind: kind.value, q: q.value.trim() || undefined, cursor }), () => [kind.value, q.value.trim()])

const making = ref(false)
const areas = adminScopes.map((s) => s.id)
const cols = 'minmax(0,1.3fr) minmax(0,1.5fr) minmax(0,0.9fr) 110px 32px'

const editing = ref<AdminApiKey | null>(null)
const f = reactive({ name: '', ips: '' })
const errors = reactive<Record<string, string>>({})
const busy = ref(false)
function edit(k: AdminApiKey) {
  Object.assign(f, { name: k.name, ips: k.allowedIps.join('\n') })
  editing.value = k
}
async function save() {
  const k = editing.value
  if (!k || busy.value) return
  busy.value = true
  const ok = await attempt('Could not save the key', () => platformApi.editKey(k.id, { name: f.name.trim(), allowedIps: addressLines(f.ips) }), errors)
  busy.value = false
  if (!ok) return
  editing.value = null
  again()
}

const revoking = ref<AdminApiKey | null>(null)
async function revoke() {
  const k = revoking.value
  if (!k || busy.value) return
  busy.value = true
  const ok = await attempt('Could not revoke the key', () => platformApi.revokeKey(k.id).then(() => true))
  busy.value = false
  if (!ok) return
  revoking.value = null
  toast({ title: `Revoked ${k.name}`, body: 'Whatever used it has no access any more.' })
  again()
}

const menu = (k: AdminApiKey): MenuItem[] => [...(k.application ? [{ label: 'Edit', icon: 'edit' as const, run: () => edit(k) }] : []), { label: 'Revoke', icon: 'trash', danger: true, run: () => (revoking.value = k) }]

function until(t: string | null) {
  if (!t) return 'Never'
  const days = Math.ceil((new Date(t).getTime() - Date.now()) / 86_400_000)
  return days <= 0 ? 'Expired' : days === 1 ? 'Tomorrow' : `In ${days} days`
}
</script>

<template>
  <div>
    <PageHead title="API keys" body="Keys for billing systems, bots and scripts that work with the whole panel, and every key people made for themselves.">
      <button v-if="!demo.on" class="btn btn-primary" @click="making = true"><Ico name="plus" class="text-[15px]" />New key</button>
    </PageHead>

    <Loaded :until="loaded">
      <template #skeleton><SkelTable :cols="cols" :n="5" :rows="5" :h="58" :lead="false" /></template>
      <Panel flush>
        <template #head>
          <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <label class="field field-wrap w-full sm:w-60"><Ico name="search" class="text-[14px] text-ink-3" /><input v-model="q" placeholder="Name, start of the key or owner" /></label>
            <Seg v-model="kind" :options="[{ id: 'application', label: 'For the panel' }, { id: 'personal', label: 'Made by people' }]" />
          </div>
        </template>
        <div v-if="items.length" class="ahead h-9 items-center gap-4 border-b border-line px-4 text-[12px] text-ink-2" :style="{ '--cols': cols }"><span>Key</span><span>May do</span><span>Last used</span><span>Expires</span><span /></div>
        <Empty v-if="!items.length && !error" :title="q ? 'No key matches' : kind === 'application' ? 'No keys for the panel yet' : 'Nobody made a key yet'" :body="q ? 'Try a shorter search.' : kind === 'application' ? 'Make one for WHMCS, Paymenter or a script that makes servers.' : 'People make their own under Account, API keys.'" />
        <div v-for="k in items" :key="k.id" class="arow items-center gap-4 border-b border-line px-4 py-3 last:border-b-0" :style="{ '--cols': cols }">
          <div class="min-w-0">
            <div class="truncate text-[13px] font-medium">{{ k.name }}</div>
            <div class="truncate text-[12px] text-ink-2"><span class="font-mono text-[11.5px]">{{ k.prefix }}</span> · {{ k.owner.username }}{{ k.owner.suspended ? ', suspended' : '' }}</div>
            <div class="mt-0.5 text-[12px] text-ink-2 md:hidden">{{ scopeText(k.scopes) }}</div>
          </div>
          <div class="min-w-0 text-[12.5px] text-ink-2 max-md:hidden">
            <div class="line-clamp-2 leading-[17px]" :title="scopeText(k.scopes)">{{ scopeText(k.scopes) }}</div>
            <div v-if="k.allowedIps.length" class="truncate text-[12px]" :title="k.allowedIps.join(', ')">Only from {{ k.allowedIps[0] }}{{ k.allowedIps.length > 1 ? ` and ${k.allowedIps.length - 1} more` : '' }}</div>
          </div>
          <div class="min-w-0 text-[12.5px] text-ink-2 max-md:hidden"><div>{{ since(k.usedAt) }}</div><div v-if="k.usedIp" class="num truncate text-[12px]">{{ k.usedIp }}</div></div>
          <span class="text-[12.5px] text-ink-2 max-md:hidden">{{ until(k.expiresAt) }}</span>
          <span class="flex justify-end"><Menu v-if="!demo.on" :items="menu(k)" /></span>
        </div>
        <template #foot><More :shown="items.length" what="keys" :next="next" :loading="loading" :error="error" @more="more" @again="again" /></template>
      </Panel>
    </Loaded>

    <KeyDialog v-if="making" title="New key for the panel" body="It never has more access than you. If you lose your admin rights, so does the key." :admin="areas" start="admin.servers" :make="platformApi.makeKey" @made="((kind = 'application'), again())" @close="making = false" />

    <Dialog v-if="editing" title="Edit the key" body="What it may do can not be changed. Make a new key for that." :width="480" @close="editing = null">
      <div class="grid gap-4">
        <Field label="Name" :error="errors.name"><input v-model="f.name" class="field h-9" maxlength="64" /></Field>
        <Field label="Only from these addresses" hint="Leave empty for anywhere. One per line." :error="errors.allowedIps"><textarea v-model="f.ips" class="field min-h-[72px] py-2 font-mono text-[12.5px]" spellcheck="false" /></Field>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="editing = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!f.name.trim() || busy" @click="save"><Spin v-if="busy" />Save</button>
      </template>
    </Dialog>

    <Dialog v-if="revoking" :title="`Revoke ${revoking.name}?`" :body="`Whatever uses this key of ${revoking.owner.username} stops working right away. This can not be undone.`" @close="revoking = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="revoking = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="busy" @click="revoke"><Spin v-if="busy" />Revoke key</button>
      </template>
    </Dialog>
  </div>
</template>
