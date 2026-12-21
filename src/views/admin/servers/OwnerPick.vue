<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { message } from '../../../lib/api/client'
import { serversApi, type Person } from '../../../lib/api/admin-servers'
import { user as me } from '../../../lib/api/session'

const props = defineProps<{ except?: string }>()
const model = defineModel<Person | null>({ required: true })
const list = ref<Person[]>([])
const query = ref('')
const open = ref(false)
const active = ref(0)
const searching = ref(false)
const error = ref('')
const box = ref<HTMLElement>()
const input = ref<HTMLInputElement>()
let timer: ReturnType<typeof setTimeout> | undefined
let turn = 0

async function search(q: string) {
  const mine = ++turn
  searching.value = true
  error.value = ''
  try {
    const found = (await serversApi.people(q.trim())).filter((u) => u.id !== props.except)
    if (mine !== turn) return
    const own = me.value?.id === props.except ? null : me.value
    list.value = !q.trim() && own ? [{ id: own.id, username: own.username, name: own.name }, ...found.filter((u) => u.id !== own.id)] : found
    active.value = 0
  } catch (e) {
    if (mine !== turn) return
    list.value = []
    error.value = message(e)
  } finally {
    if (mine === turn) searching.value = false
  }
}
watch(query, (q) => {
  clearTimeout(timer)
  if (open.value) timer = setTimeout(() => search(q), 180)
})
function show() {
  if (open.value) return
  open.value = true
  search(query.value)
}
function pick(u: Person) {
  open.value = false
  turn++
  searching.value = false
  model.value = u
  query.value = ''
}
function clear() {
  model.value = null
  setTimeout(() => input.value?.focus())
}
function key(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!open.value) return show()
    active.value = Math.max(0, Math.min(list.value.length - 1, active.value + (e.key === 'ArrowDown' ? 1 : -1)))
  } else if (e.key === 'Enter') {
    e.preventDefault()
    const u = list.value[active.value]
    if (open.value && u) pick(u)
  } else if (e.key === 'Escape') open.value = false
}
function outside(e: MouseEvent) {
  if (box.value && !box.value.contains(e.target as Node)) open.value = false
}
const isMe = (u: Person) => u.id === me.value?.id
const who = (u: Person) => (u.name && u.name !== u.username ? `${u.name} (${u.username})` : u.username)
const nothing = computed(() => (searching.value ? 'Searching' : error.value || 'Nobody matches'))

onMounted(() => document.addEventListener('mousedown', outside))
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', outside)
  clearTimeout(timer)
})
</script>

<template>
  <div ref="box" class="relative">
    <div v-if="model" class="field flex h-9 items-center gap-2 pr-1.5">
      <span class="min-w-0 flex-1 truncate">{{ who(model) }}<span v-if="isMe(model)" class="text-ink-2"> - you</span></span>
      <button type="button" class="icon-btn size-6 shrink-0" title="Pick someone else" @click="clear"><Ico name="close" class="text-[13px]" /></button>
    </div>
    <label v-else class="field flex h-9 items-center gap-2">
      <Ico name="search" class="shrink-0 text-[13px] text-ink-3" />
      <input ref="input" v-model="query" class="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3" placeholder="Search by name or full email" autocomplete="off" role="combobox" :aria-expanded="open" @focus="show" @input="show" @keydown="key" />
      <Spin v-if="searching && open" :size="12" />
    </label>
    <div v-if="open && !model" class="menu absolute inset-x-0 top-[calc(100%+6px)] z-20 overflow-hidden text-[13px]">
      <div role="listbox" class="scroll-thin max-h-[264px] overflow-y-auto p-1">
        <div v-if="!list.length" class="px-2.5 py-3 text-center text-ink-2">{{ nothing }}</div>
        <button v-for="(u, i) in list" :key="u.id" type="button" role="option" :aria-selected="i === active" class="flex min-h-9 w-full items-center rounded-[7px] px-2 py-1 text-left" :class="i === active && 'bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)]'" @mousemove="active = i" @click="pick(u)">
          <span class="min-w-0 flex-1 truncate">{{ who(u) }}<span v-if="isMe(u)" class="text-ink-2"> - you</span></span>
        </button>
      </div>
    </div>
  </div>
</template>
