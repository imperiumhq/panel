<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Bone from '../../../components/skel/Bone.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu from '../../../components/ui/Menu.vue'
import Modal from '../../../components/ui/Modal.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import Check from '../../../shell/ui/Check.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelHead from '../../../shell/admin/ui/SkelHead.vue'
import Tabs from '../../../shell/admin/ui/Tabs.vue'
import ConfigTab from './ConfigTab.vue'
import DeleteDialog from './DeleteDialog.vue'
import GeneralTab from './GeneralTab.vue'
import HistoryTab from './HistoryTab.vue'
import InstallTab from './InstallTab.vue'
import MoveDialog from './MoveDialog.vue'
import StartupTab from './StartupTab.vue'
import UpdateTab from './UpdateTab.vue'
import { useTemplate } from './state'
import { sub, tab } from '../../../lib/admin/nav'
import { count, loadShelf, shelf } from '../../../lib/api/admin-templates'
import { gameLabel, gameOf } from '../../../lib/app/games'
import { canAdmin } from '../../../lib/api/admin'
import { go } from '../../../lib/app/route'
import { copyTemplate, exportEgg, turnTemplate } from './actions'

type T = 'general' | 'startup' | 'install' | 'config' | 'history' | 'update'
const id = sub.value
const { isNew, stored: t, form: f, s, editable, problems, blocked, dirty, reaches, load, save, ask, discard, take } = useTemplate(id)
onMounted(() => void loadShelf())

const newer = computed(() => shelf.updates.find((u) => u.template === id))
const all: T[] = ['general', 'startup', 'install', 'config', 'history', 'update']
const current = computed<T>({
  get: () => (all.includes(tab.value as T) ? (tab.value as T) : 'general'),
  set: (v) => go(v === 'general' ? `admin/templates/${id}` : `admin/templates/${id}/${v}`),
})
const tabs = computed(() => [
  { id: 'general' as T, label: 'General' },
  { id: 'startup' as T, label: 'Startup and variables', count: f.value.variables.length },
  { id: 'install' as T, label: 'Install script' },
  { id: 'config' as T, label: 'Config files', count: f.value.files.length },
  ...(isNew ? [] : [{ id: 'history' as T, label: 'History' }]),
  ...(!isNew && (newer.value || current.value === 'update') ? [{ id: 'update' as T, label: 'Update' }] : []),
])

const badJson = ref(false)
const tried = ref(false)
const moving = ref(false)
const deleting = ref(false)
const apply = ref(false)
const stuck = computed(() => blocked.value || badJson.value)
const where = computed(() => {
  const p = problems.value
  if (Object.keys(p.general).some((k) => !['startup', 'logs'].includes(k))) return 'general'
  if (p.general.startup || Object.keys(p.variables).length) return 'startup'
  return 'config'
})

function trySave() {
  tried.value = true
  if (stuck.value) return void (current.value = where.value)
  apply.value = false
  ask()
}
async function drop() {
  tried.value = false
  await discard()
}
const servers = computed(() => t.value?.servers ?? 0)
async function turn() {
  const was = t.value
  if (was && (await turnTemplate(was))) t.value = { ...was, enabled: !was.enabled }
}
const menu = computed(() => [
  { label: 'Export as egg', icon: 'download' as const, run: () => t.value && exportEgg(t.value) },
  ...(editable.value
    ? [
        { label: 'Duplicate', icon: 'copy' as const, run: () => t.value && copyTemplate(t.value) },
        { label: t.value?.enabled ? 'Turn off' : 'Turn on', icon: (t.value?.enabled ? 'pause' : 'play') as 'pause' | 'play', run: () => void turn() },
        ...(servers.value ? [{ label: 'Move servers', icon: 'swap' as const, run: () => (moving.value = true) }] : []),
      ]
    : []),
  ...(canAdmin('admin.templates.delete') ? [{ sep: true, label: '' }, { label: 'Delete', icon: 'trash' as const, danger: true, run: () => (deleting.value = true) }] : []),
])
</script>

<template>
  <div>
    <div v-if="s.gone" class="sheet mt-9">
      <Empty title="That template is gone" body="It may have been deleted."><button type="button" class="btn btn-quiet" @click="go('admin/templates')">Back to templates</button></Empty>
    </div>
    <div v-else-if="s.error" class="sheet mt-9">
      <Empty title="The template did not load" :body="s.error"><button type="button" class="btn btn-quiet" @click="load">Try again</button></Empty>
    </div>
    <template v-else-if="!t">
      <SkelHead back icon :actions="1" />
      <div class="sheet p-5"><div class="grid gap-6"><div v-for="i in 5" :key="i" class="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"><Bone class="h-3 w-24" /><Bone class="h-9 w-full" /></div></div></div>
    </template>

    <template v-else>
      <PageHead :title="isNew ? 'New template' : t.name" :back="{ n: 'Templates', to: 'admin/templates' }">
        <template v-if="!isNew" #icon><ServerIcon :game="t.game" :loader="t.software" :size="30" /></template>
        <template #body>
          <template v-if="isNew">Describe how to install and start a kind of server. For most games there is one in the <button type="button" class="font-medium text-accent hover:underline" @click="go('admin/store')">template store</button> already.</template>
          <template v-else>{{ gameLabel(gameOf(t.game)!) }}{{ t.author ? `, by ${t.author}` : '' }}. {{ servers ? `${count(servers, 'server')} ${servers === 1 ? 'uses' : 'use'} it.` : 'No server uses it.' }}{{ t.enabled ? '' : ' It is off, so people can not pick it for new servers.' }}<template v-if="t.origin"> From {{ t.origin.repo }} at {{ t.origin.commit.slice(0, 7) }}{{ t.origin.license ? `, ${t.origin.license} licence` : '' }}.</template></template>
        </template>
        <button v-if="newer && current !== 'update'" type="button" class="btn btn-quiet" @click="current = 'update'"><Ico name="update" class="text-[14px]" />See the update</button>
        <Menu v-if="!isNew" :items="menu" />
      </PageHead>

      <Tabs v-model="current" :options="tabs" />

      <div class="mt-5 pb-24">
        <fieldset :disabled="!editable" class="min-w-0">
          <GeneralTab v-if="current === 'general'" v-model="f" :problems="problems" :is-new="isNew" :show="tried || !isNew" />
          <StartupTab v-else-if="current === 'startup'" v-model="f" :problems="problems" :show="tried || !isNew" />
          <InstallTab v-else-if="current === 'install'" v-model="f" />
          <ConfigTab v-else-if="current === 'config'" v-model="f" v-model:bad="badJson" :problems="problems" />
        </fieldset>
        <HistoryTab v-if="current === 'history' && !isNew" :id="id" :key="t.updatedAt" :name="t.name" :unsaved="dirty" :servers="servers" :can="editable" @saved="take" />
        <UpdateTab v-else-if="current === 'update' && !isNew" :id="id" :name="t.name" :unsaved="dirty" :can="editable" @saved="load().then(() => (current = 'general'))" />
      </div>

      <Transition name="bar">
        <div v-if="(dirty || badJson) && editable" class="fixed inset-x-0 bottom-5 z-30 flex justify-center px-4 md:left-[var(--side-w)]">
          <div class="raised flex w-full max-w-[560px] items-center gap-2.5 rounded-[var(--r-card)] py-2 pl-4 pr-2">
            <span class="min-w-0 flex-1 truncate text-[13px]">{{ stuck && tried ? 'Something still needs fixing' : reaches.all || reaches.start ? `Changes ${count(Math.max(reaches.all, reaches.start), 'server')}` : 'Unsaved changes' }}</span>
            <button type="button" class="btn btn-quiet h-8" @click="drop">Discard</button>
            <button type="button" class="btn btn-primary h-8" :disabled="s.saving" @click="trySave"><Spin v-if="s.saving" />{{ isNew ? 'Make template' : 'Save' }}</button>
          </div>
        </div>
      </Transition>

      <Modal v-if="s.asking" :title="`Save ${t.name}?`" @close="s.asking = false">
        <div class="grid gap-3 text-[13px] leading-[19px]">
          <p v-if="reaches.all">{{ count(reaches.all, 'server') }} {{ reaches.all === 1 ? 'uses' : 'use' }} this template and {{ reaches.all === 1 ? 'gets' : 'get' }} the change from the next restart. Nothing restarts by itself.</p>
          <p v-if="reaches.lost.length && servers" class="flex items-start gap-2"><Ico name="warning" class="mt-[2px] shrink-0 text-[14px] text-warn" /><span class="min-w-0 break-words">You removed {{ reaches.lost.join(', ') }}. What servers have set there is deleted, and going back later does not bring it back.</span></p>
          <Check v-if="reaches.start" v-model="apply" :label="`Also change ${count(reaches.start, 'server')} that still ${reaches.start === 1 ? 'uses' : 'use'} the old start command or image`" hint="Otherwise only new servers get those." />
        </div>
        <template #foot>
          <button type="button" class="btn btn-quiet h-8" @click="s.asking = false">Cancel</button>
          <button type="button" class="btn btn-primary ml-auto h-8" :disabled="s.saving" @click="save(apply)"><Spin v-if="s.saving" />Save</button>
        </template>
      </Modal>
      <DeleteDialog v-if="deleting" :template="t" @close="deleting = false" @move="((deleting = false), (moving = true))" @gone="go('admin/templates')" />
      <MoveDialog v-if="moving" :id="id" :name="t.name" :game="t.game" @close="moving = false" @moved="((moving = false), !dirty && load())" />
    </template>
  </div>
</template>

<style scoped>
.bar-enter-active,
.bar-leave-active {
  transition:
    opacity 0.2s var(--ease-out-soft),
    transform 0.3s var(--ease-out-soft);
}
.bar-enter-from,
.bar-leave-to {
  opacity: 0;
  transform: translateY(12px);
}
@media (prefers-reduced-motion: reduce) {
  .bar-enter-from,
  .bar-leave-to {
    transform: none;
  }
}
</style>
