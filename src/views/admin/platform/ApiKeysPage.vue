<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Cmd from '../../../shell/ui/Cmd.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Field from '../../../shell/ui/Field.vue'
import Note from '../../../shell/ui/Note.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import TypeConfirm from '../../../shell/admin/ui/TypeConfirm.vue'
import { toast } from '../../../lib/toast'
import { appKeys, appScopes, type AppKey } from '../../../lib/admin/data'
import { seen } from '../../../lib/admin/ui'

const allScopes = appScopes.flatMap((g) => g.items.map((i) => i.id))
const cols = 'minmax(0,1.3fr) minmax(0,1.4fr) minmax(0,0.8fr) minmax(0,0.8fr) 32px'
const stale = (k: AppKey) => k.used > 30 * 1440

const open = ref(false)
const step = ref<'form' | 'shown'>('form')
const f = ref({ name: '', scopes: [] as string[], expires: '90', ips: '' })
const secret = ref('')
const nameTaken = computed(() => appKeys.some((k) => k.name.toLowerCase() === f.value.name.trim().toLowerCase()))
const ipsOk = computed(() => !f.value.ips.trim() || f.value.ips.split(/[\s,]+/).filter(Boolean).every((x) => /^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?$/.test(x)))
const valid = computed(() => f.value.name.trim() && !nameTaken.value && f.value.scopes.length && ipsOk.value)
const has = (s: string) => f.value.scopes.includes(s)
const set = (s: string, on: boolean) => (f.value.scopes = on ? [...f.value.scopes, s] : f.value.scopes.filter((x) => x !== s))
function preset(kind: 'read' | 'all' | 'none') {
  f.value.scopes = kind === 'none' ? [] : kind === 'all' ? [...allScopes] : allScopes.filter((s) => s.endsWith(':read'))
}

function start() {
  f.value = { name: '', scopes: allScopes.filter((s) => s.endsWith(':read')), expires: '90', ips: '' }
  step.value = 'form'
  open.value = true
}
function create() {
  if (!valid.value) return
  const rand = (n: number) => Array.from({ length: n }, () => 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 56)]).join('')
  const prefix = `imp_app_${rand(4)}`
  secret.value = `${prefix}_${rand(36)}`
  appKeys.unshift({ id: Date.now(), name: f.value.name.trim(), prefix, scopes: [...f.value.scopes], by: 'luckyz', created: 0, used: -1, expires: f.value.expires === 'never' ? 'Never' : `In ${f.value.expires} days`, ips: f.value.ips.trim() })
  step.value = 'shown'
}
function done() {
  open.value = false
  secret.value = ''
  toast({ title: 'Key made', body: 'Only its start is shown from now on.' })
}

const revoking = ref<AppKey | null>(null)
function revoke() {
  const k = revoking.value
  if (!k) return
  const i = appKeys.indexOf(k)
  appKeys.splice(i, 1)
  revoking.value = null
  toast({ title: `Revoked ${k.name}`, body: 'Anything using it gets an error from now on.', tone: 'info', action: { label: 'Undo', run: () => appKeys.splice(i, 0, k) } })
}
const scopeLabel = (id: string) => appScopes.flatMap((g) => g.items).find((i) => i.id === id)?.label ?? id
const summary = (k: AppKey) => {
  if (k.scopes.length === allScopes.length) return 'Everything'
  if (k.scopes.every((s) => s.endsWith(':read'))) return `Read only, ${k.scopes.length} areas`
  return k.scopes.map(scopeLabel).slice(0, 2).join(', ') + (k.scopes.length > 2 ? `, ${k.scopes.length - 2} more` : '')
}
</script>

<template>
  <div>
    <PageHead title="API keys" body="Keys for billing systems, bots and scripts that manage the whole panel. People make their own keys for their own servers in Account.">
      <button class="btn btn-primary" @click="start"><Ico name="plus" class="text-[15px]" />New key</button>
    </PageHead>

    <Loaded id="admin-apikeys">
      <template #skeleton><SkelTable :cols="cols" :n="5" :rows="4" :h="58" :toolbar="false" /></template>
      <Panel flush>
        <template #head><h2 class="h2">Application keys</h2><span class="num text-[12.5px] text-ink-3">{{ appKeys.length }}</span></template>
        <Empty v-if="!appKeys.length" title="No keys yet" body="Make one to connect WHMCS, Paymenter or your own scripts." />
        <template v-else>
          <div class="ahead h-9 items-center gap-4 border-b border-line px-4 text-[12px] text-ink-3" :style="{ '--cols': cols }"><span>Key</span><span>Can</span><span>Last used</span><span>Expires</span><span /></div>
          <TransitionGroup name="arow" tag="div">
            <div v-for="k in appKeys" :key="k.id" class="arow items-center gap-4 border-b border-line px-4 py-3 last:border-b-0" :style="{ '--cols': cols }">
              <div class="min-w-0">
                <div class="truncate text-[13px] font-medium">{{ k.name }}</div>
                <div class="truncate text-[12px] text-ink-3"><span class="font-mono text-[11.5px]">{{ k.prefix }}…</span> · by {{ k.by }}</div>
              </div>
              <div class="min-w-0 max-md:hidden">
                <div class="truncate text-[12.5px] text-ink-2" :title="k.scopes.map(scopeLabel).join(', ')">{{ summary(k) }}</div>
                <div v-if="k.ips" class="truncate font-mono text-[11.5px] text-ink-3">from {{ k.ips }}</div>
              </div>
              <span class="flex items-center gap-1.5 text-[12.5px] max-md:hidden" :class="stale(k) ? 'text-warn' : 'text-ink-2'"><Ico v-if="stale(k)" name="clock" class="text-[12px]" />{{ k.used < 0 ? 'Never' : k.used < 60 ? `${Math.max(1, k.used)} min ago` : seen(k.used) }}</span>
              <span class="text-[12.5px] text-ink-2 max-md:hidden">{{ k.expires }}</span>
              <span class="flex justify-end"><Menu :items="[{ label: 'Roll the secret', icon: 'restart', run: () => toast({ title: 'Not in this preview', tone: 'info' }) }, { sep: true, label: '' }, { label: 'Revoke', icon: 'trash', danger: true, run: () => (revoking = k) }]" /></span>
            </div>
          </TransitionGroup>
        </template>
        <template #foot><span class="pl-2 text-[12px] text-ink-3">{{ appKeys.filter(stale).length ? `${appKeys.filter(stale).length} key hasn’t been used in a month. Revoke it if nothing needs it.` : 'Every key has been used recently.' }}</span></template>
      </Panel>
    </Loaded>

    <Dialog v-if="open" :title="step === 'form' ? 'New application key' : 'Copy your key now'" :body="step === 'form' ? 'Give it only what it needs.' : 'This is the only time it’s shown. Store it somewhere safe, like your billing system’s settings.'" :width="540" @close="step === 'shown' ? done() : (open = false)">
      <template v-if="step === 'form'">
        <div class="scroll-thin -mx-5 grid max-h-[60vh] gap-4 overflow-y-auto px-5">
          <Field label="Name" :error="nameTaken ? 'Another key has this name.' : ''"><input v-model="f.name" class="field h-9" placeholder="WHMCS billing" /></Field>
          <div>
            <div class="mb-2 flex items-center gap-3 text-[12.5px]">
              <span class="font-medium text-ink-2">It can</span>
              <span class="ml-auto flex gap-3 text-[12px] text-ink-3"><button class="hover:text-ink" @click="preset('read')">Read only</button><button class="hover:text-ink" @click="preset('all')">Everything</button><button class="hover:text-ink" @click="preset('none')">Nothing</button></span>
            </div>
            <div class="divide-y divide-line rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
              <div v-for="g in appScopes" :key="g.group" class="grid gap-2 px-3.5 py-3 sm:grid-cols-[100px_minmax(0,1fr)]">
                <span class="text-[12.5px] font-medium">{{ g.group }}</span>
                <div class="grid gap-2">
                  <label v-for="s in g.items" :key="s.id" class="flex cursor-pointer items-center gap-3 text-[13px]">
                    <span class="flex-1">{{ s.label }}<span class="ml-2 font-mono text-[11px] text-ink-3">{{ s.id }}</span></span>
                    <Toggle :model-value="has(s.id)" @update:model-value="(v: boolean) => set(s.id, v)" />
                  </label>
                </div>
              </div>
            </div>
          </div>
          <div class="grid gap-3 sm:grid-cols-[160px_minmax(0,1fr)]">
            <Field label="Expires"><Select v-model="f.expires" class="h-9" :options="[{ value: '30', label: 'In 30 days' }, { value: '90', label: 'In 90 days' }, { value: '365', label: 'In a year' }, { value: 'never', label: 'Never' }]" /></Field>
            <Field label="Only from these IPs" hint="Optional. Split with commas." :error="ipsOk ? '' : 'Use IPs or ranges like 10.0.0.0/8.'"><input v-model="f.ips" class="field h-9 font-mono text-[12.5px]" placeholder="203.0.113.4, 10.0.0.0/8" spellcheck="false" /></Field>
          </div>
        </div>
      </template>
      <template v-else>
        <div class="grid gap-3">
          <Cmd :text="secret" />
          <Note tone="warn" title="It won’t be shown again" body="If you lose it, roll the secret or make a new key." />
        </div>
      </template>
      <template #foot>
        <template v-if="step === 'form'">
          <button class="btn btn-quiet h-8" @click="open = false">Cancel</button>
          <button class="btn btn-primary ml-auto h-8" :disabled="!valid" @click="create">Make key</button>
        </template>
        <button v-else class="btn btn-primary ml-auto h-8" @click="done">I’ve copied it</button>
      </template>
    </Dialog>

    <TypeConfirm v-if="revoking" :title="`Revoke ${revoking.name}?`" body="Whatever uses this key stops working straight away." :word="revoking.name" action="Revoke key" @close="revoking = null" @confirm="revoke" />
  </div>
</template>
