<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu from '../../../components/ui/Menu.vue'
import Seg from '../../../components/ui/Seg.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import { games, gameLabel } from '../../../lib/app/games'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { serversUsing, templates, type Template } from '../../../lib/admin/data'
import { days, download } from '../../../lib/admin/ui'
import { toEgg } from './egg'
import { live } from '../../../lib/api/client'
import { deleteTemplate, saveTemplate } from '../../../lib/api/admin'

const q = ref('')
const source = ref<'all' | 'built-in' | 'imported' | 'store'>('all')

const groups = computed(() => {
  const t = q.value.trim().toLowerCase()
  return games
    .map((g) => ({
      g,
      items: templates.filter((x) => x.game === g.id && (source.value === 'all' || x.source === source.value) && (!t || `${x.name} ${x.desc} ${x.author}`.toLowerCase().includes(t))),
    }))
    .filter((x) => x.items.length)
})
const total = computed(() => groups.value.reduce((a, g) => a + g.items.length, 0))

async function duplicate(t: Template) {
  if (live) {
    const c: Template = JSON.parse(JSON.stringify(t))
    c.name = `${t.name} copy`
    const r = await saveTemplate(c, true)
    if (r) toast({ title: `Made ${r.name}`, action: { label: 'Open', run: () => go(`admin/templates/${r.id}`) } })
    return
  }
  const c: Template = JSON.parse(JSON.stringify(t))
  c.id = `${t.id}-copy-${Date.now().toString(36).slice(-3)}`
  c.name = `${t.name} copy`
  c.source = 'imported'
  c.updated = 0
  templates.splice(templates.indexOf(t) + 1, 0, c)
  toast({ title: `Made ${c.name}`, action: { label: 'Open', run: () => go(`admin/templates/${c.id}`) } })
}

async function remove(t: Template) {
  const n = live ? (t.servers ?? serversUsing(t).length) : serversUsing(t).length
  if (n) return toast({ title: `${n} servers use ${t.name}`, body: 'Switch them to another template first.', tone: 'bad' })
  if (live) {
    if (await deleteTemplate(t)) toast({ title: `Deleted ${t.name}`, tone: 'info' })
    return
  }
  const i = templates.indexOf(t)
  templates.splice(i, 1)
  toast({ title: `Deleted ${t.name}`, tone: 'info', action: { label: 'Undo', run: () => templates.splice(i, 0, t) } })
}

const sourceText = { 'built-in': 'Built in', imported: 'Imported', store: 'From the store' }
</script>

<template>
  <div>
    <PageHead title="Templates" body="How each kind of server is installed and started: the image, the start command, the settings people can change and the install script.">
      <button v-if="!live" class="btn btn-quiet" @click="go('admin/store')"><Ico name="store" class="text-[15px]" /><span class="max-sm:hidden">Template store</span></button>
      <button class="btn btn-primary" @click="go('admin/templates/import')"><Ico name="upload" class="text-[15px]" />Import an egg</button>
    </PageHead>

    <Loaded id="admin-templates">
      <template #skeleton><SkelTable cols="minmax(0,1.6fr) minmax(0,1fr) 100px 100px" :n="4" :rows="10" :h="54" /></template>

      <section class="sheet overflow-hidden">
        <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          <label class="field field-wrap w-full sm:w-60">
            <Ico name="search" class="text-[14px] text-ink-3" />
            <input v-model="q" placeholder="Search templates" />
          </label>
          <div class="scroll-thin max-w-full overflow-x-auto">
            <Seg
              v-model="source"
              :options="[
                { id: 'all', label: 'All', count: templates.length },
                { id: 'built-in', label: 'Built in', count: templates.filter((t) => t.source === 'built-in').length },
                { id: 'imported', label: 'Imported', count: templates.filter((t) => t.source === 'imported').length },
                { id: 'store', label: 'Store', count: templates.filter((t) => t.source === 'store').length },
              ]"
            />
          </div>
          <span class="num ml-auto text-[12px] text-ink-3 max-sm:hidden">{{ total }} templates in {{ groups.length }} games</span>
        </div>

        <Empty v-if="!groups.length" title="No templates match" body="Try another name, or find one in the template store.">
          <button class="btn btn-quiet" @click="go('admin/store')">Browse the store</button>
        </Empty>

        <div v-for="(grp, gi) in groups" :key="grp.g.id">
          <div class="flex items-center gap-2.5 border-b border-line px-4 pb-2 text-[12.5px]" :class="gi ? 'border-t pt-5' : 'pt-3'">
            <ServerIcon :game="grp.g.id" :size="18" />
            <span class="font-semibold tracking-[-0.01em]">{{ gameLabel(grp.g) }}</span>
            <span class="num text-ink-3">{{ grp.items.length }}</span>
          </div>
          <div
            v-for="t in grp.items"
            :key="t.id"
            class="arow cursor-pointer items-center gap-x-5 border-b border-line px-4 py-2.5 last:border-b-0 hov"
            style="--cols: minmax(0, 1.7fr) minmax(0, 0.9fr) 92px 92px 32px"
            @click="go(`admin/templates/${t.id}`)"
          >
            <div class="flex min-w-0 items-center gap-3.5">
              <ServerIcon :game="t.game" :loader="t.software" :size="26" />
              <div class="min-w-0">
                <div class="truncate text-[13px] font-medium">{{ t.name }}</div>
                <div class="truncate text-[12px] text-ink-3">{{ t.desc }}</div>
              </div>
            </div>
            <div class="min-w-0 text-[12.5px] max-md:hidden">
              <div class="truncate text-ink-2">{{ t.author }}</div>
              <div class="text-[11.5px] text-ink-3">{{ sourceText[t.source] }}</div>
            </div>
            <div class="num text-[12.5px] text-ink-2 max-md:hidden">{{ serversUsing(t).length }} <span class="text-ink-3">{{ serversUsing(t).length === 1 ? 'server' : 'servers' }}</span></div>
            <div class="text-[12px] text-ink-3 max-md:hidden">{{ days(t.updated) }}</div>
            <div class="flex justify-end" @click.stop>
              <Menu
                :items="[
                  { label: 'Edit', icon: 'edit', run: () => go(`admin/templates/${t.id}`) },
                  { label: 'Duplicate', icon: 'copy', run: () => duplicate(t) },
                  { label: 'Export as egg', icon: 'download', run: () => download(`egg-${t.id}.json`, toEgg(t)) },
                  { sep: true, label: '' },
                  { label: 'Delete', icon: 'trash', danger: true, run: () => remove(t) },
                ]"
              />
            </div>
          </div>
        </div>
      </section>
    </Loaded>
  </div>
</template>
