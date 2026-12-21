<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, reactive, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Bone from '../../../components/skel/Bone.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import SkelHead from '../../../shell/admin/ui/SkelHead.vue'
import DeleteUserDialog from './DeleteUserDialog.vue'
import LinkDialog from './LinkDialog.vue'
import SuspendDialog from './SuspendDialog.vue'
import UserKeys from './UserKeys.vue'
import UserLimits from './UserLimits.vue'
import UserSessions from './UserSessions.vue'
import Avatar from '../../../shell/admin/ui/Avatar.vue'
import { go } from '../../../lib/app/route'
import { user as me } from '../../../lib/api/session'
import { demo } from '../../../lib/api/demo'
import { canAdmin, errorFor, resetTwoFactor, setUserRole, updateUser } from '../../../lib/api/admin'
import { sendInvite, sendResetLink, signInAs, usePerson } from '../../../lib/api/admin-people'
import { useAudit } from '../../../lib/api/admin-audit'
import { toast } from '../../../lib/toast'
import { nodeOf, roleOf, roles, serversOf } from '../../../lib/admin/data'
import { goWith, sub } from '../../../lib/admin/nav'
import { days, seen, serverDot, serverText, softwareName } from '../../../lib/admin/ui'

const id = Number(sub.value)
const { person: u, gone, error, load } = usePerson(sub.value)
const may = { edit: canAdmin('admin.users.edit'), access: canAdmin('admin.users.access'), remove: canAdmin('admin.users.delete'), servers: canAdmin('admin.servers.read'), make: canAdmin('admin.servers.create') }
const reach = computed(() => self.value || canAdmin('admin') || !u.value?.role)
const owned = computed(() => serversOf(id))
const isAdmin = computed(() => u.value?.role === 'admin')
const self = computed(() => id === Number(me.value?.id))
const mayAct = computed(() => canAdmin('admin') && !demo.on && !self.value && !u.value?.role && u.value?.status === 'active')

const d = reactive({ display: '', email: '', name: '', role: '', externalId: '', note: '' })
function sync() {
  const x = u.value
  if (x) Object.assign(d, { display: x.display, email: x.email, name: x.name, role: x.role ?? '', externalId: x.externalId ?? '', note: x.note ?? '' })
}
watch(u, sync, { immediate: true })
const roleOptions = computed(() => {
  const list = roles.length ? roles.map((r) => ({ value: r.id, label: r.name, hint: `${r.perms.length} rights` })) : u.value?.role ? [{ value: u.value.role, label: u.value.roleName ?? 'Staff' }] : []
  return [{ value: '', label: 'No role' }, ...list]
})
const dirty = computed(() => {
  const x = u.value
  return !!x && (d.display !== x.display || d.email !== x.email || d.name !== x.name || d.role !== (x.role ?? '') || d.externalId !== (x.externalId ?? '') || d.note !== (x.note ?? ''))
})
async function save() {
  const x = u.value
  if (!x) return
  const full = canAdmin('admin')
  const ok = await updateUser(x, { name: d.display.trim() || d.name.trim(), username: d.name.trim(), email: d.email.trim(), externalId: d.externalId.trim() || null, note: d.note.trim(), ...(full ? { admin: d.role === 'admin' } : {}) })
  if (ok && full && d.role !== 'admin' && (x.role ?? '') !== d.role && !(await setUserRole(x, d.role || null))) return sync()
  if (ok) toast({ title: `Saved ${x.name}` })
  sync()
}

const { items: logged } = useAudit(() => (u.value ? { q: u.value.name, limit: 50 } : null))
const history = computed(() => logged.value.filter((a) => a.who === u.value?.name || a.target === u.value?.name).slice(0, 6))
const minutes = (at: Date) => Math.max(0, Math.round((Date.now() - at.getTime()) / 60_000))

const suspending = ref(false)
async function lift() {
  const x = u.value
  if (x && (await updateUser(x, { suspended: false }))) toast({ title: `Unsuspended ${x.name}`, body: 'They can sign in again.' })
}

const link = ref<{ what: 'invite' | 'reset'; name: string; reason: string; url?: string } | null>(null)
async function mail(what: 'invite' | 'reset') {
  const x = u.value
  const r = x && (await (what === 'invite' ? sendInvite(x) : sendResetLink(x)))
  if (!x || !r) return
  if (r.sent) toast({ title: what === 'invite' ? 'Invite sent again' : 'Reset link sent', body: x.email })
  else link.value = { what, name: x.name, reason: r.reason, url: r.url }
}
async function confirmEmail() {
  const x = u.value
  if (x && (await updateUser(x, { emailVerified: true }))) toast({ title: 'Marked as confirmed', body: x.email })
}

async function reset2fa() {
  const x = u.value
  if (!x) return
  if (await resetTwoFactor(x)) toast({ title: 'Two-factor turned off', body: `${x.name} can set it up again from their account.`, tone: 'info' })
}

const deleting = ref(false)
</script>

<template>
  <div>
    <div v-if="gone" class="sheet mt-9">
      <Empty title="No one with that ID" body="They may have been deleted."><button class="btn btn-quiet" @click="go('admin/users')">Back to users</button></Empty>
    </div>
    <div v-else-if="!u && error" class="sheet mt-9">
      <Empty title="Can't load this person" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
    </div>
    <Loaded v-else :until="!!u">
      <template #skeleton>
        <SkelHead back icon :actions="2" />
        <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div class="grid content-start gap-4"><div v-for="i in 2" :key="i" class="sheet p-5"><Bone class="h-3 w-28" /><div class="mt-6 grid gap-5"><Bone v-for="j in 4" :key="j" class="h-8 w-full" /></div></div></div>
          <div class="grid content-start gap-4"><div v-for="i in 3" :key="i" class="sheet h-[170px] p-5"><Bone class="h-3 w-20" /></div></div>
        </div>
      </template>

      <template v-if="u">
      <PageHead :title="u.display || u.name" :back="{ n: 'Users', to: 'admin/users' }">
        <template #icon><Avatar :name="u.display || u.name" :size="34" :strong="isAdmin" :dim="u.status === 'invited'" /></template>
        <template #status>
          <span class="flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium" :class="u.status === 'suspended' ? 'text-bad' : 'text-ink-2'">
            <StateIcon :tone="u.status === 'active' ? (u.seen >= 0 && u.seen < 5 ? 'bg-good' : 'bg-edge') : u.status === 'suspended' ? 'bg-bad' : 'bg-warn'" />
            {{ u.status === 'active' ? seen(u.seen) : u.status === 'suspended' ? 'Suspended' : 'Invited' }}
          </span>
        </template>
        <template #body>@{{ u.name }} · {{ u.roleName ?? 'No role' }} · joined {{ days(u.joined).toLowerCase() }}</template>
        <button v-if="mayAct" class="btn btn-quiet" @click="signInAs(u)"><Ico name="eye" class="text-[14px]" />Sign in as them</button>
        <button v-if="u.status === 'invited' && may.edit && reach" class="btn btn-quiet" @click="mail('invite')"><Ico name="mail" class="text-[14px]" />Send invite again</button>
        <button v-if="!self && may.edit && reach" class="btn btn-quiet" @click="u.status === 'suspended' ? lift() : (suspending = true)"><Ico :name="u.status === 'suspended' ? 'play' : 'ban'" class="text-[14px]" />{{ u.status === 'suspended' ? 'Unsuspend' : 'Suspend' }}</button>
      </PageHead>

      <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
          <Panel flush :lock="!may.edit || !reach">
            <template #head><h2 class="h2">Account</h2></template>
            <div class="divide-y divide-line">
              <Row label="Display name"><input v-model="d.display" class="field h-9 w-full" /></Row>
              <Row label="Username"><input v-model="d.name" class="field h-9 w-full" spellcheck="false" /><p v-if="errorFor('username')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('username') }}</p></Row>
              <Row label="Email" :hint="u.via ? `Signs in with ${u.via[0].toUpperCase() + u.via.slice(1)} too` : undefined"><input v-model="d.email" type="email" class="field h-9 w-full" :disabled="!may.access" /><p v-if="!u.confirmed && u.status !== 'invited'" class="mt-1.5 text-[12.5px] text-ink-2">Not confirmed yet. <button v-if="may.access" type="button" class="font-medium text-ink hover:text-accent" @click="confirmEmail">Mark as confirmed</button></p><p v-if="errorFor('email')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('email') }}</p></Row>
              <Row label="Role" :hint="roleOf(d.role)?.desc ?? 'Only uses their own servers.'">
                <Select v-model="d.role" class="h-9 w-full" :disabled="self || !canAdmin('admin')" :menu-width="340" :options="roleOptions" />
              </Row>
              <Row label="External ID" hint="The number of this person in your billing system."><input v-model="d.externalId" class="field h-9 w-full font-mono text-[12.5px]" maxlength="191" spellcheck="false" /><p v-if="errorFor('externalId')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('externalId') }}</p></Row>
              <Row label="Note" hint="Only staff see it."><textarea v-model="d.note" class="field min-h-[72px] w-full py-2 leading-[19px]" maxlength="2000" /></Row>
            </div>
            <template #foot>
              <span class="pl-2 text-[12px] text-ink-3">{{ dirty ? 'Not saved yet' : 'Up to date' }}</span>
              <button class="btn btn-quiet ml-auto h-8" :disabled="!dirty" @click="sync">Discard</button>
              <button class="btn btn-primary h-8" :disabled="!dirty" @click="save">Save</button>
            </template>
          </Panel>

          <Panel v-if="may.servers" flush>
            <template #head><h2 class="h2">Servers</h2><span class="num text-[12.5px] text-ink-3">{{ u.owns ?? owned.length }}</span></template>
            <template v-if="may.make" #actions><button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="goWith('admin/servers/new', { owner: u!.name })"><Ico name="plus" class="text-[13px]" />Make one for them</button></template>
            <div v-if="!owned.length" class="px-4 py-8 text-center text-[12.5px] text-ink-3">No servers yet.</div>
            <button v-for="s in owned" :key="s.id" class="flex w-full items-center gap-3 border-b border-line px-4 py-2.5 text-left last:border-b-0 hov" @click="go(`admin/servers/${s.id}`)">
              <ServerIcon :game="s.game" :loader="s.software" :size="24" />
              <span class="min-w-0 flex-1"><span class="block truncate text-[13px] font-medium">{{ s.name }}</span><span class="block truncate text-[12px] text-ink-3">{{ softwareName(s.game, s.software) }} · {{ nodeOf(s.node)?.name }}</span></span>
              <span class="num text-[12px] text-ink-3 max-sm:hidden">{{ s.memory }} GB</span>
              <span class="flex w-24 items-center gap-2 text-[12.5px] text-ink-2"><StateIcon :tone="serverDot[s.status]" />{{ serverText[s.status] }}</span>
            </button>
          </Panel>

          <UserLimits v-if="reach" :id="u.id" :key="`${u.id}:${u.role}`" :name="u.name" :self="self" />

          <Panel v-if="canAdmin('admin.audit')" flush>
            <template #head><h2 class="h2">Recent activity</h2></template>
            <template #actions><button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="go('admin/audit')">Audit log<Ico name="right" class="text-[13px]" /></button></template>
            <div v-if="!history.length" class="px-4 py-8 text-center text-[12.5px] text-ink-3">Nothing logged yet.</div>
            <div v-for="a in history" :key="a.id" class="flex items-center gap-3 border-b border-line px-4 py-2.5 text-[12.5px] last:border-b-0">
              <span class="min-w-0 flex-1 truncate"><span class="font-medium">{{ a.who }}</span>{{ ' ' + a.text }}<span v-if="a.target" class="font-medium">{{ ' ' + a.target }}</span></span>
              <span class="shrink-0 text-ink-3">{{ minutes(a.at) < 5 ? 'Just now' : seen(minutes(a.at)) }}</span>
            </div>
          </Panel>
        </div>

        <div class="grid h-max min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:sticky lg:top-[76px]">
          <Panel title="Security" flush>
            <div class="divide-y divide-line text-[12.5px]">
              <div class="flex items-center gap-3 px-4 py-3">
                <Ico :name="u.twofa ? 'lock' : 'warning'" class="text-[14px]" :class="u.twofa ? 'text-good' : u.role ? 'text-warn' : 'text-ink-3'" />
                <span class="min-w-0 flex-1"><span class="block font-medium">{{ u.twofa ? 'Two-factor on' : 'No two-factor' }}</span><span class="block text-ink-3">{{ u.twofa ? 'Authenticator app' : u.role ? 'Staff should have it on' : 'Optional for people without a role' }}</span></span>
                <button v-if="u.twofa && may.access && reach" class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="reset2fa">Reset</button>
              </div>
              <div v-if="may.access && reach" class="flex items-center gap-3 px-4 py-3">
                <Ico name="key" class="text-[14px] text-ink-3" />
                <span class="min-w-0 flex-1 font-medium">Password</span>
                <button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" :disabled="u.status !== 'active'" @click="mail('reset')">Send reset</button>
              </div>
            </div>
          </Panel>

          <template v-if="reach">
            <UserSessions :user="u" :may="may.access" />
            <UserKeys :user="u" :may="may.access && !demo.on" />
          </template>

          <Panel v-if="u.status === 'suspended' && u.reason" title="Why they are suspended"><p class="text-[13px] leading-[19px] text-ink-2">{{ u.reason }}</p></Panel>

          <Panel v-if="!self && may.remove && reach" flush>
            <div class="flex items-center gap-3 px-4 py-3.5">
              <div class="min-w-0 flex-1"><div class="text-[13px] font-medium text-bad">Delete account</div><div class="text-[12px] text-ink-3">{{ (u.owns ?? 0) ? 'You choose what happens to their servers' : 'They own no servers' }}</div></div>
              <button class="btn btn-quiet h-8 text-bad" @click="deleting = true"><Ico name="trash" class="text-[14px]" />Delete</button>
            </div>
          </Panel>
        </div>
      </div>

      <DeleteUserDialog v-if="deleting" :user="u" :servers="Math.max(owned.length, u.owns ?? 0)" @close="deleting = false" />
      <SuspendDialog v-if="suspending" :user="u" @close="suspending = false" />
      <LinkDialog v-if="link" v-bind="link" @close="link = null" />
      </template>
    </Loaded>
  </div>
</template>
