<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Bone from '../../../components/skel/Bone.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Menu from '../../../components/ui/Menu.vue'
import Modal from '../../../components/ui/Modal.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Field from '../../../shell/ui/Field.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import { goWith } from '../../../lib/admin/nav'
import { toast } from '../../../lib/toast'
import { roles, type AdminRole } from '../../../lib/admin/data'
import { adminPermGroups, allAdminPerms, onlyLooking, spread, switched, type PermGroup } from '../../../lib/admin/rights'
import { createRole, deleteRole, overview, saveRole } from '../../../lib/api/admin'

const view = ref<'edit' | 'compare'>('edit')
const selId = ref(roles.find((r) => !r.locked)?.id ?? roles[0]?.id ?? '')
const sel = computed(() => roles.find((r) => r.id === selId.value))
const draft = ref<string[]>([])
watch(sel, (r) => (draft.value = r ? [...r.perms] : []), { immediate: true })
const members = (r: AdminRole) => r.members ?? (r.id === 'admin' ? (overview.value?.users.admins ?? 0) : 0)

const added = computed(() => draft.value.filter((p) => !sel.value?.perms.includes(p)))
const removed = computed(() => (sel.value?.perms ?? []).filter((p) => !draft.value.includes(p)))
const dirty = computed(() => added.value.length + removed.value.length)
const has = (id: string) => draft.value.includes(id)
const set = (id: string, on: boolean) => (draft.value = switched(draft.value, id, on))
const looksOnly = (g: PermGroup) => groupCount(g) === 1 && has(`${g.area}.read`)
const groupOn = (g: PermGroup) => g.perms.every((p) => has(p.id))
const groupCount = (g: PermGroup) => g.perms.filter((p) => has(p.id)).length
function setGroup(g: PermGroup, on: boolean) {
  const ids = g.perms.map((p) => p.id)
  draft.value = on ? spread([...draft.value, ...ids]) : draft.value.filter((p) => !ids.includes(p))
}
const permLabel = (id: string) => adminPermGroups.flatMap((g) => g.perms).find((p) => p.id === id)?.label ?? id
const groupOf = (id: string) => adminPermGroups.find((g) => g.perms.some((p) => p.id === id))?.label ?? ''

const start = ref<string>('')
const firstFrom = () => roles.find((r) => !r.locked)?.id ?? roles[0]?.id ?? ''
watch(start, (v) => {
  if (!v) return
  const r = roles.find((x) => x.id === v)
  if (r) draft.value = [...r.perms]
  start.value = ''
})

const reviewing = ref(false)
const busy = ref(false)
async function save() {
  const r = sel.value
  if (!r) return
  if (busy.value) return
  busy.value = true
  const ok = await saveRole(r.id, { permissions: draft.value })
  busy.value = false
  if (!ok) return
  reviewing.value = false
  draft.value = [...(sel.value?.perms ?? [])]
  toast({ title: `Saved ${r.name}`, body: 'People with this role get the change on their next click.' })
}

const creating = ref(false)
const nr = ref({ name: '', desc: '', from: '' })
const nameTaken = computed(() => roles.some((r) => r.name.toLowerCase() === nr.value.name.trim().toLowerCase()))
async function create() {
  if (!nr.value.name.trim() || nameTaken.value) return
  if (busy.value) return
  busy.value = true
  const made = await createRole({ name: nr.value.name.trim(), description: nr.value.desc.trim(), permissions: [...(roles.find((x) => x.id === nr.value.from)?.perms ?? [])] })
  busy.value = false
  if (!made) return
  creating.value = false
  selId.value = made.id
  view.value = 'edit'
  toast({ title: `Made ${made.name}`, body: 'Pick what it can do, then save.' })
}
async function remove(r: AdminRole) {
  const n = members(r)
  if (n) return toast({ title: `${n} ${n === 1 ? 'person has' : 'people have'} ${r.name}`, body: 'Give them another role first.', tone: 'bad' })
  if (!(await deleteRole(r.id))) return
  if (selId.value === r.id) selId.value = roles.find((x) => !x.locked)?.id ?? roles[0]?.id ?? ''
  toast({ title: `Deleted ${r.name}`, tone: 'info' })
}
const renaming = ref<{ id: string; name: string; desc: string } | null>(null)
const renameTaken = computed(() => !!renaming.value && roles.some((r) => r.id !== renaming.value!.id && r.name.toLowerCase() === renaming.value!.name.trim().toLowerCase()))
async function rename() {
  const r = renaming.value
  if (!r || !r.name.trim() || renameTaken.value || busy.value) return
  busy.value = true
  const ok = await saveRole(r.id, { name: r.name.trim(), description: r.desc.trim() })
  busy.value = false
  if (!ok) return
  renaming.value = null
  toast({ title: `Saved ${r.name.trim()}` })
}
function duplicate(r: AdminRole) {
  nr.value = { name: `${r.name} copy`, desc: r.desc, from: r.id }
  creating.value = true
}
</script>

<template>
  <div>
    <PageHead title="Roles" body="What staff can do in Admin. People without a role only see their own servers, and what a server’s owner shares with them.">
      <button class="btn btn-primary" @click="((nr = { name: '', desc: '', from: firstFrom() }), (creating = true))"><Ico name="plus" class="text-[15px]" />New role</button>
    </PageHead>

    <Loaded>
      <template #skeleton>
        <div class="grid gap-4">
          <div class="sheet"><div v-for="i in 4" :key="i" class="flex h-[60px] items-center gap-4 border-b border-line px-4 last:border-b-0"><Bone class="h-3 w-28" /><Bone class="h-2.5 w-64" /><Bone class="ml-auto h-2.5 w-14" /></div></div>
          <div class="sheet grid gap-4 p-5 md:grid-cols-2"><div v-for="i in 6" :key="i" class="grid gap-3"><Bone class="h-3 w-20" /><Bone v-for="j in 3" :key="j" class="h-6 w-full" /></div></div>
        </div>
      </template>

      <div class="grid gap-4">
        <Panel flush>
          <template #head><h2 class="h2">Roles</h2><span class="num text-[12.5px] text-ink-3">{{ roles.length }}</span></template>
          <template #actions><Seg v-model="view" :options="[{ id: 'edit', label: 'Edit' }, { id: 'compare', label: 'Compare' }]" /></template>
          <div
            v-for="r in roles"
            :key="r.id"
            class="arow cursor-pointer items-center gap-4 border-b border-line px-4 py-3 last:border-b-0"
            :class="view === 'edit' && selId === r.id ? 'bg-[color-mix(in_srgb,var(--color-accent)_5%,transparent)]' : 'hov'"
            style="--cols: minmax(0, 1fr) minmax(0, 1.8fr) 110px 110px 32px"
            @click="((selId = r.id), (view = 'edit'))"
          >
            <span class="flex min-w-0 items-center gap-2 text-[13px] font-medium"><Ico v-if="r.id === 'owner'" name="crown" class="text-[13px] text-warn" />{{ r.name }}<Ico v-if="r.locked" name="lock" class="text-[12px] text-ink-3" title="Can’t be changed" /></span>
            <span class="truncate text-[12.5px] text-ink-3 max-md:hidden">{{ r.desc }}</span>
            <span class="num text-[12.5px] text-ink-2 max-md:hidden">{{ r.perms.length }} of {{ allAdminPerms.length }}</span>
            <button class="num w-max text-left text-[12.5px] text-ink-2 hover:text-ink max-md:hidden" @click.stop="goWith('admin/users', { role: r.id })">{{ members(r) }} {{ members(r) === 1 ? 'person' : 'people' }}</button>
            <span class="flex justify-end" @click.stop>
              <Menu v-if="!r.locked" :items="[{ label: 'Rename', icon: 'edit', run: () => (renaming = { id: r.id, name: r.name, desc: r.desc }) }, { label: 'Duplicate', icon: 'copy', run: () => duplicate(r) }, { sep: true, label: '' }, { label: 'Delete', icon: 'trash', danger: true, run: () => remove(r) }]" />
            </span>
          </div>
        </Panel>

        <Transition name="tab" mode="out-in">
          <Panel v-if="view === 'edit' && sel" :key="sel.id" flush>
            <template #head><h2 class="h2">{{ sel.name }}</h2><span class="num text-[12.5px] text-ink-3">{{ draft.length }} of {{ allAdminPerms.length }}</span></template>
            <template #actions>
              <Select v-if="!sel.locked" v-model="start" class="h-8 w-[170px]" align="right" :options="[{ value: '', label: 'Copy from a role' }, ...roles.filter((r) => r.id !== sel!.id).map((r) => ({ value: r.id, label: r.name, hint: `${r.perms.length} rights` }))]" />
            </template>
            <div class="border-b border-line px-4 py-3 text-[12.5px] text-ink-2">
              <template v-if="sel.locked"><Ico name="lock" class="mr-1.5 inline text-[12px] text-ink-3" />Admins can always do everything, including roles and the license. This role can’t be changed.</template>
              <template v-else>{{ sel.desc }}</template>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2" :class="sel.locked && 'pointer-events-none opacity-60'">
              <section v-for="(g, gi) in adminPermGroups" :key="g.id" class="border-line px-4 pb-2 pt-3.5" :class="[gi % 2 === 0 && 'md:border-r', gi < adminPermGroups.length - (adminPermGroups.length % 2 || 2) && 'border-b', gi < adminPermGroups.length - 1 && 'max-md:border-b']">
                <div class="mb-1 flex items-center gap-2">
                  <span class="text-[13px] font-semibold tracking-[-0.01em]">{{ g.label }}</span>
                  <span class="num text-[12px] text-ink-3">{{ groupCount(g) }} of {{ g.perms.length }}</span>
                  <button v-if="g.perms.length > 1 && !looksOnly(g)" class="ml-auto text-[12px] font-medium text-ink-2 hover:text-ink" :aria-label="`${g.label}: only looking`" @click="draft = onlyLooking(draft, g)">Only looking</button>
                  <button class="text-[12px] font-medium text-ink-2 hover:text-ink" :class="g.perms.length > 1 && !looksOnly(g) ? 'ml-2' : 'ml-auto'" :aria-label="`${g.label}: ${groupOn(g) ? 'none' : 'all'}`" @click="setGroup(g, !groupOn(g))">{{ groupOn(g) ? 'None' : 'All' }}</button>
                </div>
                <label v-for="p in g.perms" :key="p.id" class="flex cursor-pointer items-center gap-3 py-1.5">
                  <span class="min-w-0 flex-1">
                    <span class="flex items-center gap-1.5 text-[13px]">
                      {{ p.label }}
                      <StateIcon v-if="added.includes(p.id)" tone="bg-good" title="Will be added" />
                      <StateIcon v-else-if="removed.includes(p.id)" tone="bg-bad" title="Will be removed" />
                    </span>
                    <span class="block text-[12px] text-ink-2">{{ p.hint }}</span>
                  </span>
                  <Toggle :model-value="has(p.id)" @update:model-value="(v: boolean) => set(p.id, v)" />
                </label>
              </section>
            </div>
            <template v-if="!sel.locked" #foot>
              <span class="pl-2 text-[12px] text-ink-3">{{ dirty ? `${added.length} added, ${removed.length} taken away` : 'Up to date' }}</span>
              <button class="btn btn-quiet ml-auto h-8" :disabled="!dirty" @click="draft = [...sel.perms]">Discard</button>
              <button class="btn btn-primary h-8" :disabled="!dirty" @click="reviewing = true">Review changes</button>
            </template>
          </Panel>

          <Panel v-else key="compare" flush>
            <template #head><h2 class="h2">Every role side by side</h2></template>
            <div class="scroll-thin overflow-x-auto">
              <table class="w-full min-w-[640px] text-[12.5px]">
                <thead>
                  <tr class="border-b border-line text-left text-[12px] text-ink-3">
                    <th class="px-4 py-2 font-normal">Permission</th>
                    <th v-for="r in roles" :key="r.id" class="w-[110px] px-2 py-2 text-center font-normal">
                      <button class="hover:text-ink" @click="((selId = r.id), (view = 'edit'))">{{ r.name }}</button>
                    </th>
                  </tr>
                </thead>
                <tbody v-for="g in adminPermGroups" :key="g.id">
                  <tr><td :colspan="roles.length + 1" class="border-b border-line px-4 pb-1.5 pt-4 text-[12.5px] font-semibold tracking-[-0.01em]">{{ g.label }}</td></tr>
                  <tr v-for="p in g.perms" :key="p.id" class="border-b border-line hov">
                    <td class="px-4 py-2"><span class="block">{{ p.label }}</span></td>
                    <td v-for="r in roles" :key="r.id" class="px-2 py-2 text-center">
                      <Ico v-if="r.perms.includes(p.id)" name="check" class="inline text-[14px] text-ink" />
                      <span v-else class="inline-block h-px w-2.5 bg-edge align-middle" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Panel>
        </Transition>
      </div>
    </Loaded>

    <Modal v-if="reviewing && sel" :title="`Change ${sel.name}?`" :body="`${members(sel) === 1 ? '1 person has' : `${members(sel)} people have`} this role. ${added.length} added, ${removed.length} taken away.`" :width="440" @close="reviewing = false">
      <div class="divide-y divide-line rounded-[var(--r-inner)] shadow-[0_0_0_1px_var(--color-line)]">
        <div v-for="p in added" :key="p" class="flex items-center gap-3 px-3.5 py-2.5 text-[13px]">
          <Ico name="plus" class="text-[14px] text-good" /><span class="flex-1">{{ permLabel(p) }}</span><span class="text-[12px] text-ink-3">{{ groupOf(p) }}</span>
        </div>
        <div v-for="p in removed" :key="p" class="flex items-center gap-3 px-3.5 py-2.5 text-[13px]">
          <Ico name="close" class="text-[14px] text-bad" /><span class="flex-1 text-ink-2">{{ permLabel(p) }}</span><span class="text-[12px] text-ink-3">{{ groupOf(p) }}</span>
        </div>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="reviewing = false">Keep editing</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="busy" @click="save"><Ico name="check" class="text-[14px]" />Save role</button>
      </template>
    </Modal>

    <Dialog v-if="renaming" title="Rename the role" :width="460" @close="renaming = null">
      <div class="grid gap-4">
        <Field label="Name" :error="renameTaken ? 'A role already has this name.' : ''"><input v-model="renaming.name" class="field h-9" maxlength="64" @keydown.enter="rename" /></Field>
        <Field label="What it’s for"><input v-model="renaming.desc" class="field h-9" maxlength="255" @keydown.enter="rename" /></Field>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="renaming = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!renaming.name.trim() || renameTaken || busy" @click="rename">Save</button>
      </template>
    </Dialog>

    <Dialog v-if="creating" title="New role" :width="460" @close="creating = false">
      <div class="grid gap-4">
        <Field label="Name" :error="nameTaken ? 'A role already has this name.' : ''"><input v-model="nr.name" class="field h-9" placeholder="Moderator" @keydown.enter="create" /></Field>
        <Field label="What it’s for"><input v-model="nr.desc" class="field h-9" placeholder="Handles reports and suspends servers" /></Field>
        <Field label="Start from">
          <Seg v-model="nr.from" size="md" :options="roles.filter((r) => r.id !== 'owner').map((r) => ({ id: r.id, label: r.name }))" />
        </Field>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="creating = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!nr.name.trim() || nameTaken || busy" @click="create">Make role</button>
      </template>
    </Dialog>
  </div>
</template>

<style scoped>
.tab-enter-active,
.tab-leave-active {
  transition:
    opacity 0.16s var(--ease-out-soft),
    transform 0.24s var(--ease-out-soft);
}
.tab-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.tab-leave-to {
  opacity: 0;
}
</style>
