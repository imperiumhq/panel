<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import AnnouncementRow from '../../../shell/ui/AnnouncementRow.vue'
import Seg from '../../../components/ui/Seg.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import When from '../../../shell/admin/ui/When.vue'
import Check from '../../../shell/ui/Check.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { canAdmin } from '../../../lib/api/admin'
import { platformApi, type AnnouncementBody } from '../../../lib/api/admin-platform'
import { attempt } from '../../../lib/api/attempt'
import type { AdminAnnouncement } from '../../../lib/api/contract'
import { nodes, servers } from '../../../lib/admin/data'
import { gameLabel, gameOf } from '../../../lib/app/games'

const props = defineProps<{ edit: AdminAnnouncement | null }>()
const emit = defineEmits<{ close: []; saved: [a: AdminAnnouncement] }>()
const e = props.edit
const f = reactive({
  title: e?.title ?? '',
  body: e?.body ?? '',
  tone: e?.tone ?? ('info' as const),
  audience: e?.audience ?? ('everyone' as const),
  label: e?.link?.label ?? '',
  url: e?.link?.url ?? '',
  dismissible: e?.dismissible ?? true,
  starts: e && e.state === 'planned' ? new Date(e.startsAt) : null,
  ends: e?.endsAt ? new Date(e.endsAt) : null,
  again: false,
})
const onNodes = reactive<Record<string, boolean>>(Object.fromEntries((e?.nodes ?? []).map((n) => [n, true])))
const onGames = reactive<Record<string, boolean>>(Object.fromEntries((e?.games ?? []).map((g) => [g, true])))
const games = computed(() => [...new Set([...servers.map((s) => s.game), ...(e?.games ?? [])])].sort())
const nodeList = computed(() => (canAdmin('admin.nodes.read') ? nodes.map((n) => ({ id: n.id, name: n.name })) : []))
const picked = (r: Record<string, boolean>) => Object.keys(r).filter((k) => r[k])

const wrongEnd = computed(() => !!f.ends && f.ends <= (f.starts ?? new Date()))
const wrongUrl = computed(() => !!f.url.trim() && !/^https?:\/\/[^\s/]+\.\S+/.test(f.url.trim()))
const ready = computed(() => !!f.title.trim() && !wrongEnd.value && !wrongUrl.value)
const preview = computed(() => ({ id: '', title: f.title.trim() || 'Your title', body: f.body.trim(), tone: f.tone, dismissible: f.dismissible, link: f.url.trim() ? { label: f.label.trim() || 'Read more', url: f.url.trim() } : null }))

const errors = reactive<Record<string, string>>({})
const busy = ref(false)
async function save() {
  if (!ready.value || busy.value) return
  const mine = f.audience === 'servers'
  const b: AnnouncementBody = {
    title: f.title.trim(),
    body: f.body.trim(),
    tone: f.tone,
    audience: f.audience,
    nodes: mine ? picked(onNodes) : [],
    games: mine ? picked(onGames) : [],
    link: preview.value.link,
    dismissible: f.dismissible,
    startsAt: f.starts ? f.starts.toISOString() : e && e.state !== 'planned' ? e.startsAt : new Date().toISOString(),
    endsAt: f.ends?.toISOString() ?? null,
    ...(f.again ? { showAgain: true } : {}),
  }
  busy.value = true
  const r = await attempt('Could not save the announcement', () => (e ? platformApi.editAnnouncement(e.id, b) : platformApi.announce(b)), errors)
  busy.value = false
  if (r) emit('saved', r)
}
</script>

<template>
  <Dialog :title="edit ? 'Edit the announcement' : 'New announcement'" :width="600" @close="emit('close')">
    <div class="scroll-thin -mx-1 grid max-h-[64vh] gap-5 overflow-y-auto px-1 pb-1">
      <div class="overflow-hidden rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]" inert><AnnouncementRow :item="preview" /></div>
      <Field label="Title" :error="errors.title"><input v-model="f.title" class="field h-9" maxlength="120" /></Field>
      <Field label="Text" hint="Optional. One or two sentences." :error="errors.body"><textarea v-model="f.body" class="field min-h-[72px] py-2 leading-[19px]" maxlength="1000" /></Field>
      <Field label="Kind"><Seg v-model="f.tone" size="md" :options="[{ id: 'info', label: 'News' }, { id: 'warn', label: 'Heads up' }, { id: 'bad', label: 'Problem' }]" /></Field>
      <Field label="Who sees it">
        <Seg v-model="f.audience" size="md" :options="[{ id: 'everyone', label: 'Everyone' }, { id: 'servers', label: 'People with servers' }, { id: 'staff', label: 'Staff' }]" />
        <div v-if="f.audience === 'servers'" class="mt-2 grid gap-4 sm:grid-cols-2">
          <fieldset v-if="nodeList.length" class="grid content-start gap-2"><legend class="mb-1.5 text-[12.5px] text-ink-2">On these nodes, or any</legend><Check v-for="n in nodeList" :key="n.id" v-model="onNodes[n.id]" :label="n.name" /></fieldset>
          <fieldset v-if="games.length" class="grid content-start gap-2"><legend class="mb-1.5 text-[12.5px] text-ink-2">For these games, or any</legend><Check v-for="g in games" :key="g" v-model="onGames[g]" :label="gameOf(g) ? gameLabel(gameOf(g)!) : g" /></fieldset>
        </div>
      </Field>
      <Field label="Link" hint="Optional." :error="wrongUrl ? 'Use a full address, like https://example.com.' : errors['link.url']">
        <div class="grid gap-2 sm:grid-cols-[160px_minmax(0,1fr)]"><input v-model="f.label" class="field h-9" placeholder="Read more" maxlength="40" aria-label="Text of the link" /><input v-model="f.url" class="field h-9 font-mono text-[12.5px]" placeholder="https://" spellcheck="false" aria-label="Address of the link" /></div>
      </Field>
      <div class="grid gap-5 sm:grid-cols-2">
        <Field label="Starts"><When v-if="!edit || edit.state === 'planned'" v-model="f.starts" none="Right away" /><span v-else class="flex h-9 items-center text-[13px] text-ink-2">Started already</span></Field>
        <Field label="Ends" :error="wrongEnd ? 'It has to end after it starts.' : errors.endsAt"><When v-model="f.ends" none="When you remove it" /></Field>
      </div>
      <label class="flex cursor-pointer items-center gap-4"><span class="min-w-0 flex-1"><span class="block text-[13px] font-medium">People can close it</span><span class="block text-[12.5px] text-ink-2">Otherwise it stays until it ends.</span></span><Toggle v-model="f.dismissible" /></label>
      <Check v-if="edit?.dismissed" v-model="f.again" :hint="`${edit.dismissed} ${edit.dismissed === 1 ? 'person' : 'people'} closed it`">Show it again to people who closed it</Check>
    </div>
    <template #foot>
      <button class="btn btn-quiet" @click="emit('close')">Cancel</button>
      <button class="btn btn-primary ml-auto" :disabled="!ready || busy" @click="save"><Spin v-if="busy" />{{ edit ? 'Save' : f.starts ? 'Plan it' : 'Show it now' }}</button>
    </template>
  </Dialog>
</template>
