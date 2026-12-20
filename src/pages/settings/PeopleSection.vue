<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Menu, { type MenuItem } from '../../components/ui/Menu.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Bone from '../../components/skel/Bone.vue'
import Loaded from '../../components/skel/Loaded.vue'
import Seg from '../../components/ui/Seg.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Select from '../../components/ui/Select.vue'
import { ago } from '../../lib/data'
import { allPerms as mockAll, initials, owner as mockOwner, permGroups as mockGroups, presets as mockPresets, subusers, type Role, type SubUser } from '../../lib/server'
import { toast } from '../../lib/toast'
import { user } from '../../lib/api/session'
import { can, errorText, fail, fieldOf, live, livePermGroups, liveAllPerms, livePresets, settingsApi, type People } from '../../lib/api/settings'
import type { Member } from '../../lib/api/contract'

const permGroups = live ? livePermGroups : mockGroups
const allPerms = live ? liveAllPerms : mockAll
const presets: Record<Role, string[]> = live ? livePresets : mockPresets
const owner = reactive({ ...mockOwner, you: true })

function roleOf(perms: string[]): Role | 'Custom' {
  const s = [...perms].sort().join()
  for (const r of Object.keys(presets) as Role[]) if ([...presets[r]].sort().join() === s) return r
  return 'Custom'
}

const ready = ref(!live)
const loadError = ref('')
const busy = ref(false)
const inviteErr = ref('')
const since = reactive<Record<number, string>>({})
const inviteEmail = reactive<Record<number, string>>({})

const toSub = (m: Member): SubUser => {
  since[Number(m.id)] = m.createdAt
  return { id: Number(m.id), name: m.user.username, email: m.user.email, perms: [...m.permissions], active: -1 }
}

function adopt(r: People) {
  owner.name = r.owner?.username ?? 'Owner'
  owner.email = r.owner?.email ?? ''
  owner.you = !!r.owner && r.owner.id === user.value?.id
  const invites = r.invites.map((i, n) => {
    inviteEmail[-(n + 1)] = i.email
    return { id: -(n + 1), name: i.email.split('@')[0]!, email: i.email, perms: [...i.permissions], active: 0, pending: true }
  })
  subusers.splice(0, subusers.length, ...r.members.map(toSub), ...invites)
  if (!subusers.some((u) => u.id === selId.value)) selId.value = subusers[0]?.id ?? 0
}

async function reload() {
  try {
    adopt(await settingsApi.people())
    loadError.value = ''
  } catch (e) {
    loadError.value = errorText(e)
    subusers.splice(0, subusers.length)
  } finally {
    ready.value = true
  }
}

onMounted(() => live && reload())

const roleHint: Record<Role, string> = {
  Viewer: 'Can look around but not change anything.',
  Moderator: 'Runs the console, restarts and handles players.',
  Admin: 'Everything except renaming or deleting the server.',
}

const selId = ref(subusers[1]?.id ?? subusers[0]?.id ?? 0)
const sel = computed(() => subusers.find((u) => u.id === selId.value))
const draft = ref<string[]>([])
watch(sel, (u) => (draft.value = u ? [...u.perms] : []), { immediate: true })

const draftRole = computed(() => roleOf(draft.value))
const preset = computed<Role | 'Custom'>({
  get: () => draftRole.value,
  set: (r) => {
    if (r !== 'Custom') draft.value = [...presets[r]]
  },
})

const added = computed(() => draft.value.filter((p) => !sel.value?.perms.includes(p)))
const removed = computed(() => (sel.value?.perms ?? []).filter((p) => !draft.value.includes(p)))
const dirty = computed(() => added.value.length + removed.value.length)

const permLabel = (id: string) => permGroups.flatMap((g) => g.perms).find((p) => p.id === id)?.label ?? id
const groupOf = (id: string) => permGroups.find((g) => g.perms.some((p) => p.id === id))?.label ?? ''

function has(id: string) {
  return draft.value.includes(id)
}
function set(id: string, on: boolean) {
  draft.value = on ? [...draft.value, id] : draft.value.filter((p) => p !== id)
}
function groupOn(g: (typeof permGroups)[number]) {
  return g.perms.every((p) => has(p.id))
}
function setGroup(g: (typeof permGroups)[number], on: boolean) {
  const ids = g.perms.map((p) => p.id)
  draft.value = on ? [...new Set([...draft.value, ...ids])] : draft.value.filter((p) => !ids.includes(p))
}

const reviewing = ref(false)
async function save() {
  const u = sel.value
  if (!u) return
  if (live) {
    if (busy.value) return
    busy.value = true
    try {
      const r = await settingsApi.editMember(String(u.id), allPerms.filter((p) => draft.value.includes(p)))
      u.perms = [...r.member.permissions]
      draft.value = [...u.perms]
      reviewing.value = false
      toast({ title: `Saved access for ${u.name}`, body: `They'll see the change next time the page loads.` })
    } catch (e) {
      fail(e, `Could not change ${u.name}'s access`)
    } finally {
      busy.value = false
    }
    return
  }
  const before = [...u.perms]
  u.perms = allPerms.filter((p) => draft.value.includes(p))
  reviewing.value = false
  toast({ title: `Saved access for ${u.name.split(' ')[0]}`, body: `They'll see the change next time the page loads.`, action: { label: 'Undo', run: () => ((u.perms = before), (draft.value = [...before])) } })
}

const inviting = ref(false)
const email = ref('')
const inviteRole = ref<Role>('Moderator')
const emailOk = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim()))
const emailTaken = computed(() => subusers.some((u) => u.email.toLowerCase() === email.value.trim().toLowerCase()))

const emailInput = ref<HTMLInputElement>()
function openInvite() {
  email.value = ''
  inviteRole.value = 'Moderator'
  inviting.value = true
  nextTick(() => emailInput.value?.focus())
}

async function inviteLive() {
  busy.value = true
  inviteErr.value = ''
  const e = email.value.trim()
  try {
    const r = await settingsApi.invite(e, presets[inviteRole.value].filter((p) => can(p)))
    await reload()
    inviting.value = false
    const hit = subusers.find((u) => u.email.toLowerCase() === e.toLowerCase())
    if (hit) selId.value = hit.id
    toast(r.member ? { title: `Added ${r.member.user.username}`, body: 'They already had an account, so they have access now.' } : { title: 'Invite sent', body: `${e} has 7 days to accept.` })
  } catch (err) {
    if (fieldOf(err) === 'email' || fieldOf(err) === 'permissions') inviteErr.value = errorText(err)
    else fail(err, 'Could not send the invite')
  } finally {
    busy.value = false
  }
}

function invite() {
  if (!emailOk.value || emailTaken.value || busy.value) return
  if (live) return void inviteLive()
  const id = Math.max(0, ...subusers.map((u) => u.id)) + 1
  const e = email.value.trim()
  subusers.push({ id, name: e.split('@')[0], email: e, perms: [...presets[inviteRole.value]], active: 0, pending: true })
  inviting.value = false
  selId.value = id
  toast({ title: 'Invite sent', body: `${e} has 7 days to accept.`, action: { label: 'Undo', run: () => subusers.splice(subusers.findIndex((u) => u.id === id), 1) } })
}

async function remove(u: SubUser) {
  if (live) {
    try {
      await settingsApi.removeMember(u.pending ? (inviteEmail[u.id] ?? u.email) : String(u.id))
      subusers.splice(subusers.indexOf(u), 1)
      if (selId.value === u.id) selId.value = subusers[0]?.id ?? 0
      toast({ title: u.pending ? 'Invite cancelled' : `Removed ${u.name}`, body: u.pending ? undefined : 'They lost access straight away.', tone: 'info' })
    } catch (e) {
      fail(e, u.pending ? 'Could not cancel the invite' : `Could not remove ${u.name}`)
    }
    return
  }
  const i = subusers.indexOf(u)
  subusers.splice(i, 1)
  if (selId.value === u.id) selId.value = subusers[0]?.id ?? 0
  toast({ title: u.pending ? 'Invite cancelled' : `Removed ${u.name}`, body: u.pending ? undefined : 'They lost access straight away.', tone: 'info', action: { label: 'Undo', run: () => subusers.splice(i, 0, u) } })
}

function items(u: SubUser): MenuItem[] {
  return [
    ...(u.pending ? (live ? [] : [{ label: 'Send invite again', icon: 'mail' as const, run: () => toast({ title: 'Invite sent again', body: u.email }) }]) : [{ label: 'Copy email', icon: 'copy' as const, run: () => (navigator.clipboard?.writeText(u.email).catch(() => {}), toast({ title: 'Email copied' })) }]),
    ...(u.pending && live ? [] : [{ label: 'Edit access', icon: 'shield' as const, run: () => (selId.value = u.id) }]),
    ...(live && !can('people.remove') ? [] : [{ sep: true, label: '' }, { label: u.pending ? 'Cancel invite' : 'Remove', icon: 'trash' as const, danger: true, run: () => remove(u) }]),
  ]
}

function seen(u: SubUser) {
  if (u.pending) return 'Invite sent'
  if (live) return since[u.id] ? `Added ${new Date(since[u.id]!).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''
  return u.active < 15 ? 'Active now' : `Active ${ago(u.active)}`
}
</script>

<template>
  <div>
  <Loaded id="set-people" :until="ready">
    <template #skeleton>
      <div class="flex flex-col gap-4">
        <Panel flush>
          <template #head>
            <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">People</h2>
            <Bone class="h-2.5 w-20" />
          </template>
          <template #actions>
            <button class="btn btn-primary" disabled><Ico name="invite" class="text-[15px]" />Invite someone</button>
          </template>
          <div class="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-4 border-b border-line px-4 py-2 text-[12px] text-ink-3">
            <span>Person</span>
            <span>Access</span>
            <span>Last active</span>
            <span />
          </div>
          <div class="divide-y divide-line border-b border-line">
            <div v-for="i in subusers.length + 1" :key="i" class="grid h-[60px] grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-4 px-4">
              <span class="flex min-w-0 items-center gap-3">
                <Bone class="size-[30px] shrink-0 !rounded-full" />
                <span class="min-w-0 flex-1 space-y-2">
                  <Bone class="h-2.5 max-w-full" :class="i % 2 ? 'w-24' : 'w-32'" />
                  <Bone class="h-2 w-36 max-w-full" />
                </span>
              </span>
              <span class="min-w-0 space-y-2">
                <Bone class="h-2.5 w-16 max-w-full" />
                <Bone class="h-2 w-28 max-w-full" />
              </span>
              <Bone class="h-2.5 w-20 max-w-full" />
              <span class="flex justify-end"><Bone v-if="i > 1" class="mr-1.5 size-4" /></span>
            </div>
          </div>
        </Panel>

        <Panel v-if="sel" flush>
          <template #head>
            <span class="flex h-[1lh] items-center text-[13.5px]"><Bone class="h-3 w-36" /></span>
            <Bone class="h-2.5 w-12" />
          </template>
          <template #actions>
            <Seg
              :model-value="preset"
              :options="[
                { id: 'Viewer', label: 'Viewer' },
                { id: 'Moderator', label: 'Moderator' },
                { id: 'Admin', label: 'Admin' },
                ...(draftRole === 'Custom' ? [{ id: 'Custom' as const, label: 'Custom' }] : []),
              ]"
            />
          </template>
          <div class="relative border-b border-line px-4 py-3 text-[12.5px]">
            <span class="invisible">{{ draftRole === 'Custom' ? 'Pick a role to start from, or switch things on one by one.' : roleHint[draftRole] }}</span>
            <span class="absolute inset-x-4 top-3 flex h-[1lh] items-center"><Bone class="h-2.5 w-2/3" /></span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2">
            <section v-for="(g, gi) in permGroups" :key="g.id" class="border-line px-4 pb-2 pt-3.5" :class="[gi % 2 === 0 && 'md:border-r', gi < permGroups.length - (permGroups.length % 2 || 2) && 'border-b', gi < permGroups.length - 1 && 'max-md:border-b']">
              <div class="mb-1 flex items-center gap-2">
                <span class="text-[13px] font-semibold tracking-[-0.01em]">{{ g.label }}</span>
                <span class="flex h-[1lh] items-center text-[12px]"><Bone class="h-2 w-10" /></span>
              </div>
              <div v-for="p in g.perms" :key="p.id" class="flex items-center gap-3 py-1.5">
                <span class="min-w-0 flex-1">
                  <span class="block text-[13px]">{{ p.label }}</span>
                  <span class="block text-[12px] text-ink-3">{{ p.hint }}</span>
                </span>
                <Bone class="h-5 w-[34px] shrink-0 !rounded-full" />
              </div>
            </section>
            <section v-if="permGroups.length % 2" class="hidden px-4 py-3.5 md:block">
              <div class="flex items-center gap-2 text-[13px] font-semibold tracking-[-0.01em]"><Ico name="info" class="text-[14px] text-ink-3" />Good to know</div>
              <ul class="mt-2 space-y-1.5 text-[12.5px] leading-[18px] text-ink-2">
                <li>Only you can delete the server or change who has access.</li>
                <li>Changes apply the next time they load a page.</li>
                <li>Every action is written to Activity with their name.</li>
              </ul>
            </section>
          </div>
          <template #foot>
            <span class="pl-2 text-[12px] text-ink-3">Up to date</span>
            <button class="btn btn-quiet ml-auto h-8" disabled>Discard</button>
            <button class="btn btn-primary h-8" disabled>Review changes</button>
          </template>
        </Panel>
      </div>
    </template>
  <div class="flex flex-col gap-4">
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">People</h2>
        <span class="num text-[12.5px] text-ink-3">{{ subusers.length + 1 }} with access</span>
      </template>
      <template #actions>
        <button class="btn btn-primary" :disabled="!can('people.invite')" @click="openInvite"><Ico name="invite" class="text-[15px]" />Invite someone</button>
      </template>

      <Transition name="row">
        <form v-if="inviting" class="border-b border-line px-4 py-3" @submit.prevent="invite">
          <div class="flex gap-2">
            <div class="field field-wrap flex-1 !gap-0 !pr-1" :class="emailTaken && '!shadow-[0_0_0_1px_var(--color-bad)]'">
              <Ico name="mail" class="mr-2 text-[14px] text-ink-3" />
              <input ref="emailInput" v-model="email" type="email" placeholder="friend@example.com" class="pr-2" @input="inviteErr = ''" @keydown.esc="inviting = false" />
              <span class="h-5 w-px bg-edge" />
              <Select v-model="inviteRole" align="right" :menu-width="260" class="!h-7 w-[124px] !bg-transparent !shadow-none" :options="(Object.keys(presets) as Role[]).map((r) => ({ value: r, label: r, hint: roleHint[r] }))" />
            </div>
            <button type="button" class="btn btn-quiet h-8" @click="inviting = false">Cancel</button>
            <button class="btn btn-primary h-8" :disabled="!emailOk || emailTaken"><Ico name="mail" class="text-[14px]" />Send invite</button>
          </div>
          <div class="mt-1.5 text-[12px] leading-[17px]" :class="emailTaken || inviteErr ? 'text-bad' : 'text-ink-3'">{{ inviteErr || (emailTaken ? 'They already have access.' : `${roleHint[inviteRole]} They get an email with a link to join.`) }}</div>
        </form>
      </Transition>
      <div class="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-4 border-b border-line px-4 py-2 text-[12px] text-ink-3">
        <span>Person</span>
        <span>Access</span>
        <span>Last active</span>
        <span />
      </div>
      <div class="grid h-[60px] grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-4 border-b border-line px-4 text-[13px]">
        <span class="flex min-w-0 items-center gap-3">
          <span class="grid size-[30px] shrink-0 place-items-center rounded-full bg-ink text-[11.5px] font-semibold text-ground">LZ</span>
          <span class="min-w-0">
            <span class="block truncate font-medium">{{ owner.name }} <span v-if="owner.you" class="font-normal text-ink-3">(you)</span></span>
            <span class="block truncate text-[12px] text-ink-3">{{ owner.email }}</span>
          </span>
        </span>
        <span class="flex items-center gap-1.5 text-ink-2"><Ico name="crown" class="text-[13px] text-warn" />Owner</span>
        <span class="flex items-center gap-2 text-ink-2"><span class="size-1.5 rounded-full bg-good" />Active now</span>
        <span />
      </div>
      <TransitionGroup name="row" tag="div" class="divide-y divide-line">
        <div
          v-for="u in subusers"
          :key="u.id"
          class="group grid h-[60px] cursor-pointer grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_36px] items-center gap-4 px-4 text-[13px] transition-colors"
          :class="selId === u.id ? 'bg-[color-mix(in_srgb,var(--color-accent)_5%,transparent)]' : 'hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]'"
          @click="selId = u.id"
        >
          <span class="flex min-w-0 items-center gap-3">
            <span class="grid size-[30px] shrink-0 place-items-center rounded-full text-[11.5px] font-semibold" :class="u.pending ? 'text-ink-3 shadow-[inset_0_0_0_1px_var(--color-edge)]' : 'well-fill text-ink-2'">{{ initials(u.name) }}</span>
            <span class="min-w-0">
              <span class="flex items-center gap-1.5 font-medium">
                <span class="truncate" :class="u.pending && 'text-ink-2'">{{ u.name }}</span>
                <Ico v-if="u.twofa" name="lock" class="text-[12px] text-ink-3" title="Two-factor on" />
              </span>
              <span class="block truncate text-[12px] text-ink-3">{{ u.email }}</span>
            </span>
          </span>
          <span class="min-w-0 text-ink-2">
            <span class="block truncate">{{ roleOf(u.perms) }}</span>
            <span class="num block text-[12px] text-ink-3">{{ u.perms.length }} of {{ allPerms.length }} permissions</span>
          </span>
          <span class="flex items-center gap-2 text-ink-2">
            <span class="size-1.5 rounded-full" :class="u.pending ? 'bg-warn' : u.active < 15 ? 'bg-good' : 'bg-edge'" />
            {{ seen(u) }}
          </span>
          <span class="flex justify-end" @click.stop><Menu :items="items(u)" /></span>
        </div>
      </TransitionGroup>
    </Panel>

    <Panel v-if="sel" flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">What {{ sel.name.split(' ')[0] }} can do</h2>
        <span class="num text-[12.5px] text-ink-3">{{ draft.length }} of {{ allPerms.length }}</span>
      </template>
      <template #actions>
        <Seg
          v-model="preset"
          :options="[
            { id: 'Viewer', label: 'Viewer' },
            { id: 'Moderator', label: 'Moderator' },
            { id: 'Admin', label: 'Admin' },
            ...(draftRole === 'Custom' ? [{ id: 'Custom' as const, label: 'Custom' }] : []),
          ]"
        />
      </template>

      <div class="border-b border-line px-4 py-3 text-[12.5px] text-ink-2">
        {{ draftRole === 'Custom' ? 'Pick a role to start from, or switch things on one by one.' : roleHint[draftRole] }}
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2">
        <section v-for="(g, gi) in permGroups" :key="g.id" class="border-line px-4 pb-2 pt-3.5" :class="[gi % 2 === 0 && 'md:border-r', gi < permGroups.length - (permGroups.length % 2 || 2) && 'border-b', gi < permGroups.length - 1 && 'max-md:border-b']">
          <div class="mb-1 flex items-center gap-2">
            <span class="text-[13px] font-semibold tracking-[-0.01em]">{{ g.label }}</span>
            <span class="num text-[12px] text-ink-3">{{ g.perms.filter((p) => has(p.id)).length }} of {{ g.perms.length }}</span>
            <button class="ml-auto text-[12px] font-medium text-ink-3 hover:text-ink" @click="setGroup(g, !groupOn(g))">{{ groupOn(g) ? 'None' : 'All' }}</button>
          </div>
          <label v-for="p in g.perms" :key="p.id" class="flex cursor-pointer items-center gap-3 py-1.5">
            <span class="min-w-0 flex-1">
              <span class="flex items-center gap-1.5 text-[13px]">
                {{ p.label }}
                <span v-if="added.includes(p.id)" class="size-1.5 rounded-full bg-good" title="Will be added" />
                <span v-else-if="removed.includes(p.id)" class="size-1.5 rounded-full bg-bad" title="Will be removed" />
              </span>
              <span class="block text-[12px] text-ink-3">{{ p.hint }}</span>
            </span>
            <Toggle :model-value="has(p.id)" @update:model-value="(v: boolean) => set(p.id, v)" />
          </label>
        </section>
        <section v-if="permGroups.length % 2" class="hidden px-4 py-3.5 md:block">
          <div class="flex items-center gap-2 text-[13px] font-semibold tracking-[-0.01em]"><Ico name="info" class="text-[14px] text-ink-3" />Good to know</div>
          <ul class="mt-2 space-y-1.5 text-[12.5px] leading-[18px] text-ink-2">
            <li>Only you can delete the server or change who has access.</li>
            <li>Changes apply the next time they load a page.</li>
            <li>Every action is written to Activity with their name.</li>
          </ul>
        </section>
      </div>

      <template #foot>
        <span class="num pl-2 text-[12px] text-ink-3">
          <template v-if="dirty">
            <span class="text-good">+{{ added.length }}</span> <span class="text-bad">−{{ removed.length }}</span> not saved yet
          </template>
          <template v-else>Up to date</template>
        </span>
        <button class="btn btn-quiet ml-auto h-8" :disabled="!dirty" @click="draft = [...sel.perms]">Discard</button>
        <button class="btn btn-primary h-8" :disabled="!dirty || (live && (!can('people.edit') || !!sel?.pending))" @click="reviewing = true">Review changes</button>
      </template>
    </Panel>
  </div>
  </Loaded>

    <Modal v-if="reviewing && sel" :title="`Change what ${sel.name.split(' ')[0]} can do?`" :body="`${roleOf(sel.perms)} to ${draftRole === 'Custom' ? 'a custom mix' : draftRole}. ${added.length} added, ${removed.length} taken away.`" :width="440" @close="reviewing = false">
      <div class="divide-y divide-line rounded-[var(--r-inner)] shadow-[0_0_0_1px_var(--color-line)]">
        <div v-for="p in added" :key="p" class="flex items-center gap-3 px-3.5 py-2.5 text-[13px]">
          <Ico name="plus" class="text-[14px] text-good" />
          <span class="flex-1">{{ permLabel(p) }}</span>
          <span class="text-[12px] text-ink-3">{{ groupOf(p) }}</span>
        </div>
        <div v-for="p in removed" :key="p" class="flex items-center gap-3 px-3.5 py-2.5 text-[13px]">
          <Ico name="close" class="text-[14px] text-bad" />
          <span class="flex-1 text-ink-2">{{ permLabel(p) }}</span>
          <span class="text-[12px] text-ink-3">{{ groupOf(p) }}</span>
        </div>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="reviewing = false">Keep editing</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="busy" @click="save"><Ico name="check" class="text-[14px]" />Save access</button>
      </template>
    </Modal>

  </div>
</template>

<style scoped>
.row-move,
.row-enter-active,
.row-leave-active {
  transition:
    opacity 0.22s var(--ease-out-soft),
    transform 0.3s var(--ease-out-soft);
}
.row-enter-from,
.row-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
