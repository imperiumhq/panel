<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Rows from '../../../components/skel/Rows.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Modal from '../../../components/ui/Modal.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import Spin from '../../../shell/ui/Spin.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import VarField from './VarField.vue'
import { canAdmin, errorFor, run } from '../../../lib/api/admin'
import { changeServer, serversApi, tellSent, type ServerDetail, type ServerVariable, type TemplateDetail, type TemplateOption } from '../../../lib/api/admin-servers'
import { message } from '../../../lib/api/client'
import { gameLabel, gameOf } from '../../../lib/app/games'
import { go } from '../../../lib/app/route'
import { ruleOf, ruleProblem } from '../../../lib/rules'

const props = defineProps<{ server: ServerDetail }>()
const emit = defineEmits<{ changed: [] }>()
const s = computed(() => props.server)

const OTHER = '\u0000'
const templates = ref<TemplateOption[]>([])
const detail = ref<TemplateDetail | null>(null)
const vars = ref<ServerVariable[]>([])
const ready = ref(false)
const error = ref('')
const d = reactive({ template: '', image: '', own: '', startup: '' })
const v = reactive<Record<string, string>>({})

function takeVars(list: ServerVariable[]) {
  vars.value = list
  for (const k of Object.keys(v)) delete v[k]
  for (const x of list) v[x.env] = x.value
}
function reset() {
  const t = detail.value
  const known = !!t?.images.some((i) => i.image === s.value.image)
  Object.assign(d, { template: s.value.template.id, image: known ? s.value.image : OTHER, own: known ? '' : s.value.image, startup: s.value.startup })
  for (const x of vars.value) v[x.env] = x.value
}
async function load() {
  error.value = ''
  try {
    const [o, t, mine] = await Promise.all([serversApi.options(), serversApi.template(s.value.template.id), serversApi.variables(s.value.id)])
    templates.value = o.templates
    detail.value = t
    takeVars(mine.variables)
    reset()
    ready.value = true
  } catch (e) {
    error.value = message(e)
  }
}
onMounted(load)

const next = ref<TemplateDetail | null>(null)
const loadingNext = ref(false)
const switched = computed(() => !!d.template && d.template !== s.value.template.id)
let turn = 0
watch(
  () => d.template,
  async (id) => {
    const mine = ++turn
    next.value = null
    if (!ready.value || !id) return
    if (id === s.value.template.id) return reset()
    loadingNext.value = true
    const t = await run('Could not load that template', () => serversApi.template(id))
    if (mine !== turn) return
    loadingNext.value = false
    if (!t) return void (d.template = s.value.template.id)
    next.value = t
    const image = t.images.some((i) => i.image === s.value.image) ? s.value.image : (t.images[0]?.image ?? OTHER)
    Object.assign(d, { image, startup: t.startup })
  },
)

const shown = computed(() => next.value ?? detail.value)
const nameOf = (id: string) => {
  const g = gameOf(id)
  return g ? gameLabel(g) : id
}
const templateOptions = computed(() => [...templates.value].sort((a, b) => Number(b.game === s.value.game) - Number(a.game === s.value.game)).map((t) => ({ value: t.id, label: t.name, group: nameOf(t.game) })))
const imageOptions = computed(() => [...(shown.value?.images ?? []).map((i) => ({ value: i.image, label: i.label || i.image, hint: i.label ? i.image : undefined })), { value: OTHER, label: 'Another image', hint: 'Type its full name' }])
const image = computed(() => (d.image === OTHER ? d.own.trim() : d.image))
const imageBad = computed(() => (!image.value || /\s/.test(image.value) ? 'Use a full image name, like ghcr.io/example/java:21.' : ''))

const problems = computed(() => Object.fromEntries(vars.value.map((x) => [x.env, v[x.env] === x.value ? '' : ruleProblem(ruleOf(x.rules, x.value), v[x.env] ?? '', x.required)])))
const varChanges = computed(() => Object.fromEntries(vars.value.filter((x) => v[x.env] !== x.value).map((x) => [x.env, v[x.env] ?? ''])))
const setup = computed(() => ({
  ...(switched.value ? { templateId: d.template } : {}),
  ...(image.value !== s.value.image || switched.value ? { image: image.value } : {}),
  ...(d.startup.trim() !== s.value.startup.trim() || switched.value ? { startup: d.startup.trim() } : {}),
}))
const setupDirty = computed(() => Object.keys(setup.value).length > 0)
const varsDirty = computed(() => Object.keys(varChanges.value).length > 0)
const fromTemplate = computed(() => !!shown.value && d.startup.trim() === shown.value.startup.trim())

const saving = ref(false)
const asking = ref(false)
async function saveSetup() {
  if (saving.value || !setupDirty.value || imageBad.value || !d.startup.trim() || loadingNext.value) return
  if (switched.value && !asking.value) return void (asking.value = true)
  asking.value = false
  saving.value = true
  const ok = await changeServer(s.value, setup.value, 'Startup saved')
  if (ok) {
    emit('changed')
    if (switched.value) {
      const [t, mine] = await Promise.all([serversApi.template(d.template).catch(() => null), serversApi.variables(s.value.id).catch(() => null)])
      if (t) detail.value = t
      if (mine) takeVars(mine.variables)
      next.value = null
    }
  }
  saving.value = false
}
const savingVars = ref(false)
async function saveVars() {
  if (savingVars.value || !varsDirty.value || Object.values(problems.value).some(Boolean)) return
  savingVars.value = true
  const r = await run('Could not save the variables', () => serversApi.saveVariables(s.value.id, varChanges.value))
  savingVars.value = false
  if (!r) return
  takeVars(r.variables)
  tellSent(r, 'Variables saved', 'They count from the next start.')
  emit('changed')
}
const dropVars = () => vars.value.forEach((x) => (v[x.env] = x.value))
</script>

<template>
  <Loaded :until="ready || !!error">
    <template #skeleton><Panel title="Startup" flush><Rows :n="5" tall /></Panel></template>
    <Panel v-if="!ready" title="Startup" flush>
      <Empty title="Can't load the startup" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
    </Panel>
    <div v-else class="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Panel flush :lock="!canAdmin('admin.servers.edit')">
        <template #head><h2 class="h2">Startup</h2></template>
        <template v-if="canAdmin('admin.templates.read')" #actions><button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" @click="go(`admin/templates/${d.template}`)">Open the template<Ico name="right" class="text-[13px]" /></button></template>
        <div class="divide-y divide-line">
          <Row label="Template">
            <Select v-model="d.template" class="h-9 w-full" searchable :options="templateOptions" />
            <p v-if="switched" class="mt-1.5 flex items-start gap-1.5 text-[12px] leading-[17px] text-ink-2"><Ico name="warning" class="mt-px text-[13px] text-warn" />Its files stay as they are. Reinstall afterwards to get the files of the new template.</p>
          </Row>
          <Row label="Image">
            <Select v-model="d.image" class="h-9 w-full" :options="imageOptions" />
            <input v-if="d.image === OTHER" v-model="d.own" class="field mt-2 h-9 w-full font-mono text-[12.5px]" maxlength="255" placeholder="ghcr.io/example/java:21" spellcheck="false" aria-label="Image name" />
            <p v-if="errorFor('image') || (d.image === OTHER && imageBad)" class="mt-1.5 text-[12px] text-bad">{{ errorFor('image') || imageBad }}</p>
          </Row>
          <Row label="Command" stack>
            <textarea v-model="d.startup" rows="3" maxlength="8000" class="field block h-auto min-h-[76px] w-full resize-y py-2.5 font-mono text-[12.5px] leading-[20px]" spellcheck="false" aria-label="Startup command" />
            <div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
              <span class="min-w-0 flex-1 basis-[220px] leading-[17px]" :class="errorFor('startup') || !d.startup.trim() ? 'text-bad' : 'text-ink-2'">{{ errorFor('startup') || (!d.startup.trim() ? 'A server needs a command to start.' : fromTemplate ? 'Same as the template. Names in double braces are filled in from the variables.' : 'Different from the template. Only this server uses it.') }}</span>
              <button v-if="!fromTemplate && shown" class="font-medium hover:underline" @click="d.startup = shown.startup">Use the template's</button>
            </div>
          </Row>
        </div>
        <template #foot>
          <span class="pl-2 text-[12px] text-ink-2">{{ loadingNext ? 'Loading the template' : setupDirty ? 'Not saved yet' : 'Up to date' }}</span>
          <button class="btn btn-quiet ml-auto h-8" :disabled="!setupDirty || saving" @click="reset">Discard</button>
          <button class="btn btn-primary h-8" :disabled="!setupDirty || saving || loadingNext || !!imageBad || !d.startup.trim()" @click="saveSetup"><Spin v-if="saving" />Save</button>
        </template>
      </Panel>

      <Panel flush :lock="!canAdmin('admin.servers.edit')">
        <template #head><h2 class="h2">Variables</h2></template>
        <p v-if="switched" class="px-5 py-4 text-[13px] leading-[19px] text-ink-2">Save the new template first. Variables both templates have keep their value, the others start with the template's.</p>
        <p v-else-if="!vars.length" class="px-5 py-4 text-[13px] text-ink-2">This template has no variables.</p>
        <div v-else class="grid gap-x-6 gap-y-5 px-5 py-5 sm:grid-cols-2">
          <div v-for="x in vars" :key="x.env" class="min-w-0">
            <div class="mb-1.5 flex items-baseline justify-between gap-3"><span class="min-w-0 truncate text-[12.5px] font-medium">{{ x.name || x.env }}</span><span class="shrink-0 font-mono text-[11.5px] text-ink-2">{{ x.env }}</span></div>
            <div v-if="x.hidden" class="field flex h-9 items-center gap-2 text-ink-2"><Ico name="lock" class="text-[13px]" />Hidden</div>
            <VarField v-else :model-value="v[x.env] ?? ''" :rules="x.rules" :first="x.default" :label="x.name || x.env" @update:model-value="(n: string) => (v[x.env] = n)" />
            <p v-if="x.hidden" class="mt-1.5 text-[12px] leading-[17px] text-ink-2">It may hold a secret. Only people who can change servers see it.</p>
            <p v-else-if="problems[x.env] || errorFor(`variables.${x.env}`)" class="mt-1.5 text-[12px] leading-[17px] text-bad">{{ problems[x.env] || errorFor(`variables.${x.env}`) }}</p>
            <p v-if="x.description" class="mt-1.5 text-[12px] leading-[17px] text-ink-2">{{ x.description }}</p>
            <p v-if="!x.viewable || !x.editable" class="mt-1 text-[12px] leading-[17px] text-ink-2">{{ x.viewable ? 'The owner sees it but can not change it.' : 'The owner does not see it.' }}</p>
          </div>
        </div>
        <template v-if="!switched && vars.length" #foot>
          <span class="num pl-2 text-[12px] text-ink-2">{{ varsDirty ? `${Object.keys(varChanges).length} not saved yet` : 'Up to date' }}</span>
          <button class="btn btn-quiet ml-auto h-8" :disabled="!varsDirty || savingVars" @click="dropVars">Discard</button>
          <button class="btn btn-primary h-8" :disabled="!varsDirty || savingVars || Object.values(problems).some(Boolean)" @click="saveVars"><Spin v-if="savingVars" />Save</button>
        </template>
      </Panel>

      <Modal v-if="asking" :title="`Switch ${s.name} to ${next?.name}?`" body="The next start uses the new image and command with the files that are there now. That often does not work until you reinstall it. Make a backup first." @close="asking = false">
        <template #foot>
          <button class="btn btn-quiet h-8" @click="asking = false">Cancel</button>
          <button class="btn btn-primary ml-auto h-8" @click="saveSetup">Switch the template</button>
        </template>
      </Modal>
    </div>
  </Loaded>
</template>
