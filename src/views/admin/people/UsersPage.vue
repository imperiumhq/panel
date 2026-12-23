<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, nextTick, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Select from '../../../components/ui/Select.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Field from '../../../shell/ui/Field.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import More from '../../../shell/admin/ui/More.vue'
import Avatar from '../../../shell/admin/ui/Avatar.vue'
import { go } from '../../../lib/app/route'
import { canAdmin, createUser, errorFor, fieldErrors, setUserRole, updateUser } from '../../../lib/api/admin'
import { readPeople, sendInvite, sendResetLink } from '../../../lib/api/admin-people'
import LinkDialog from './LinkDialog.vue'
import SuspendDialog from './SuspendDialog.vue'
import Password from '../../../shell/ui/Password.vue'
import { toast } from '../../../lib/toast'
import { user as me } from '../../../lib/api/session'
import { peopleTotal, roles, type AdminUser } from '../../../lib/admin/data'
import { take } from '../../../lib/admin/nav'
import { seen } from '../../../lib/admin/ui'
import type { PeopleCounts } from '../../../lib/api/contract'
import { usePaged } from '../../../lib/api/paged'

const PAGE = 50
const q = ref('')
const status = ref<'all' | 'active' | 'suspended' | 'invited'>('all')
const role = ref(take('role') ?? 'all')
const twofa = ref('all')
const any = (v: string) => (v === 'all' ? undefined : v)
const { items: rows, extra, next, loading, loaded, error, more, again } = usePaged<AdminUser, { counts?: PeopleCounts }>(
  (cursor) => readPeople({ q: q.value.trim() || undefined, status: any(status.value), role: any(role.value), twoFactor: any(twofa.value), cursor, limit: PAGE }),
  () => [q.value.trim(), status.value, role.value, twofa.value],
)
const counts = computed(() => extra.value?.counts)
const everyone = computed(() => (counts.value ? counts.value.active + counts.value.invited + counts.value.suspended : undefined))
const total = computed(() => (status.value === 'all' ? everyone.value : counts.value?.[status.value]))
const filtered = computed(() => !!q.value.trim() || status.value !== 'all' || role.value !== 'all' || twofa.value !== 'all')
watch(extra, () => {
  if (!filtered.value && everyone.value !== undefined) peopleTotal.value = everyone.value
})
const refresh = () => rows.value.length <= PAGE && again()

const may = { edit: canAdmin('admin.users.edit'), access: canAdmin('admin.users.access') }
const reach = (u: AdminUser) => canAdmin('admin') || !u.role
const roleChoices = computed(() => (roles.length ? roles.map((r) => ({ value: r.id, label: r.name })) : [{ value: 'admin', label: 'Admin' }]))

const providerName = { discord: 'Discord', github: 'GitHub', google: 'Google' }
const cols = 'minmax(0,1.7fr) minmax(0,0.8fr) 70px minmax(0,0.9fr) 92px 32px'

const inviting = ref(take('invite') ?? false)
const mode = ref<'invite' | 'create'>('invite')
const f = ref({ email: '', name: '', role: '', password: '' })
const link = ref<{ what: 'invite' | 'reset'; name: string; reason: string; url?: string } | null>(null)
const suspending = ref<AdminUser | null>(null)
const nameOk = (n: string) => /^[a-z0-9_.-]{2,32}$/i.test(n.trim())
const emailOk = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value.email.trim()))
const valid = computed(() => emailOk.value && (mode.value === 'invite' || (nameOk(f.value.name) && f.value.password.length >= 10)))
const emailInput = ref<HTMLInputElement>()

function openInvite() {
  f.value = { email: '', name: '', role: '', password: '' }
  for (const k of Object.keys(fieldErrors)) delete fieldErrors[k]
  inviting.value = true
  nextTick(() => emailInput.value?.focus())
}
if (inviting.value) nextTick(() => emailInput.value?.focus())

const sending = ref(false)
async function send() {
  if (!valid.value || sending.value) return
  const e = f.value.email.trim()
  const username = mode.value === 'create' ? f.value.name.trim() : undefined
  sending.value = true
  const r = await createUser({ username, email: e, name: mode.value === 'create' ? f.value.name.trim() : undefined, admin: f.value.role === 'admin', password: mode.value === 'create' ? f.value.password : undefined })
  sending.value = false
  if (!r) return
  again()
  if (f.value.role && f.value.role !== 'admin') await setUserRole(r.user, f.value.role)
  inviting.value = false
  if (r.invite && !r.invite.sent) link.value = { what: 'invite', name: e, reason: r.invite.reason ?? 'Mail is not set up on this panel.', url: r.invite.url }
  else toast(r.invite ? { title: 'Invite sent', body: `${e} has 7 days to accept it.` } : { title: `Made ${r.user.name}`, body: `They can sign in with the password you chose.${r.user.confirmed ? '' : ' Their address still has to be confirmed.'}` })
}

async function mail(u: AdminUser, what: 'invite' | 'reset') {
  const r = await (what === 'invite' ? sendInvite(u) : sendResetLink(u))
  if (!r) return
  if (r.sent) toast({ title: what === 'invite' ? 'Invite sent again' : 'Reset link sent', body: u.email })
  else link.value = { what, name: u.name, reason: r.reason, url: r.url }
}

async function lift(u: AdminUser) {
  if (await updateUser(u, { suspended: false })) toast({ title: `Unsuspended ${u.name}`, body: 'They can sign in again.' }), refresh()
}
function items(u: AdminUser): MenuItem[] {
  return [
    { label: 'Open', icon: 'arrowright', run: () => go(`admin/users/${u.id}`) },
    ...(!reach(u) ? [] : u.status === 'invited' ? (may.edit ? [{ label: 'Send invite again', icon: 'mail' as const, run: () => mail(u, 'invite') }] : []) : may.access && u.status === 'active' ? [{ label: 'Send password reset', icon: 'key' as const, run: () => mail(u, 'reset') }] : []),
    { sep: true, label: '' },
    ...(u.id === Number(me.value?.id) || !may.edit || !reach(u) ? [] : [{ label: u.status === 'suspended' ? 'Unsuspend' : 'Suspend', icon: 'ban' as const, danger: u.status !== 'suspended', run: () => (u.status === 'suspended' ? lift(u) : (suspending.value = u)) }]),
  ]
}
</script>

<template>
  <div>
    <PageHead title="Users" body="Everyone with an account, and anyone who’s been invited.">
      <button v-if="may.edit" class="btn btn-primary" @click="openInvite"><Ico name="invite" class="text-[15px]" />Add someone</button>
    </PageHead>

    <Loaded :until="loaded">
      <template #skeleton><SkelTable :cols="cols" :n="6" :rows="10" :h="58" lead /></template>
      <Panel flush>
        <template #head>
          <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <label class="field field-wrap w-full sm:w-60">
              <Ico name="search" class="text-[14px] text-ink-3" />
              <input v-model="q" placeholder="Name, email or external ID" />
            </label>
            <div class="scroll-thin max-w-full overflow-x-auto">
              <Seg v-model="status" :options="[{ id: 'all', label: 'All', count: everyone }, { id: 'active', label: 'Active', count: counts?.active }, { id: 'invited', label: 'Invited', count: counts?.invited }, { id: 'suspended', label: 'Suspended', count: counts?.suspended }]" />
            </div>
            <Select v-model="role" class="w-[calc(50%-4px)] sm:w-[150px]" :options="[{ value: 'all', label: 'Any role' }, { value: 'staff', label: 'Any staff role' }, { value: 'none', label: 'No role' }, ...roleChoices]" />
            <Select v-model="twofa" class="w-[calc(50%-4px)] sm:w-[140px]" :options="[{ value: 'all', label: 'Any 2FA' }, { value: 'on', label: '2FA on' }, { value: 'off', label: '2FA off' }]" />
          </div>
        </template>

        <div class="ahead h-9 items-center gap-4 border-b border-line px-4 text-[12px] text-ink-3" :style="{ '--cols': cols }">
          <span>Person</span><span>Role</span><span>Servers</span><span>Last seen</span><span>Security</span><span />
        </div>
        <Empty v-if="!rows.length && !error" title="Nobody matches" body="Try a shorter search, or clear the filters." />
        <TransitionGroup name="arow" tag="div">
          <div v-for="u in rows" :key="u.id" class="arow cursor-pointer items-center gap-4 border-b border-line px-4 py-2.5 last:border-b-0 hov" :style="{ '--cols': cols }" @click="go(`admin/users/${u.id}`)">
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
              <Ico v-if="u.role === 'owner'" name="crown" class="text-[13px] text-warn" />{{ u.roleName ?? 'None' }}
            </span>
            <span class="num text-[12.5px] text-ink-2 max-md:hidden">{{ u.owns ?? 0 }}</span>
            <span class="flex items-center gap-2 text-[12.5px] text-ink-2 max-md:hidden"><StateIcon :tone="u.seen >= 0 && u.seen < 5 ? 'bg-good' : 'bg-edge'" />{{ seen(u.seen) }}</span>
            <span class="flex items-center gap-2.5 text-[12px] text-ink-3 max-md:hidden">
              <span class="flex items-center gap-1" :class="u.twofa ? 'text-ink-2' : 'text-ink-3'" :title="u.twofa ? 'Two-factor on' : 'No two-factor'"><Ico :name="u.twofa ? 'lock' : 'warning'" class="text-[12px]" :class="!u.twofa && u.role && 'text-warn'" />2FA</span>
              <span v-if="u.via" :title="`Signs in with ${providerName[u.via]}`">{{ providerName[u.via] }}</span>
            </span>
            <span class="flex justify-end" @click.stop><Menu :items="items(u)" /></span>
          </div>
        </TransitionGroup>
        <template #foot><More :shown="rows.length" :total="total" :what="total === 1 ? 'person' : 'people'" :next="next" :loading="loading" :error="error" @more="more" @again="again"><template v-if="counts?.staffWithoutTwoFactor">, {{ counts.staffWithoutTwoFactor }} on staff without 2FA</template></More></template>
      </Panel>
    </Loaded>

    <Dialog v-if="inviting" title="Add someone" :width="520" @close="inviting = false">
      <div class="grid gap-4">
        <Seg v-model="mode" size="md" :options="[{ id: 'invite', label: 'Send an invite' }, { id: 'create', label: 'Make the account' }]" />
        <p class="-mt-1 text-[12.5px] leading-[18px] text-ink-3">{{ mode === 'invite' ? 'They pick their own name and password from the link in the email. It works for 7 days.' : 'You choose the username and password, and tell them yourself. No email is sent.' }}</p>
        <Field label="Email" :error="errorFor('email')"><input ref="emailInput" v-model="f.email" type="email" class="field h-9" placeholder="name@example.com" @keydown.enter="send" /></Field>
        <Field v-if="mode === 'create'" label="Username" :error="f.name && !nameOk(f.name) ? '2 to 32 letters, numbers, dots, dashes or underscores.' : errorFor('username')"><input v-model="f.name" class="field h-9" spellcheck="false" /></Field>
        <Field v-if="mode === 'create'" label="Password" :error="errorFor('password')" hint="At least 10 characters."><Password v-model="f.password" placeholder="" autocomplete="new-password" :tall="false" /></Field>
        <Field v-if="canAdmin('admin')" label="Role" hint="Most people need no role. Roles are for staff.">
          <Select v-model="f.role" class="h-9" :options="[{ value: '', label: 'No role', hint: 'Uses only their own servers' }, ...roles.filter((r) => r.id !== 'owner').map((r) => ({ value: r.id, label: r.name, hint: r.desc }))]" :menu-width="340" />
        </Field>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="inviting = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!valid || sending" @click="send"><Ico :name="mode === 'invite' ? 'mail' : 'plus'" class="text-[14px]" />{{ mode === 'invite' ? 'Send invite' : 'Make account' }}</button>
      </template>
    </Dialog>
    <LinkDialog v-if="link" v-bind="link" @close="link = null" />
    <SuspendDialog v-if="suspending" :user="suspending" @close="((suspending = null), refresh())" />
  </div>
</template>
