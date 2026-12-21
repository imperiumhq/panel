<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Seg from '../../../components/ui/Seg.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import DeleteDialog from './DeleteDialog.vue'
import GameDialog from './GameDialog.vue'
import MoveDialog from './MoveDialog.vue'
import { copyTemplate, exportEgg, turnTemplate } from './actions'
import type { FullTemplate } from '../../../lib/admin/template-form'
import { days } from '../../../lib/admin/ui'
import { canAdmin } from '../../../lib/api/admin'
import { attempt, count, loadShelf, refreshShelf, shelf, takeGames, templatesApi } from '../../../lib/api/admin-templates'
import type { GameInfo } from '../../../lib/api/contract'
import { go } from '../../../lib/app/route'

const q = ref('')
const show = ref<'all' | 'store' | 'own' | 'off'>('all')
const can = computed(() => canAdmin('admin.templates.edit'))
onMounted(loadShelf)

const groups = computed(() => shelf.games.map((g) => ({ g, items: shelf.list.filter((t) => t.game === g.id) })).filter((x) => x.items.length))
const isOff = (t: FullTemplate) => !t.enabled || shelf.games.find((g) => g.id === t.game)?.enabled === false
const fits = (t: FullTemplate) => show.value === 'all' || (show.value === 'store' ? !!t.origin : show.value === 'own' ? !t.origin : isOff(t))
const shown = computed(() => {
  const s = q.value.trim().toLowerCase()
  return groups.value.map(({ g, items }) => ({ g, items: items.filter((t) => fits(t) && (!s || `${t.name} ${t.description} ${t.author} ${t.software} ${g.name}`.toLowerCase().includes(s))) })).filter((x) => x.items.length)
})
const narrowed = computed(() => !!q.value.trim() || show.value !== 'all')
const options = computed(() => [
  { id: 'all' as const, label: 'All', count: shelf.list.length },
  { id: 'store' as const, label: 'From the store', count: shelf.list.filter((t) => t.origin).length },
  { id: 'own' as const, label: 'Your own', count: shelf.list.filter((t) => !t.origin).length },
  { id: 'off' as const, label: 'Off', count: shelf.list.filter(isOff).length },
])
const newer = (t: FullTemplate) => shelf.updates.some((u) => u.template === t.id)

const editing = ref<GameInfo | null>(null)
const moving = ref<FullTemplate | null>(null)
const deleting = ref<FullTemplate | null>(null)

async function turnGame(g: GameInfo) {
  if (await attempt(`Could not change ${g.name}`, () => templatesApi.game(g.id, { enabled: !g.enabled }))) await refreshShelf()
}
function swapped<T>(list: T[], i: number, by: number) {
  const out = [...list]
  out.splice(i + by, 0, ...out.splice(i, 1))
  return out
}
async function moveGame(i: number, by: number) {
  const ids = swapped(groups.value.map((x) => x.g.id), i, by)
  const r = await attempt('Could not change the order', () => templatesApi.gameOrder(ids))
  if (r) takeGames(r)
}
async function moveTemplate(items: FullTemplate[], i: number, by: number) {
  const ids = swapped(items.map((t) => t.id), i, by)
  if (await attempt('Could not change the order', () => templatesApi.order(ids).then(() => true))) await refreshShelf()
}

function gameMenu(g: GameInfo): MenuItem[] {
  const i = groups.value.findIndex((x) => x.g.id === g.id)
  return [
    { label: 'Edit game', icon: 'edit', run: () => (editing.value = g) },
    { label: g.enabled ? 'Turn off' : 'Turn on', icon: g.enabled ? 'pause' : 'play', run: () => void turnGame(g) },
    ...(!narrowed.value && i > 0 ? [{ label: 'Move up', icon: 'updown' as const, run: () => void moveGame(i, -1) }] : []),
    ...(!narrowed.value && i < groups.value.length - 1 ? [{ label: 'Move down', icon: 'updown' as const, run: () => void moveGame(i, 1) }] : []),
  ]
}
function menu(t: FullTemplate, items: FullTemplate[], i: number): MenuItem[] {
  const look: MenuItem[] = [
    { label: can.value ? 'Edit' : 'Open', icon: can.value ? 'edit' : 'eye', run: () => go(`admin/templates/${t.id}`) },
    { label: 'Export as egg', icon: 'download', run: () => void exportEgg(t) },
  ]
  const drop: MenuItem[] = canAdmin('admin.templates.delete') ? [{ sep: true, label: '' }, { label: 'Delete', icon: 'trash', danger: true, run: () => (deleting.value = t) }] : []
  if (!can.value) return [...look, ...drop]
  return [
    ...look,
    { label: 'Duplicate', icon: 'copy', run: () => void copyTemplate(t) },
    { label: t.enabled ? 'Turn off' : 'Turn on', icon: t.enabled ? 'pause' : 'play', run: () => void turnTemplate(t) },
    ...(t.servers ? [{ label: 'Move servers', icon: 'swap' as const, run: () => (moving.value = t) }] : []),
    ...(!narrowed.value && i > 0 ? [{ label: 'Move up', icon: 'updown' as const, run: () => void moveTemplate(items, i, -1) }] : []),
    ...(!narrowed.value && i < items.length - 1 ? [{ label: 'Move down', icon: 'updown' as const, run: () => void moveTemplate(items, i, 1) }] : []),
    ...drop,
  ]
}
const since = (t: FullTemplate) => days((Date.now() - new Date(t.updatedAt).getTime()) / 864e5)
</script>

<template>
  <div>
    <PageHead title="Templates" body="How each kind of server is installed and started: the image, the start command, the settings people can change and the install script.">
      <template v-if="can">
        <button type="button" class="btn btn-quiet" @click="go('admin/templates/import')"><Ico name="upload" class="text-[14px]" />Import eggs</button>
        <button type="button" class="btn btn-quiet" @click="go('admin/templates/new')"><Ico name="plus" class="text-[14px]" />New template</button>
      </template>
      <button type="button" class="btn btn-primary" @click="go('admin/store')"><Ico name="store" class="text-[15px]" />Open the store</button>
    </PageHead>

    <div v-if="shelf.error" class="sheet mb-4 flex flex-wrap items-center gap-2 px-4 py-3 text-[13px]"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ shelf.error }}</span><button type="button" class="btn btn-quiet h-8" @click="loadShelf">Try again</button></div>
    <SkelTable v-if="!shelf.ready && !shelf.error" cols="minmax(0,1.6fr) minmax(0,1fr) 100px 100px" :n="4" :rows="8" :h="54" />

    <template v-else-if="shelf.ready">
      <div v-if="shelf.updates.length" class="sheet mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-[13px] leading-[19px]">
        <Ico name="update" class="text-[15px] text-accent" />
        <span class="min-w-0 flex-1 basis-[220px]">{{ shelf.updates.length === 1 ? `There is a new version of ${shelf.updates[0]!.name} in the store.` : `There are new versions of ${shelf.updates.length} templates in the store.` }}</span>
        <button type="button" class="btn btn-quiet h-8" @click="go(shelf.updates.length === 1 ? `admin/templates/${shelf.updates[0]!.template}/update` : 'admin/store')">{{ shelf.updates.length === 1 ? 'See what changes' : 'See them' }}</button>
      </div>

      <section class="sheet">
        <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          <label class="field field-wrap w-full sm:w-60"><Ico name="search" class="text-[14px] text-ink-2" /><input v-model="q" placeholder="Search templates" /></label>
          <div class="scroll-thin max-w-full overflow-x-auto"><Seg v-model="show" :options="options" /></div>
        </div>

        <Empty v-if="!shelf.list.length" title="No templates yet" body="Pick one from the store, or import an egg you have."><button type="button" class="btn btn-quiet" @click="go('admin/store')">Open the store</button></Empty>
        <Empty v-else-if="!shown.length" title="No templates match" body="Try another name, or look at all of them." />

        <div v-for="(grp, gi) in shown" :key="grp.g.id">
          <div class="flex items-center gap-2.5 border-b border-line px-4 pb-1.5 text-[12.5px]" :class="gi ? 'pt-4' : 'pt-2'">
            <ServerIcon :game="grp.g.id" :size="18" />
            <span class="truncate font-semibold tracking-[-0.01em]">{{ grp.g.name }}</span>
            <span v-if="!grp.g.enabled" class="shrink-0 text-ink-2">Off, so people can not pick it</span>
            <span class="ml-auto"><Menu v-if="can" :items="gameMenu(grp.g)" /></span>
          </div>
          <div
            v-for="(t, i) in grp.items"
            :key="t.id"
            class="arow hov cursor-pointer items-center gap-x-5 border-b border-line px-4 py-2.5"
            :class="gi === shown.length - 1 && 'last:rounded-b-[var(--r-card)] last:border-b-0'"
            style="--cols: minmax(0, 1.7fr) minmax(0, 0.9fr) 92px 92px 32px"
            @click="go(`admin/templates/${t.id}`)"
          >
            <div class="flex min-w-0 items-center gap-3.5">
              <ServerIcon :game="t.game" :loader="t.software" :size="26" />
              <div class="min-w-0">
                <a :href="`#/admin/templates/${t.id}`" class="block truncate text-[13px] font-medium" @click.stop>{{ t.name }}</a>
                <div class="truncate text-[12px] text-ink-2">{{ t.enabled ? t.description.split('\n')[0] : 'Off, so people can not pick it' }}</div>
              </div>
            </div>
            <div class="min-w-0 text-[12.5px] text-ink-2 max-md:hidden">
              <div class="truncate">{{ t.origin ? t.origin.repo : t.author || 'No author' }}</div>
              <button v-if="newer(t)" type="button" class="text-[12px] font-medium text-accent hover:underline" @click.stop="go(`admin/templates/${t.id}/update`)">New version</button>
            </div>
            <div class="num text-[12.5px] text-ink-2 max-md:hidden">{{ count(t.servers, 'server') }}</div>
            <div class="text-[12px] text-ink-2 max-md:hidden">{{ since(t) }}</div>
            <div class="flex justify-end" @click.stop><Menu :items="menu(t, grp.items, i)" /></div>
          </div>
        </div>
      </section>
    </template>

    <GameDialog v-if="editing" :game="editing" @close="editing = null" />
    <DeleteDialog v-if="deleting" :template="deleting" @close="deleting = null" @move="((moving = deleting), (deleting = null))" @gone="deleting = null" />
    <MoveDialog v-if="moving" :id="moving.id" :name="moving.name" :game="moving.game" @close="moving = null" @moved="moving = null" />
  </div>
</template>
