<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Select from '../../../components/ui/Select.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import { games, gameLabel } from '../../../lib/app/games'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { store, templates, templateOf, type StoreItem } from '../../../lib/admin/data'
import { days } from '../../../lib/admin/ui'

const q = ref('')
const game = ref('all')
const sort = ref('popular')

const shown = computed(() => {
  const t = q.value.trim().toLowerCase()
  const list = store.filter((s) => (game.value === 'all' || s.game === game.value) && (!t || `${s.name} ${s.desc} ${s.author}`.toLowerCase().includes(t)))
  return [...list].sort((a, b) => (sort.value === 'new' ? a.updated - b.updated : sort.value === 'name' ? a.name.localeCompare(b.name) : b.installs - a.installs))
})
const k = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `${n}`)

const picking = ref<StoreItem | null>(null)
const version = ref('')
const busy = ref(false)
function start(s: StoreItem) {
  picking.value = s
  version.value = s.versions[0]
}
function install() {
  const s = picking.value
  if (!s) return
  busy.value = true
  setTimeout(() => {
    const base = templates.find((t) => t.game === s.game && (t.software === s.loader || t.software === s.software)) ?? templates.find((t) => t.game === s.game)
    if (base && !templateOf(s.id)) templates.push({ ...JSON.parse(JSON.stringify(base)), id: s.id, name: s.name, desc: s.desc, author: s.author, source: 'store', updated: 0 })
    s.installed = true
    busy.value = false
    picking.value = null
    toast({ title: `Installed ${s.name}`, body: `Version ${version.value}. People can pick it for new servers now.`, action: { label: 'Open', run: () => go(`admin/templates/${s.id}`) } })
  }, 1200)
}
</script>

<template>
  <div>
    <PageHead title="Template store" body="Templates made by the community. Each one is checked before it shows up here, and installs as a normal template you can edit.">
      <button class="btn btn-quiet" @click="go('admin/templates')"><Ico name="tools" class="text-[15px]" />My templates</button>
    </PageHead>

    <div class="mb-4 flex flex-wrap items-center gap-2">
      <label class="field field-wrap w-full sm:w-72">
        <Ico name="search" class="text-[14px] text-ink-3" />
        <input v-model="q" placeholder="Search the store" />
      </label>
      <Select v-model="game" class="w-[calc(50%-4px)] sm:w-[170px]" :options="[{ value: 'all', label: 'Every game' }, ...games.map((g) => ({ value: g.id, label: gameLabel(g) }))]" />
      <Select v-model="sort" class="w-[calc(50%-4px)] sm:w-[150px]" :options="[{ value: 'popular', label: 'Most used' }, { value: 'new', label: 'Recently updated' }, { value: 'name', label: 'Name' }]" />
      <span class="num ml-auto text-[12px] text-ink-3 max-sm:hidden">{{ shown.length }} templates</span>
    </div>

    <Loaded id="admin-store">
      <template #skeleton><SkelTable cols="minmax(0,1.8fr) minmax(0,0.8fr) 80px 90px 100px" :n="5" :rows="9" :h="64" :toolbar="false" /></template>
      <section class="sheet overflow-hidden">
        <Empty v-if="!shown.length" title="Nothing in the store matches" body="Try another word, or import an egg you already have.">
          <button class="btn btn-quiet" @click="go('admin/templates/import')">Import an egg</button>
        </Empty>
        <TransitionGroup name="arow" tag="div">
          <div v-for="s in shown" :key="s.id" class="arow items-center gap-x-5 gap-y-2 border-b border-line px-4 py-3.5 last:border-b-0" style="--cols: minmax(0, 1.8fr) minmax(0, 0.8fr) 72px 88px 104px">
            <div class="flex min-w-0 items-start gap-3.5">
              <ServerIcon :game="s.game" :loader="s.loader ?? s.software" :size="28" class="mt-0.5" />
              <div class="min-w-0">
                <div class="flex items-center gap-1.5 text-[13px] font-medium">{{ s.name }}<Ico v-if="s.verified" name="check" class="text-[12px] text-accent" title="Made by the project itself" /></div>
                <div class="text-[12.5px] leading-[18px] text-ink-3">{{ s.desc }}</div>
              </div>
            </div>
            <div class="min-w-0 text-[12.5px] max-md:hidden"><div class="truncate text-ink-2">{{ s.author }}</div><div class="text-[11.5px] text-ink-3">{{ gameLabel(games.find((g) => g.id === s.game)!) }}</div></div>
            <div class="num text-[12.5px] text-ink-2 max-md:hidden" :title="`${s.installs} panels`">{{ k(s.installs) }}</div>
            <div class="text-[12px] text-ink-3 max-md:hidden">{{ days(s.updated) }}</div>
            <div class="flex justify-end">
              <button v-if="s.installed" class="btn h-8 px-2.5 text-[12.5px] text-ink-2 hover:text-ink" @click="go(`admin/templates/${s.id}`)"><Ico name="check" class="text-[13px] text-good" />Installed</button>
              <button v-else class="btn btn-quiet h-8" @click="start(s)"><Ico name="download" class="text-[14px]" />Install</button>
            </div>
          </div>
        </TransitionGroup>
      </section>
    </Loaded>

    <Dialog v-if="picking" :title="`Install ${picking.name}`" :body="`By ${picking.author}. It becomes a template you can edit, and updates show up here.`" :width="440" @close="picking = null">
      <label class="grid gap-1.5">
        <span class="text-[12.5px] font-medium text-ink-2">Version</span>
        <Select v-model="version" class="h-9" mono :options="picking.versions.map((v, i) => ({ value: v, label: v, hint: i === 0 ? 'Latest' : undefined }))" />
      </label>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="picking = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="busy" @click="install"><Spin v-if="busy" />Install</button>
      </template>
    </Dialog>
  </div>
</template>
