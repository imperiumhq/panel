<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Bone from '../../components/skel/Bone.vue'
import Dialog from '../../shell/ui/Dialog.vue'
import Spin from '../../shell/ui/Spin.vue'
import { attempt } from '../../lib/api/attempt'
import { message } from '../../lib/api/client'
import { readFolders, saveFolders, unsorted, type Folder } from '../../lib/api/sync'
import { servers } from '../../lib/app/data'
import { folderAfter, folderBody, folderProblems, MOST_FOLDERS, shifted, type FolderDraft } from '../../lib/app/folders'
import { folder as shown } from '../../lib/app/ui'
import { toast } from '../../lib/toast'

const emit = defineEmits<{ close: [] }>()
const saved = ref<Folder[] | null>(null)
const list = ref<FolderDraft[]>([])
const problem = ref('')
const busy = ref(false)
const rows = ref<HTMLElement>()
let key = 0

async function load() {
  problem.value = ''
  try {
    saved.value = await readFolders()
    list.value = saved.value.map((f) => ({ key: ++key, id: f.id, name: f.name }))
  } catch (e) {
    problem.value = message(e)
  }
}
void load()

const problems = computed(() => folderProblems(list.value, unsorted))
const dirty = computed(() => JSON.stringify(folderBody(list.value)) !== JSON.stringify((saved.value ?? []).map((f) => ({ id: f.id, name: f.name }))))
const inside = (f: FolderDraft) => {
  const name = saved.value?.find((x) => x.id === f.id)?.name
  const n = name ? servers.filter((s) => s.folder === name).length : 0
  return n === 0 ? 'Empty' : n === 1 ? '1 server' : `${n} servers`
}

function add() {
  list.value.push({ key: ++key, id: null, name: '' })
  nextTick(() => rows.value?.querySelector<HTMLInputElement>('li:last-child input')?.focus())
}
const drop = (f: FolderDraft) => (list.value = list.value.filter((x) => x.key !== f.key))

async function save() {
  if (busy.value || !dirty.value || Object.keys(problems.value).length) return
  busy.value = true
  const was = saved.value ?? []
  const now = await attempt('Could not save the folders', () => saveFolders(folderBody(list.value)))
  busy.value = false
  if (!now) return
  shown.value = folderAfter(shown.value, was, now)
  toast({ title: 'Folders saved' })
  emit('close')
}
</script>

<template>
  <Dialog title="Your folders" body="Only you see them. When you remove one, its servers stay and go back to the rest." :width="480" @close="emit('close')">
    <p v-if="problem" class="text-[13px] leading-[19px] text-ink-2">{{ problem }} <button class="font-medium text-ink hover:text-accent" @click="load">Try again</button></p>
    <div v-else-if="!saved" class="grid gap-2"><Bone v-for="i in 3" :key="i" class="h-9 w-full" /></div>
    <form v-else class="grid gap-3" @submit.prevent="save">
      <p v-if="!list.length" class="text-[13px] text-ink-2">You have no folders yet.</p>
      <ul v-else ref="rows" class="scroll-thin -mx-1 grid max-h-[46vh] gap-2 overflow-y-auto px-1 py-0.5">
        <li v-for="(f, i) in list" :key="f.key">
          <div class="flex items-center gap-1">
            <input v-model="f.name" class="field h-9 min-w-0 flex-1" maxlength="48" :aria-label="f.name ? `Name of ${f.name}` : 'Name of the new folder'" :aria-invalid="!!problems[f.key]" autocomplete="off" />
            <span class="num w-[72px] shrink-0 pl-2 text-[12.5px] text-ink-2 max-sm:hidden">{{ inside(f) }}</span>
            <button type="button" class="icon-btn size-7 shrink-0 disabled:opacity-40" title="Move up" :aria-label="`Move ${f.name || 'it'} up`" :disabled="i === 0" @click="list = shifted(list, i, -1)"><Ico name="down" class="rotate-180 text-[14px]" /></button>
            <button type="button" class="icon-btn size-7 shrink-0 disabled:opacity-40" title="Move down" :aria-label="`Move ${f.name || 'it'} down`" :disabled="i === list.length - 1" @click="list = shifted(list, i, 1)"><Ico name="down" class="text-[14px]" /></button>
            <button type="button" class="icon-btn size-7 shrink-0" title="Remove" :aria-label="`Remove ${f.name || 'it'}`" @click="drop(f)"><Ico name="trash" class="text-[13px]" /></button>
          </div>
          <p v-if="problems[f.key]" class="mt-1 text-[12px] text-bad">{{ problems[f.key] }}</p>
        </li>
      </ul>
      <button v-if="list.length < MOST_FOLDERS" type="button" class="btn btn-quiet h-8 justify-self-start" @click="add"><Ico name="plus" class="text-[14px]" />New folder</button>
      <button class="hidden" />
    </form>
    <template #foot>
      <button class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <button class="btn btn-primary ml-auto h-8" :disabled="busy || !dirty || !!Object.keys(problems).length" @click="save"><Spin v-if="busy" />Save</button>
    </template>
  </Dialog>
</template>
