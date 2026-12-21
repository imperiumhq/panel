<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import Field from '../../shell/ui/Field.vue'
import Spin from '../../shell/ui/Spin.vue'
import { gameLabel, gameOf, learnGames } from '../../lib/app/games'
import { templatesApi, type Reading } from '../../lib/api/admin-templates'
import { adminApi, type ApiTemplate } from '../../lib/api/admin'
import { message } from '../../lib/api/client'
import { toast } from '../../lib/toast'
import { batches, linksIn, MAX_FILE } from '../admin/templates/import'
import { have } from './draft'

const links = ref('')

const input = ref<HTMLInputElement>()
const busy = ref('')
const errors = ref<string[]>([])
const list = computed(() => [...have.templates].sort((a, b) => a.game.localeCompare(b.game) || a.name.localeCompare(b.name)))
const label = (t: ApiTemplate) => {
  const game = gameLabel(gameOf(t.game)!)
  return game === t.name ? { a: game, b: t.description || 'Ready to use' } : { a: game, b: t.name }
}

const copy = (t: ApiTemplate) => {
  const { id: _id, uuid: _uuid, servers: _servers, createdAt: _made, updatedAt: _changed, imported: _imported, ...rest } = t
  return rest
}

async function remove(t: ApiTemplate) {
  if (busy.value) return
  busy.value = t.id
  try {
    await adminApi.deleteTemplate(t.id)
    have.templates = have.templates.filter((x) => x.id !== t.id)
    toast({ title: `Removed ${t.name}`, tone: 'info', action: { label: 'Undo', run: () => undo(t) } }, 8000)
  } catch (e) {
    toast({ title: `Could not remove ${t.name}`, body: message(e), tone: 'bad' })
  } finally {
    busy.value = ''
  }
}

async function undo(t: ApiTemplate) {
  try {
    have.templates = [...have.templates, await adminApi.createTemplate(copy(t))]
  } catch (e) {
    toast({ title: `Could not bring ${t.name} back`, body: message(e), tone: 'bad' })
  }
}

async function add(what: string, items: Reading[]) {
  if (!items.length || busy.value) return
  busy.value = what
  errors.value = []
  for (const part of batches(items, 8)) {
    try {
      for (const p of await templatesApi.read(part)) {
        if (!p.reading) {
          errors.value.push(`${p.name}: ${p.error}`)
          continue
        }
        try {
          await templatesApi.import({ egg: p.egg })
        } catch (e) {
          errors.value.push(`${p.name}: ${message(e)}`)
        }
      }
    } catch (e) {
      errors.value.push(message(e))
      break
    }
  }
  await refresh()
  busy.value = ''
}

async function refresh() {
  try {
    have.templates = await adminApi.templates()
    learnGames(await templatesApi.games())
  } catch (e) {
    errors.value.push(message(e))
  }
}
onMounted(() => templatesApi.games().then(learnGames, () => {}))

async function pick(e: Event) {
  const el = e.target as HTMLInputElement
  const files = [...(el.files ?? [])]
  const fine = files.filter((f) => f.size <= MAX_FILE)
  await add('import', await Promise.all(fine.map(async (f) => ({ name: f.name, text: await f.text() }))))
  for (const f of files) if (f.size > MAX_FILE) errors.value.push(`${f.name} is over 2 MB, which is too big for an egg.`)
  el.value = ''
}
async function readLinks() {
  await add('link', linksIn(links.value).map((url) => ({ name: url, url })))
  if (!errors.value.length) links.value = ''
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
    <ul v-if="list.length" class="divide-y divide-line rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
      <li v-for="t in list" :key="t.id" class="flex items-center gap-3.5 py-2.5 pl-4 pr-2">
        <ServerIcon :game="t.game" :loader="t.software" :size="28" />
        <span class="min-w-0 flex-1">
          <span class="block truncate text-[13.5px] font-medium">{{ label(t).a }}</span>
          <span class="block truncate text-[12.5px] leading-[18px] text-ink-2">{{ label(t).b }}</span>
        </span>
        <button type="button" class="btn h-8 px-2.5 text-ink-2 hover:text-ink" :disabled="!!busy || t.servers > 0" :aria-label="`Remove ${t.name}`" @click="remove(t)"><Spin v-if="busy === t.id" />Remove</button>
      </li>
    </ul>
    <p v-else class="text-[13.5px] leading-[20px]">There are no games on this panel yet. Import an egg to add one.</p>

    <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
      <input ref="input" type="file" accept=".json,.yaml,.yml,application/json" multiple class="hidden" @change="pick" />
      <button type="button" class="btn btn-quiet h-9" :disabled="!!busy" @click="input?.click()"><Spin v-if="busy === 'import'" /><Ico v-else name="upload" class="text-[14px]" />Import eggs</button>
      <span class="min-w-0 flex-1 basis-56 text-[12.5px] leading-[18px] text-ink-2">For any other game, import its Pterodactyl or Pelican egg. You can pick several files at once. After the setup, the template store has many more games.</span>
    </div>
    <form class="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_auto]" @submit.prevent="readLinks">
      <Field label="Or paste links to eggs"><input v-model="links" class="field h-9" placeholder="https://github.com/..." spellcheck="false" autocomplete="off" /></Field>
      <button class="btn btn-quiet h-9 sm:mt-[25px]" :disabled="!!busy || !linksIn(links).length"><Spin v-if="busy === 'link'" />Import</button>
    </form>
    <p v-for="e in errors" :key="e" class="flex items-start gap-2 text-[12.5px] leading-[18px]" role="alert"><Ico name="warning" class="mt-px text-[14px] text-bad" />{{ e }}</p>
  </div>
</template>
