<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Ico from '../Ico.vue'
import Panel from '../ui/Panel.vue'
import { parseId } from '../../lib/workshop'
import { toast } from '../../lib/toast'
import { current } from '../../lib/app/data'
import { message, titleFor } from '../../lib/api/client'
import { contentApi } from '../../lib/api/content'

const saved = ref('')
const draft = ref('')
const saving = ref(false)
const known = ref<{ title: string; items: number } | null>(null)
const id = computed(() => (draft.value.trim() === '' ? '' : parseId(draft.value)))
const changed = computed(() => id.value !== null && id.value !== saved.value)

async function describe(c: string) {
  known.value = null
  if (!c) return
  const r = await contentApi.collection(current().id, c).catch(() => null)
  if (r && c === saved.value) known.value = { title: r.title, items: r.items.length }
}

async function load() {
  const r = await contentApi.serverCollection(current().id).catch(() => null)
  saved.value = r?.value?.collection ?? ''
  draft.value = saved.value
  describe(saved.value)
}
watch(() => current().id, load, { immediate: true })

async function save() {
  if (saving.value || !changed.value) return
  saving.value = true
  try {
    await contentApi.setServerCollection(current().id, id.value || null)
    saved.value = id.value ?? ''
    draft.value = saved.value
    describe(saved.value)
    toast(saved.value ? { title: 'Server collection saved', body: 'The server downloads it on the next start' } : { title: 'Server collection cleared', body: 'The server stops loading Workshop addons on the next start' })
  } catch (e) {
    toast({ title: titleFor(e, 'Could not save the collection'), body: message(e), tone: 'bad' }, 5200)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <Panel flush class="min-w-0">
    <template #head>
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Server collection</h2>
      <span class="font-mono text-[12px] text-ink-2">host_workshop_collection</span>
    </template>
    <template v-if="saved" #actions>
      <a class="btn btn-quiet" :href="`https://steamcommunity.com/sharedfiles/filedetails/?id=${saved}`" target="_blank" rel="noopener"><Ico name="popout" class="text-[14px]" />Open on Steam</a>
    </template>
    <div class="flex flex-wrap items-center gap-2 px-4 py-3.5">
      <input v-model="draft" placeholder="Collection ID or link" spellcheck="false" class="field min-w-[200px] flex-1 font-mono text-[12.5px]" @keydown.enter="save" />
      <button class="btn btn-quiet" :disabled="!changed || saving" @click="save">
        <span v-if="saving" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
        {{ saving ? 'Saving' : 'Save' }}
      </button>
    </div>
    <p class="border-t border-line px-4 py-3 text-[12.5px] leading-[19px] text-ink-2">
      <template v-if="id === null">That doesn't look like a collection ID or link.</template>
      <template v-else-if="known">The server downloads the {{ known.items }} addons in <span class="text-ink">{{ known.title }}</span> every time it starts.</template>
      <template v-else-if="saved">The server downloads every addon in this collection every time it starts.</template>
      <template v-else>No collection is set, so the server only runs addons in garrysmod/addons.</template>
    </p>
  </Panel>
</template>
