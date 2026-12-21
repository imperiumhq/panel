<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import AddonIcon from '../../components/ui/AddonIcon.vue'
import Rows from '../../components/skel/Rows.vue'
import Empty from '../../components/ui/Empty.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Seg from '../../components/ui/Seg.vue'
import Toggle from '../../components/ui/Toggle.vue'
import WorkshopCollection from '../../components/steam/WorkshopCollection.vue'
import { parseId, steamDate, workshopMax, workshopTarget, type WorkshopRow } from '../../lib/workshop'
import { onBack } from '../../lib/api/health'
import { can } from '../../lib/api/settings'
import { toast } from '../../lib/toast'
import { currentId } from '../../lib/app/data'
import { message, nodeDown, titleFor } from '../../lib/api/client'
import { contentApi, type Item } from '../../lib/api/content'

const server = currentId.value

const query = ref('')
const addMode = ref<'item' | 'collection'>('item')
const addInput = ref('')
const adding = ref(false)
const addResult = ref('')
const applying = ref(false)
const applied = ref(false)
const removed = ref(0)
const reordered = ref(false)
const removing = ref<WorkshopRow | null>(null)
const items = ref<WorkshopRow[]>([])
const loadError = ref('')
const loaded = ref(false)
const fail = (e: unknown, what: string) => toast({ title: titleFor(e, what), body: nodeDown(e) ? 'The list is saved in the panel. Apply again once the node is back.' : message(e), tone: 'bad' }, 5200)

function take(rows: Item[]) {
  const old = new Map(items.value.map((i) => [i.id, i]))
  items.value = [...rows].sort((a, b) => a.sort - b.sort).map((r) => ({ id: r.projectId, row: r.id, title: r.name, updated: Number(r.versionId) || 0, enabled: r.enabled, pending: old.get(r.projectId)?.pending ?? false }))
}

async function load() {
  loadError.value = ''
  try {
    take(await contentApi.list(server, 'workshop'))
    loaded.value = true
  } catch (e) {
    items.value = []
    loadError.value = message(e)
  }
}
load()
onBack(load)

async function addOne(id: string) {
  const r = await contentApi.install(server, { kind: 'workshop', source: 'steam', projectId: id })
  await load()
  const it = items.value.find((i) => i.id === id)
  if (it) it.pending = true
  return r.item.name
}

const have = computed(() => new Set(items.value.map((i) => i.id)))
const pending = computed(() => items.value.filter((i) => i.pending).length + removed.value + (reordered.value ? 1 : 0))

const mine = computed(() => {
  const q = query.value.trim().toLowerCase()
  return q ? items.value.filter((i) => i.title.toLowerCase().includes(q) || i.id.includes(q)) : items.value
})

const parsed = computed(() => parseId(addInput.value))

async function add() {
  if (adding.value || !parsed.value) return
  const id = parsed.value
  adding.value = true
  addResult.value = ''
  try {
    if (addMode.value === 'item') {
      const name = await addOne(id)
      addInput.value = ''
      toast({ title: `Added ${name}`, body: 'Apply to send it to players' })
      return
    }
    const c = await contentApi.collection(server, id)
    let added = 0
    let skipped = 0
    for (const i of c.items) {
      if (!i.found || have.value.has(i.id)) skipped++
      else if (await addOne(i.id).then(() => true, () => false)) added++
      else skipped++
    }
    addInput.value = ''
    addResult.value = `Added ${added} item${added === 1 ? '' : 's'} from ${c.title}.${skipped ? ` Skipped ${skipped}.` : ''}`
  } catch (e) {
    addResult.value = message(e)
  } finally {
    adding.value = false
  }
}

function move(i: number, d: -1 | 1) {
  const j = i + d
  if (j < 0 || j >= items.value.length) return
  const list = items.value
  ;[list[i], list[j]] = [list[j]!, list[i]!]
  reordered.value = true
  contentApi
    .workshopOrder(
      server,
      list.map((x) => x.row),
    )
    .then(take)
    .catch((e) => (fail(e, 'Could not save the order'), load()))
}

function setEnabled(it: WorkshopRow, v: boolean) {
  it.enabled = v
  it.pending = true
  contentApi.update(server, it.row, { enabled: v }).catch((e) => {
    it.enabled = !v
    fail(e, `Could not turn ${it.title} ${v ? 'on' : 'off'}`)
  })
}

async function apply() {
  if (applying.value) return
  applying.value = true
  try {
    const r = await contentApi.workshopApply(server)
    for (const i of items.value) i.pending = false
    removed.value = 0
    reordered.value = false
    applied.value = true
    toast({ title: 'Workshop applied', body: `Wrote ${r.items} item${r.items === 1 ? '' : 's'}. Players get the new list when they next join.` })
  } catch (e) {
    fail(e, 'Could not apply the Workshop list')
  } finally {
    applying.value = false
  }
}

async function remove() {
  const it = removing.value
  if (!it) return
  try {
    await contentApi.remove(server, it.row)
    removing.value = null
    if (!it.pending) removed.value++
    await load()
    toast({ title: `Removed ${it.title}`, body: 'Apply so players stop downloading it' })
  } catch (e) {
    fail(e, `Could not remove ${it.title}`)
  }
}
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
        Apply writes each enabled item to <span class="break-all font-mono text-[12.5px] text-ink">{{ workshopTarget }}</span> as a resource.AddWorkshop line, so players download it. The server itself loads what is in the server collection below.
      </p>
      <div class="grid gap-2.5 border-t border-line px-4 py-3.5 text-[13px] leading-[19px]">
        <p v-if="pending" class="flex items-start gap-2.5">
          <Ico name="warning" class="mt-0.5 shrink-0 text-[14px] text-warn" />
          <span>{{ pending }} change{{ pending === 1 ? ' is' : 's are' }} not applied yet. Players still get the old list.</span>
        </p>
        <p v-else class="flex items-start gap-2.5">
          <Ico name="check" class="mt-0.5 shrink-0 text-[14px] text-good" />
          <span>{{ applied ? 'Everything is applied.' : 'No changes since you opened this page.' }}</span>
        </p>
      </div>
    </Panel>

    <WorkshopCollection />

    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Load order</h2>
        <span class="num text-[12.5px] text-ink-2">{{ items.length }}</span>
        <label class="field field-wrap h-8 min-w-[180px] flex-1 text-ink-3">
          <Ico name="search" class="text-[14px]" />
          <input v-model="query" placeholder="Search your items" class="text-[13px] text-ink placeholder:text-ink-3" />
          <button v-if="query" class="shrink-0 text-ink-3 hover:text-ink" title="Clear" @click="query = ''"><Ico name="close" class="text-[13px]" /></button>
        </label>
      </template>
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
          <button class="btn btn-quiet" :disabled="!parsed || adding || !can('content.install')" @click="add">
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
      <Rows v-else-if="!loaded" :n="4" />
      <Empty v-else-if="!items.length" title="No items yet" body="Add one above, or import a collection." />
      <Empty v-else-if="!mine.length" :title="`Nothing matches “${query}”`" body="Search by name or Workshop ID." />
      <ol class="divide-y divide-line">
        <li v-for="it in mine" :key="it.id" class="flex items-center gap-3 px-3 py-3 sm:px-4">
          <div class="flex shrink-0 flex-col">
            <button class="icon-btn size-6" title="Move up" :disabled="!!query || items.indexOf(it) === 0" @click="move(items.indexOf(it), -1)"><Ico name="down" class="rotate-180 text-[13px]" /></button>
            <button class="icon-btn size-6" title="Move down" :disabled="!!query || items.indexOf(it) === items.length - 1" @click="move(items.indexOf(it), 1)"><Ico name="down" class="text-[13px]" /></button>
          </div>
          <AddonIcon :seed="it.id" :size="44" :class="!it.enabled && 'opacity-50'" />
          <div class="min-w-0 flex-1">
            <a :href="`https://steamcommunity.com/sharedfiles/filedetails/?id=${it.id}`" target="_blank" rel="noopener" class="block truncate text-[13.5px] font-medium hover:underline" :class="!it.enabled && 'text-ink-2'">{{ it.title }}</a>
            <p class="truncate text-[12.5px] text-ink-2">
              <span class="num font-mono text-[12px]">{{ it.id }}</span><span v-if="it.updated" class="hidden sm:inline"> · Updated on Steam {{ steamDate(it.updated) }}</span>
            </p>
            <p v-if="!it.enabled || it.pending" class="mt-0.5 text-[12px]" :class="it.pending ? 'text-warn' : 'text-ink-2'">
              {{ it.pending ? 'Not applied yet' : 'Disabled' }}
            </p>
          </div>
          <Toggle :model-value="it.enabled" :title="it.enabled ? 'Disable' : 'Enable'" @update:model-value="setEnabled(it, $event)" />
          <button class="icon-btn" title="Remove" @click="removing = it"><Ico name="trash" class="text-[15px]" /></button>
        </li>
      </ol>
      <p v-if="items.length" class="num border-t border-line px-4 py-3 text-[12.5px] text-ink-2">
        {{ items.length }} of {{ workshopMax }} items
      </p>
    </Panel>

    <Modal v-if="removing" :title="`Remove ${removing.title}?`" body="Players stop downloading it after you apply. Maps and models from it show as errors if anything still uses them." @close="removing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="remove"><Ico name="trash" class="text-[14px]" />Remove</button>
      </template>
    </Modal>
  </div>
</template>
