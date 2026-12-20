<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import CodeEditor from '../../../components/code/CodeEditor.vue'
import Bone from '../../../components/skel/Bone.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Field from '../../../shell/ui/Field.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import SkelHead from '../../../shell/admin/ui/SkelHead.vue'
import Tabs from '../../../shell/admin/ui/Tabs.vue'
import { gameOf, gameLabel } from '../../../lib/app/games'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { serversUsing, templateOf, type Parser, type Template, type TemplateVar } from '../../../lib/admin/data'
import { sub, tab } from '../../../lib/admin/nav'
import { download } from '../../../lib/admin/ui'
import { check, describeRules, toEgg } from './egg'
import { live } from '../../../lib/api/client'
import { errorFor, saveTemplate } from '../../../lib/api/admin'

type T = 'general' | 'startup' | 'install' | 'config'
const id = sub.value
const t = computed(() => templateOf(id))
const current = computed<T>({
  get: () => (['startup', 'install', 'config'].includes(tab.value) ? (tab.value as T) : 'general'),
  set: (v) => go(v === 'general' ? `admin/templates/${id}` : `admin/templates/${id}/${v}`),
})

const clone = (x: Template) => JSON.parse(JSON.stringify(x)) as Template
const d = ref<Template>(t.value ? clone(t.value) : ({} as Template))
watch(t, (x) => x && (d.value = clone(x)))
const dirty = computed(() => !!t.value && JSON.stringify(d.value) !== JSON.stringify(t.value))

const varErrors = computed(() =>
  (d.value.vars ?? []).map((v) => {
    if (!/^[A-Z][A-Z0-9_]*$/.test(v.env)) return 'Use capitals, numbers and _'
    if ((d.value.vars ?? []).filter((x) => x.env === v.env).length > 1) return 'Already used'
    return ''
  }),
)
const defaultErrors = computed(() => (d.value.vars ?? []).map((v) => check(v.rules, v.value)))
const unknown = computed(() => [...(d.value.startup ?? '').matchAll(/\{\{([A-Z_]+)\}\}/g)].map((m) => m[1]).filter((e) => !['SERVER_MEMORY', 'SERVER_PORT', 'SERVER_IP'].includes(e) && !d.value.vars.some((v) => v.env === e)))
const bad = computed(() => varErrors.value.some(Boolean) || defaultErrors.value.some(Boolean) || !d.value.name?.trim() || !d.value.images?.length)

const tabs = computed(() => [
  { id: 'general' as T, label: 'General' },
  { id: 'startup' as T, label: 'Startup and variables', count: d.value.vars?.length, dot: varErrors.value.some(Boolean) || defaultErrors.value.some(Boolean) || unknown.value.length ? 'bg-bad' : undefined },
  { id: 'install' as T, label: 'Install script' },
  { id: 'config' as T, label: 'Config files', count: d.value.parsers?.length },
])

const saving = ref(false)
async function save() {
  if (live) {
    if (!t.value || bad.value || saving.value) return
    saving.value = true
    const r = await saveTemplate(d.value, false)
    saving.value = false
    if (!r) return
    d.value = clone(r)
    const n = serversUsing(r).length
    return toast({ title: `Saved ${r.name}`, body: n ? `${n} servers pick up the changes on their next restart.` : undefined })
  }
  const live2 = t.value
  if (!live2 || bad.value) return
  const before = clone(live2)
  Object.assign(live2, clone(d.value), { updated: 0 })
  const n = serversUsing(live2).length
  toast({ title: `Saved ${live2.name}`, body: n ? `${n} servers pick up the changes on their next restart.` : undefined, action: { label: 'Undo', run: () => Object.assign(live2, before) } })
}
function discard() {
  if (t.value) d.value = clone(t.value)
}

const parts = computed(() => (d.value.startup ?? '').split(/(\{\{[A-Z_]+\}\})/g))
const open = ref<number | null>(null)
const tryVal = ref<Record<number, string>>({})

function addVar() {
  d.value.vars.push({ name: 'New variable', env: `NEW_VAR_${d.value.vars.length + 1}`, desc: '', value: '', rules: 'nullable|string|max:64', visible: true, editable: true })
  open.value = d.value.vars.length - 1
}
function removeVar(i: number) {
  const v = d.value.vars.splice(i, 1)[0]
  open.value = null
  toast({ title: `Removed ${v.name}`, body: 'Not saved yet.', tone: 'info', action: { label: 'Undo', run: () => d.value.vars.splice(i, 0, v) } })
}
function moveImage(i: number, by: number) {
  const j = i + by
  if (j < 0 || j >= d.value.images.length) return
  const [im] = d.value.images.splice(i, 1)
  d.value.images.splice(j, 0, im)
}
function moveVar(i: number, by: number) {
  const j = i + by
  if (j < 0 || j >= d.value.vars.length) return
  const [v] = d.value.vars.splice(i, 1)
  d.value.vars.splice(j, 0, v)
  open.value = j
}
function insertVar(v: TemplateVar) {
  d.value.startup = `${d.value.startup} {{${v.env}}}`
}

const ruleChips = ['required', 'nullable', 'string', 'integer', 'boolean', 'max:32', 'between:1,100', 'in:a,b', 'url', 'alpha_dash']
function addRule(v: TemplateVar, r: string) {
  const key = r.split(':')[0]
  const list = v.rules.split('|').filter((x) => x && x.split(':')[0] !== key)
  if (key === 'required') list.splice(0, list.length, ...list.filter((x) => x !== 'nullable'))
  if (key === 'nullable') list.splice(0, list.length, ...list.filter((x) => x !== 'required'))
  v.rules = [...list, r].join('|')
}

const parserOpts = [
  { value: 'properties', label: 'Properties', hint: 'key=value files like server.properties' },
  { value: 'yaml', label: 'YAML', hint: 'config.yml, paper-global.yml' },
  { value: 'json', label: 'JSON' },
  { value: 'ini', label: 'INI' },
  { value: 'file', label: 'Plain text', hint: 'Find and replace whole lines' },
]
function addParser() {
  d.value.parsers.push({ file: 'config.yml', parser: 'yaml', find: [['', '']] })
}
function removeParser(i: number) {
  const p = d.value.parsers.splice(i, 1)[0]
  toast({ title: `Removed ${p.file}`, body: 'Not saved yet.', tone: 'info', action: { label: 'Undo', run: () => d.value.parsers.splice(i, 0, p) } })
}
const keyHint = (p: Parser) => (p.parser === 'yaml' || p.parser === 'json' ? 'settings.port' : p.parser === 'file' ? 'Line starting with' : 'server-port')
const placeholders = ['{{server.build.default.port}}', '{{server.build.default.ip}}', '{{server.build.memory}}', '{{env.SERVER_JARFILE}}']

const lines = computed(() => (d.value.install ?? '').split('\n').length)
</script>

<template>
  <div>
    <div v-if="!t" class="sheet mt-9">
      <Empty title="That template is gone" body="It may have been deleted."><button class="btn btn-quiet" @click="go('admin/templates')">Back to templates</button></Empty>
    </div>
    <Loaded v-else :id="`admin-template-${id}`">
      <template #skeleton>
        <SkelHead back icon :actions="2" />
        <div class="mb-5 flex gap-6 border-b border-line pb-3"><Bone v-for="i in 4" :key="i" class="h-3 w-20" /></div>
        <div class="sheet p-5"><div class="grid gap-6"><div v-for="i in 5" :key="i" class="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"><Bone class="h-3 w-24" /><Bone class="h-9 w-full" /></div></div></div>
      </template>

      <PageHead :title="t.name" :back="{ n: 'Templates', to: 'admin/templates' }">
        <template #icon><ServerIcon :game="t.game" :loader="t.software" :size="30" /></template>
        <template #body>{{ gameLabel(gameOf(t.game)!) }} · by {{ t.author }} · used by {{ serversUsing(t).length }} servers</template>
        <button class="btn btn-quiet" @click="download(`egg-${t.id}.json`, toEgg(t))"><Ico name="download" class="text-[14px]" />Export</button>
        <button class="btn btn-quiet" @click="go('admin/servers')" :disabled="!serversUsing(t).length"><Ico name="server" class="text-[14px]" />Servers</button>
      </PageHead>

      <Tabs v-model="current" :options="tabs" />

      <div class="mt-5 pb-20">
        <Transition name="tab" mode="out-in">
          <div v-if="current === 'general'" key="general" class="grid grid-cols-[minmax(0,1fr)] gap-4">
            <Panel flush>
              <div class="divide-y divide-line">
                <Row label="Name"><input v-model="d.name" class="field h-9 w-full" /></Row>
                <Row label="Description" hint="Shown when someone picks a template."><textarea v-model="d.desc" rows="2" class="field w-full resize-none py-2 leading-[19px]" /></Row>
                <Row label="Author"><input v-model="d.author" class="field h-9 w-full" /></Row>
                <Row label="Stop command" hint="Sent to the console to stop the server cleanly."><input v-model="d.stop" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" /></Row>
                <Row label="Started when the log says" hint="The panel marks the server as running once this shows up."><input v-model="d.done" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" /></Row>
                <Row label="Features" hint="Extra help the panel gives, like accepting the EULA.">
                  <div class="flex flex-wrap gap-x-5 gap-y-2 text-[12.5px]">
                    <label v-for="f in ['eula', 'java_version', 'pid_limit', 'steam_disk_space']" :key="f" class="flex cursor-pointer items-center gap-2">
                      <Toggle :model-value="d.features.includes(f)" @update:model-value="(on: boolean) => (d.features = on ? [...d.features, f] : d.features.filter((x) => x !== f))" />
                      <span class="font-mono text-[12px] text-ink-2">{{ f }}</span>
                    </label>
                  </div>
                </Row>
              </div>
            </Panel>
            <Panel flush>
              <template #head><h2 class="h2">Docker images</h2><span class="text-[12.5px] text-ink-3">The first one is the default. People pick one when there is more than one</span></template>
              <template #actions><button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="d.images.push({ label: '', image: '' })"><Ico name="plus" class="text-[13px]" />Add image</button></template>
              <div v-for="(im, i) in d.images" :key="i" class="grid grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)_28px_28px] items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0">
                <input v-model="im.label" class="field h-8" placeholder="Java 21" />
                <input v-model="im.image" class="field h-8 font-mono text-[12px]" placeholder="ghcr.io/owner/image:tag" spellcheck="false" />
                <button class="icon-btn size-7 text-ink-3" title="Move up" :disabled="i === 0" @click="moveImage(i, -1)"><Ico name="down" class="rotate-180 text-[14px]" /></button>
                <button class="icon-btn size-7 text-ink-3 hover:text-bad" title="Remove" :disabled="d.images.length === 1" @click="d.images.splice(i, 1)"><Ico name="trash" class="text-[14px]" /></button>
              </div>
              <p v-if="errorFor('images')" class="px-4 py-2.5 text-[12px] text-bad">{{ errorFor('images') }}</p>
            </Panel>
          </div>

          <div v-else-if="current === 'startup'" key="startup" class="grid grid-cols-[minmax(0,1fr)] gap-4">
            <Panel flush>
              <template #head><h2 class="h2">Start command</h2></template>
              <div class="grid gap-3 px-4 py-4">
                <textarea v-model="d.startup" rows="2" class="field w-full resize-none py-2.5 font-mono text-[12.5px] leading-[20px]" spellcheck="false" />
                <div class="rounded-[var(--r-inner)] px-3.5 py-3 font-mono text-[12px] leading-[20px] text-ink-2 shadow-[inset_0_0_0_1px_var(--color-line)]">
                  <template v-for="(p, i) in parts" :key="i">
                    <span v-if="p.startsWith('{{')" class="rounded-[3px] px-0.5" :class="unknown.includes(p.slice(2, -2)) ? 'bg-[color-mix(in_srgb,var(--color-bad)_14%,transparent)] text-bad' : 'bg-accent-tint text-accent-deep'">{{ p }}</span>
                    <template v-else>{{ p }}</template>
                  </template>
                </div>
                <p v-if="unknown.length" class="flex items-center gap-1.5 text-[12px] text-bad"><Ico name="warning" class="text-[13px]" />{{ unknown.join(', ') }} {{ unknown.length === 1 ? 'isn’t a variable' : 'aren’t variables' }}. Add {{ unknown.length === 1 ? 'it' : 'them' }} below or fix the name.</p>
                <p v-else class="text-[12px] text-ink-3">SERVER_MEMORY, SERVER_PORT and SERVER_IP are filled in by the panel.</p>
              </div>
            </Panel>

            <Panel flush>
              <template #head><h2 class="h2">Variables</h2><span class="text-[12.5px] text-ink-3">Settings people see on their Startup page</span></template>
              <template #actions><button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="addVar"><Ico name="plus" class="text-[13px]" />Add variable</button></template>
              <div v-if="!d.vars.length" class="px-4 py-8 text-center text-[12.5px] text-ink-3">No variables. The start command runs as it is.</div>
              <div v-for="(v, i) in d.vars" :key="i" class="border-b border-line last:border-b-0">
                <button class="flex w-full items-center gap-4 px-4 py-3 text-left hov" @click="open = open === i ? null : i">
                  <span class="min-w-0 flex-1">
                    <span class="flex items-center gap-2 text-[13px] font-medium">{{ v.name }}<StateIcon v-if="varErrors[i] || defaultErrors[i]" tone="bg-bad" /></span>
                    <span class="mt-0.5 block truncate font-mono text-[11.5px] text-ink-3">{{ v.env }} = {{ v.value || '""' }}</span>
                  </span>
                  <span class="hidden items-center gap-3 text-[12px] text-ink-3 sm:flex">
                    <span v-if="!v.visible" class="flex items-center gap-1"><Ico name="eyeoff" class="text-[13px]" />Hidden</span>
                    <span v-else-if="!v.editable" class="flex items-center gap-1"><Ico name="lock" class="text-[12px]" />Read only</span>
                  </span>
                  <Ico name="down" class="text-[14px] text-ink-3 transition-transform duration-200" :class="open === i && 'rotate-180'" />
                </button>
                <div class="grid transition-[grid-template-rows] duration-300 ease-[var(--ease-out-soft)]" :class="open === i ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
                  <div class="min-h-0 overflow-hidden">
                    <div class="grid gap-4 border-t border-line bg-surface px-4 py-4">
                      <div class="grid gap-3 sm:grid-cols-2">
                        <Field label="Name"><input v-model="v.name" class="field h-9" /></Field>
                        <Field label="Environment variable" :error="varErrors[i]"><input v-model="v.env" class="field h-9 font-mono text-[12.5px] uppercase" spellcheck="false" /></Field>
                        <Field class="sm:col-span-2" label="Description"><input v-model="v.desc" class="field h-9" /></Field>
                        <Field label="Default value" :error="defaultErrors[i] ? `Breaks its own rules: ${defaultErrors[i]}` : ''"><input v-model="v.value" class="field h-9 font-mono text-[12.5px]" spellcheck="false" /></Field>
                        <Field label="Try a value" :error="tryVal[i] !== undefined && tryVal[i] !== '' ? check(v.rules, tryVal[i]) : ''" :ok="tryVal[i] && !check(v.rules, tryVal[i]) ? 'Allowed' : ''"><input v-model="tryVal[i]" class="field h-9 font-mono text-[12.5px]" placeholder="Check against the rules" spellcheck="false" /></Field>
                      </div>
                      <Field label="Rules" hint="Laravel style, split with |. Checked when someone saves.">
                        <input v-model="v.rules" class="field h-9 font-mono text-[12.5px]" spellcheck="false" />
                      </Field>
                      <div class="-mt-2 flex flex-wrap gap-x-3 gap-y-1">
                        <button v-for="r in ruleChips" :key="r" class="font-mono text-[11.5px] text-ink-3 hover:text-accent" @click="addRule(v, r)">+{{ r }}</button>
                      </div>
                      <ul class="grid gap-1 text-[12.5px] text-ink-2">
                        <li v-for="r in describeRules(v.rules)" :key="r" class="flex items-center gap-2"><Ico name="check" class="text-[12px] text-ink-3" />{{ r }}</li>
                      </ul>
                      <div class="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line pt-4 text-[12.5px]">
                        <label class="flex cursor-pointer items-center gap-2"><Toggle v-model="v.visible" />People can see it</label>
                        <label class="flex cursor-pointer items-center gap-2" :class="!v.visible && 'pointer-events-none opacity-45'"><Toggle v-model="v.editable" />People can change it</label>
                        <span class="ml-auto flex items-center gap-1">
                          <button class="icon-btn size-7 text-ink-3" title="Use in start command" @click="insertVar(v)"><Ico name="console" class="text-[14px]" /></button>
                          <button class="icon-btn size-7 text-ink-3" title="Move up" :disabled="i === 0" @click="moveVar(i, -1)"><Ico name="down" class="rotate-180 text-[14px]" /></button>
                          <button class="icon-btn size-7 text-ink-3" title="Move down" :disabled="i === d.vars.length - 1" @click="moveVar(i, 1)"><Ico name="down" class="text-[14px]" /></button>
                          <button class="icon-btn size-7 text-ink-3 hover:text-bad" title="Remove" @click="removeVar(i)"><Ico name="trash" class="text-[14px]" /></button>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Panel>
          </div>

          <div v-else-if="current === 'install'" key="install" class="grid grid-cols-[minmax(0,1fr)] gap-4">
            <Panel flush>
              <div class="grid gap-3 border-b border-line px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_200px]">
                <Field label="Install image" hint="Runs once, before the first start and on every reinstall."><input v-model="d.installImage" class="field h-9 font-mono text-[12.5px]" spellcheck="false" /></Field>
                <Field label="Shell"><Select :model-value="d.install.startsWith('#!/bin/ash') ? 'ash' : 'bash'" class="h-9" :options="[{ value: 'bash', label: 'bash' }, { value: 'ash', label: 'ash' }]" mono @update:model-value="(v) => (d.install = d.install.replace(/^#!\/bin\/(ba)?sh/, `#!/bin/${v}`))" /></Field>
              </div>
              <div class="h-[520px] overflow-hidden">
                <CodeEditor v-model="d.install" lang="shell" class="h-full" />
              </div>
              <template #foot><span class="num pl-2 text-[12px] text-ink-3">{{ lines }} lines · runs in /mnt/server, which becomes the server’s files</span></template>
            </Panel>
          </div>

          <div v-else key="config" class="grid grid-cols-[minmax(0,1fr)] gap-4">
            <p class="max-w-[640px] text-[13px] leading-[20px] text-ink-2">Before each start, the panel opens these files and sets values in them, so the port and IP always match what the server was given. People can still change everything else.</p>
            <Panel v-for="(p, i) in d.parsers" :key="i" flush>
              <template #head>
                <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <input v-model="p.file" class="field h-8 w-full font-mono text-[12.5px] sm:w-64" spellcheck="false" />
                  <Select v-model="p.parser" class="h-8 w-[140px]" :options="parserOpts" :menu-width="260" />
                </div>
              </template>
              <template #actions><button class="icon-btn size-7 text-ink-3 hover:text-bad" title="Remove file" @click="removeParser(i)"><Ico name="trash" class="text-[14px]" /></button></template>
              <div class="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_28px] gap-3 border-b border-line px-4 py-2 text-[12px] text-ink-3 sm:grid"><span>Find</span><span>Set to</span><span /></div>
              <div v-for="(f, j) in p.find" :key="j" class="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_28px] items-center gap-3 border-b border-line px-4 py-2 last:border-b-0">
                <input v-model="f[0]" class="field h-8 font-mono text-[12px]" :placeholder="keyHint(p)" spellcheck="false" />
                <input v-model="f[1]" class="field h-8 font-mono text-[12px]" :list="`ph-${i}`" placeholder="{{server.build.default.port}}" spellcheck="false" />
                <button class="icon-btn size-7 text-ink-3 hover:text-bad" title="Remove" @click="p.find.splice(j, 1)"><Ico name="close" class="text-[13px]" /></button>
              </div>
              <datalist :id="`ph-${i}`"><option v-for="ph in placeholders" :key="ph" :value="ph" /></datalist>
              <template #foot><button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="p.find.push(['', ''])"><Ico name="plus" class="text-[13px]" />Add value</button></template>
            </Panel>
            <div v-if="!d.parsers.length" class="sheet"><Empty title="No config files" body="The server starts with whatever its files say." /></div>
            <button class="btn btn-quiet w-max" @click="addParser"><Ico name="plus" class="text-[14px]" />Add a file</button>
          </div>
        </Transition>
      </div>

      <Transition name="bar">
        <div v-if="dirty" class="fixed inset-x-0 bottom-5 z-30 flex justify-center px-4 md:left-[var(--side-w)]">
          <div class="raised flex w-full max-w-[560px] items-center gap-3 rounded-[var(--r-card)] py-2 pl-4 pr-2">
            <span class="min-w-0 flex-1 truncate text-[13px]">{{ bad ? 'Fix the marked fields to save' : 'Unsaved changes' }}</span>
            <button class="btn btn-quiet h-8" @click="discard">Discard</button>
            <button class="btn btn-primary h-8" :disabled="bad || saving" @click="save">Save template</button>
          </div>
        </div>
      </Transition>
    </Loaded>
  </div>
</template>

<style scoped>
.tab-enter-active,
.tab-leave-active {
  transition:
    opacity 0.16s var(--ease-out-soft),
    transform 0.24s var(--ease-out-soft);
}
.tab-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.tab-leave-to {
  opacity: 0;
}
.bar-enter-active,
.bar-leave-active {
  transition:
    opacity 0.2s var(--ease-out-soft),
    transform 0.3s var(--ease-out-soft);
}
.bar-enter-from,
.bar-leave-to {
  opacity: 0;
  transform: translateY(12px);
}
</style>
