<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Empty from '../../components/ui/Empty.vue'
import Menu from '../../components/ui/Menu.vue'
import Select from '../../components/ui/Select.vue'
import Modal from '../../shell/ui/Dialog.vue'
import Card from '../../shell/ui/Card.vue'
import Check from '../../shell/ui/Check.vue'
import Cmd from '../../shell/ui/Cmd.vue'
import Field from '../../shell/ui/Field.vue'
import Note from '../../shell/ui/Note.vue'
import Spin from '../../shell/ui/Spin.vue'
import { apiKeys, type ApiKey } from '../../lib/app/account'
import { toast } from '../../lib/toast'
import Loaded from '../../components/skel/Loaded.vue'
import Bone from '../../components/skel/Bone.vue'
import { live, message } from '../../lib/api/client'
import { permissions } from '../../lib/api/contract'
import { accountApi, createKey, loadKeys } from '../../lib/api/account'

onMounted(() => live && loadKeys().catch((e) => toast({ title: 'Could not load your keys', body: message(e), tone: 'bad' })))

const liveScopes = [
  { id: 'servers:read', label: 'See servers', hint: 'Console, status, usage and activity', perms: [...permissions.console.filter((p) => p !== 'console.send'), ...permissions.usage, ...permissions.activity] },
  { id: 'servers:power', label: 'Start and stop servers', hint: 'Power actions and console commands', perms: [...permissions.power, 'console.send'] },
  { id: 'files', label: 'Files', hint: 'Read, write and upload', perms: [...permissions.files] },
  { id: 'backups', label: 'Backups', hint: 'Make, download and restore', perms: [...permissions.backups] },
  { id: '*', label: 'Everything', hint: 'Anything you can do yourself', perms: ['*'] },
]
const scopeLabel = (perms: string[]) => (perms.includes('*') ? 'everything' : liveScopes.filter((s) => s.perms.every((p) => perms.includes(p))).map((s) => s.id).join(', ') || `${perms.length} permissions`)

const scopeList = [
  { id: 'servers:read', label: 'See servers', hint: 'Status, players and usage' },
  { id: 'servers:power', label: 'Start and stop servers', hint: 'Power actions and console commands' },
  { id: 'files', label: 'Files', hint: 'Read, write and upload' },
  { id: 'backups', label: 'Backups', hint: 'Make, download and restore' },
  { id: 'account:read', label: 'Your account', hint: 'Name, email and settings, read only' },
]
const expiry = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: '365', label: '1 year' },
  { value: 'never', label: 'Never', hint: 'Not recommended' },
]

const open = ref(false)
const name = ref('')
const scopes = ref<Record<string, boolean>>({ 'servers:read': true })
const exp = ref('90')
const busy = ref(false)
const made = ref('')

function start() {
  name.value = ''
  scopes.value = { 'servers:read': true }
  exp.value = '90'
  made.value = ''
  open.value = true
}

async function createLive() {
  const picked = liveScopes.filter((s) => scopes.value[s.id]).flatMap((s) => s.perms)
  try {
    made.value = await createKey(name.value.trim(), picked.includes('*') ? ['*'] : [...new Set(picked)], exp.value)
  } catch (e) {
    toast({ title: 'Could not create the key', body: message(e), tone: 'bad' })
  } finally {
    busy.value = false
  }
}

function create() {
  if (!name.value.trim()) return
  busy.value = true
  if (live) return createLive()
  setTimeout(() => {
    const tail = Array.from({ length: 32 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('')
    made.value = `imp_live_${tail}`
    apiKeys.unshift({ id: Date.now(), name: name.value.trim(), prefix: made.value.slice(0, 13), scopes: Object.keys(scopes.value).filter((k) => scopes.value[k]), used: 'Never', expires: exp.value === 'never' ? 'Never' : `In ${exp.value} days` })
    busy.value = false
  }, 700)
}

function copyPrefix(p: string) {
  if (live) navigator.clipboard?.writeText(p).catch(() => {})
  toast({ title: 'Prefix copied', body: p })
}

async function revoke(k: ApiKey) {
  if (live) {
    try {
      await accountApi.removeKey(String(k.id))
      apiKeys.splice(apiKeys.indexOf(k), 1)
      toast({ title: `Revoked ${k.name}`, body: 'Anything using it stops working now.' })
    } catch (e) {
      toast({ title: `Could not revoke ${k.name}`, body: message(e), tone: 'bad' })
    }
    return
  }
  const i = apiKeys.indexOf(k)
  apiKeys.splice(i, 1)
  toast({ title: `Revoked ${k.name}`, body: 'Anything using it stops working now.', action: { label: 'Undo', run: () => apiKeys.splice(i, 0, k) } })
}
</script>

<template>
  <div class="grid gap-4">
    <Loaded id="acct-api">
      <template #skeleton>
        <div class="grid gap-4">
          <Card title="Your keys" body="A key can do what you can do, within the scopes you pick." flush>
            <template #actions><button class="btn btn-primary" tabindex="-1"><Ico name="plus" class="text-[14px]" />Create key</button></template>
            <ul class="divide-y divide-line">
              <li v-for="i in 2" :key="i" class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_150px_120px_32px]">
                <div class="min-w-0">
                  <div class="flex items-center text-[13.5px]">&#8203;<Bone class="h-3" :class="i === 1 ? 'w-24' : 'w-28'" /></div>
                  <div class="flex items-center text-[12.5px]">&#8203;<Bone class="h-2.5 w-56 max-w-full" /></div>
                </div>
                <div class="text-[12.5px] max-sm:hidden"><div class="text-ink-3">Last used</div><div class="flex items-center">&#8203;<Bone class="h-2.5 w-16" /></div></div>
                <div class="text-[12.5px] max-sm:hidden"><div class="text-ink-3">Expires</div><div class="flex items-center">&#8203;<Bone class="h-2.5 w-14" /></div></div>
                <span class="size-7" />
              </li>
            </ul>
            <template #foot>
              <span class="text-[12.5px] text-ink-3">Send it as <span class="font-mono text-[12px] text-ink-2">Authorization: Bearer imp_live_…</span></span>
              <span class="ml-auto flex items-center gap-1.5 text-[12.5px] font-medium text-ink">API docs<Ico name="popout" class="text-[13px]" /></span>
            </template>
          </Card>
        </div>
      </template>
      <div class="grid gap-4">
        <Card title="Your keys" body="A key can do what you can do, within the scopes you pick." flush>
          <template #actions><button class="btn btn-primary" @click="start"><Ico name="plus" class="text-[14px]" />Create key</button></template>
          <Empty v-if="!apiKeys.length" title="No keys yet" body="Make one for a Discord bot, a status page or your own scripts." />
          <TransitionGroup v-else tag="ul" name="row" class="divide-y divide-line">
            <li v-for="k in apiKeys" :key="k.id" class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_150px_120px_32px]">
              <div class="min-w-0">
                <div class="truncate text-[13.5px] font-medium">{{ k.name }}</div>
                <div class="truncate text-[12.5px] text-ink-3"><span class="font-mono text-[12px] text-ink-2">{{ k.prefix }}…</span> · {{ live ? scopeLabel(k.scopes) : k.scopes.join(', ') }}</div>
              </div>
              <div class="text-[12.5px] max-sm:hidden"><div class="text-ink-3">Last used</div><div class="text-ink-2">{{ k.used }}</div></div>
              <div class="text-[12.5px] max-sm:hidden"><div class="text-ink-3">Expires</div><div :class="k.expires === 'Never' ? 'text-warn' : 'text-ink-2'">{{ k.expires }}</div></div>
              <Menu :items="[{ label: 'Copy prefix', icon: 'copy', run: () => copyPrefix(k.prefix) }, { sep: true, label: '' }, { label: 'Revoke', icon: 'trash', danger: true, run: () => revoke(k) }]" />
            </li>
          </TransitionGroup>
          <template #foot>
            <span class="text-[12.5px] text-ink-3">Send it as <span class="font-mono text-[12px] text-ink-2">Authorization: Bearer {{ live ? 'imp_…' : 'imp_live_…' }}</span></span>
            <a href="#/404" class="ml-auto flex items-center gap-1.5 text-[12.5px] font-medium text-ink hover:text-accent">API docs<Ico name="popout" class="text-[13px]" /></a>
          </template>
        </Card>
      </div>
    </Loaded>

    <Modal v-if="open && !made" title="Create an API key" body="Give it only what it needs." :width="460" @close="open = false">
      <form class="grid gap-5" @submit.prevent="create">
        <Field label="Name" hint="So you remember what uses it."><input v-model="name" class="field h-9" placeholder="Discord bot" /></Field>
        <div>
          <div class="mb-2.5 text-[12.5px] font-medium text-ink-2">Scopes</div>
          <div class="grid gap-3 rounded-[var(--r-inner)] px-3.5 py-3.5 shadow-[inset_0_0_0_1px_var(--color-line)]">
            <Check v-for="s in live ? liveScopes : scopeList" :key="s.id" v-model="scopes[s.id]" :hint="s.hint">{{ s.label }} <span class="ml-1 font-mono text-[11.5px] text-ink-3">{{ s.id }}</span></Check>
          </div>
        </div>
        <Field label="Expires"><Select v-model="exp" class="h-9 w-full" :options="expiry" /></Field>
      </form>
      <template #foot>
        <button class="btn btn-quiet" @click="open = false">Cancel</button>
        <button class="btn btn-primary ml-auto" :disabled="!name.trim() || !Object.values(scopes).some(Boolean) || busy" @click="create"><Spin v-if="busy" />Create key</button>
      </template>
    </Modal>

    <Modal v-if="open && made" title="Your new key" :body="`“${apiKeys[0]?.name}” is ready.`" :width="480" @close="open = false">
      <Cmd :text="made" prompt="key" />
      <Note class="mt-3" tone="warn" title="Copy it now" body="You won't see it again. If you lose it, revoke it and make a new one." />
      <template #foot>
        <span class="text-[12.5px] text-ink-3">{{ live ? scopeLabel(apiKeys[0]?.scopes ?? []) : apiKeys[0]?.scopes.join(', ') }}</span>
        <button class="btn btn-primary ml-auto" @click="open = false">Done</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.row-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s var(--ease-out-soft);
}
.row-leave-to {
  opacity: 0;
  transform: translateX(8px);
}
</style>
