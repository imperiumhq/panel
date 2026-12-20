<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, nextTick, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Field from '../../../shell/ui/Field.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import Avatar from '../../../shell/admin/ui/Avatar.vue'
import { go } from '../../../lib/app/route'
import { live } from '../../../lib/api/client'
import { createUser, errorFor, sendReset, setUserRole, updateUser } from '../../../lib/api/admin'
import { toast } from '../../../lib/toast'
import { roleOf, roles, serversOf, users, type AdminUser } from '../../../lib/admin/data'
import { take } from '../../../lib/admin/nav'
import { seen } from '../../../lib/admin/ui'

const q = ref('')
const status = ref<'all' | 'active' | 'suspended' | 'invited'>('all')
const role = ref('all')
const twofa = ref('all')

const shown = computed(() => {
  const t = q.value.trim().toLowerCase()
  return users.filter(
    (u) =>
      (status.value === 'all' || u.status === status.value) &&
      (role.value === 'all' || (role.value === 'none' ? !u.role : role.value === 'staff' ? !!u.role : u.role === role.value)) &&
      (twofa.value === 'all' || (twofa.value === 'on') === u.twofa) &&
      (!t || `${u.name} ${u.display} ${u.email}`.toLowerCase().includes(t)),
  )
})
const count = (s: string) => users.filter((u) => u.status === s).length

const providerName = { discord: 'Discord', github: 'GitHub', google: 'Google' }
const cols = 'minmax(0,1.7fr) minmax(0,0.8fr) 70px minmax(0,0.9fr) 92px 32px'

const inviting = ref(take('invite') ?? false)
const mode = ref<'invite' | 'create'>('invite')
const f = ref({ email: '', name: '', role: '', servers: 3, memory: 12, disk: 60, password: true })
const emailOk = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value.email.trim()))
const taken = computed(() => users.some((u) => u.email.toLowerCase() === f.value.email.trim().toLowerCase()))
const nameTaken = computed(() => !!f.value.name && users.some((u) => u.name.toLowerCase() === f.value.name.trim().toLowerCase()))
const valid = computed(() => emailOk.value && !taken.value && (mode.value === 'invite' || (/^[a-z0-9_]{3,16}$/i.test(f.value.name) && !nameTaken.value)))
const emailInput = ref<HTMLInputElement>()

function openInvite() {
  f.value = { email: '', name: '', role: '', servers: 3, memory: 12, disk: 60, password: true }
  inviting.value = true
  nextTick(() => emailInput.value?.focus())
}
if (inviting.value) nextTick(() => emailInput.value?.focus())

async function send() {
  if (!valid.value) return
  const e = f.value.email.trim()
  if (live) {
    const username = mode.value === 'create' ? f.value.name.trim() : e.split('@')[0].replace(/[^a-z0-9_.-]/gi, '').slice(0, 32) || 'user'
    const r = await createUser({ username, email: e, name: mode.value === 'create' ? f.value.name.trim() : undefined, admin: f.value.role === 'admin' })
    if (!r) return
    if (f.value.role && f.value.role !== 'admin') await setUserRole(r.user, f.value.role)
    inviting.value = false
    const url = r.invite?.url
    toast(
      {
        title: mode.value === 'invite' ? (r.invite?.sent ? 'Invite sent' : 'Invite made') : `Made ${r.user.name}`,
        body: r.invite?.sent ? `${e} has 7 days to choose a password.` : url ? 'Mail is not set up, so copy the link and send it yourself.' : undefined,
        action: url ? { label: 'Copy link', run: () => navigator.clipboard.writeText(url).catch(() => {}) } : undefined,
      },
      url ? 12000 : 3600,
    )
    return
  }
  const u: AdminUser = {
    id: Math.max(...users.map((x) => x.id)) + 1,
    name: mode.value === 'create' ? f.value.name.trim() : e.split('@')[0].replace(/[^a-z0-9_]/gi, ''),
    display: mode.value === 'create' ? f.value.name.trim() : '',
    email: e,
    role: f.value.role || null,
    status: mode.value === 'invite' ? 'invited' : 'active',
    twofa: false,
    passkeys: 0,
    joined: 0,
    seen: -1,
    limit: { servers: f.value.servers, memory: f.value.memory, disk: f.value.disk },
    sessions: [],
  }
  users.unshift(u)
  inviting.value = false
  toast({
    title: mode.value === 'invite' ? 'Invite sent' : `Made ${u.name}`,
    body: mode.value === 'invite' ? `${e} has 7 days to accept.` : f.value.password ? `They get an email to set a password.` : undefined,
    action: { label: 'Undo', run: () => users.splice(users.indexOf(u), 1) },
  })
}

async function suspend(u: AdminUser) {
  if (live) {
    const on = u.status !== 'suspended'
    if (await updateUser(u, { suspended: on })) toast({ title: on ? `Suspended ${u.name}` : `Unsuspended ${u.name}`, body: on ? 'They were signed out everywhere.' : 'They can sign in again.' })
    return
  }
  const before = u.status
  u.status = u.status === 'suspended' ? 'active' : 'suspended'
  toast({ title: u.status === 'suspended' ? `Suspended ${u.name}` : `Unsuspended ${u.name}`, body: u.status === 'suspended' ? 'They were signed out and their servers stopped.' : 'They can sign in again.', action: { label: 'Undo', run: () => (u.status = before) } })
}
function items(u: AdminUser): MenuItem[] {
  return [
    { label: 'Open', icon: 'arrowright', run: () => go(`admin/users/${u.id}`) },
    ...(u.status === 'invited'
      ? [{ label: 'Send invite again', icon: 'mail' as const, run: () => (live ? sendReset(u, 'Invite sent again') : toast({ title: 'Invite sent again', body: u.email })) }]
      : [{ label: 'Send password reset', icon: 'key' as const, run: () => (live ? sendReset(u, 'Reset link sent') : toast({ title: 'Reset link sent', body: u.email })) }]),
    { sep: true, label: '' },
    ...(u.role === 'owner' ? [] : [{ label: u.status === 'suspended' ? 'Unsuspend' : 'Suspend', icon: 'ban' as const, danger: u.status !== 'suspended', run: () => suspend(u) }]),
  ]
}
</script>

<template>
  <div>
    <PageHead title="Users" body="Everyone with an account, and anyone who’s been invited.">
      <button class="btn btn-primary" @click="openInvite"><Ico name="invite" class="text-[15px]" />Add someone</button>
    </PageHead>

    <Loaded id="admin-users">
      <template #skeleton><SkelTable :cols="cols" :n="6" :rows="10" :h="58" lead /></template>
      <Panel flush>
        <template #head>
          <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <label class="field field-wrap w-full sm:w-60">
              <Ico name="search" class="text-[14px] text-ink-3" />
              <input v-model="q" placeholder="Name or email" />
            </label>
            <div class="scroll-thin max-w-full overflow-x-auto">
              <Seg v-model="status" :options="[{ id: 'all', label: 'All', count: users.length }, { id: 'active', label: 'Active', count: count('active') }, { id: 'invited', label: 'Invited', count: count('invited') }, { id: 'suspended', label: 'Suspended', count: count('suspended') }]" />
            </div>
            <Select v-model="role" class="w-[calc(50%-4px)] sm:w-[150px]" :options="[{ value: 'all', label: 'Any role' }, { value: 'staff', label: 'Any staff role' }, { value: 'none', label: 'No role' }, ...roles.map((r) => ({ value: r.id, label: r.name }))]" />
            <Select v-model="twofa" class="w-[calc(50%-4px)] sm:w-[140px]" :options="[{ value: 'all', label: 'Any 2FA' }, { value: 'on', label: '2FA on' }, { value: 'off', label: '2FA off' }]" />
          </div>
        </template>

        <div class="ahead h-9 items-center gap-4 border-b border-line px-4 text-[12px] text-ink-3" :style="{ '--cols': cols }">
          <span>Person</span><span>Role</span><span>Servers</span><span>Last seen</span><span>Security</span><span />
        </div>
        <Empty v-if="!shown.length" title="Nobody matches" body="Try a shorter search, or clear the filters." />
        <TransitionGroup name="arow" tag="div">
          <div v-for="u in shown" :key="u.id" class="arow cursor-pointer items-center gap-4 border-b border-line px-4 py-2.5 last:border-b-0 hov" :style="{ '--cols': cols }" @click="go(`admin/users/${u.id}`)">
            <div class="flex min-w-0 items-center gap-3">
              <Avatar :name="u.display || u.name" :dim="u.status === 'invited'" :strong="u.role === 'owner'" />
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 text-[13px] font-medium">
                  <span class="truncate" :class="u.status !== 'active' && 'text-ink-2'">{{ u.status === 'invited' ? u.email : u.name }}</span>
                  <span v-if="u.status === 'suspended'" class="flex items-center gap-1 text-[12px] font-normal text-bad"><Ico name="ban" class="text-[12px]" />Suspended</span>
                </div>
                <div class="truncate text-[12px] text-ink-3">{{ u.status === 'invited' ? 'Invite sent, not accepted yet' : u.email }}</div>
              </div>
            </div>
            <span class="flex min-w-0 items-center gap-1.5 text-[12.5px] max-md:hidden" :class="u.role ? 'text-ink' : 'text-ink-3'">
              <Ico v-if="u.role === 'owner'" name="crown" class="text-[13px] text-warn" />{{ roleOf(u.role)?.name ?? 'None' }}
            </span>
            <span class="num text-[12.5px] text-ink-2 max-md:hidden">{{ serversOf(u.id).length }}</span>
            <span class="flex items-center gap-2 text-[12.5px] text-ink-2 max-md:hidden"><StateIcon :tone="u.seen >= 0 && u.seen < 5 ? 'bg-good' : 'bg-edge'" />{{ seen(u.seen) }}</span>
            <span class="flex items-center gap-2.5 text-[12px] text-ink-3 max-md:hidden">
              <span class="flex items-center gap-1" :class="u.twofa ? 'text-ink-2' : 'text-ink-3'" :title="u.twofa ? 'Two-factor on' : 'No two-factor'"><Ico :name="u.twofa ? 'lock' : 'warning'" class="text-[12px]" :class="!u.twofa && u.role && 'text-warn'" />2FA</span>
              <span v-if="u.via" :title="`Signs in with ${providerName[u.via]}`">{{ providerName[u.via] }}</span>
            </span>
            <span class="flex justify-end" @click.stop><Menu :items="items(u)" /></span>
          </div>
        </TransitionGroup>
        <template #foot><span class="num pl-2 text-[12px] text-ink-3">{{ shown.length }} of {{ users.length }} people · {{ users.filter((u) => u.role && !u.twofa).length }} staff without 2FA</span></template>
      </Panel>
    </Loaded>

    <Dialog v-if="inviting" title="Add someone" :width="520" @close="inviting = false">
      <div class="grid gap-4">
        <Seg v-model="mode" size="md" :options="[{ id: 'invite', label: 'Send an invite' }, { id: 'create', label: 'Make the account' }]" />
        <p class="-mt-1 text-[12.5px] leading-[18px] text-ink-3">{{ mode === 'invite' ? 'They pick their own name and password from the link in the email.' : 'You choose the username. They can change their password later.' }}</p>
        <Field label="Email" :error="taken ? 'Someone already uses this email.' : errorFor('email')"><input ref="emailInput" v-model="f.email" type="email" class="field h-9" placeholder="name@example.com" @keydown.enter="send" /></Field>
        <Field v-if="mode === 'create'" label="Username" :error="nameTaken ? 'Taken.' : f.name && !/^[a-z0-9_]{3,16}$/i.test(f.name) ? '3 to 16 letters, numbers or _.' : errorFor('username')"><input v-model="f.name" class="field h-9" spellcheck="false" /></Field>
        <Field label="Role" hint="Most people need no role. Roles are for staff.">
          <Select v-model="f.role" class="h-9" :options="[{ value: '', label: 'No role', hint: 'Uses only their own servers' }, ...roles.filter((r) => r.id !== 'owner').map((r) => ({ value: r.id, label: r.name, hint: r.desc }))]" :menu-width="340" />
        </Field>
        <div v-if="!f.role && !live" class="grid grid-cols-3 gap-2">
          <Field label="Servers"><input v-model.number="f.servers" type="number" min="0" class="field num h-9" /></Field>
          <Field label="Memory"><label class="field field-wrap h-9"><input v-model.number="f.memory" type="number" min="0" class="num" /><span class="text-[12px] text-ink-3">GB</span></label></Field>
          <Field label="Disk"><label class="field field-wrap h-9"><input v-model.number="f.disk" type="number" min="0" class="num" /><span class="text-[12px] text-ink-3">GB</span></label></Field>
        </div>
        <label v-if="mode === 'create' && !live" class="flex cursor-pointer items-center gap-3 text-[13px]"><Toggle v-model="f.password" /><span>Email them a link to set a password</span></label>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="inviting = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!valid" @click="send"><Ico :name="mode === 'invite' ? 'mail' : 'plus'" class="text-[14px]" />{{ mode === 'invite' ? 'Send invite' : 'Make account' }}</button>
      </template>
    </Dialog>
  </div>
</template>
