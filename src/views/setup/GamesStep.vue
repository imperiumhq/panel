<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import Spin from '../../shell/ui/Spin.vue'
import { gameLabel, gameOf } from '../../lib/app/games'
import { adminApi, type ApiTemplate } from '../../lib/api/admin'
import { message } from '../../lib/api/client'
import { toast } from '../../lib/toast'
import { have } from './draft'

const input = ref<HTMLInputElement>()
const busy = ref('')
const errors = ref<string[]>([])
const list = computed(() => [...have.templates].sort((a, b) => a.game.localeCompare(b.game) || a.name.localeCompare(b.name)))
const label = (t: ApiTemplate) => {
  const g = gameOf(t.game)
  return g ? { a: gameLabel(g), b: t.name } : { a: t.name, b: t.description || 'Imported egg' }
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

async function pick(e: Event) {
  const el = e.target as HTMLInputElement
  const files = [...(el.files ?? [])]
  el.value = ''
  if (!files.length || busy.value) return
  busy.value = 'import'
  errors.value = []
  for (const f of files) {
    let egg: unknown
    try {
      egg = JSON.parse(await f.text())
    } catch {
      errors.value.push(`${f.name} is not a JSON file.`)
      continue
    }
    try {
      have.templates = [...have.templates, await adminApi.importTemplate(egg)]
    } catch (err) {
      errors.value.push(`${f.name}: ${message(err)}`)
    }
  }
  busy.value = ''
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
    <ul v-if="list.length" class="divide-y divide-line rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
      <li v-for="t in list" :key="t.id" class="flex items-center gap-3.5 py-2.5 pl-4 pr-2">
        <ServerIcon v-if="gameOf(t.game)" :game="t.game" :size="28" />
        <span v-else class="grid size-7 shrink-0 place-items-center text-ink-2"><Ico name="gamepad" class="text-[22px]" /></span>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-[13.5px] font-medium">{{ label(t).a }}</span>
          <span class="block truncate text-[12.5px] leading-[18px] text-ink-2">{{ label(t).b }}</span>
        </span>
        <button type="button" class="btn h-8 px-2.5 text-ink-2 hover:text-ink" :disabled="!!busy || t.servers > 0" :aria-label="`Remove ${t.name}`" @click="remove(t)"><Spin v-if="busy === t.id" />Remove</button>
      </li>
    </ul>
    <p v-else class="text-[13.5px] leading-[20px]">There are no games on this panel yet. Import an egg to add one.</p>

    <div class="flex flex-wrap items-center gap-x-4 gap-y-3">
      <input ref="input" type="file" accept=".json,application/json" multiple class="hidden" @change="pick" />
      <button type="button" class="btn btn-quiet h-9" :disabled="!!busy" @click="input?.click()"><Spin v-if="busy === 'import'" /><Ico v-else name="upload" class="text-[14px]" />Import eggs</button>
      <span class="min-w-0 flex-1 basis-56 text-[12.5px] leading-[18px] text-ink-2">For any other game, import its Pterodactyl or Pelican egg. You can pick several files at once.</span>
    </div>
    <p v-for="e in errors" :key="e" class="flex items-start gap-2 text-[12.5px] leading-[18px]" role="alert"><Ico name="warning" class="mt-px text-[14px] text-bad" />{{ e }}</p>
  </div>
</template>
