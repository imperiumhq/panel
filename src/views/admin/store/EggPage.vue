<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import Bone from '../../../components/skel/Bone.vue'
import Ico from '../../../components/Ico.vue'
import Empty from '../../../components/ui/Empty.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelHead from '../../../shell/admin/ui/SkelHead.vue'
import Check from '../../../shell/ui/Check.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import Changes from '../templates/Changes.vue'
import EggView from '../templates/EggView.vue'
import Lost from '../templates/Lost.vue'
import { sub } from '../../../lib/admin/nav'
import { canAdmin } from '../../../lib/api/admin'
import { attempt, count, loadShelf, reached, refreshShelf, shelf, storeApi } from '../../../lib/api/admin-templates'
import { ApiError, message } from '../../../lib/api/client'
import type { StoreEggDetail, TemplateMatch, TemplatePart } from '../../../lib/api/contract'
import { gameLabel, gameOf, kindIcon } from '../../../lib/app/games'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'

const id = sub.value
const e = ref<StoreEggDetail | null>(null)
const s = reactive({ gone: false, error: '', busy: false, comparing: false })
const f = reactive({ into: '', name: '', game: '', software: '', keep: [] as TemplatePart[], apply: false })
const match = ref<TemplateMatch | null>(null)
const can = computed(() => canAdmin('admin.templates.edit'))

async function load() {
  Object.assign(s, { gone: false, error: '' })
  try {
    const r = await storeApi.egg(id)
    e.value = r
    Object.assign(f, { into: r.similar.length && !r.installed.length ? r.similar[0]!.id : '', name: r.name, game: r.game, software: r.software })
  } catch (x) {
    if (x instanceof ApiError && x.status === 404) s.gone = true
    else s.error = message(x)
  }
}
onMounted(() => {
  void load()
  void loadShelf()
})

const targets = computed(() => {
  const near = new Set(e.value?.similar.map((x) => x.id))
  return [{ value: '', label: 'Add as a new template' }, ...[...shelf.list].sort((a, b) => Number(near.has(b.id)) - Number(near.has(a.id))).map((t) => ({ value: t.id, label: `Put it over ${t.name}`, hint: gameLabel(gameOf(t.game)!) }))]
})
const games = computed(() => {
  const list = shelf.games.map((g) => ({ value: g.id, label: g.name, hint: g.id, icon: kindIcon[g.kind] }))
  return !f.game || list.some((g) => g.value === f.game) ? list : [{ value: f.game, label: e.value?.name ?? f.game, hint: `New game, ${f.game}`, icon: 'gamepad' as const }, ...list]
})
const clash = computed(() => !f.into && shelf.list.some((t) => t.game === f.game && t.software === f.software && t.name === f.name.trim()))
const starts = computed(() => !!match.value?.changes.some((c) => (c.part === 'startup' || c.part === 'images') && !f.keep.includes(c.part)))

let turn = 0
watch(
  () => f.into,
  async (into) => {
    const mine = ++turn
    match.value = null
    if (!into || !e.value) return
    s.comparing = true
    const m = await attempt('Could not compare them', () => storeApi.compare(e.value!.id, into))
    if (mine !== turn) return
    s.comparing = false
    if (!m) return void (f.into = '')
    match.value = m
    f.keep = (m.mine ?? []).filter((p) => m.changes.some((c) => c.part === p))
  },
)

async function install() {
  const egg = e.value
  if (!egg || s.busy) return
  s.busy = true
  const r = await attempt(`Could not add ${egg.name}`, () => storeApi.install(egg.id, f.into ? { sha: egg.sha, replace: f.into, keep: f.keep, apply: starts.value && f.apply } : { sha: egg.sha, name: f.name.trim(), game: f.game, software: f.software }))
  s.busy = false
  if (!r) return
  void refreshShelf()
  toast({ title: f.into ? `Updated ${match.value?.name ?? 'the template'}` : `Added ${f.name.trim()}`, body: f.into ? reached(r) : 'You can make servers with it now.', tone: 'good' }, 5200)
  go(`admin/templates/${r.id}`)
}
</script>

<template>
  <div>
    <div v-if="s.gone" class="sheet mt-9"><Empty title="That one is not in the store" body="It may have been taken out of its repository."><button type="button" class="btn btn-quiet" @click="go('admin/store')">Back to the store</button></Empty></div>
    <div v-else-if="s.error" class="sheet mt-9"><Empty title="It did not load" :body="s.error"><button type="button" class="btn btn-quiet" @click="load">Try again</button></Empty></div>
    <template v-else-if="!e"><SkelHead back icon :actions="1" /><div class="sheet p-5"><div class="grid gap-5"><Bone v-for="i in 5" :key="i" class="h-3 w-full" /></div></div></template>

    <template v-else>
      <PageHead :title="e.name" :back="{ n: 'Template store', to: 'admin/store' }">
        <template #icon><ServerIcon :game="e.game" :loader="e.software" :size="30" /></template>
        <template #body><span class="break-words">From {{ e.repo }} at {{ e.commit.slice(0, 7) }}. {{ e.license ? `Shared under the ${e.license} licence.` : 'The repository gives no licence.' }}</span></template>
        <a :href="e.link" target="_blank" rel="noopener noreferrer" class="btn btn-quiet"><Ico name="popout" class="text-[14px]" />See it on GitHub</a>
      </PageHead>

      <div class="grid grid-cols-[minmax(0,1fr)] gap-4 pb-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 max-lg:order-2">
          <Panel v-if="match?.changes.length" :title="`What changes in ${match.name}`" flush>
            <p v-if="match.mine === null" class="border-b border-line px-4 py-3 text-[13px] leading-[19px]">The panel can not tell which differences are your own. Tick what you want to keep.</p>
            <Changes v-model:keep="f.keep" :changes="match.changes" :mine="match.mine" :choose="can" />
          </Panel>
          <Panel title="What is in it" flush><EggView :egg="e.reading" /></Panel>
        </div>

        <div class="min-w-0 max-lg:order-1">
          <Panel flush class="lg:sticky lg:top-[76px]">
            <div class="grid grid-cols-[minmax(0,1fr)] gap-4 px-4 py-4">
              <p v-for="t in e.installed" :key="t.id" class="flex items-start gap-2 text-[13px] leading-[19px]"><Ico name="check" class="mt-[2px] shrink-0 text-[14px] text-good" /><span class="min-w-0 break-words">On this panel as <button type="button" class="font-medium text-accent hover:underline" @click="go(`admin/templates/${t.id}`)">{{ t.name }}</button></span></p>
              <template v-if="can">
                <Field label="What to do"><Select v-model="f.into" class="h-9" :options="targets" searchable :menu-width="300" /></Field>
                <template v-if="!f.into">
                  <Field label="Name" :error="clash ? 'There is one with this name already.' : !f.name.trim() ? 'Give it a name.' : ''"><input v-model="f.name" class="field h-9" maxlength="191" /></Field>
                  <Field label="Game"><Select v-model="f.game" class="h-9" :options="games" searchable /></Field>
                </template>
                <p v-else-if="s.comparing" class="flex items-center gap-2 text-[13px]"><Spin />Comparing</p>
                <template v-else-if="match">
                  <p class="text-[13px] leading-[19px]">{{ match.changes.length ? 'You see what changes on this page. Its name, game and servers stay.' : 'They are the same. The template then hears about new versions from the store.' }}{{ match.servers ? ` ${count(match.servers, 'server')} ${match.servers === 1 ? 'uses' : 'use'} it.` : '' }}</p>
                  <Lost :changes="match.changes" :servers="match.servers" :keep="f.keep" :mine="match.mine" />
                  <Check v-if="starts && match.servers" v-model="f.apply" label="Also change the start command and image of servers that still use the old ones" />
                </template>
              </template>
            </div>
            <template v-if="can" #foot><button type="button" class="btn btn-primary ml-auto" :disabled="s.busy || (f.into ? !match : clash || !f.name.trim() || !f.game)" @click="install"><Spin v-if="s.busy" />{{ f.into ? 'Put it over' : 'Add template' }}</button></template>
          </Panel>
        </div>
      </div>
    </template>
  </div>
</template>
