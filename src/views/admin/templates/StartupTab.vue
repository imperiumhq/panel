<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Panel from '../../../components/ui/Panel.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Field from '../../../shell/ui/Field.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import { filled, newKey, usedIn, type Problems, type TemplateForm, type VarForm } from '../../../lib/admin/template-form'
import { checkValue, describeRules } from '../../../lib/admin/template-rules'
import { toast } from '../../../lib/toast'

const props = defineProps<{ problems: Problems; show: boolean }>()
const f = defineModel<TemplateForm>({ required: true })

const parts = computed(() => f.value.startup.split(/(\{\{[^}]*\}\})/g).filter(Boolean))
const missing = (p: string) => usedIn(p).some((x) => props.problems.unknown.includes(x))
const open = ref<number | null>(null)
const tried = ref<Record<number, string>>({})
const tryResult = (v: VarForm) => (tried.value[v.key] ? checkValue(v.rules, tried.value[v.key]!) || 'ok' : '')

function add() {
  let n = f.value.variables.length + 1
  while (f.value.variables.some((v) => v.env === `NEW_VARIABLE_${n}`)) n++
  const key = newKey()
  f.value.variables.push({ key, was: '', env: `NEW_VARIABLE_${n}`, name: 'New variable', description: '', defaultValue: '', rules: 'nullable|string|max:64', userViewable: true, userEditable: true })
  open.value = key
}
function remove(i: number) {
  const [v] = f.value.variables.splice(i, 1)
  open.value = null
  if (v) toast({ title: `Removed ${v.name}`, body: 'Not saved yet.', tone: 'info', action: { label: 'Undo', run: () => f.value.variables.splice(i, 0, v) } })
}
function move(i: number, by: number) {
  const j = i + by
  if (j >= 0 && j < f.value.variables.length) f.value.variables.splice(j, 0, ...f.value.variables.splice(i, 1))
}
const access = (v: VarForm) => (v.userViewable ? (v.userEditable ? '' : 'Read only') : 'Hidden')
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
    <Panel flush>
      <template #head><h2 class="h2">Start command</h2></template>
      <div class="grid grid-cols-[minmax(0,1fr)] gap-3 px-4 py-4">
        <textarea v-model="f.startup" rows="3" class="field w-full resize-y py-2.5 font-mono text-[12.5px] leading-[20px]" spellcheck="false" aria-label="Start command" />
        <div v-if="f.startup" class="break-words rounded-[var(--r-inner)] px-3.5 py-3 font-mono text-[12px] leading-[20px] shadow-[inset_0_0_0_1px_var(--color-line)]">
          <template v-for="(p, i) in parts" :key="i"><span v-if="p.startsWith('{{')" :class="missing(p) ? 'text-bad' : 'text-accent'">{{ p }}</span><template v-else>{{ p }}</template></template>
        </div>
        <p v-if="show && problems.general.startup" class="text-[12.5px] text-bad">{{ problems.general.startup }}</p>
        <p v-if="problems.unknown.length" class="flex items-start gap-1.5 text-[12.5px] leading-[18px]"><Ico name="warning" class="mt-px shrink-0 text-[14px] text-warn" />{{ problems.unknown.join(', ') }} {{ problems.unknown.length === 1 ? 'is not a variable of this template, so it stays in the command as it is.' : 'are not variables of this template, so they stay in the command as they are.' }}</p>
        <p v-else class="text-[12.5px] leading-[18px] text-ink-2">{{ filled.join(', ') }} are filled in by the panel.</p>
      </div>
    </Panel>

    <Panel flush>
      <div class="divide-y divide-line">
        <Row label="Stop command" hint="Typed into the console to stop the server. ^C sends Ctrl+C, ^^C ends it at once."><input v-model="f.stop" class="field h-9 w-full font-mono text-[12.5px]" maxlength="255" spellcheck="false" aria-label="Stop command" /></Row>
        <Row label="Started when the log says" hint="The server counts as running once one of these shows up. One per line, spaces count."><textarea v-model="f.done" :rows="Math.max(2, f.done.split('\n').length)" class="field w-full resize-y py-2 font-mono text-[12.5px] leading-[19px]" spellcheck="false" aria-label="Started when the log says" /></Row>
        <Row label="Ignore colours in the log" hint="Turn this on when the text above is there but the server never counts as started."><Toggle v-model="f.stripAnsi" aria-label="Ignore colours in the log" /></Row>
      </div>
    </Panel>

    <Panel flush>
      <template #head><h2 class="h2">Variables</h2><span class="text-[12.5px] text-ink-2">Settings people see on their Startup page</span></template>
      <template #actions><button type="button" class="btn h-7 px-2 text-[12.5px]" @click="add"><Ico name="plus" class="text-[13px]" />Add variable</button></template>
      <p v-if="!f.variables.length" class="px-4 py-6 text-[13px]">No variables. The start command runs as it is.</p>
      <div v-for="(v, i) in f.variables" :key="v.key" class="border-b border-line last:border-b-0">
        <button type="button" class="hov flex w-full items-center gap-4 px-4 py-3 text-left" :aria-expanded="open === v.key" @click="open = open === v.key ? null : v.key">
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-2 text-[13px] font-medium"><span class="truncate">{{ v.name || v.env }}</span><Ico v-if="problems.variables[v.key]" name="warning" class="shrink-0 text-[13px] text-bad" /></span>
            <span class="mt-0.5 block truncate font-mono text-[11.5px] text-ink-2">{{ v.env }} = {{ v.defaultValue || '""' }}</span>
            <span v-if="problems.defaults[v.key]" class="mt-0.5 block truncate text-[12px] text-ink-2">Needs a value before a server can start</span>
          </span>
          <span v-if="access(v)" class="flex shrink-0 items-center gap-1.5 text-[12px] text-ink-2 max-sm:hidden"><Ico :name="v.userViewable ? 'lock' : 'eyeoff'" class="text-[13px]" />{{ access(v) }}</span>
          <Ico name="down" class="text-[14px] text-ink-2 transition-transform duration-200" :class="open === v.key && 'rotate-180'" />
        </button>
        <div v-if="open === v.key" class="grid grid-cols-[minmax(0,1fr)] gap-4 border-t border-line px-4 py-4">
          <div class="grid gap-3 sm:grid-cols-2">
            <Field label="Name"><input v-model="v.name" class="field h-9" maxlength="191" /></Field>
            <Field label="Environment variable" :error="problems.variables[v.key]"><input v-model="v.env" class="field h-9 font-mono text-[12.5px]" maxlength="191" spellcheck="false" /></Field>
            <Field class="sm:col-span-2" label="Description"><textarea v-model="v.description" rows="2" class="field w-full resize-y py-2 leading-[19px]" /></Field>
            <Field label="Default value" :hint="problems.defaults[v.key] ? `Does not pass its own rules: ${problems.defaults[v.key]} Someone has to fill it in for each new server.` : ''"><input v-model="v.defaultValue" class="field h-9 font-mono text-[12.5px]" spellcheck="false" /></Field>
            <Field label="Try a value" :error="tryResult(v) !== 'ok' ? tryResult(v) : ''" :ok="tryResult(v) === 'ok' ? 'Allowed' : ''"><input v-model="tried[v.key]" class="field h-9 font-mono text-[12.5px]" placeholder="Check it against the rules" spellcheck="false" /></Field>
          </div>
          <Field label="Rules" hint="Written like in Pterodactyl, with | between them. Checked whenever someone saves a value."><input v-model="v.rules" class="field h-9 font-mono text-[12.5px]" spellcheck="false" /></Field>
          <ul v-if="v.rules" class="grid gap-1 text-[12.5px] leading-[18px]">
            <li v-for="(r, j) in describeRules(v.rules)" :key="j" class="flex items-start gap-2 break-all"><Ico name="check" class="mt-[3px] shrink-0 text-[12px]" />{{ r }}</li>
          </ul>
          <div class="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line pt-4 text-[12.5px]">
            <label class="flex cursor-pointer items-center gap-2"><Toggle v-model="v.userViewable" />People can see it</label>
            <label class="flex cursor-pointer items-center gap-2"><Toggle v-model="v.userEditable" />People can change it</label>
            <span class="ml-auto flex items-center gap-1">
              <button type="button" class="icon-btn size-7" title="Add to the start command" @click="f.startup = `${f.startup} {{${v.env}}}`.trim()"><Ico name="console" class="text-[14px]" /></button>
              <button type="button" class="icon-btn size-7" title="Move up" :disabled="i === 0" @click="move(i, -1)"><Ico name="down" class="rotate-180 text-[14px]" /></button>
              <button type="button" class="icon-btn size-7" title="Move down" :disabled="i === f.variables.length - 1" @click="move(i, 1)"><Ico name="down" class="text-[14px]" /></button>
              <button type="button" class="icon-btn size-7 hover:text-bad" title="Remove" @click="remove(i)"><Ico name="trash" class="text-[14px]" /></button>
            </span>
          </div>
        </div>
      </div>
    </Panel>
  </div>
</template>
