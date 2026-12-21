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
import TypeConfirm from '../../../shell/admin/ui/TypeConfirm.vue'
import Avatar from '../../../shell/admin/ui/Avatar.vue'
import { go } from '../../../lib/app/route'
import { user as me } from '../../../lib/api/session'
import { canAdmin, deleteUser, endSessions, errorFor, resetTwoFactor, sendReset, setUserRole, updateUser } from '../../../lib/api/admin'
import { useAudit } from '../../../lib/api/admin-audit'
import { toast } from '../../../lib/toast'
import { nodeOf, roleOf, roles, serversOf, userOf } from '../../../lib/admin/data'
import { goWith, sub } from '../../../lib/admin/nav'
import { days, seen, serverDot, serverText, softwareName } from '../../../lib/admin/ui'

const id = Number(sub.value)
const u = computed(() => userOf(id))
const owned = computed(() => serversOf(id))
const isOwner = computed(() => u.value?.role === 'owner')

const d = reactive({ display: '', email: '', name: '', role: '' })
function sync() {
  const x = u.value
  if (x) Object.assign(d, { display: x.display, email: x.email, name: x.name, role: x.role ?? '' })
}
watch(u, sync, { immediate: true })
const dirty = computed(() => {
  const x = u.value
  return !!x && (d.display !== x.display || d.email !== x.email || d.name !== x.name || d.role !== (x.role ?? ''))
})
async function save() {
  const x = u.value
  if (!x) return
  const full = canAdmin('admin')
  const ok = await updateUser(x, { name: d.display.trim() || d.name.trim(), username: d.name.trim(), email: d.email.trim(), ...(full ? { admin: d.role === 'admin' } : {}) })
  if (ok && full && d.role !== 'admin' && (x.role ?? '') !== d.role && !(await setUserRole(x, d.role || null))) return sync()
  if (ok) toast({ title: `Saved ${x.name}` })
  sync()
}

const { items: logged } = useAudit(() => (u.value ? { q: u.value.name, limit: 50 } : null))
const history = computed(() => logged.value.filter((a) => a.who === u.value?.name || a.target === u.value?.name).slice(0, 6))
const minutes = (at: Date) => Math.max(0, Math.round((Date.now() - at.getTime()) / 60_000))

async function suspend() {
  const x = u.value
  if (!x) return
  const on = x.status !== 'suspended'
  if (await updateUser(x, { suspended: on })) toast({ title: on ? `Suspended ${x.name}` : `Unsuspended ${x.name}`, body: on ? 'Signed out everywhere. Their servers stay as they are.' : 'They can sign in again.' })
}

async function endAll() {
  const x = u.value
  if (!x) return
  const r = await endSessions(x)
  if (r) toast({ title: `Signed ${x.name} out everywhere`, body: `${r.ended} ${r.ended === 1 ? 'session' : 'sessions'} ended.` })
}
async function reset2fa() {
  const x = u.value
  if (!x) return
  if (await resetTwoFactor(x)) toast({ title: 'Two-factor turned off', body: `${x.name} can set it up again from their account.`, tone: 'info' })
}

const deleting = ref(false)
async function remove() {
  const x = u.value
  if (!x) return
  deleting.value = false
  const n = owned.value.length
  if (!(await deleteUser(x, n && me.value ? Number(me.value.id) : undefined))) return
  go('admin/users')
  toast({ title: `Deleted ${x.name}`, body: n ? `Their ${n} servers went to you.` : undefined })
}
</script>

<template>
  <div>
    <div v-if="!u" class="sheet mt-9">
      <Empty title="No one with that ID" body="They may have been deleted."><button class="btn btn-quiet" @click="go('admin/users')">Back to users</button></Empty>
    </div>
    <Loaded v-else>
      <template #skeleton>
        <SkelHead back icon :actions="2" />
        <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div class="grid content-start gap-4"><div v-for="i in 2" :key="i" class="sheet p-5"><Bone class="h-3 w-28" /><div class="mt-6 grid gap-5"><Bone v-for="j in 4" :key="j" class="h-8 w-full" /></div></div></div>
          <div class="grid content-start gap-4"><div v-for="i in 3" :key="i" class="sheet h-[170px] p-5"><Bone class="h-3 w-20" /></div></div>
        </div>
      </template>

      <PageHead :title="u.display || u.name" :back="{ n: 'Users', to: 'admin/users' }">
        <template #icon><Avatar :name="u.display || u.name" :size="34" :strong="isOwner" :dim="u.status === 'invited'" /></template>
        <template #status>
          <span class="flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium" :class="u.status === 'suspended' ? 'text-bad' : 'text-ink-2'">
            <StateIcon :tone="u.status === 'active' ? (u.seen >= 0 && u.seen < 5 ? 'bg-good' : 'bg-edge') : u.status === 'suspended' ? 'bg-bad' : 'bg-warn'" />
            {{ u.status === 'active' ? seen(u.seen) : u.status === 'suspended' ? 'Suspended' : 'Invited' }}
          </span>
        </template>
        <template #body>@{{ u.name }} · {{ roleOf(u.role)?.name ?? 'No role' }} · joined {{ days(u.joined).toLowerCase() }}</template>
        <template v-if="!isOwner">
          <button class="btn btn-quiet" @click="suspend"><Ico :name="u.status === 'suspended' ? 'play' : 'ban'" class="text-[14px]" />{{ u.status === 'suspended' ? 'Unsuspend' : 'Suspend' }}</button>
        </template>
      </PageHead>

      <div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
          <Panel flush>
            <template #head><h2 class="h2">Account</h2></template>
            <div class="divide-y divide-line">
              <Row label="Display name"><input v-model="d.display" class="field h-9 w-full" /></Row>
              <Row label="Username"><input v-model="d.name" class="field h-9 w-full" spellcheck="false" /><p v-if="errorFor('username')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('username') }}</p></Row>
              <Row label="Email" :hint="u.via ? `Signs in with ${u.via[0].toUpperCase() + u.via.slice(1)} too` : undefined"><input v-model="d.email" type="email" class="field h-9 w-full" /><p v-if="errorFor('email')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('email') }}</p></Row>
              <Row label="Role" :hint="roleOf(d.role)?.desc ?? 'Only uses their own servers.'">
                <Select v-model="d.role" class="h-9 w-full" :disabled="isOwner" :menu-width="340" :options="[{ value: '', label: 'No role' }, ...roles.filter((r) => r.id !== 'owner' || isOwner).map((r) => ({ value: r.id, label: r.name, hint: `${r.perms.length} permissions` }))]" />
              </Row>
            </div>
            <template #foot>
              <span class="pl-2 text-[12px] text-ink-3">{{ dirty ? 'Not saved yet' : 'Up to date' }}</span>
              <button class="btn btn-quiet ml-auto h-8" :disabled="!dirty" @click="sync">Discard</button>
              <button class="btn btn-primary h-8" :disabled="!dirty" @click="save">Save</button>
            </template>
          </Panel>

          <Panel flush>
            <template #head><h2 class="h2">Servers</h2><span class="num text-[12.5px] text-ink-3">{{ owned.length }}</span></template>
            <template #actions><button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="goWith('admin/servers/new', { owner: u!.name })"><Ico name="plus" class="text-[13px]" />Make one for them</button></template>
            <div v-if="!owned.length" class="px-4 py-8 text-center text-[12.5px] text-ink-3">No servers yet.</div>
            <button v-for="s in owned" :key="s.id" class="flex w-full items-center gap-3 border-b border-line px-4 py-2.5 text-left last:border-b-0 hov" @click="go(`admin/servers/${s.id}`)">
              <ServerIcon :game="s.game" :loader="s.software" :size="24" />
              <span class="min-w-0 flex-1"><span class="block truncate text-[13px] font-medium">{{ s.name }}</span><span class="block truncate text-[12px] text-ink-3">{{ softwareName(s.game, s.software) }} · {{ nodeOf(s.node)?.name }}</span></span>
              <span class="num text-[12px] text-ink-3 max-sm:hidden">{{ s.memory }} GB</span>
              <span class="flex w-24 items-center gap-2 text-[12.5px] text-ink-2"><StateIcon :tone="serverDot[s.status]" />{{ serverText[s.status] }}</span>
            </button>
          </Panel>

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
                <button v-if="u.twofa" class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="reset2fa">Reset</button>
              </div>
              <div class="flex items-center gap-3 px-4 py-3">
                <Ico name="fingerprint" class="text-[14px] text-ink-3" />
                <span class="min-w-0 flex-1"><span class="block font-medium">{{ u.passkeys ? `${u.passkeys} passkey${u.passkeys > 1 ? 's' : ''}` : 'No passkeys' }}</span></span>
              </div>
              <div class="flex items-center gap-3 px-4 py-3">
                <Ico name="key" class="text-[14px] text-ink-3" />
                <span class="min-w-0 flex-1 font-medium">Password</span>
                <button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="sendReset(u, 'Reset link sent')">Send reset</button>
              </div>
            </div>
          </Panel>

          <Panel flush>
            <div class="flex items-center gap-3 px-4 py-3.5">
              <div class="min-w-0 flex-1"><div class="text-[13px] font-medium">Sessions</div><div class="text-[12px] text-ink-3">Ends every place they are signed in</div></div>
              <button class="btn btn-quiet h-8" @click="endAll"><Ico name="logout" class="text-[14px]" />Sign out all</button>
            </div>
          </Panel>

          <Panel v-if="!isOwner" flush>
            <div class="flex items-center gap-3 px-4 py-3.5">
              <div class="min-w-0 flex-1"><div class="text-[13px] font-medium text-bad">Delete account</div><div class="text-[12px] text-ink-3">Their servers move to you</div></div>
              <button class="btn btn-quiet h-8 text-bad" @click="deleting = true"><Ico name="trash" class="text-[14px]" />Delete</button>
            </div>
          </Panel>
        </div>
      </div>

      <TypeConfirm v-if="deleting" :title="`Delete ${u.name}?`" :body="`Their account is gone for good. ${owned.length ? `Their ${owned.length} servers move to you.` : ''}`" :word="u.name" action="Delete account" @close="deleting = false" @confirm="remove" />
    </Loaded>
  </div>
</template>
