<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Rows from '../../../components/skel/Rows.vue'
import Empty from '../../../components/ui/Empty.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import type { ApiNodeDetail } from '../../../lib/api/admin'
import { canDo, nodesApi, type LogLevel, type LogLine } from '../../../lib/api/admin-nodes'
import { message } from '../../../lib/api/client'
import { saveText } from '../../../lib/save'

const props = defineProps<{ node: ApiNodeDetail }>()
const able = computed(() => canDo(props.node, 'logs'))
const level = ref<LogLevel>('info')
const q = ref('')
const lines = ref<LogLine[]>([])
const ready = ref(false)
const loading = ref(false)
const error = ref('')
let turn = 0

async function load() {
  if (!able.value) return
  const mine = ++turn
  loading.value = true
  error.value = ''
  try {
    const r = await nodesApi.logs(props.node.id, level.value, 1000)
    if (mine !== turn) return
    lines.value = r.lines
    ready.value = true
  } catch (e) {
    if (mine === turn) error.value = message(e)
  } finally {
    if (mine === turn) loading.value = false
  }
}
onMounted(load)
watch(level, load)

const shown = computed(() => {
  const t = q.value.trim().toLowerCase()
  const list = t ? lines.value.filter((l) => l.message.toLowerCase().includes(t)) : lines.value
  return list.slice(-1000)
})
const time = (t: string | null) => (t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '')
const tone = (l: string) => (/^err/i.test(l) ? 'text-bad' : /^warn/i.test(l) ? 'text-warn' : 'text-ink-2')
const save = () => saveText(`${props.node.name.replace(/[^\w.-]+/g, '-')}.log`, shown.value.map((l) => `${l.at ?? ''} ${l.level.toUpperCase()} ${l.message}`).join('\n'), 'text/plain')
</script>

<template>
  <Panel v-if="!able" flush>
    <Empty title="Not from here yet" :body="node.features?.length ? 'The daemon on this node is too old to send its log. Update it, or run journalctl -u imperiumd on the machine.' : 'The node has not connected yet.'" />
  </Panel>
  <Panel v-else flush>
    <template #head>
      <Seg v-model="level" :options="[{ id: 'error', label: 'Errors' }, { id: 'warn', label: 'Warnings' }, { id: 'info', label: 'Info' }, { id: 'debug', label: 'Everything' }]" />
      <label class="field field-wrap w-full sm:w-52"><Ico name="search" class="text-[14px] text-ink-3" /><input v-model="q" placeholder="Search the log" /></label>
    </template>
    <template #actions>
      <button class="btn btn-quiet" :disabled="!shown.length" @click="save"><Ico name="download" class="text-[14px]" />Download</button>
      <button class="btn btn-quiet" :disabled="loading" @click="load"><Ico name="restart" class="text-[14px]" />{{ loading ? 'Loading' : 'Refresh' }}</button>
    </template>
    <Loaded :until="ready || !!error">
      <template #skeleton><Rows :n="8" /></template>
      <Empty v-if="error" title="Can't load the log" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
      <Empty v-else-if="!shown.length" title="Nothing here" :body="q ? 'No line matches.' : 'The daemon wrote nothing at this level.'" />
      <ol v-else class="scroll-thin flex max-h-[62vh] flex-col-reverse overflow-auto px-4 py-3 font-mono text-[12px] leading-[19px]">
        <li v-for="(l, i) in [...shown].reverse()" :key="i" class="flex gap-3 max-sm:flex-wrap max-sm:gap-x-3 max-sm:gap-y-0"><span class="num shrink-0 text-ink-2">{{ time(l.at) }}</span><span class="w-10 shrink-0" :class="tone(l.level)">{{ l.level.toLowerCase() }}</span><span class="min-w-0 flex-1 whitespace-pre-wrap break-words max-sm:basis-full">{{ l.message }}</span></li>
      </ol>
    </Loaded>
    <template #foot><span class="pl-2 text-[12px] leading-[17px] text-ink-2">The newest 1000 lines of the daemon, without tokens and passwords. The console of a server is on the server.</span></template>
  </Panel>
</template>
