<script lang="ts">
const typed = new Map<string, string[]>()
</script>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import Ico from './Ico.vue'
import { condition } from '../lib/api/health'
import { message } from '../lib/api/client'
import { serverApi } from '../lib/api/server'
import { can } from '../lib/api/settings'
import { current, currentId } from '../lib/app/data'
import { commandHints, fmtClock, logs, send, type LogLine } from '../lib/runtime'
import { saveText } from '../lib/save'
import { toast } from '../lib/toast'
import { tweaks } from '../lib/tweaks'

defineProps<{ solo?: boolean }>()

const server = currentId.value
const ready = computed(() => {
  const c = condition()
  return c.reach === 'ok' && c.power !== 'offline' && can('console.send')
})
const hint = computed(() => {
  const c = condition()
  if (!can('console.send')) return 'You can read the console, but not send commands'
  if (c.reach !== 'ok') return 'Waiting for the node'
  return c.power === 'offline' ? 'Start the server to send commands' : 'Send a command'
})

const saving = ref(false)
async function download() {
  if (saving.value) return
  saving.value = true
  let lines = logs.value.map((l) => `[${fmtClock(l.t)}] ${l.level === 'CMD' ? '> ' : ''}${l.text}`)
  try {
    const got = (await serverApi.logs(server, 500)).lines
    if (got.length) lines = got.map((l) => l.replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, '').replace(/\r?\n$/, ''))
  } catch (e) {
    if (!lines.length) toast({ title: 'Could not download the log', body: message(e), tone: 'bad' }, 5200)
  } finally {
    saving.value = false
  }
  if (!lines.length) return
  const day = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')
  saveText(`${current().name.replace(/[^\w.-]+/g, '-')}-console-${day}.log`, `${lines.join('\n')}\n`)
}

function popOut() {
  const w = window.open(`${location.pathname}#/console`, `imperium-console:${server}`, 'popup,width=940,height=620')
  if (w) w.focus()
  else toast({ title: 'Your browser blocked the window', body: 'Allow pop-ups for this panel, then try again.', tone: 'bad' }, 5200)
}

const filter = ref<'all' | 'chat' | 'issues'>('all')
const query = ref('')
const searching = ref(false)
const input = ref('')
const field = ref<HTMLInputElement>()
const box = ref<HTMLDivElement>()
const pinned = ref(true)
const unseen = ref(0)
const history = typed.get(server) ?? []
typed.set(server, history)
let hIndex = -1
const pick = ref(0)

const shown = computed(() =>
  logs.value.filter((l) => {
    if (filter.value === 'chat' && !/^<|joined the game|left the game/.test(l.text) && l.level !== 'CMD') return false
    if (filter.value === 'issues' && l.level !== 'WARN' && l.level !== 'ERROR') return false
    if (query.value && !l.text.toLowerCase().includes(query.value.toLowerCase())) return false
    return true
  }),
)

const issues = computed(() => logs.value.filter((l) => l.level === 'WARN' || l.level === 'ERROR').length)

const suggestions = computed(() => {
  const q = input.value.replace(/^\//, '').trim().toLowerCase()
  if (!q) return []
  return commandHints.filter((c) => c.cmd.startsWith(q) && c.cmd !== q).slice(0, 5)
})

watch(suggestions, () => (pick.value = 0))

function parts(l: LogLine) {
  const chat = /^<([^>]+)> (.*)$/.exec(l.text)
  if (chat) return { kind: 'chat' as const, who: chat[1], rest: chat[2] }
  const join = /^(\S+) (joined|left) the game$/.exec(l.text)
  if (join) return { kind: 'join' as const, who: join[1], rest: `${join[2]} the game` }
  const tag = /^\[([^\]]+)\] (.*)$/.exec(l.text)
  if (tag) return { kind: 'tag' as const, who: tag[1], rest: tag[2] }
  return { kind: 'plain' as const, who: '', rest: l.text }
}

function onScroll() {
  const el = box.value!
  pinned.value = el.scrollHeight - el.scrollTop - el.clientHeight < 24
  if (pinned.value) unseen.value = 0
}

async function toBottom(smooth = false) {
  await nextTick()
  const el = box.value
  if (!el) return
  el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
  unseen.value = 0
  pinned.value = true
}

watch(
  () => logs.value.length,
  (n, o) => {
    if (pinned.value) toBottom()
    else unseen.value += Math.max(0, n - (o ?? n))
  },
)
watch([filter, query], () => toBottom())
onMounted(() => toBottom())

function submit() {
  if (suggestions.value.length && !input.value.includes(' ')) {
    complete()
    return
  }
  if (!input.value.trim() || !ready.value) return
  if (history[0] !== input.value) history.unshift(input.value)
  history.length = Math.min(history.length, 100)
  hIndex = -1
  send(input.value)
  input.value = ''
  toBottom()
}

function complete() {
  const s = suggestions.value[pick.value]
  if (s) input.value = s.cmd + ' '
}

function onKey(e: KeyboardEvent) {
  if (suggestions.value.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
    e.preventDefault()
    const n = suggestions.value.length
    pick.value = (pick.value + (e.key === 'ArrowDown' ? 1 : n - 1)) % n
    return
  }
  if (e.key === 'Tab' && suggestions.value.length) {
    e.preventDefault()
    complete()
    return
  }
  if (e.key === 'ArrowUp' && history.length) {
    e.preventDefault()
    hIndex = Math.min(history.length - 1, hIndex + 1)
    input.value = history[hIndex]
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    hIndex = Math.max(-1, hIndex - 1)
    input.value = hIndex < 0 ? '' : history[hIndex]
  }
}

const segs = computed(() => [
  { id: 'all', label: 'All' },
  { id: 'chat', label: 'Chat' },
  { id: 'issues', label: `Warnings ${issues.value}` },
])
</script>

<template>
  <section class="sheet flex h-full min-h-0 flex-col p-1.5">
    <header class="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 py-1 pl-3 pr-1.5">
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Console</h2>
      <div class="flex rounded-[var(--r-ctl)] bg-surface p-0.5 shadow-[inset_0_0_0_1px_var(--color-line)]">
        <button
          v-for="s in segs"
          :key="s.id"
          class="num h-6 rounded-[calc(var(--r-ctl)-2px)] px-2.5 text-[12px] font-medium transition-colors"
          :class="filter === s.id ? 'bg-ground text-ink shadow-[0_0_0_1px_var(--color-edge),0_1px_2px_rgb(23_23_23/0.06)]' : 'text-ink-3 hover:text-ink'"
          @click="filter = s.id as typeof filter"
        >
          {{ s.label }}
        </button>
      </div>
      <div class="ml-auto flex items-center gap-0.5">
        <Transition name="grow">
          <input
            v-if="searching"
            v-model="query"
            autofocus
            placeholder="Find in output"
            class="mr-1 h-7 w-44 rounded-[var(--r-sm)] bg-surface px-2.5 text-[12.5px] outline-none shadow-[inset_0_0_0_1px_var(--color-line)] focus:shadow-[inset_0_0_0_1px_var(--color-accent),0_0_0_3px_var(--color-accent-tint)]"
            @keydown.esc="searching = false; query = ''"
          />
        </Transition>
        <button class="icon-btn" title="Search output" aria-label="Search output" @click="searching = !searching; if (!searching) query = ''">
          <Ico name="search" class="text-[16px]" />
        </button>
        <button class="icon-btn" title="Download the log" aria-label="Download the log" :disabled="saving" @click="download">
          <Ico name="download" class="text-[16px]" />
        </button>
        <button v-if="!solo" class="icon-btn !hidden sm:!grid" title="Open in its own window" aria-label="Open in its own window" @click="popOut">
          <Ico name="popout" class="text-[16px]" />
        </button>
      </div>
    </header>

    <div class="inset console-well relative flex min-h-0 flex-1 flex-col">
      <div ref="box" class="scroll-thin min-h-0 flex-1 overflow-y-auto py-2 font-mono leading-[1.66]" :style="{ fontSize: 'var(--console-size)' }" @scroll="onScroll">
        <div
          v-for="l in shown"
          :key="l.id"
          v-memo="[l.id, tweaks.timestamps]"
          class="line grid gap-2 px-3.5 hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)]"
          :class="tweaks.timestamps ? 'grid-cols-[calc(5.6em)_1fr]' : 'grid-cols-1'"
        >
          <span v-if="tweaks.timestamps" class="num text-ink-3 select-none">{{ fmtClock(l.t) }}</span>
          <span class="min-w-0 break-words text-ink-2">
            <template v-if="l.level === 'CMD'">
              <span class="text-accent">›</span> <span class="font-medium text-ink">{{ l.text }}</span>
            </template>
            <template v-else>
              <span v-if="l.level === 'WARN'" class="mr-1.5 font-medium text-warn">warn</span>
              <span v-if="l.level === 'ERROR'" class="mr-1.5 font-medium text-bad">error</span>
              <template v-if="parts(l).kind === 'chat'">
                <span class="font-medium text-ink">{{ parts(l).who }}</span>
                <span class="text-ink-3">: </span>
                <span class="text-ink">{{ parts(l).rest }}</span>
              </template>
              <template v-else-if="parts(l).kind === 'join'">
                <span class="font-medium text-ink">{{ parts(l).who }}</span> {{ parts(l).rest }}
              </template>
              <template v-else-if="parts(l).kind === 'tag'">
                <span class="text-accent-deep">{{ parts(l).who }}</span> {{ parts(l).rest }}
              </template>
              <template v-else>{{ parts(l).rest }}</template>
            </template>
          </span>
        </div>
        <div v-if="!shown.length" class="px-3.5 py-6 text-center font-sans text-[12.5px] text-ink-2">{{ logs.length ? 'Nothing in the output matches.' : 'No output yet.' }}</div>
      </div>

      <Transition name="rise">
        <button
          v-if="!pinned"
          class="btn btn-dark absolute bottom-[62px] left-1/2 h-7 -translate-x-1/2 px-3 text-[12px]"
          @click="toBottom(true)"
        >
          <Ico name="arrowdown" class="text-[14px]" />
          {{ unseen ? `${unseen} new lines` : 'Jump to latest' }}
        </button>
      </Transition>

      <div class="relative m-1.5 mt-0">
        <Transition name="rise">
          <ul
            v-if="suggestions.length"
            class="absolute bottom-full left-0 z-20 mb-1.5 w-[300px] overflow-hidden rounded-[var(--r-inner)] bg-ground p-1 shadow-[0_0_0_1px_var(--color-line),0_16px_32px_-16px_rgb(23_23_23/0.3)]"
          >
            <li
              v-for="(s, i) in suggestions"
              :key="s.cmd"
              class="flex cursor-pointer items-center justify-between rounded-[var(--r-sm)] px-2.5 py-1.5 text-[12.5px]"
              :class="i === pick ? 'bg-surface' : ''"
              @mouseenter="pick = i"
              @mousedown.prevent="pick = i; complete(); field?.focus()"
            >
              <span class="font-mono text-ink">{{ s.cmd }}</span>
              <span class="text-ink-3">{{ s.hint }}</span>
            </li>
          </ul>
        </Transition>
        <form
          class="flex h-11 items-center gap-2.5 rounded-[var(--r-ctl)] bg-ground px-3 shadow-[0_0_0_1px_var(--color-line),0_1px_2px_rgb(23_23_23/0.04)] transition-shadow focus-within:shadow-[0_0_0_1px_var(--color-accent),0_0_0_4px_var(--color-accent-tint)]"
          @submit.prevent="submit"
        >
          <Ico name="right" class="text-[16px] text-accent" />
          <input
            ref="field"
            v-model="input"
            :disabled="!ready"
            :placeholder="hint"
            aria-label="Command"
            class="min-w-0 flex-1 bg-transparent font-mono text-[12.5px] text-ink outline-none placeholder:font-sans placeholder:text-ink-3"
            spellcheck="false"
            autocomplete="off"
            @keydown="onKey"
          />
          <span class="hidden items-center gap-1 text-[11px] text-ink-3 sm:flex">
            <span class="kbd">Tab</span> complete <span class="kbd ml-1.5">↑</span> history
          </span>
        </form>
      </div>
    </div>
  </section>
</template>

<style scoped>
.rise-enter-active,
.rise-leave-active {
  transition:
    opacity 0.18s,
    transform 0.22s var(--ease-out-soft);
}
.rise-enter-from,
.rise-leave-to {
  opacity: 0;
  transform: translateY(4px);
}
.grow-enter-active,
.grow-leave-active {
  transition:
    opacity 0.15s,
    width 0.22s var(--ease-out-soft);
}
.grow-enter-from,
.grow-leave-to {
  opacity: 0;
  width: 0;
}
</style>
