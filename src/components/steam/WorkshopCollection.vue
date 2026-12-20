<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../Ico.vue'
import Panel from '../ui/Panel.vue'
import { collections, parseId, workshop } from '../../lib/steam'
import { toast } from '../../lib/toast'

const draft = ref(workshop.collection)
const saving = ref(false)
const id = computed(() => (draft.value.trim() === '' ? '' : parseId(draft.value)))
const changed = computed(() => id.value !== null && id.value !== workshop.collection)
const known = computed(() => (workshop.collection ? collections[workshop.collection] : undefined))

function save() {
  if (saving.value || !changed.value) return
  saving.value = true
  setTimeout(() => {
    saving.value = false
    workshop.collection = id.value ?? ''
    draft.value = workshop.collection
    toast(workshop.collection ? { title: 'Server collection saved', body: 'The server downloads it on the next start' } : { title: 'Server collection cleared', body: 'The server stops loading Workshop addons on the next start' })
  }, 700)
}
</script>

<template>
  <Panel flush class="min-w-0">
    <template #head>
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Server collection</h2>
      <span class="font-mono text-[12px] text-ink-2">host_workshop_collection</span>
    </template>
    <template v-if="workshop.collection" #actions>
      <a class="btn btn-quiet" :href="`https://steamcommunity.com/sharedfiles/filedetails/?id=${workshop.collection}`" target="_blank" rel="noopener"><Ico name="popout" class="text-[14px]" />Open on Steam</a>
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
      <template v-else-if="known">The server downloads the {{ known.items.length }} addons in <span class="text-ink">{{ known.title }}</span> every time it starts.</template>
      <template v-else-if="workshop.collection">The server downloads every addon in this collection every time it starts.</template>
      <template v-else>No collection is set, so the server only runs addons in garrysmod/addons.</template>
    </p>
  </Panel>
</template>
