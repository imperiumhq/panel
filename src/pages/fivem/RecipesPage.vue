<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import { fivem, recipes, resources, type Recipe } from '../../lib/fivem'
import { toast } from '../../lib/toast'

const names = computed(() => new Set(resources.map((x) => x.name)))
const missing = (r: Recipe) => r.parts.filter((p) => !names.value.has(p))
const installed = (r: Recipe) => fivem.installedRecipe === r.id
const asking = ref<Recipe | null>(null)
const step = ref<{ id: Recipe['id']; at: number } | null>(null)
const done = ref<{ r: Recipe; added: string[]; kept: string[] } | null>(null)

function run(r: Recipe) {
  asking.value = null
  const todo = missing(r)
  const kept = r.parts.filter((p) => !todo.includes(p))
  step.value = { id: r.id, at: 0 }
  const tick = () => {
    if (!step.value) return
    if (step.value.at >= todo.length) {
      const cat = r.id === 'qbox' ? '[qbx]' : r.id === 'qbcore' ? '[qb]' : '[esx]'
      for (const n of todo) resources.push({ name: n, category: n === 'oxmysql' || n === 'ox_lib' ? '[standalone]' : cat, version: '1.0.0', author: r.by, desc: `Part of ${r.name}`, manifest: true, needs: [], ensured: true, running: false })
      fivem.installedRecipe = r.id
      step.value = null
      done.value = { r, added: todo, kept }
      return
    }
    step.value.at++
    setTimeout(tick, 650)
  }
  setTimeout(tick, 400)
}

function copy(t: string) {
  navigator.clipboard?.writeText(t).catch(() => {})
  toast({ title: 'Path copied', body: t })
}
</script>

<template>
  <div>
    <div class="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <Panel v-for="r in recipes" :key="r.id" :title="r.name" body-class="flex flex-col">
        <template #head>
          <span v-if="installed(r)" class="flex items-center gap-1 text-[12px] text-good"><Ico name="check" class="text-[13px]" />Installed</span>
        </template>
        <p class="text-[12.5px] text-ink-3">{{ r.by }}</p>
        <p class="mt-2 text-[13px] leading-[19px] text-ink-2">{{ r.desc }}</p>
        <ul class="mt-4 divide-y divide-line rounded-[var(--r-inner)] shadow-[0_0_0_1px_var(--color-line)]">
          <li v-for="p in r.parts" :key="p" class="flex items-center gap-2.5 px-3 py-2">
            <span class="font-mono text-[12.5px]">{{ p }}</span>
            <span class="ml-auto text-[12px]" :class="names.has(p) ? 'text-ink-3' : 'text-ink-2'">{{ names.has(p) ? 'Have it' : 'Will install' }}</span>
          </li>
        </ul>
        <div class="mt-auto pt-4">
          <button v-if="step?.id === r.id" class="btn btn-quiet h-9 w-full" disabled>
            <span class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            Installing {{ missing(r)[Math.min(step.at, missing(r).length - 1)] }}
          </button>
          <button v-else-if="installed(r) && !missing(r).length" class="btn btn-quiet h-9 w-full" disabled>Everything is in place</button>
          <button v-else class="btn h-9 w-full" :class="installed(r) ? 'btn-quiet' : 'btn-primary'" :disabled="!!step" @click="asking = r">
            {{ installed(r) ? 'Install missing parts' : `Install ${r.name}` }}
          </button>
        </div>
      </Panel>
    </div>
    <p class="mt-4 px-1 text-[12.5px] leading-[19px] text-ink-3">Recipes keep anything you already have and add start lines in the right order. Only run one framework on a server. They need a database, linked under Settings.</p>

    <Modal v-if="asking" :title="`Install ${asking.name}?`" :body="`Adds ${missing(asking).length} resource${missing(asking).length === 1 ? '' : 's'} and their start lines. Takes about a minute.`" @close="asking = null">
      <p v-if="fivem.installedRecipe && fivem.installedRecipe !== asking.id" class="text-[12.5px] leading-[19px] text-ink-2">
        {{ recipes.find((x) => x.id === fivem.installedRecipe)?.name }} is already here. Two frameworks on one server usually clash, so remove the old one first.
      </p>
      <p v-if="!fivem.database" class="mt-2 text-[12.5px] leading-[19px] text-ink-2">No database is linked yet. The framework installs, but won't start until you link one under Settings.</p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="asking = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="run(asking)">Install</button>
      </template>
    </Modal>

    <Modal v-if="done" :title="`${done.r.name} is installed`" body="One step left: import its SQL file into your database, then restart." :width="460" @close="done = null">
      <button class="copyable flex w-full items-center gap-2 rounded-[var(--r-inner)] px-3 py-2.5 text-left font-mono text-[12.5px] shadow-[0_0_0_1px_var(--color-line)]" @click="copy(done.r.sql)">
        <span class="min-w-0 flex-1 truncate">{{ done.r.sql }}</span>
        <Ico name="copy" class="shrink-0 text-[14px] text-ink-3" />
      </button>
      <p class="mt-3 text-[12.5px] leading-[19px] text-ink-3">
        Added {{ done.added.length ? done.added.join(', ') : 'nothing new' }}<template v-if="done.kept.length">, kept {{ done.kept.join(', ') }}</template>.
      </p>
      <template #foot>
        <button class="btn btn-primary ml-auto h-8" @click="done = null">Done</button>
      </template>
    </Modal>
  </div>
</template>
