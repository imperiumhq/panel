<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Ico from '../Ico.vue'
import Panel from '../ui/Panel.vue'
import Select from '../ui/Select.vue'
import Toggle from '../ui/Toggle.vue'
import Password from '../../shell/ui/Password.vue'
import { openLater } from '../../lib/docs'
import { go } from '../../lib/nav'
import { onBack, restartNow } from '../../lib/api/health'
import { gmodConfig, type ConfigField } from '../../lib/steam'
import { toast } from '../../lib/toast'
import { can, errorText, loadSecrets, secretOf, setSecret } from '../../lib/api/settings'
import { filesApi } from '../../lib/api/server'
import { currentId } from '../../lib/app/data'
import { isMissing } from '../../lib/api/files'
import { readToChange } from '../../lib/text-file'

const cfgPath = `/${gmodConfig.file}`
const lineRe = (k: string) => new RegExp(`^\\s*${k}\\s+.*$`, 'm')
const unquote = (v: string) => v.trim().replace(/^"(.*)"$/, '$1')
const asLine = (f: ConfigField, v: string | number | boolean) => `${f.key} ${f.type === 'bool' ? (v ? 1 : 0) : f.type === 'int' || f.type === 'float' ? v : `"${String(v).replace(/"/g, '')}"`}`
const server = currentId.value
async function readCfg(change = false) {
  try {
    return change ? await readToChange(server, cfgPath) : (await filesApi.read(server, cfgPath)).content
  } catch (e) {
    if (isMissing(e)) return ''
    throw e
  }
}

const groups = reactive(gmodConfig.groups.map((g) => ({ name: g.name, fields: g.fields.map((f) => ({ ...f })) })))
const fields = groups.flatMap((g) => g.fields)
const initial = () => Object.fromEntries(fields.map((f) => [f.key, f.type === 'password' ? '' : f.value])) as Record<string, string | number | boolean>
const draft = reactive(initial())
const saving = ref(false)

const changed = computed(() => fields.filter((f) => (f.type === 'password' ? draft[f.key] !== '' : draft[f.key] !== f.value)))
const invalid = computed(() =>
  fields.filter((f) => {
    if (f.type !== 'int' && f.type !== 'float') return false
    const v = draft[f.key]
    if (typeof v !== 'number' || Number.isNaN(v)) return true
    if (f.type === 'int' && !Number.isInteger(v)) return true
    return (f.min !== undefined && v < f.min) || (f.max !== undefined && v > f.max)
  }),
)
const bad = computed(() => new Set(invalid.value.map((f) => f.key)))

const err = ref('')
const loaded = ref(false)
async function load() {
  err.value = ''
  try {
    const [text] = await Promise.all([readCfg(), loadSecrets()])
    for (const f of fields) {
      if (f.key === 'rcon_password') {
        f.value = secretOf('rcon_password')?.set ? 'set' : ''
        continue
      }
      const m = text.match(lineRe(f.key))
      if (!m) continue
      const raw = unquote(m[0].trim().slice(f.key.length))
      f.value = f.type === 'password' ? (raw ? 'set' : '') : f.type === 'bool' ? raw === '1' : f.type === 'int' || f.type === 'float' ? Number(raw) : raw
    }
    discard()
    loaded.value = true
  } catch (e) {
    err.value = errorText(e)
  }
}
onMounted(load)
onBack(() => !loaded.value && load())

async function saveLive() {
  saving.value = true
  err.value = ''
  const list = changed.value
  try {
    const rcon = list.find((f) => f.key === 'rcon_password')
    if (rcon) await setSecret('rcon_password', String(draft[rcon.key]), server)
    const rest = list.filter((f) => f.key !== 'rcon_password')
    if (rest.length) {
      let text = await readCfg(true)
      for (const f of rest) {
        const line = asLine(f, draft[f.key]!)
        text = lineRe(f.key).test(text) ? text.replace(lineRe(f.key), () => line) : `${text.replace(/\n?$/, '\n')}${line}\n`
      }
      await filesApi.write(server, cfgPath, text.replace(/^\n/, ''))
    }
    for (const f of list) f.value = f.type === 'password' ? (draft[f.key] ? 'set' : '') : draft[f.key]!
    discard()
    toast({ title: `Saved ${list.length} setting${list.length === 1 ? '' : 's'}`, body: 'They take effect after a restart', action: restartNow(server) }, 6000)
  } catch (e) {
    err.value = errorText(e)
  } finally {
    saving.value = false
  }
}

function discard() {
  Object.assign(draft, initial())
}

function save() {
  if (saving.value || !changed.value.length || invalid.value.length) return
  saveLive()
}

const sel = (f: ConfigField) => f.options ?? []
</script>

<template>
  <Panel flush class="min-w-0">
    <template #head>
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Server config</h2>
      <span class="break-all font-mono text-[12px] text-ink-2">{{ gmodConfig.file }}</span>
    </template>
    <template #actions>
      <button class="btn btn-quiet" @click="(openLater(server, gmodConfig.file), go('Files'))"><Ico name="filecode" class="text-[14px]" />Open file</button>
    </template>

    <p v-if="!loaded && !err" class="px-4 py-3.5 text-[13px] text-ink-2">Reading the config file</p>
    <p v-else-if="!loaded" class="flex flex-wrap items-center gap-2 px-4 py-3.5 text-[13px]" role="alert"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ err }}</span><button class="btn btn-quiet h-8" @click="load">Try again</button></p>
    <section v-for="(g, gi) in loaded ? groups : []" :key="g.name" :class="gi ? 'border-t border-line' : ''">
      <h3 class="px-4 pb-1 pt-4 text-[13px] font-semibold tracking-[-0.01em]">{{ g.name }}</h3>
      <div class="divide-y divide-line">
        <div v-for="f in g.fields" :key="f.key" class="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_260px] sm:items-center sm:gap-6" :class="f.type === 'bool' && 'grid-cols-[minmax(0,1fr)_auto] items-center gap-4'">
          <label :for="`cfg-${f.key}`" class="min-w-0">
            <span class="block text-[13px] font-medium">{{ f.label }}</span>
            <span class="block text-[12.5px] leading-[18px] text-ink-2">
              <span class="font-mono text-[12px]">{{ f.key }}</span><template v-if="f.help"> · {{ f.help }}</template>
            </span>
          </label>
          <div class="min-w-0 sm:w-full sm:justify-self-end">
            <div v-if="f.type === 'bool'" class="flex sm:justify-end">
              <Toggle :id="`cfg-${f.key}`" :model-value="draft[f.key] as boolean" @update:model-value="draft[f.key] = $event" />
            </div>
            <Select v-else-if="f.type === 'select'" :id="`cfg-${f.key}`" :model-value="draft[f.key] as string" class="w-full" :options="sel(f)" @update:model-value="draft[f.key] = $event!" />
            <Password v-else-if="f.type === 'password'" :id="`cfg-${f.key}`" :model-value="draft[f.key] as string" :tall="false" @update:model-value="draft[f.key] = $event" autocomplete="off" :placeholder="f.value ? 'Unchanged' : 'Not set'" />
            <input
              v-else-if="f.type === 'int' || f.type === 'float'"
              :id="`cfg-${f.key}`"
              v-model.number="draft[f.key]"
              type="number"
              :step="f.type === 'float' ? 0.1 : 1"
              :min="f.min"
              :max="f.max"
              class="field num w-full font-mono text-[12.5px]"
              :class="bad.has(f.key) && '!shadow-[0_0_0_1px_var(--color-bad)]'"
            />
            <input v-else :id="`cfg-${f.key}`" v-model="draft[f.key]" spellcheck="false" class="field w-full text-[13px]" />
            <p v-if="bad.has(f.key)" class="mt-1 text-[12px] text-bad">
              {{ f.type === 'int' ? 'A whole number' : 'A number' }}<template v-if="f.min !== undefined"> from {{ f.min }} to {{ f.max }}</template>
            </p>
          </div>
        </div>
      </div>
    </section>

    <template #foot>
      <span class="px-1 text-[12.5px] text-ink-2">
        {{ changed.length ? `${changed.length} unsaved change${changed.length === 1 ? '' : 's'}` : 'Saved changes apply after a restart' }}
      </span>
      <button v-if="changed.length" class="btn btn-quiet ml-auto" :disabled="saving" @click="discard">Discard</button>
      <span v-if="err && loaded" class="flex items-center gap-1.5 px-1 text-[12.5px] text-ink-2"><Ico name="warning" class="text-[14px] text-bad" />{{ err }}</span>
      <button class="btn btn-primary" :class="!changed.length && 'ml-auto'" :disabled="saving || !changed.length || !!invalid.length || !can('files.write')" @click="save">
        <span v-if="saving" class="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
        {{ saving ? 'Saving' : 'Save' }}
      </button>
    </template>
  </Panel>
</template>
