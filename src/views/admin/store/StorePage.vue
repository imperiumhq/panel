<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Bone from '../../../components/skel/Bone.vue'
import Ico from '../../../components/Ico.vue'
import Empty from '../../../components/ui/Empty.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Spin from '../../../shell/ui/Spin.vue'
import ReposDialog from './ReposDialog.vue'
import { canAdmin } from '../../../lib/api/admin'
import { attempt, count, loadShelf, storeApi } from '../../../lib/api/admin-templates'
import { message } from '../../../lib/api/client'
import type { StoreEgg, StoreView } from '../../../lib/api/contract'
import { go } from '../../../lib/app/route'

const view = ref<StoreView | null>(null)
const error = ref('')
const q = ref('')
const repo = ref('')
const items = ref<StoreEgg[]>([])
const total = ref(0)
const listed = ref(false)
const more = ref(false)
const managing = ref(false)
const asking = ref(false)
const can = computed(() => canAdmin('admin.templates.edit'))
const busy = computed(() => !!view.value?.repos.some((r) => r.syncing) && !view.value.pausedUntil)
const troubled = computed(() => view.value?.repos.filter((r) => r.enabled && r.error) ?? [])
const read = computed(() => view.value?.repos.some((r) => r.commit))
const lastRead = computed(() => view.value?.repos.map((r) => r.syncedAt ?? '').sort().at(-1) ?? '')
const clock = (t: string) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

let turn = 0
async function list(from = 0) {
  const mine = ++turn
  if (from) more.value = true
  try {
    const r = await storeApi.eggs({ q: q.value.trim() || undefined, repo: repo.value || undefined, offset: from || undefined })
    if (mine !== turn) return
    items.value = from ? [...items.value, ...r.items] : r.items
    total.value = from && !r.items.length ? items.value.length : r.total
    listed.value = true
  } catch (e) {
    if (mine === turn) error.value = message(e)
  } finally {
    if (mine === turn) more.value = false
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
let on = true
async function look() {
  clearTimeout(timer)
  try {
    take(await storeApi.view())
    error.value = ''
  } catch (e) {
    error.value = message(e)
  }
}
function take(v: StoreView) {
  const was = view.value
  view.value = v
  if (!was || was.total !== v.total || was.repos.length !== v.repos.length) void list()
  clearTimeout(timer)
  if (on && busy.value) timer = setTimeout(look, 2500)
}
async function sync() {
  if (asking.value) return
  asking.value = true
  const v = await attempt('Could not read the repositories', () => storeApi.sync())
  asking.value = false
  if (v) take(v)
}

let wait: ReturnType<typeof setTimeout> | undefined
watch(q, () => {
  clearTimeout(wait)
  wait = setTimeout(() => list(), 220)
})
watch(repo, () => list())
onMounted(() => {
  void look()
  void loadShelf()
})
onBeforeUnmount(() => {
  on = false
  clearTimeout(timer)
  clearTimeout(wait)
})
const repos = computed(() => [{ value: '', label: 'All repositories' }, ...(view.value?.repos.filter((r) => r.enabled) ?? []).map((r) => ({ value: r.id, label: r.repo, hint: count(r.eggs, 'template') }))])
const short = (r: string) => r.split('/')[1] ?? r
</script>

<template>
  <div>
    <PageHead title="Template store" body="Templates that others share in public repositories. You see where one comes from and what it does before you add it, and nothing is added or updated by itself.">
      <template v-if="can && view">
        <button type="button" class="btn btn-quiet" @click="managing = true"><Ico name="sliders" class="text-[14px]" />Repositories</button>
        <button type="button" class="btn btn-quiet" :disabled="asking || busy || !!view.pausedUntil" @click="sync"><Spin v-if="asking || busy" /><Ico v-else name="restart" class="text-[14px]" />{{ busy ? 'Reading' : 'Check for changes' }}</button>
      </template>
    </PageHead>

    <div v-if="error" class="sheet mb-4 flex flex-wrap items-center gap-2 px-4 py-3 text-[13px]"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ error }}</span><button type="button" class="btn btn-quiet h-8" @click="look">Try again</button></div>
    <div v-if="!view && !error" class="sheet p-5"><div class="grid gap-5"><Bone v-for="i in 5" :key="i" class="h-8 w-full" /></div></div>

    <div v-if="view" class="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div v-if="view.pausedUntil" class="sheet flex flex-wrap items-center gap-3 px-4 py-3 text-[13px] leading-[19px]"><Ico name="hourglass" class="text-[15px] text-warn" /><span class="min-w-0 flex-1 basis-[240px]">GitHub asks the panel to wait until {{ clock(view.pausedUntil) }}. It goes on by itself after that.{{ view.token ? '' : ' With a GitHub token it can read more at once.' }}</span><button v-if="can && !view.token" type="button" class="btn btn-quiet h-8" @click="managing = true">Add a token</button></div>
      <div v-if="troubled.length" class="sheet flex flex-wrap items-center gap-3 px-4 py-3 text-[13px] leading-[19px]"><Ico name="warning" class="text-[15px] text-warn" /><span class="min-w-0 flex-1 basis-[240px] break-words">{{ troubled.length === 1 ? `${troubled[0]!.repo}: ${troubled[0]!.error}` : `${troubled.length} repositories could not be read.` }}</span><button v-if="can" type="button" class="btn btn-quiet h-8" @click="managing = true">Look at them</button></div>

      <Panel v-if="view.updates.length" title="New versions" flush>
        <button v-for="u in view.updates" :key="u.template" type="button" class="hov flex w-full items-center gap-3.5 border-b border-line px-4 py-3 text-left last:border-b-0" @click="go(`admin/templates/${u.template}/update`)">
          <ServerIcon :game="u.game" :loader="u.software" :size="24" />
          <span class="min-w-0 flex-1 text-[13px] leading-[18px]"><span class="block truncate font-medium">{{ u.name }}</span><span class="block truncate text-[12.5px] text-ink-2">{{ u.repo }}{{ u.servers ? `, used by ${count(u.servers, 'server')}` : '' }}</span></span>
          <span class="shrink-0 text-[12.5px] max-sm:hidden">See what changes</span><Ico name="right" class="text-[14px]" />
        </button>
      </Panel>

      <section class="sheet overflow-hidden">
        <Empty v-if="!view.repos.length" title="No repositories" body="Add a public GitHub repository with eggs to fill the store."><button v-if="can" type="button" class="btn btn-quiet" @click="managing = true">Add one</button></Empty>
        <Empty v-else-if="!read && !busy" title="The store is empty so far" :body="`Read ${count(view.repos.filter((r) => r.enabled).length, 'repository', 'repositories')} from GitHub to see what is there. This takes a minute the first time.`"><button v-if="can" type="button" class="btn btn-primary" :disabled="asking || !!view.pausedUntil" @click="sync"><Spin v-if="asking" />Read them now</button></Empty>
        <template v-else>
          <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
            <label class="field field-wrap w-full sm:w-64"><Ico name="search" class="text-[14px] text-ink-2" /><input v-model="q" placeholder="Search the store" /></label>
            <Select v-model="repo" class="h-8 w-full sm:w-[230px]" :options="repos" :menu-width="260" />
            <span class="num ml-auto text-[12.5px] text-ink-2 max-sm:hidden">{{ busy ? 'Reading the repositories' : `${count(total, 'template')}${lastRead ? `, checked ${clock(lastRead)}` : ''}` }}</span>
          </div>
          <div v-if="!listed" class="grid gap-5 p-4"><Bone v-for="i in 6" :key="i" class="h-8 w-full" /></div>
          <div v-else-if="!items.length && busy" class="flex items-center gap-2.5 px-4 py-6 text-[13px]"><Spin />Reading the repositories. The first templates show up in a moment.</div>
          <Empty v-else-if="!items.length" title="Nothing matches" body="Try another name, or look in all repositories." />
          <a v-for="e in items" :key="e.id" :href="`#/admin/store/${e.id}`" class="arow hov items-center gap-x-5 border-b border-line px-4 py-2.5" style="--cols: minmax(0, 1.8fr) minmax(0, 0.7fr) 120px">
            <span class="flex min-w-0 items-center gap-3.5">
              <ServerIcon :game="e.game" :loader="e.software" :size="26" />
              <span class="min-w-0"><span class="block truncate text-[13px] font-medium">{{ e.name }}</span><span class="block truncate text-[12px] text-ink-2">{{ e.description.split('\n')[0] || 'No description' }}</span></span>
            </span>
            <span class="truncate text-[12.5px] text-ink-2 max-md:hidden">{{ short(e.repo) }}</span>
            <span class="flex items-center gap-1.5 text-[12.5px] md:justify-end"><template v-if="e.installed.length"><Ico name="check" class="text-[13px] text-good" /><span class="max-sm:sr-only">On this panel</span></template></span>
          </a>
          <div v-if="items.length < total" class="flex justify-center px-4 py-3"><button type="button" class="btn btn-quiet h-8" :disabled="more" @click="list(items.length)"><Spin v-if="more" />Show more</button></div>
        </template>
      </section>
    </div>

    <ReposDialog v-if="managing && view" :view="view" @close="managing = false" @changed="take" />
  </div>
</template>
