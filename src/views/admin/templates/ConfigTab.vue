<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import CodeEditor from '../../../components/code/CodeEditor.vue'
import Ico from '../../../components/Ico.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Select from '../../../components/ui/Select.vue'
import { brokenJson, parsersIn, parsersOut, type Parser } from '../../../lib/admin/template-config'
import { parseObject, type Problems, type TemplateForm } from '../../../lib/admin/template-form'
import { toast } from '../../../lib/toast'
import { parserOptions } from './words'

defineProps<{ problems: Problems }>()
const f = defineModel<TemplateForm>({ required: true })
const bad = defineModel<boolean>('bad', { default: false })

const view = ref<'rows' | 'json'>('rows')
const text = ref('')
const write = (v: unknown) => JSON.stringify(v, null, 2)
watch(view, (v) => {
  if (v === 'json') text.value = write(parsersOut(f.value.files))
  else bad.value = false
})
watch(text, (t) => {
  if (view.value !== 'json') return
  const v = parseObject(t)
  bad.value = v === null
  if (v && write(v) !== write(parsersOut(f.value.files))) f.value.files = parsersIn(v)
})
watch(
  () => f.value.files,
  (files) => {
    if (view.value === 'json' && !bad.value && write(parseObject(text.value)) !== write(parsersOut(files))) text.value = write(parsersOut(files))
  },
)

onBeforeUnmount(() => (bad.value = false))

const options = (p: Parser) => (parserOptions.some((o) => o.value === p.parser) ? parserOptions : [...parserOptions, { value: p.parser, label: p.parser }])
const keyHint = (p: Parser) => (p.parser === 'file' ? 'Line starts with' : p.parser === 'properties' ? 'server-port' : 'settings.port')
const places = ['{{server.build.default.port}}', '{{server.build.default.ip}}', '{{server.build.memory}}', '{{server.build.env.NAME}}']

function remove(i: number) {
  const [p] = f.value.files.splice(i, 1)
  if (p) toast({ title: `Removed ${p.file || 'the file'}`, body: 'Not saved yet.', tone: 'info', action: { label: 'Undo', run: () => f.value.files.splice(i, 0, p) } })
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
    <div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <p class="max-w-[600px] text-pretty text-[13px] leading-[20px]">Before each start the node opens these files and sets values in them, so the port and address always match what the server was given. Everything else in them stays as people left it.</p>
      <Seg v-model="view" :options="[{ id: 'rows', label: 'Fields' }, { id: 'json', label: 'JSON' }]" />
    </div>

    <Panel v-if="view === 'json'" flush>
      <div class="h-[460px] overflow-hidden"><CodeEditor v-model="text" lang="json" class="h-full" /></div>
      <template v-if="bad" #foot><span class="flex items-center gap-1.5 pl-2 text-[12.5px]"><Ico name="warning" class="text-[14px] text-bad" />This is not a complete JSON object yet.</span></template>
    </Panel>

    <template v-else>
      <Panel v-for="(p, i) in f.files" :key="i" flush>
        <template #head>
          <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <input v-model="p.file" class="field h-8 w-full font-mono text-[12.5px] sm:w-72" placeholder="config.yml" spellcheck="false" aria-label="File" />
            <Select v-model="p.parser" class="h-8 w-[140px]" :options="options(p)" :menu-width="270" aria-label="Format" />
          </div>
        </template>
        <template #actions><button type="button" class="icon-btn size-7 hover:text-bad" title="Remove file" @click="remove(i)"><Ico name="trash" class="text-[14px]" /></button></template>
        <div v-if="p.find.length" class="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_28px] gap-3 border-b border-line px-4 py-2 text-[12px] text-ink-2 sm:grid"><span>Find</span><span>Set to</span><span /></div>
        <div v-for="(r, j) in p.find" :key="j" class="grid grid-cols-[minmax(0,1fr)_28px] items-center gap-x-3 gap-y-2 border-b border-line px-4 py-2 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_28px]">
          <input v-model="r[0]" class="field h-8 font-mono text-[12px]" :placeholder="keyHint(p)" spellcheck="false" aria-label="Find" />
          <div class="max-sm:col-span-2 max-sm:row-start-2">
            <input v-model="r[1]" class="field h-8 w-full font-mono text-[12px]" :list="`places-${i}`" placeholder="{{server.build.default.port}}" spellcheck="false" aria-label="Set to" />
            <p v-if="brokenJson(r)" class="mt-1 text-[12px] text-bad">This value is JSON and is not complete.</p>
          </div>
          <button type="button" class="icon-btn size-7 hover:text-bad" title="Remove" @click="p.find.splice(j, 1)"><Ico name="close" class="text-[13px]" /></button>
        </div>
        <datalist :id="`places-${i}`"><option v-for="x in places" :key="x" :value="x" /></datalist>
        <template #foot><button type="button" class="btn h-7 px-2 text-[12.5px]" @click="p.find.push(['', ''])"><Ico name="plus" class="text-[13px]" />Add value</button></template>
      </Panel>
      <p v-if="!f.files.length" class="text-[13px]">No files yet. The server starts with whatever its own files say.</p>
      <p v-if="problems.files" class="flex items-center gap-1.5 text-[12.5px]"><Ico name="warning" class="text-[14px] text-bad" />Every file needs its own name, and JSON values have to be complete.</p>
      <button type="button" class="btn btn-quiet w-max" @click="f.files.push({ file: '', parser: 'yaml', find: [['', '']] })"><Ico name="plus" class="text-[14px]" />Add a file</button>
    </template>

    <Panel flush>
      <template #head><h2 class="h2">Log settings</h2><span class="text-[12.5px] text-ink-2">Imperium does not need these. They are kept so an export is complete</span></template>
      <div class="px-4 py-3.5">
        <textarea v-model="f.logs" rows="3" class="field w-full resize-y py-2 font-mono text-[12.5px] leading-[19px]" placeholder="{}" spellcheck="false" aria-label="Log settings" />
        <p v-if="problems.general.logs" class="mt-1.5 text-[12.5px] text-bad">{{ problems.general.logs }}</p>
      </div>
    </Panel>
  </div>
</template>
