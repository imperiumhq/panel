<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import CodeEditor from '../../../components/code/CodeEditor.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import Field from '../../../shell/ui/Field.vue'
import Note from '../../../shell/ui/Note.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import { games, gameLabel, type GameId } from '../../../lib/app/games'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { templates, type Template } from '../../../lib/admin/data'
import { fromEgg, sampleEgg, type Parsed } from './egg'
import { live } from '../../../lib/api/client'
import { errorFor, importEgg } from '../../../lib/api/admin'

const step = ref<'drop' | 'preview' | 'done'>('drop')
const over = ref(false)
const file = ref('')
const parsed = ref<Parsed | null>(null)
const game = ref<GameId>('minecraft')
const id = ref('')
const busy = ref(false)
const paste = ref(false)
const text = ref('')
const input = ref<HTMLInputElement>()

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const raw = ref('')
const made = ref('')
const clash = computed(() => (live ? templates.some((t) => t.game === game.value && t.software === id.value && t.name === ok.value?.t.name) : templates.some((t) => t.id === id.value)))
const ok = computed(() => (parsed.value?.ok ? parsed.value : null))

function read(name: string, body: string) {
  file.value = name
  raw.value = body
  const r = fromEgg(body)
  parsed.value = r
  if (r.ok) {
    game.value = r.guess
    id.value = slug(r.t.name)
    step.value = 'preview'
  }
}
function drop(e: DragEvent) {
  over.value = false
  const f = e.dataTransfer?.files?.[0]
  if (f) f.text().then((b) => read(f.name, b))
}
function pick(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0]
  if (f) f.text().then((b) => read(f.name, b))
}
function sample() {
  read('egg-pufferfish.json', sampleEgg)
}

async function doImport() {
  const r = ok.value
  if (!r || clash.value || !id.value) return
  busy.value = true
  if (live) {
    let egg: unknown
    try {
      egg = JSON.parse(raw.value)
    } catch {
      busy.value = false
      return toast({ title: 'That file is not JSON', tone: 'bad' })
    }
    const t = await importEgg(egg, { game: game.value, software: id.value })
    busy.value = false
    if (!t) return
    made.value = t.id
    step.value = 'done'
    return toast({ title: `Imported ${t.name}`, body: 'It’s ready to use for new servers.', action: { label: 'Open', run: () => go(`admin/templates/${t.id}`) } })
  }
  setTimeout(() => {
    const t: Template = { ...JSON.parse(JSON.stringify(r.t)), id: id.value, game: game.value, software: id.value }
    templates.push(t)
    busy.value = false
    step.value = 'done'
    toast({ title: `Imported ${t.name}`, body: 'It’s ready to use for new servers.', action: { label: 'Open', run: () => go(`admin/templates/${t.id}`) } })
  }, 900)
}
function reset() {
  step.value = 'drop'
  parsed.value = null
  file.value = ''
  text.value = ''
  paste.value = false
}
</script>

<template>
  <div>
    <PageHead title="Import an egg" body="Bring a Pterodactyl or Pelican egg over as a template. Images, variables, the install script and config files all come with it." :back="{ n: 'Templates', to: 'admin/templates' }" />

    <ol class="mb-6 flex items-center gap-3 text-[12.5px]">
      <li v-for="(s, i) in ['Choose a file', 'Check it', 'Done']" :key="s" class="flex items-center gap-3">
        <span class="flex items-center gap-2" :class="i <= ['drop', 'preview', 'done'].indexOf(step) ? 'font-medium text-ink' : 'text-ink-3'">
          <span class="num flex size-5 items-center justify-center rounded-full text-[11px]" :class="i < ['drop', 'preview', 'done'].indexOf(step) ? 'bg-ink text-ground' : i === ['drop', 'preview', 'done'].indexOf(step) ? 'shadow-[inset_0_0_0_1.5px_var(--color-ink)]' : 'shadow-[inset_0_0_0_1px_var(--color-edge)]'">
            <Ico v-if="i < ['drop', 'preview', 'done'].indexOf(step)" name="check" class="text-[11px]" /><template v-else>{{ i + 1 }}</template>
          </span>
          {{ s }}
        </span>
        <span v-if="i < 2" class="h-px w-8 bg-line" />
      </li>
    </ol>

    <Transition name="tab" mode="out-in">
      <div v-if="step === 'drop'" key="drop" class="grid grid-cols-[minmax(0,1fr)] gap-4">
        <div
          class="sheet relative grid min-h-[300px] cursor-pointer place-items-center px-6 py-12 text-center transition-[box-shadow,background-color] duration-200"
          :class="over && 'bg-[color-mix(in_srgb,var(--color-accent)_4%,var(--color-surface))] shadow-[inset_0_0_0_1.5px_var(--color-accent)]'"
          @dragover.prevent="over = true"
          @dragleave="over = false"
          @drop.prevent="drop"
          @click="input?.click()"
        >
          <input ref="input" type="file" accept=".json,application/json" class="hidden" @change="pick" />
          <div class="grid justify-items-center gap-3">
            <Ico name="upload" class="text-[26px] transition-transform duration-300" :class="over ? '-translate-y-1 text-accent' : 'text-ink-3'" />
            <div class="text-[15px] font-semibold tracking-[-0.01em]">{{ over ? 'Drop it' : 'Drop an egg here' }}</div>
            <p class="max-w-[380px] text-[13px] leading-[19px] text-ink-3">Or click to choose a file. Export one in Pterodactyl from Nests, then the egg, then Export.</p>
            <div class="mt-2 flex items-center gap-2" @click.stop>
              <button class="btn btn-quiet h-8" @click="paste = !paste"><Ico name="code" class="text-[14px]" />Paste JSON</button>
              <button class="btn h-8 px-2.5 text-[12.5px] text-ink-2 hover:text-ink" @click="sample">Try a sample egg</button>
            </div>
          </div>
        </div>
        <Transition name="tab">
          <Panel v-if="paste" flush>
            <template #head><h2 class="h2">Paste the egg</h2></template>
            <div class="h-[280px] overflow-hidden"><CodeEditor v-model="text" lang="json" class="h-full" /></div>
            <template #foot><button class="btn btn-primary ml-auto h-8" :disabled="!text.trim()" @click="read('pasted.json', text)">Read it</button></template>
          </Panel>
        </Transition>
        <Note v-if="parsed && !parsed.ok" tone="bad" :title="`Couldn’t read ${file}`" :body="parsed.error" />
      </div>

      <div v-else-if="step === 'preview' && ok" key="preview" class="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div class="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
          <Panel flush>
            <template #head>
              <div class="flex min-w-0 items-center gap-3">
                <ServerIcon :game="game" :size="22" />
                <div class="min-w-0"><h2 class="h2 truncate">{{ ok.t.name }}</h2></div>
              </div>
            </template>
            <template #actions><span class="truncate font-mono text-[12px] text-ink-3">{{ file }}</span></template>
            <div class="grid gap-4 px-4 py-4">
              <p class="text-[13px] leading-[20px] text-ink-2">{{ ok.t.desc || 'No description.' }}</p>
              <dl class="grid gap-x-6 gap-y-2.5 text-[12.5px] sm:grid-cols-[120px_minmax(0,1fr)]">
                <dt class="text-ink-3">Author</dt><dd>{{ ok.t.author }}</dd>
                <dt class="text-ink-3">Images</dt>
                <dd class="grid gap-1"><span v-for="im in ok.t.images" :key="im.image" class="truncate"><span class="text-ink-2">{{ im.label }}</span> <span class="font-mono text-[11.5px] text-ink-3">{{ im.image }}</span></span></dd>
                <dt class="text-ink-3">Start command</dt><dd class="break-all font-mono text-[12px]">{{ ok.t.startup }}</dd>
                <dt class="text-ink-3">Config files</dt><dd>{{ ok.t.parsers.map((p) => p.file).join(', ') || 'None' }}</dd>
                <dt class="text-ink-3">Features</dt><dd class="font-mono text-[12px]">{{ ok.t.features.join(', ') || 'None' }}</dd>
              </dl>
            </div>
          </Panel>
          <Panel flush>
            <template #head><h2 class="h2">Variables</h2><span class="num text-[12.5px] text-ink-3">{{ ok.t.vars.length }}</span></template>
            <div v-for="v in ok.t.vars" :key="v.env" class="grid gap-1 border-b border-line px-4 py-3 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-4">
              <div class="min-w-0"><div class="text-[13px] font-medium">{{ v.name }}</div><div class="font-mono text-[11.5px] text-ink-3">{{ v.env }} = {{ v.value || '""' }}</div></div>
              <div class="min-w-0 truncate font-mono text-[11.5px] text-ink-2 sm:text-right">{{ v.rules }}</div>
            </div>
          </Panel>
          <Panel flush>
            <template #head><h2 class="h2">Install script</h2><span class="font-mono text-[12px] text-ink-3">{{ ok.t.installImage }}</span></template>
            <div class="max-h-[260px] overflow-hidden"><CodeEditor :model-value="ok.t.install" lang="shell" readonly class="h-[260px]" /></div>
          </Panel>
        </div>

        <div class="grid h-max min-w-0 grid-cols-[minmax(0,1fr)] gap-4 lg:sticky lg:top-[76px]">
          <Panel flush>
            <template #head><h2 class="h2">Import as</h2></template>
            <div class="grid gap-4 px-4 py-4">
              <Field label="Game"><Select v-model="game" class="h-9" :options="games.map((g) => ({ value: g.id, label: gameLabel(g) }))" /></Field>
              <Field :label="live ? 'Software ID' : 'Template ID'" :error="clash ? 'A template already uses this ID.' : errorFor('software', 'game', 'images', 'variables', 'startup', 'name')" hint="Used in links and the API."><input v-model="id" class="field h-9 font-mono text-[12.5px]" spellcheck="false" /></Field>
            </div>
            <template #foot>
              <button class="btn btn-quiet h-8" @click="reset">Back</button>
              <button class="btn btn-primary ml-auto h-8" :disabled="clash || !id || busy" @click="doImport"><Spin v-if="busy" />Import</button>
            </template>
          </Panel>
          <Note v-if="!ok.warnings.length" tone="good" title="Nothing to fix" body="Everything in this egg has a place in Imperium." />
          <div v-for="w in ok.warnings" :key="w"><Note tone="warn" title="Check this" :body="w" /></div>
        </div>
      </div>

      <div v-else key="done" class="sheet grid justify-items-center gap-3 px-6 py-14 text-center">
        <Ico name="check" class="text-[24px] text-good" />
        <div class="text-[15px] font-semibold tracking-[-0.01em]">{{ ok?.t.name }} is a template now</div>
        <p class="max-w-[380px] text-[13px] text-ink-3">It shows up when anyone makes a {{ gameLabel(games.find((g) => g.id === game)!) }} server.</p>
        <div class="mt-2 flex gap-2">
          <button class="btn btn-quiet h-8" @click="reset">Import another</button>
          <button class="btn btn-primary h-8" @click="go(`admin/templates/${made || id}`)">Open template</button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.tab-enter-active,
.tab-leave-active {
  transition:
    opacity 0.18s var(--ease-out-soft),
    transform 0.26s var(--ease-out-soft);
}
.tab-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.tab-leave-to {
  opacity: 0;
}
</style>
