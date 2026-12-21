<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import CodeEditor from '../../../components/code/CodeEditor.vue'
import Ico from '../../../components/Ico.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Spin from '../../../shell/ui/Spin.vue'
import ImportItem from './ImportItem.vue'
import { batches, itemFrom, linksIn, MAX_FILE, type Item } from './import'
import { attempt, count, loadShelf, refreshShelf, templatesApi, type Reading } from '../../../lib/api/admin-templates'
import { message } from '../../../lib/api/client'
import { toast } from '../../../lib/toast'

const way = ref<'file' | 'link' | 'text'>('file')
const over = ref(false)
const input = ref<HTMLInputElement>()
const links = ref('')
const text = ref('')
const reading = ref(false)
const running = ref(false)
const items = ref<Item[]>([])
onMounted(loadShelf)

async function read(list: Reading[]) {
  if (!list.length || reading.value) return
  reading.value = true
  for (const part of batches(list, 8)) {
    const r = await attempt('Could not read the eggs', () => templatesApi.read(part))
    if (!r) break
    items.value.push(...r.map(itemFrom))
  }
  reading.value = false
}

async function take(files: FileList | null | undefined) {
  const list = [...(files ?? [])]
  const big = list.filter((f) => f.size > MAX_FILE)
  if (big.length) toast({ title: `${big[0]!.name} is too big for an egg`, body: 'Eggs can be up to 2 MB.', tone: 'bad' })
  await read(await Promise.all(list.filter((f) => f.size <= MAX_FILE).map(async (f) => ({ name: f.name, text: await f.text() }))))
}
function pick(e: Event) {
  const el = e.target as HTMLInputElement
  void take(el.files).finally(() => (el.value = ''))
}
function drop(e: DragEvent) {
  over.value = false
  void take(e.dataTransfer?.files)
}
async function readLinks() {
  const list = linksIn(links.value)
  if (!list.length) return toast({ title: 'There is no link in there', tone: 'bad' })
  await read(list.map((url) => ({ name: url, url })))
  links.value = ''
}
async function readText() {
  await read([{ name: 'Pasted egg', text: text.value }])
  text.value = ''
}

const ready = computed(() => items.value.filter((i) => i.reading && !i.made && (i.into ? i.match?.id === i.into && i.match.changes.length > 0 : i.title.trim())))
const left = computed(() => items.value.filter((i) => i.reading && !i.made).length)

async function run() {
  if (running.value || !ready.value.length) return
  running.value = true
  let done = 0
  for (const i of [...ready.value]) {
    i.busy = true
    i.error = ''
    try {
      const r = await templatesApi.import(i.into ? { egg: i.egg, replace: i.into, keep: i.keep, apply: i.apply } : { egg: i.egg, game: i.game, software: i.software, name: i.title.trim() })
      i.made = r.id
      done++
    } catch (e) {
      i.error = message(e)
    }
    i.busy = false
  }
  running.value = false
  if (done) {
    void refreshShelf()
    toast({ title: `Imported ${count(done, 'template')}`, tone: 'good' })
  }
}
</script>

<template>
  <div>
    <PageHead title="Import eggs" body="Bring templates from Pterodactyl or Pelican, one or many at once. Nothing is saved until you have seen what is in them." :back="{ n: 'Templates', to: 'admin/templates' }" />

    <div class="grid grid-cols-[minmax(0,1fr)] gap-4 pb-24">
      <Panel flush>
        <template #head><Seg v-model="way" :options="[{ id: 'file', label: 'Files' }, { id: 'link', label: 'Links' }, { id: 'text', label: 'Paste' }]" /></template>
        <button
          v-if="way === 'file'"
          type="button"
          class="grid w-full justify-items-center gap-2 rounded-[inherit] px-6 text-center transition-[box-shadow] duration-150"
          :class="[items.length ? 'py-7' : 'py-14', over && 'shadow-[inset_0_0_0_1.5px_var(--color-accent)]']"
          :disabled="reading"
          @dragover.prevent="over = true"
          @dragleave="over = false"
          @drop.prevent="drop"
          @click="input?.click()"
        >
          <Spin v-if="reading" :size="20" /><Ico v-else name="upload" class="text-[22px]" />
          <span class="text-[14px] font-medium">{{ reading ? 'Reading' : 'Drop eggs here or choose files' }}</span>
          <span class="max-w-[420px] text-[13px] leading-[19px] text-ink-2">JSON or YAML. In Pterodactyl you get one under Nests, then the egg, then Export.</span>
        </button>
        <input ref="input" type="file" multiple accept=".json,.yaml,.yml,application/json" class="hidden" @change="pick" />
        <form v-if="way === 'link'" class="grid gap-3 p-4" @submit.prevent="readLinks">
          <textarea v-model="links" rows="3" class="field w-full resize-y py-2 font-mono text-[12.5px] leading-[19px]" placeholder="https://github.com/pelican-eggs/minecraft/blob/main/java/paper/egg-paper.json" spellcheck="false" aria-label="Links" />
          <div class="flex flex-wrap items-center gap-3"><span class="min-w-0 flex-1 text-[12.5px] leading-[18px] text-ink-2">One link per line. Links to a file on GitHub work too.</span><button class="btn btn-quiet h-8" :disabled="reading || !links.trim()"><Spin v-if="reading" />Read</button></div>
        </form>
        <form v-if="way === 'text'" @submit.prevent="readText">
          <div class="h-[260px] overflow-hidden border-b border-line"><CodeEditor v-model="text" lang="json" class="h-full" /></div>
          <div class="flex items-center gap-3 px-4 py-3"><span class="min-w-0 flex-1 text-[12.5px] text-ink-2">JSON or YAML.</span><button class="btn btn-quiet h-8" :disabled="reading || !text.trim()"><Spin v-if="reading" />Read</button></div>
        </form>
      </Panel>

      <ImportItem v-for="(it, i) in items" :key="it.key" v-model="items[i]!" @remove="items.splice(i, 1)" />

      <div v-if="left" class="flex flex-wrap items-center justify-end gap-3">
        <span v-if="ready.length < left" class="min-w-0 flex-1 text-[12.5px] leading-[18px]">{{ count(left - ready.length, 'egg') }} {{ left - ready.length === 1 ? 'has' : 'have' }} nothing to save or still {{ left - ready.length === 1 ? 'needs' : 'need' }} a name.</span>
        <button type="button" class="btn btn-primary" :disabled="running || !ready.length" @click="run"><Spin v-if="running" />{{ ready.length ? `Import ${count(ready.length, 'template')}` : 'Import' }}</button>
      </div>
    </div>
  </div>
</template>
