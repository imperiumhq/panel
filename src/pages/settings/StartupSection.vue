<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Panel from '../../components/ui/Panel.vue'
import Bone from '../../components/skel/Bone.vue'
import Loaded from '../../components/skel/Loaded.vue'
import Rows from '../../components/skel/Rows.vue'
import Empty from '../../components/ui/Empty.vue'
import Seg from '../../components/ui/Seg.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import { current } from '../../lib/runtime'
import { live, onBack, restartNow } from '../../lib/api/health'
import { ruleOf, ruleProblem, type Rule } from '../../lib/rules'
import { copy } from '../../lib/server'
import { toast } from '../../lib/toast'
import { current as srvNow, currentId } from '../../lib/app/data'
import { can, errorText, fail, fieldOf, loadDetail, settingsFor, type StartupVar } from '../../lib/api/settings'

const server = currentId.value
const settingsApi = settingsFor(server)

type Variable = { key: string; label: string; desc: string; value: string; rule: Rule; editable: boolean }

const variables = reactive<Variable[]>([])
const startup = reactive({ image: '', memory: 0, cpu: 0 })
const draft = reactive<Record<string, string>>({})
const hot = ref<string | null>(null)
const view = ref<'template' | 'resolved'>('template')
const ready = ref(false)
const loadError = ref('')
const liveTemplate = ref('')
const liveImages = ref<{ value: string; label: string; hint: string }[]>([])
const required = reactive<Record<string, boolean>>({})
const serverErr = reactive<Record<string, string>>({})
const saving = ref(false)

function adopt(list: StartupVar[]) {
  variables.splice(0, variables.length, ...list.map((v) => ({ key: v.env, label: v.name, desc: v.description, value: v.value, editable: v.editable, rule: ruleOf(v.rules, v.value) })))
  for (const k of Object.keys(draft)) delete draft[k]
  for (const v of list) {
    draft[v.env] = v.value
    required[v.env] = v.required
  }
}

async function load() {
  loadError.value = ''
  try {
    const [r, srv] = await Promise.all([settingsApi.startup(), loadDetail()])
    adopt(r.variables)
    liveTemplate.value = r.startup
    liveImages.value = r.images.map((i) => ({ value: i.image, label: i.label, hint: i.image }))
    if (r.image && !r.images.some((i) => i.image === r.image)) liveImages.value.unshift({ value: r.image, label: r.image.split('/').at(-1)!, hint: 'Set by an admin' })
    startup.image = r.image
    startup.memory = r.memoryMiB
    if (srv) startup.cpu = srv.limits.cpuPct
    ready.value = true
  } catch (e) {
    loadError.value = errorText(e)
  }
}
onMounted(load)
onBack(() => !ready.value && load())

const error = (v: Variable) => serverErr[v.key] || (writable(v) ? ruleProblem(v.rule, draft[v.key] ?? '', !!required[v.key]) : '')
const writable = (v: Variable) => v.editable && can('startup.write')

watch(draft, () => Object.keys(serverErr).forEach((k) => delete serverErr[k]))

const changed = computed(() => variables.filter((v) => draft[v.key] !== v.value))
const invalid = computed(() => variables.some((v) => error(v)))

const imageOptions = computed(() => liveImages.value)
const imageLabel = computed(() => imageOptions.value.find((j) => j.value === startup.image)?.label ?? '')
const isJava = computed(() => srvNow().game === 'minecraft')

const template = computed(() => liveTemplate.value)
const placeholders = computed(() => (template.value.match(/\{\{\w+\}\}/g) ?? []).length)
const builtins = computed<Record<string, string>>(() => {
  const addr = srvNow().address
  return { SERVER_MEMORY: String(startup.memory), SERVER_IP: addr.replace(/:\d+$/, ''), SERVER_PORT: addr.match(/:(\d+)$/)?.[1] ?? '' }
})

const parts = computed(() =>
  template.value.split(/(\{\{\w+\}\})/).map((p) => {
    const m = p.match(/^\{\{(\w+)\}\}$/)
    if (!m) return { text: p }
    const key = m[1]
    const value = key in builtins.value ? builtins.value[key]! : (draft[key] ?? '')
    return { key, text: view.value === 'template' ? p : value }
  }),
)

async function saveLive() {
  saving.value = true
  try {
    const r = await settingsApi.variables(Object.fromEntries(changed.value.map((v) => [v.key, draft[v.key] ?? ''])))
    adopt(r.variables)
    toast({ title: 'Startup saved', body: r.synced === false ? 'The node is away. It gets this when it is back.' : 'It takes effect on the next restart.', action: r.synced === false ? undefined : restartNow(server) })
  } catch (e) {
    const f = fieldOf(e).replace(/^variables\./, '')
    if (f && f in draft) serverErr[f] = errorText(e)
    else fail(e, 'Could not save startup')
  } finally {
    saving.value = false
  }
}

function save() {
  if (invalid.value || saving.value) return
  saveLive()
}

function reset() {
  variables.forEach((v) => (draft[v.key] = v.value))
}

const swapping = ref(false)
async function setImage(img: string | undefined) {
  if (!img || img === startup.image || swapping.value) return
  const before = startup.image
  startup.image = img
  swapping.value = true
  try {
    const r = await settingsApi.image(img)
    toast({ title: `Switched to ${imageLabel.value}`, body: r.synced === false ? 'The node is away. It gets this when it is back.' : 'It is used from the next restart.', action: r.synced === false ? undefined : restartNow(server) })
  } catch (e) {
    startup.image = before
    fail(e, 'Could not change the image')
  } finally {
    swapping.value = false
  }
}

const memUsed = computed(() => (live() ? current.value.mem * 1024 : 0))
const cpuUsed = computed(() => (live() ? current.value.cpu : 0))
const hint = computed(() => (liveImages.value.length > 1 ? 'Pick the runtime the template offers. Restart to use it.' : ''))
</script>

<template>
  <Loaded :until="ready || !!loadError">
    <template #skeleton>
      <div class="flex flex-col gap-4">
        <Panel title="Startup command" flush><div class="p-4"><Bone class="h-[88px] w-full !rounded-[var(--r-inner)]" /></div></Panel>
        <Panel title="Variables" flush><Rows :n="5" tall /></Panel>
      </div>
    </template>
  <Panel v-if="!ready" flush>
    <Empty title="Can't load the startup settings" :body="loadError"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
  </Panel>
  <div v-else class="flex flex-col gap-4">
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Startup command</h2>
        <span class="text-[12.5px] text-ink-3">Set by the template</span>
      </template>
      <template #actions>
        <Seg
          v-model="view"
          :options="[
            { id: 'template', label: 'With variables' },
            { id: 'resolved', label: 'As it runs' },
          ]"
        />
      </template>
      <div class="p-4">
        <div class="overflow-hidden rounded-[var(--r-inner)] bg-ground shadow-[0_0_0_1px_var(--color-line)]">
          <div class="flex h-10 items-center gap-2 border-b border-line pl-3.5 pr-1.5">
            <Ico name="console" class="text-[14px] text-ink-3" />
            <span class="font-mono text-[12px]">{{ imageLabel }}</span>
            <span class="num font-mono text-[12px] text-ink-3">{{ view === 'template' ? `${placeholders} ${placeholders === 1 ? 'variable' : 'variables'}` : '' }}</span>
            <button class="btn btn-quiet ml-auto h-7 px-2.5 text-[12px]" @click="copy(parts.map((p) => p.text).join(''), 'Command copied')"><Ico name="copy" class="text-[13px]" />Copy</button>
          </div>
          <p class="px-3.5 py-3 font-mono text-[12.5px] leading-[22px] text-ink-2 [overflow-wrap:anywhere]">
            <span class="text-ink-3">$ </span><template v-for="(p, i) in parts" :key="i"><span
                v-if="p.key"
                class="cursor-default rounded-[3px] transition-colors"
                :class="[view === 'template' ? 'text-accent' : 'text-ink', hot === p.key && 'bg-accent-tint']"
                @mouseenter="hot = p.key"
                @mouseleave="hot = null"
              >{{ p.text }}</span><template v-else>{{ p.text }}</template></template>
          </p>
        </div>
      </div>
    </Panel>

    <div class="grid grid-cols-1 items-start gap-4 @[1000px]:grid-cols-[minmax(0,1fr)_380px]">
      <Panel flush>
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Variables</h2>
          <span class="text-[12.5px] text-ink-3">Hover one in the command to find it here</span>
        </template>
        <p v-if="!variables.length" class="px-4 py-3.5 text-[13px] text-ink-2">This template has nothing to set.</p>
        <div class="divide-y divide-line">
          <div v-for="v in variables" :key="v.key" class="grid items-start gap-2 px-4 py-3.5 transition-colors @[560px]:grid-cols-[minmax(0,1fr)_240px] @[560px]:gap-6" :class="hot === v.key && 'bg-[color-mix(in_srgb,var(--color-accent)_5%,transparent)]'">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="text-[13px] font-medium">{{ v.label }}</span>
                <span class="font-mono text-[11.5px] text-ink-3">{{ v.key }}</span>
              </div>
              <p class="mt-0.5 text-[12px] leading-[17px] text-ink-3">{{ v.desc }}</p>
            </div>
            <div>
              <div v-if="v.rule.kind === 'bool'" class="flex h-8 items-center gap-2.5 text-[12.5px] text-ink-2 @[560px]:justify-end">
                {{ draft[v.key] === v.rule.on ? 'On' : 'Off' }}
                <Toggle :model-value="draft[v.key] === v.rule.on" :disabled="!writable(v)" :aria-label="v.label" @update:model-value="(on: boolean) => v.rule.kind === 'bool' && (draft[v.key] = on ? v.rule.on : v.rule.off)" />
              </div>
              <label v-else-if="!writable(v)" class="field field-wrap cursor-not-allowed text-ink-2" title="You can't change this one">
                <input :value="draft[v.key]" disabled :aria-label="v.label" class="font-mono text-[12.5px]" />
                <Ico name="lock" class="text-[13px]" />
              </label>
              <template v-else>
                <Select v-if="v.rule.kind === 'pick'" v-model="draft[v.key]" class="w-full" mono :options="v.rule.options.map((o) => ({ value: o, label: o }))" />
                <label v-else class="field field-wrap" :class="error(v) && '!shadow-[0_0_0_1px_var(--color-bad)]'">
                  <input v-model="draft[v.key]" spellcheck="false" autocomplete="off" :aria-label="v.label" :aria-invalid="!!error(v)" class="font-mono text-[12.5px]" :class="v.rule.kind === 'number' && 'num'" />
                  <span v-if="v.rule.kind === 'number' && (v.rule.min !== undefined || v.rule.max !== undefined)" class="num font-mono text-[11.5px] text-ink-2">{{ v.rule.min ?? '' }} to {{ v.rule.max ?? 'any' }}</span>
                </label>
                <div v-if="error(v)" class="mt-1 text-[12px] text-bad">{{ error(v) }}</div>
              </template>
            </div>
          </div>
        </div>
        <template #foot>
          <span class="pl-2 text-[12px] text-ink-3">{{ changed.length ? `${changed.length} not saved yet` : 'Applies on the next restart' }}</span>
          <button class="btn btn-quiet ml-auto h-8" :disabled="!changed.length" @click="reset">Discard</button>
          <button class="btn btn-primary h-8" :disabled="!changed.length || invalid || saving || !can('startup.write')" @click="save">{{ saving ? 'Saving' : 'Save' }}</button>
        </template>
      </Panel>

      <div class="grid items-start gap-4 @[640px]:grid-cols-2 @[1000px]:grid-cols-1">
        <div class="flex flex-col gap-4">
          <Panel :title="isJava ? 'Java' : 'Image'" flush>
            <div class="p-4">
              <Select :model-value="startup.image" class="w-full" :menu-width="320" :options="imageOptions" :disabled="!can('startup.image') || swapping || imageOptions.length < 2" @update:model-value="setImage" />
              <p v-if="hint" class="mt-2 text-[12px] leading-[17px] text-ink-3">{{ hint }}</p>
            </div>
          </Panel>

          <Panel title="Limits" flush>
            <div class="divide-y divide-line text-[13px]">
              <div class="px-4 py-3">
                <div class="flex items-baseline justify-between">
                  <span class="flex items-center gap-2 text-ink-2"><Ico name="memory" class="text-[14px] text-ink-3" />Memory</span>
                  <span class="num"><span class="font-medium">{{ (memUsed / 1024).toFixed(1) }}</span> <span class="text-ink-2">{{ startup.memory ? `of ${+(startup.memory / 1024).toFixed(1)} GiB` : 'GiB, no limit' }}</span></span>
                </div>
                <div v-if="startup.memory" class="mt-2 flex h-1.5 gap-[2px]"><i v-for="i in 32" :key="i" class="flex-1 rounded-[1px]" :class="i / 32 <= memUsed / startup.memory ? 'bg-accent' : 'well-fill'" /></div>
              </div>
              <div class="px-4 py-3">
                <div class="flex items-baseline justify-between">
                  <span class="flex items-center gap-2 text-ink-2"><Ico name="cpu" class="text-[14px] text-ink-3" />CPU</span>
                  <span v-if="!startup.cpu" class="num font-medium">No limit</span>
                  <span v-else class="num"><span class="font-medium">{{ Math.round(cpuUsed) }}%</span> <span class="text-ink-3">of {{ startup.cpu }}%, {{ startup.cpu / 100 }} cores</span></span>
                </div>
                <div v-if="startup.cpu" class="mt-2 flex h-1.5 gap-[2px]"><i v-for="i in 32" :key="i" class="flex-1 rounded-[1px]" :class="i / 32 <= cpuUsed / startup.cpu ? 'bg-accent' : 'well-fill'" /></div>
              </div>
            </div>
          </Panel>
        </div>

      </div>
    </div>
  </div>
  </Loaded>
</template>
