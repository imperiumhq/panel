<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Panel from '../../components/ui/Panel.vue'
import Bone from '../../components/skel/Bone.vue'
import Loaded from '../../components/skel/Loaded.vue'
import Seg from '../../components/ui/Seg.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import { current, power } from '../../lib/mock'
import { copy, flagPresets, javaImages, startup, variables, type Variable } from '../../lib/server'
import { toast } from '../../lib/toast'
import { current as srvNow } from '../../lib/app/data'
import { can, errorText, fail, fieldOf, live, loadDetail, settingsApi, type StartupVar } from '../../lib/api/settings'

const draft = reactive(Object.fromEntries(variables.map((v) => [v.key, v.value])) as Record<string, string>)
const hot = ref<string | null>(null)
const view = ref<'template' | 'resolved'>('template')
const ready = ref(!live)
const loadError = ref('')
const liveTemplate = ref('')
const liveImages = ref<{ value: string; label: string; hint: string }[]>([])
const required = reactive<Record<string, boolean>>({})
const serverErr = reactive<Record<string, string>>({})
const saving = ref(false)
let quiet = true

function ruleOf(v: StartupVar): Pick<Variable, 'rule' | 'min' | 'max'> {
  const r = v.rules
  if (/(^|\|)boolean(\||$)/.test(r) && ['true', 'false'].includes(v.value)) return { rule: 'bool' }
  if (/(^|\|)(integer|numeric)(\||$)/.test(r)) {
    const between = r.match(/between:(-?\d+),(-?\d+)/)
    const min = r.match(/(^|\|)min:(-?\d+)/)
    const max = r.match(/(^|\|)max:(-?\d+)/)
    return { rule: 'number', min: between ? Number(between[1]) : min ? Number(min[2]) : undefined, max: between ? Number(between[2]) : max ? Number(max[2]) : undefined }
  }
  return { rule: 'text' }
}

function adopt(list: StartupVar[]) {
  variables.splice(0, variables.length, ...list.map((v) => ({ key: v.env, label: v.name, desc: v.description, value: v.value, editable: v.editable, ...ruleOf(v) })))
  for (const k of Object.keys(draft)) delete draft[k]
  for (const v of list) {
    draft[v.env] = v.value
    required[v.env] = v.required
  }
}

onMounted(async () => {
  if (!live) return
  try {
    const [r, srv] = await Promise.all([settingsApi.startup(), loadDetail()])
    adopt(r.variables)
    liveTemplate.value = r.startup
    liveImages.value = r.images.map((i) => ({ value: i.image, label: i.label, hint: i.image }))
    startup.image = r.image
    startup.memory = r.memoryMiB
    if (srv) startup.cpu = srv.limits.cpuPct
  } catch (e) {
    loadError.value = errorText(e)
  } finally {
    ready.value = true
    setTimeout(() => (quiet = false))
  }
})

function error(v: Variable) {
  if (serverErr[v.key]) return serverErr[v.key]
  const val = (draft[v.key] ?? '').trim()
  if (!val && (!live || required[v.key])) return 'This one is needed.'
  if (!val) return ''
  if (v.rule === 'number') {
    if (!/^\d+$/.test(val)) return 'Whole numbers only.'
    const n = Number(val)
    if (v.min !== undefined && n < v.min) return `At least ${v.min}.`
    if (v.max !== undefined && n > v.max) return `At most ${v.max}.`
  }
  if (!live && v.key === 'SERVER_JARFILE' && !val.endsWith('.jar')) return 'Should end in .jar'
  return ''
}

watch(draft, () => Object.keys(serverErr).forEach((k) => delete serverErr[k]))

const changed = computed(() => variables.filter((v) => draft[v.key] !== v.value))
const invalid = computed(() => variables.some((v) => error(v)))

const flags = computed(() => (startup.flags === 'custom' ? startup.custom.split(/\s+/).filter(Boolean) : flagPresets[startup.flags].flags))
const imageOptions = computed(() => (live ? liveImages.value : javaImages))
const imageLabel = computed(() => imageOptions.value.find((j) => j.value === startup.image)?.label ?? '')
const isJava = computed(() => !live || srvNow().game === 'minecraft')

const mockTemplate = 'java -Xms128M -Xmx{{SERVER_MEMORY}}M {{JVM_FLAGS}} -jar {{SERVER_JARFILE}} --nogui'
const template = computed(() => (live ? liveTemplate.value : mockTemplate))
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
    const value = key in builtins.value ? builtins.value[key]! : key === 'JVM_FLAGS' ? flags.value.join(' ') || '' : (draft[key] ?? '')
    return { key, text: view.value === 'template' ? p : value }
  }),
)

async function saveLive() {
  saving.value = true
  try {
    const r = await settingsApi.variables(Object.fromEntries(changed.value.map((v) => [v.key, draft[v.key] ?? ''])))
    adopt(r.variables)
    toast({ title: 'Startup saved', body: 'It takes effect on the next restart.', action: { label: 'Restart', run: () => power('restart') } })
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
  if (live) return void saveLive()
  variables.forEach((v) => (v.value = draft[v.key]))
  toast({ title: 'Startup saved', body: 'It takes effect on the next restart.', action: { label: 'Restart', run: () => power('restart') } })
}

function reset() {
  variables.forEach((v) => (draft[v.key] = v.value))
}

let lastImage = startup.image
watch(
  () => startup.image,
  async (img) => {
    if (live) {
      if (quiet || img === lastImage) return void (lastImage = img)
      const before = lastImage
      try {
        await settingsApi.image(img)
        lastImage = img
      } catch (e) {
        fail(e, 'Could not change the image')
        quiet = true
        startup.image = before
        setTimeout(() => (quiet = false))
        return
      }
    }
    toast({ title: `Switched to ${imageLabel.value}`, body: 'Restart to use it.', action: { label: 'Restart', run: () => power('restart') } })
  },
)

const memUsed = computed(() => (live ? 0 : current.value.mem * 1024))
const cpuUsed = computed(() => (live ? 0 : current.value.cpu))
const hint = computed(() => (live ? (liveImages.value.length > 1 ? 'Pick the runtime the template offers. Restart to use it.' : '') : 'Minecraft 1.21.4 needs Java 21 or newer.'))
</script>

<template>
  <Loaded id="set-startup" :until="ready">
    <template #skeleton>
      <div class="flex flex-col gap-4">
        <Panel flush>
          <template #head>
            <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Startup command</h2>
            <span class="text-[12.5px] text-ink-3">{{ live ? 'Set by the template' : 'Set by the Paper template' }}</span>
          </template>
          <template #actions>
            <Seg
              :model-value="view"
              :options="[
                { id: 'template', label: 'With variables' },
                { id: 'resolved', label: 'As it runs' },
              ]"
            />
          </template>
          <div class="p-4">
            <div class="overflow-hidden rounded-[var(--r-inner)] bg-ground shadow-[0_0_0_1px_var(--color-line)]">
              <div class="flex h-10 items-center gap-2 border-b border-line pl-3.5 pr-1.5">
                <Bone class="size-3.5" />
                <Bone class="h-2.5 w-16" />
                <Bone class="h-2.5 w-20" />
                <button class="btn btn-quiet ml-auto h-7 px-2.5 text-[12px]" disabled><Ico name="copy" class="text-[13px]" />Copy</button>
              </div>
              <p class="relative px-3.5 py-3 font-mono text-[12.5px] leading-[22px] [overflow-wrap:anywhere]">
                <span class="invisible">$ {{ template }}</span>
                <span class="absolute inset-x-3.5 top-3 flex h-[22px] items-center"><Bone class="h-2.5 w-3/5" /></span>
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
            <div class="divide-y divide-line">
              <div v-for="v in variables" :key="v.key" class="grid grid-cols-[minmax(0,1fr)_240px] items-start gap-6 px-4 py-3.5">
                <div class="relative min-w-0">
                  <div class="invisible">
                    <div class="flex items-center gap-2">
                      <span class="text-[13px] font-medium">{{ v.label }}</span>
                      <span class="font-mono text-[11.5px]">{{ v.key }}</span>
                    </div>
                    <p class="mt-0.5 text-[12px] leading-[17px]">{{ v.desc }}</p>
                  </div>
                  <div class="absolute inset-x-0 top-0">
                    <div class="flex h-[1lh] items-center gap-2 text-[13px]"><Bone class="h-2.5 w-24" /><Bone class="h-2 w-28 max-w-[40%]" /></div>
                    <div class="mt-0.5 flex h-[17px] items-center"><Bone class="h-2 w-4/5" /></div>
                  </div>
                </div>
                <div v-if="v.rule === 'bool'" class="flex h-8 items-center justify-end gap-2.5"><Bone class="h-2.5 w-16" /><Bone class="h-5 w-[34px] !rounded-full" /></div>
                <div v-else class="field flex items-center"><Bone class="h-2.5 w-24" /></div>
              </div>
            </div>
            <template #foot>
              <span class="pl-2 text-[12px] text-ink-3">Applies on the next restart</span>
              <button class="btn btn-quiet ml-auto h-8" disabled>Discard</button>
              <button class="btn btn-primary h-8" disabled>Save</button>
            </template>
          </Panel>

          <div class="grid items-start gap-4 @[640px]:grid-cols-2 @[1000px]:grid-cols-1">
            <div class="flex flex-col gap-4">
              <Panel title="Java" flush>
                <div class="p-4">
                  <div class="field flex w-full items-center"><Bone class="h-2.5 w-20" /></div>
                  <p class="mt-2 text-[12px] leading-[17px] text-ink-3">Minecraft 1.21.4 needs Java 21 or newer.</p>
                </div>
              </Panel>

              <Panel title="Limits" flush>
                <template #actions><button class="btn h-7 px-2 text-[12px] text-ink-3" disabled>Change plan</button></template>
                <div class="divide-y divide-line text-[13px]">
                  <div v-for="k in ['Memory', 'CPU']" :key="k" class="px-4 py-3">
                    <div class="flex items-baseline justify-between">
                      <span class="flex items-center gap-2 text-ink-2"><Ico :name="k === 'Memory' ? 'memory' : 'cpu'" class="text-[14px] text-ink-3" />{{ k }}</span>
                      <span class="flex h-[1lh] items-center"><Bone class="h-2.5 w-24" /></span>
                    </div>
                    <Bone class="mt-2 h-1.5 w-full" />
                  </div>
                  <div class="flex items-center justify-between px-4 py-3">
                    <span class="text-ink-2">Java gets</span>
                    <span class="flex h-[1lh] items-center"><Bone class="h-2.5 w-20" /></span>
                  </div>
                </div>
              </Panel>
            </div>
            <Panel title="Java flags" flush>
              <div class="p-4">
                <Seg
                  :model-value="startup.flags"
                  size="md"
                  :options="[
                    { id: 'aikar', label: 'Aikar' },
                    { id: 'default', label: 'Default' },
                    { id: 'custom', label: 'Custom' },
                  ]"
                />
                <div class="mt-2.5 flex h-[17px] items-center"><Bone class="h-2 w-3/5" /></div>
                <div v-if="startup.flags === 'custom'" class="field mt-3 h-[70px] w-full py-2.5"><Bone class="h-2 w-3/5" /></div>
                <div v-else-if="flags.length" class="mt-3 rounded-[var(--r-inner)] bg-ground px-3 py-2 shadow-[0_0_0_1px_var(--color-line)]">
                  <div v-for="(f, i) in flags" :key="f" class="flex h-[19px] items-center"><Bone class="h-2" :class="i % 3 === 0 ? 'w-2/3' : i % 3 === 1 ? 'w-1/2' : 'w-3/4'" /></div>
                </div>
              </div>
            </Panel>
          </div>
        </div>
      </div>
    </template>
  <div class="flex flex-col gap-4">
    <p v-if="loadError" class="flex items-center gap-2 text-[12.5px] text-ink-2"><Ico name="warning" class="text-[14px] text-bad" />{{ loadError }}</p>
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Startup command</h2>
        <span class="text-[12.5px] text-ink-3">{{ live ? 'Set by the template' : 'Set by the Paper template' }}</span>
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
            <span class="num font-mono text-[12px] text-ink-3">{{ view === 'template' ? `${placeholders} ${placeholders === 1 ? 'variable' : 'variables'}` : live ? '' : `${flags.length} flags` }}</span>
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
        <div class="divide-y divide-line">
          <div v-for="v in variables" :key="v.key" class="grid grid-cols-[minmax(0,1fr)_240px] items-start gap-6 px-4 py-3.5 transition-colors" :class="hot === v.key && 'bg-[color-mix(in_srgb,var(--color-accent)_5%,transparent)]'">
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="text-[13px] font-medium">{{ v.label }}</span>
                <span class="font-mono text-[11.5px] text-ink-3">{{ v.key }}</span>
              </div>
              <p class="mt-0.5 text-[12px] leading-[17px] text-ink-3">{{ v.desc }}</p>
            </div>
            <div>
              <div v-if="v.rule === 'bool'" class="flex h-8 items-center justify-end gap-2.5 text-[12.5px] text-ink-2">
                {{ draft[v.key] === 'true' ? 'Accepted' : 'Not accepted' }}
                <Toggle :model-value="draft[v.key] === 'true'" @update:model-value="(on: boolean) => (draft[v.key] = String(on))" />
              </div>
              <label v-else-if="!v.editable || !can('startup.write')" class="field field-wrap cursor-not-allowed text-ink-3" :title="live ? 'You can\'t change this one' : 'Change this on the Versions page'">
                <input :value="draft[v.key]" disabled class="font-mono text-[12.5px]" />
                <Ico name="lock" class="text-[13px]" />
              </label>
              <template v-else>
                <label class="field field-wrap" :class="error(v) && '!shadow-[0_0_0_1px_var(--color-bad)]'">
                  <input v-model="draft[v.key]" spellcheck="false" class="font-mono text-[12.5px]" :class="v.rule === 'number' && 'num'" />
                  <span v-if="v.rule === 'number' && (v.min !== undefined || v.max !== undefined)" class="num font-mono text-[11.5px] text-ink-3">{{ v.min ?? '' }}–{{ v.max ?? '' }}</span>
                </label>
                <div v-if="error(v)" class="mt-1 text-[12px] text-bad">{{ error(v) }}</div>
              </template>
            </div>
          </div>
        </div>
        <template #foot>
          <span class="pl-2 text-[12px] text-ink-3">{{ changed.length ? `${changed.length} not saved yet` : 'Applies on the next restart' }}</span>
          <button class="btn btn-quiet ml-auto h-8" :disabled="!changed.length" @click="reset">Discard</button>
          <button class="btn btn-primary h-8" :disabled="!changed.length || invalid || saving" @click="save">Save</button>
        </template>
      </Panel>

      <div class="grid items-start gap-4 @[640px]:grid-cols-2 @[1000px]:grid-cols-1">
        <div class="flex flex-col gap-4">
          <Panel :title="isJava ? 'Java' : 'Image'" flush>
            <div class="p-4">
              <Select v-model="startup.image" class="w-full" :menu-width="320" :options="imageOptions" :class="!can('startup.image') && 'pointer-events-none opacity-50'" />
              <p v-if="hint" class="mt-2 text-[12px] leading-[17px] text-ink-3">{{ hint }}</p>
            </div>
          </Panel>

          <Panel title="Limits" flush>
            <template v-if="!live" #actions><button class="btn h-7 px-2 text-[12px] text-ink-3 hover:text-ink">Change plan</button></template>
            <div class="divide-y divide-line text-[13px]">
              <div class="px-4 py-3">
                <div class="flex items-baseline justify-between">
                  <span class="flex items-center gap-2 text-ink-2"><Ico name="memory" class="text-[14px] text-ink-3" />Memory</span>
                  <span class="num"><span class="font-medium">{{ (memUsed / 1024).toFixed(1) }}</span> <span class="text-ink-3">of {{ startup.memory / 1024 }} GiB</span></span>
                </div>
                <div class="mt-2 flex h-1.5 gap-[2px]"><i v-for="i in 32" :key="i" class="flex-1 rounded-[1px]" :class="i / 32 <= memUsed / startup.memory ? 'bg-accent' : 'well-fill'" /></div>
              </div>
              <div class="px-4 py-3">
                <div class="flex items-baseline justify-between">
                  <span class="flex items-center gap-2 text-ink-2"><Ico name="cpu" class="text-[14px] text-ink-3" />CPU</span>
                  <span v-if="live && !startup.cpu" class="num font-medium">No limit</span>
                  <span v-else class="num"><span class="font-medium">{{ Math.round(cpuUsed) }}%</span> <span class="text-ink-3">of {{ startup.cpu }}%, {{ startup.cpu / 100 }} cores</span></span>
                </div>
                <div class="mt-2 flex h-1.5 gap-[2px]"><i v-for="i in 32" :key="i" class="flex-1 rounded-[1px]" :class="i / 32 <= cpuUsed / startup.cpu ? 'bg-accent' : 'well-fill'" /></div>
              </div>
              <div v-if="!live" class="flex items-center justify-between px-4 py-3">
                <span class="text-ink-2">Java gets</span>
                <span class="num font-mono text-[12.5px]">-Xmx{{ startup.memory }}M</span>
              </div>
            </div>
          </Panel>
        </div>
        <Panel v-if="!live" title="Java flags" flush>
          <div class="p-4">
            <Seg
              v-model="startup.flags"
              size="md"
              :options="[
                { id: 'aikar', label: 'Aikar' },
                { id: 'default', label: 'Default' },
                { id: 'custom', label: 'Custom' },
              ]"
            />
            <p class="mt-2.5 text-[12px] leading-[17px] text-ink-3">{{ flagPresets[startup.flags].hint }}</p>
            <textarea v-if="startup.flags === 'custom'" v-model="startup.custom" rows="3" spellcheck="false" class="field mt-3 block h-auto w-full resize-none py-2 font-mono text-[12px] leading-[18px]" />
            <div v-else-if="flags.length" class="mt-3 rounded-[var(--r-inner)] bg-ground px-3 py-2 font-mono text-[11.5px] leading-[19px] text-ink-2 shadow-[0_0_0_1px_var(--color-line)]">
              <div v-for="f in flags" :key="f" class="truncate">{{ f }}</div>
            </div>
          </div>
        </Panel>

      </div>
    </div>
  </div>
  </Loaded>
</template>
