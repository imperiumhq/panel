<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import AddonIcon from '../../components/ui/AddonIcon.vue'
import Empty from '../../components/ui/Empty.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Seg from '../../components/ui/Seg.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import WorkshopCollection from '../../components/steam/WorkshopCollection.vue'
import { ago, compact, size } from '../../lib/data'
import { catalog, collections, lookup, parseId, steamDate, workshop, type InstalledItem, type WorkshopItem } from '../../lib/steam'
import { toast } from '../../lib/toast'
import { current } from '../../lib/app/data'
import { live as apiLive, message, nodeDown, titleFor } from '../../lib/api/client'
import { contentApi, type Item } from '../../lib/api/content'

const tab = ref<'mine' | 'browse'>('mine')
const query = ref('')
const sort = ref<'subs' | 'updated' | 'name'>('subs')
const addMode = ref<'item' | 'collection'>('item')
const addInput = ref('')
const adding = ref(false)
const addResult = ref('')
const applying = ref(false)
const updating = ref(false)
const applied = ref(false)
const removed = ref(0)
const reordered = ref(false)
const removing = ref<InstalledItem | null>(null)
const rowIds = ref<Record<string, string>>({})
const loadError = ref('')
const fail = (e: unknown, what: string) => toast({ title: titleFor(e, what), body: nodeDown(e) ? 'The list is saved in the panel. Apply again once the node is back.' : message(e), tone: 'bad' }, 5200)

function fromRow(r: Item, was?: InstalledItem): InstalledItem {
  const known = catalog.find((c) => c.id === r.projectId)
  return { id: r.projectId, title: r.name, author: known?.author ?? '', preview: known?.preview ?? '', size: known?.size ?? 0, updated: Number(r.versionId) || 0, subs: known?.subs ?? 0, tags: known?.tags ?? [], enabled: r.enabled, pending: was?.pending ?? false, outdated: false }
}

function take(rows: Item[]) {
  const old = new Map(workshop.items.map((i) => [i.id, i]))
  rowIds.value = Object.fromEntries(rows.map((r) => [r.projectId, r.id]))
  workshop.items.splice(0, workshop.items.length, ...[...rows].sort((a, b) => a.sort - b.sort).map((r) => fromRow(r, old.get(r.projectId))))
}

async function load() {
  if (!apiLive) return
  loadError.value = ''
  try {
    take(await contentApi.list(current().id, 'workshop'))
  } catch (e) {
    workshop.items.splice(0, workshop.items.length)
    loadError.value = message(e)
  }
}
if (apiLive) workshop.items.splice(0, workshop.items.length)
watch(() => current().id, load, { immediate: true })

async function addLive(id: string) {
  const r = await contentApi.install(current().id, { kind: 'workshop', source: 'steam', projectId: id })
  await load()
  const it = workshop.items.find((i) => i.id === id)
  if (it) it.pending = true
  return r.item.name
}

const have = computed(() => new Set(workshop.items.map((i) => i.id)))
const pending = computed(() => workshop.items.filter((i) => i.pending).length + removed.value + (reordered.value ? 1 : 0))
const outdated = computed(() => workshop.items.filter((i) => i.outdated))
const total = computed(() => workshop.items.reduce((n, i) => n + (i.enabled ? i.size : 0), 0))

const mine = computed(() => {
  const q = query.value.trim().toLowerCase()
  return q ? workshop.items.filter((i) => i.title.toLowerCase().includes(q) || i.id.includes(q)) : workshop.items
})

const browse = computed(() => {
  const q = query.value.trim().toLowerCase()
  const list = catalog.filter((c) => !q || c.title.toLowerCase().includes(q) || c.tags.some((t) => t.includes(q)) || c.id === q)
  if (sort.value === 'name') return [...list].sort((a, b) => a.title.localeCompare(b.title))
  if (sort.value === 'updated') return [...list].sort((a, b) => b.updated - a.updated)
  return [...list].sort((a, b) => b.subs - a.subs)
})

const parsed = computed(() => parseId(addInput.value))

function push(w: WorkshopItem) {
  workshop.items.push({ ...w, enabled: true, pending: true, outdated: false })
}

async function add() {
  if (adding.value || !parsed.value) return
  const id = parsed.value
  adding.value = true
  addResult.value = ''
  if (apiLive) {
    try {
      if (addMode.value === 'item') {
        const name = await addLive(id)
        addInput.value = ''
        toast({ title: `Added ${name}`, body: 'Apply to send it to players' })
        return
      }
      const c = collections[id]
      if (!c) {
        addResult.value = 'The panel can not read Workshop collections yet. Add the items one by one.'
        return
      }
      let added = 0
      let skipped = 0
      for (const i of c.items) {
        if (have.value.has(i)) skipped++
        else if (await addLive(i).then(() => true, () => false)) added++
        else skipped++
      }
      addInput.value = ''
      addResult.value = `Added ${added} item${added === 1 ? '' : 's'} from ${c.title}.${skipped ? ` Skipped ${skipped}.` : ''}`
    } catch (e) {
      addResult.value = message(e)
    } finally {
      adding.value = false
    }
    return
  }
  setTimeout(() => {
    adding.value = false
    if (addMode.value === 'item') {
      if (have.value.has(id)) {
        addResult.value = 'That item is already in the list.'
        return
      }
      if (workshop.items.length >= workshop.max) {
        addResult.value = `The list is full. Garry's Mod loads up to ${workshop.max} items.`
        return
      }
      const w = lookup(id)
      push(w)
      addInput.value = ''
      toast({ title: `Added ${w.title}`, body: 'Apply to send it to players' })
      return
    }
    const c = collections[id]
    if (!c) {
      addResult.value = 'No public collection has that ID. Check it is a collection, not a single item.'
      return
    }
    let added = 0
    let skipped = 0
    for (const i of c.items) {
      if (have.value.has(i) || workshop.items.length >= workshop.max) skipped++
      else {
        push(lookup(i))
        added++
      }
    }
    addInput.value = ''
    addResult.value = `Added ${added} item${added === 1 ? '' : 's'} from ${c.title}.${skipped ? ` Skipped ${skipped} already in the list.` : ''}`
  }, 700)
}

async function addFromBrowse(w: WorkshopItem) {
  if (have.value.has(w.id)) return
  if (apiLive) {
    try {
      await addLive(w.id)
      toast({ title: `Added ${w.title}`, body: 'Apply to send it to players' })
    } catch (e) {
      fail(e, `Could not add ${w.title}`)
    }
    return
  }
  push(w)
  toast({ title: `Added ${w.title}`, body: 'Apply to send it to players' })
}

function move(i: number, d: -1 | 1) {
  const j = i + d
  if (j < 0 || j >= workshop.items.length) return
  const list = workshop.items
  ;[list[i], list[j]] = [list[j]!, list[i]!]
  reordered.value = true
  if (apiLive)
    contentApi
      .workshopOrder(
        current().id,
        list.map((x) => rowIds.value[x.id]!).filter(Boolean),
      )
      .then(take)
      .catch((e) => (fail(e, 'Could not save the order'), load()))
}

function setEnabled(it: InstalledItem, v: boolean) {
  it.enabled = v
  it.pending = true
  const row = rowIds.value[it.id]
  if (apiLive && row)
    contentApi.update(current().id, row, { enabled: v }).catch((e) => {
      it.enabled = !v
      fail(e, `Could not turn ${it.title} ${v ? 'on' : 'off'}`)
    })
}

async function apply() {
  if (applying.value) return
  applying.value = true
  if (apiLive) {
    try {
      const r = await contentApi.workshopApply(current().id)
      for (const i of workshop.items) i.pending = false
      removed.value = 0
      reordered.value = false
      workshop.appliedAt = Date.now()
      applied.value = true
      toast({ title: 'Workshop applied', body: `Wrote ${r.items} item${r.items === 1 ? '' : 's'}. Players get the new list when they next join.` })
    } catch (e) {
      fail(e, 'Could not apply the Workshop list')
    } finally {
      applying.value = false
    }
    return
  }
  setTimeout(() => {
    applying.value = false
    for (const i of workshop.items) i.pending = false
    removed.value = 0
    reordered.value = false
    workshop.appliedAt = Date.now()
    applied.value = true
    toast({ title: 'Workshop applied', body: 'Players get the new list when they next join' })
  }, 1100)
}

function updateAll() {
  if (updating.value) return
  updating.value = true
  setTimeout(() => {
    updating.value = false
    const n = outdated.value.length
    for (const i of outdated.value) {
      i.outdated = false
      i.updated = Math.floor(Date.now() / 1000)
    }
    toast({ title: `Updated ${n} item${n === 1 ? '' : 's'}`, body: 'Downloaded the newest files from Steam' })
  }, 1400)
}

async function remove() {
  const it = removing.value
  if (!it) return
  const row = rowIds.value[it.id]
  if (apiLive && row) {
    try {
      await contentApi.remove(current().id, row)
      removing.value = null
      if (!it.pending) removed.value++
      await load()
      toast({ title: `Removed ${it.title}`, body: 'Apply so players stop downloading it' })
    } catch (e) {
      fail(e, `Could not remove ${it.title}`)
    }
    return
  }
  workshop.items.splice(workshop.items.indexOf(it), 1)
  if (!it.pending) removed.value++
  removing.value = null
  toast({ title: `Removed ${it.title}`, body: 'Apply so players stop downloading it' })
}

const lastApplied = computed(() => ago((Date.now() - workshop.appliedAt) / 60000))
</script>

<template>
  <div class="grid grid-cols-1 gap-4">
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Garry's Mod Workshop</h2>
        <span class="text-[12.5px] text-ink-2">Addons players download when they join</span>
      </template>
      <template #actions>
        <button class="btn btn-primary" :disabled="applying || !pending" @click="apply">
          <span v-if="applying" class="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          {{ applying ? 'Applying' : applied && !pending ? 'Applied' : 'Apply' }}
        </button>
      </template>
      <p class="px-4 py-3.5 text-[13px] leading-[20px] text-ink-2">
        Apply writes each enabled item to <span class="break-all font-mono text-[12.5px] text-ink">{{ workshop.target }}</span> as a resource.AddWorkshop line, so players download it. The server itself loads what is in the server collection below.
      </p>
      <div class="grid gap-2.5 border-t border-line px-4 py-3.5 text-[13px] leading-[19px]">
        <p v-if="pending" class="flex items-start gap-2.5">
          <Ico name="warning" class="mt-0.5 shrink-0 text-[14px] text-warn" />
          <span>{{ pending }} change{{ pending === 1 ? ' is' : 's are' }} not applied yet. Players still get the old list.</span>
        </p>
        <p v-else class="flex items-start gap-2.5">
          <Ico name="check" class="mt-0.5 shrink-0 text-[14px] text-good" />
          <span>{{ apiLive && !applied ? 'No changes since you opened this page.' : `Everything is applied. Last applied ${lastApplied}.` }}</span>
        </p>
        <p v-if="outdated.length" class="flex items-start gap-2.5">
          <Ico name="update" class="mt-0.5 shrink-0 text-[14px] text-accent" />
          <span>{{ outdated.length }} item{{ outdated.length === 1 ? ' was' : 's were' }} updated on Steam since you applied. Update, then restart so players get the new files.</span>
        </p>
      </div>
    </Panel>

    <WorkshopCollection />

    <Panel flush>
      <template #head>
        <Seg v-model="tab" :options="[{ id: 'mine', label: 'Load order', count: workshop.items.length }, { id: 'browse', label: 'Browse Workshop' }]" />
        <label class="field field-wrap h-8 min-w-[180px] flex-1 text-ink-3">
          <Ico name="search" class="text-[14px]" />
          <input v-model="query" :placeholder="tab === 'browse' ? 'Search the Workshop' : 'Search your items'" class="text-[13px] text-ink placeholder:text-ink-3" />
          <button v-if="query" class="shrink-0 text-ink-3 hover:text-ink" title="Clear" @click="query = ''"><Ico name="close" class="text-[13px]" /></button>
        </label>
      </template>
      <template #actions>
        <Select
          v-if="tab === 'browse'"
          v-model="sort"
          class="w-[168px]"
          align="right"
          :options="[
            { value: 'subs', label: 'Most subscribed', icon: 'users' },
            { value: 'updated', label: 'Recently updated', icon: 'clock' },
            { value: 'name', label: 'Name', icon: 'list' },
          ]"
        />
        <button v-else-if="outdated.length" class="btn btn-quiet" :disabled="updating" @click="updateAll">
          <span v-if="updating" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
          <Ico v-else name="update" class="text-[14px]" />{{ updating ? 'Updating' : 'Update all' }}
        </button>
      </template>

      <template v-if="tab === 'mine'">
        <div class="border-b border-line px-4 py-3.5">
          <div class="flex flex-wrap items-center gap-2">
            <Seg v-model="addMode" :options="[{ id: 'item', label: 'Item' }, { id: 'collection', label: 'Collection' }]" @update:model-value="addResult = ''" />
            <input
              v-model="addInput"
              :placeholder="addMode === 'item' ? 'Item ID or Workshop link' : 'Import a collection by ID or link'"
              spellcheck="false"
              class="field min-w-[200px] flex-1 font-mono text-[12.5px]"
              @keydown.enter="add"
            />
            <button class="btn btn-quiet" :disabled="!parsed || adding" @click="add">
              <span v-if="adding" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
              <Ico v-else :name="addMode === 'item' ? 'plus' : 'download'" class="text-[14px]" />{{ addMode === 'item' ? 'Add' : 'Import' }}
            </button>
          </div>
          <p v-if="addResult" class="mt-2 text-[12.5px] text-ink-2">{{ addResult }}</p>
          <p v-else-if="addInput && !parsed" class="mt-2 text-[12.5px] text-ink-2">Paste a link like steamcommunity.com/sharedfiles/filedetails/?id=160250458, or just the number.</p>
        </div>

        <Empty v-if="loadError" title="Could not load the Workshop list" :body="loadError">
          <button class="btn btn-quiet" @click="load">Try again</button>
        </Empty>
        <Empty v-else-if="!workshop.items.length" title="No items yet" body="Add one above, or import a collection." />
        <Empty v-else-if="!mine.length" :title="`Nothing matches “${query}”`" body="Search by name or Workshop ID." />
        <ol class="divide-y divide-line">
          <li v-for="it in mine" :key="it.id" class="flex items-center gap-3 px-3 py-3 sm:px-4">
            <div class="flex shrink-0 flex-col">
              <button class="icon-btn size-6" title="Move up" :disabled="!!query || workshop.items.indexOf(it) === 0" @click="move(workshop.items.indexOf(it), -1)"><Ico name="down" class="rotate-180 text-[13px]" /></button>
              <button class="icon-btn size-6" title="Move down" :disabled="!!query || workshop.items.indexOf(it) === workshop.items.length - 1" @click="move(workshop.items.indexOf(it), 1)"><Ico name="down" class="text-[13px]" /></button>
            </div>
            <AddonIcon :src="it.preview" :seed="it.id" :size="44" :class="!it.enabled && 'opacity-50'" />
            <div class="min-w-0 flex-1">
              <a :href="`https://steamcommunity.com/sharedfiles/filedetails/?id=${it.id}`" target="_blank" rel="noopener" class="block truncate text-[13.5px] font-medium hover:underline" :class="!it.enabled && 'text-ink-2'">{{ it.title }}</a>
              <p class="truncate text-[12.5px] text-ink-2">
                <span class="num font-mono text-[12px]">{{ it.id }}</span><template v-if="it.size"> · {{ size(it.size) }}</template><span v-if="it.updated" class="hidden sm:inline"> · Updated on Steam {{ steamDate(it.updated) }}</span>
              </p>
              <p v-if="!it.enabled || it.pending || it.outdated" class="mt-0.5 text-[12px]" :class="it.outdated ? 'text-accent' : it.pending ? 'text-warn' : 'text-ink-2'">
                {{ it.outdated ? 'Updated since you applied' : it.pending ? 'Not applied yet' : 'Disabled' }}
              </p>
            </div>
            <Toggle :model-value="it.enabled" :title="it.enabled ? 'Disable' : 'Enable'" @update:model-value="setEnabled(it, $event)" />
            <button class="icon-btn" title="Remove" @click="removing = it"><Ico name="trash" class="text-[15px]" /></button>
          </li>
        </ol>
        <p v-if="workshop.items.length" class="num border-t border-line px-4 py-3 text-[12.5px] text-ink-2">
          {{ workshop.items.length }} of {{ workshop.max }} items<template v-if="total"> · {{ size(total) }} for players to download</template>
        </p>
      </template>

      <template v-else>
        <Empty v-if="!browse.length" :title="`Nothing matches “${query}”`" body="Try a shorter word, like weapons or map." />
        <div class="divide-y divide-line">
          <div v-for="w in browse" :key="w.id" class="flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-4">
            <AddonIcon :src="w.preview" :seed="w.id" :size="44" />
            <div class="min-w-0 flex-1">
              <a :href="`https://steamcommunity.com/sharedfiles/filedetails/?id=${w.id}`" target="_blank" rel="noopener" class="block truncate text-[13.5px] font-medium hover:underline">{{ w.title }}</a>
              <p class="truncate text-[12.5px] text-ink-2">by {{ w.author }} · {{ compact(w.subs) }} subscribers · {{ size(w.size) }}</p>
              <p class="mt-0.5 hidden truncate text-[12px] text-ink-2 sm:block">Updated on Steam {{ steamDate(w.updated) }}</p>
            </div>
            <span v-if="have.has(w.id)" class="flex shrink-0 items-center gap-1 text-[12.5px] text-ink-2"><Ico name="check" class="text-[13px] text-good" />Added</span>
            <button v-else class="btn btn-quiet h-8 shrink-0" :disabled="workshop.items.length >= workshop.max" @click="addFromBrowse(w)"><Ico name="plus" class="text-[14px]" />Add</button>
          </div>
        </div>
      </template>
    </Panel>

    <Modal v-if="removing" :title="`Remove ${removing.title}?`" body="Players stop downloading it after you apply. Maps and models from it show as errors if anything still uses them." @close="removing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="remove"><Ico name="trash" class="text-[14px]" />Remove</button>
      </template>
    </Modal>
  </div>
</template>
