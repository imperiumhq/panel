<script setup lang="ts">
import { computed, watch } from 'vue'
import Ico from '../Ico.vue'
import { folderAt, loadFolder } from '../../lib/api/files'
import { sorted } from '../../lib/paths'

const props = defineProps<{ server: string }>()
const at = defineModel<string[]>({ required: true })

const here = computed(() => folderAt(props.server, at.value))
const folders = computed(() => sorted(here.value?.items.filter((e) => e.dir) ?? [], 'name', false))
watch(at, (p) => loadFolder(props.server, p), { immediate: true })
</script>

<template>
  <div class="overflow-hidden rounded-[var(--r-inner)] shadow-[0_0_0_1px_var(--color-line)]">
    <nav class="scroll-thin flex items-center gap-0.5 overflow-x-auto border-b border-line px-2 py-1.5 text-[12.5px]" aria-label="Folder">
      <button type="button" class="shrink-0 rounded-[var(--r-sm)] px-1.5 py-1 font-medium hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)]" @click="at = []">Files</button>
      <template v-for="(p, i) in at" :key="i">
        <Ico name="right" class="text-[12px] text-ink-2" />
        <button type="button" class="shrink-0 rounded-[var(--r-sm)] px-1.5 py-1 hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)]" :class="i === at.length - 1 && 'font-medium'" @click="at = at.slice(0, i + 1)">{{ p }}</button>
      </template>
    </nav>
    <div class="scroll-thin h-[208px] overflow-y-auto p-1">
      <button
        v-for="f in folders"
        :key="f.name"
        type="button"
        class="flex h-8 w-full items-center gap-2.5 rounded-[var(--r-sm)] px-2 text-left text-[13px] hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)]"
        @click="at = [...at, f.name]"
      >
        <Ico name="files" class="shrink-0 text-[15px] text-accent" />
        <span class="min-w-0 flex-1 truncate">{{ f.name }}</span>
        <Ico name="right" class="text-[13px] text-ink-2" />
      </button>
      <div v-if="here?.error" class="px-2 py-3 text-[12.5px] leading-[18px] text-ink-2">
        {{ here.error }}
        <button type="button" class="font-medium text-ink underline underline-offset-2" @click="loadFolder(server, at)">Try again</button>
      </div>
      <p v-else-if="!folders.length" class="px-2 py-3 text-[12.5px] text-ink-2">{{ here?.loaded ? 'No folders in here.' : 'Loading' }}</p>
    </div>
  </div>
</template>
