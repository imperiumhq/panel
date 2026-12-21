<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../Ico.vue'
import Bone from '../skel/Bone.vue'
import Line from '../skel/Line.vue'
import Loaded from '../skel/Loaded.vue'
import Empty from '../ui/Empty.vue'
import Modal from '../ui/Modal.vue'
import { message, titleFor } from '../../lib/api/client'
import { loadFolder } from '../../lib/api/files'
import { toolsApi, type Trashed } from '../../lib/api/filetools'
import { can } from '../../lib/api/settings'
import { ago, size } from '../../lib/data'
import { useGrow } from '../../lib/grow'
import { nameOf, parentOf, partsOf } from '../../lib/paths'
import { toast } from '../../lib/toast'

const props = defineProps<{ server: string }>()
const emit = defineEmits<{ close: [] }>()

const items = ref<Trashed[]>([])
const loaded = ref(false)
const error = ref('')
const query = ref('')
const busy = ref('')
const emptying = ref(false)
const erasing = ref<Trashed | null>(null)

const fail = (e: unknown, what: string) => toast({ title: titleFor(e, what), body: message(e), tone: 'bad' }, 5200)

async function load() {
  error.value = ''
  try {
    items.value = await toolsApi.trash(props.server)
    loaded.value = true
  } catch (e) {
    error.value = message(e)
  }
}
onMounted(load)

const shown = computed(() => items.value.filter((t) => t.path.toLowerCase().includes(query.value.trim().toLowerCase())))
const more = ref<HTMLElement>()
const rows = useGrow(shown, more)
const total = computed(() => items.value.reduce((a, t) => a + t.bytes, 0))
const since = (t: Trashed) => (t.deletedAt ? ago((Date.now() - new Date(t.deletedAt).getTime()) / 60_000) : '')

async function restore(t: Trashed) {
  if (busy.value) return
  busy.value = t.id
  try {
    await toolsApi.restore(props.server, t.id)
    items.value = items.value.filter((x) => x.id !== t.id)
    void loadFolder(props.server, partsOf(parentOf(t.path)))
    toast({ title: `Put ${nameOf(t.path)} back`, body: `In /${parentOf(t.path)}` })
  } catch (e) {
    fail(e, `Could not restore ${nameOf(t.path)}`)
    await load()
  } finally {
    busy.value = ''
  }
}

async function erase() {
  const t = erasing.value
  if (!t || busy.value) return
  busy.value = t.id
  try {
    await toolsApi.forget(props.server, t.id)
    items.value = items.value.filter((x) => x.id !== t.id)
    toast({ title: `Deleted ${nameOf(t.path)} for good`, tone: 'info' })
  } catch (e) {
    fail(e, `Could not delete ${nameOf(t.path)}`)
    await load()
  } finally {
    busy.value = ''
    erasing.value = null
  }
}

async function empty() {
  emptying.value = false
  busy.value = 'all'
  try {
    const { removed } = await toolsApi.empty(props.server)
    toast({ title: 'Trash emptied', body: `${removed} ${removed === 1 ? 'item' : 'items'} deleted for good.`, tone: 'info' })
  } catch (e) {
    fail(e, 'Could not empty the trash')
  } finally {
    busy.value = ''
    await load()
  }
}
</script>

<template>
  <section class="sheet p-1.5">
    <header class="flex min-h-11 flex-wrap items-center gap-2 py-1.5 pl-2 pr-1.5">
      <button class="flex items-center gap-1.5 rounded-[var(--r-sm)] px-1.5 py-1 text-[13px] hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)]" @click="emit('close')"><Ico name="arrowleft" class="text-[14px] text-ink-2" />Files</button>
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Trash</h2>
      <div class="ml-auto flex min-w-0 flex-1 items-center justify-end gap-1.5">
        <label class="field field-wrap w-full max-w-52">
          <Ico name="search" class="text-[14px]" />
          <input v-model="query" placeholder="Find in the trash" aria-label="Find in the trash" />
        </label>
        <button class="btn btn-quiet !text-bad" :disabled="!items.length || !!busy || !can('files.delete')" @click="emptying = true"><Ico name="trash" class="text-[15px]" />Empty</button>
      </div>
    </header>

    <div class="inset">
      <Loaded :until="loaded || !!error">
        <template #skeleton>
          <div class="divide-y divide-line">
            <div v-for="i in 6" :key="i" class="flex h-[52px] items-center gap-3 px-4"><Bone class="size-4 shrink-0" /><Line class="text-[13px]" :style="{ width: `${24 + ((i * 31) % 30)}%` }" /></div>
          </div>
        </template>
        <Empty v-if="error && !items.length" title="Can't load the trash" :body="error">
          <button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button>
        </Empty>
        <Empty v-else-if="!items.length" title="The trash is empty" body="Files you delete wait here for a few days, so you can put them back." />
        <p v-else-if="!shown.length" class="px-4 py-12 text-center text-[13px] text-ink-2">Nothing here matches “{{ query }}”.</p>
        <ul v-else class="divide-y divide-line">
          <li v-for="t in rows" :key="t.id" class="flex min-h-[52px] items-center gap-3 px-4 py-2 text-[13px]">
            <Ico :name="t.directory ? 'files' : 'file'" class="shrink-0 text-[16px]" :class="t.directory ? 'text-accent' : 'text-ink-2'" />
            <span class="min-w-0 flex-1">
              <span class="block truncate font-medium">{{ nameOf(t.path) }}</span>
              <span class="num block truncate text-[12px] text-ink-2">From /{{ parentOf(t.path) }}, {{ size(t.bytes) }}<template v-if="since(t)">, deleted {{ since(t) }}</template></span>
            </span>
            <button class="btn btn-quiet h-8" :disabled="!!busy || !can('files.write')" @click="restore(t)"><Ico name="undo" class="text-[14px]" />{{ busy === t.id && !erasing ? 'Restoring' : 'Restore' }}</button>
            <button v-if="can('files.delete')" class="icon-btn size-8" :title="`Delete ${nameOf(t.path)} for good`" :aria-label="`Delete ${nameOf(t.path)} for good`" :disabled="!!busy" @click="erasing = t"><Ico name="trash" class="text-[14px]" /></button>
          </li>
        </ul>
        <div ref="more" />
      </Loaded>
    </div>

    <footer v-if="loaded" class="num flex min-h-11 items-center px-3 text-[12px] text-ink-2">{{ items.length }} {{ items.length === 1 ? 'item' : 'items' }}, {{ size(total) }}. It counts towards the disk limit. The node removes old items by itself, and earlier when space runs out.</footer>

    <Modal v-if="emptying" title="Empty the trash?" :body="`${items.length} ${items.length === 1 ? 'item' : 'items'}, ${size(total)}. They are deleted for good and can't be put back.`" @close="emptying = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="emptying = false">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="empty"><Ico name="trash" class="text-[14px]" />Empty the trash</button>
      </template>
    </Modal>

    <Modal v-if="erasing" :title="`Delete ${nameOf(erasing.path)} for good?`" :body="`It takes ${size(erasing.bytes)} and can't be put back after this.`" @close="erasing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="erasing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" :disabled="!!busy" @click="erase"><Ico name="trash" class="text-[14px]" />{{ busy ? 'Deleting' : 'Delete for good' }}</button>
      </template>
    </Modal>
  </section>
</template>
