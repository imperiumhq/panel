<script setup lang="ts">
import { computed } from 'vue'
import CodeEditor from '../../../components/code/CodeEditor.vue'
import Ico from '../../../components/Ico.vue'
import type { EggReading } from '../../../lib/api/contract'

const props = defineProps<{ egg: EggReading }>()
const lines = computed(() => props.egg.installScript?.split('\n').length ?? 0)
const people = (v: EggReading['variables'][number]) => (v.userViewable ? (v.userEditable ? 'People can change it' : 'People can see it') : 'Hidden')
</script>

<template>
  <div class="divide-y divide-line text-[13px] leading-[19px]">
    <div v-if="egg.notes.length" class="grid gap-2 px-4 py-3.5">
      <p v-for="n in egg.notes" :key="n" class="flex items-start gap-2"><Ico name="info" class="mt-[3px] shrink-0 text-[14px]" /><span class="min-w-0 break-words">{{ n }}</span></p>
    </div>
    <dl class="grid gap-x-6 gap-y-2.5 px-4 py-4 sm:grid-cols-[130px_minmax(0,1fr)]">
      <template v-if="egg.description"><dt class="font-medium">Description</dt><dd class="whitespace-pre-line break-words">{{ egg.description }}</dd></template>
      <dt class="font-medium">Author</dt><dd class="break-words">{{ egg.author || 'Not given' }}</dd>
      <dt class="font-medium">Images</dt>
      <dd class="grid gap-1"><span v-for="i in egg.images" :key="i.label" class="break-all"><template v-if="i.label !== i.image">{{ i.label }}: </template><span class="font-mono text-[12px]">{{ i.image }}</span></span></dd>
      <dt class="font-medium">Start command</dt><dd class="break-all font-mono text-[12px]">{{ egg.startup }}</dd>
      <dt class="font-medium">Stop command</dt><dd class="break-all font-mono text-[12px]">{{ egg.stop }}</dd>
      <template v-if="egg.files.length"><dt class="font-medium">Config files</dt><dd class="break-all font-mono text-[12px]">{{ egg.files.join(', ') }}</dd></template>
    </dl>
    <details v-if="egg.variables.length">
      <summary class="hov cursor-pointer px-4 py-3 font-medium">{{ egg.variables.length }} {{ egg.variables.length === 1 ? 'variable' : 'variables' }}</summary>
      <div class="divide-y divide-line border-t border-line">
        <div v-for="v in egg.variables" :key="v.env" class="grid gap-x-4 gap-y-0.5 px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div class="min-w-0"><div class="break-words font-medium">{{ v.name }}</div><div class="break-all font-mono text-[11.5px] text-ink-2">{{ v.env }} = {{ v.defaultValue || '""' }}</div></div>
          <div class="min-w-0 text-[12.5px] text-ink-2 sm:text-right"><div>{{ people(v) }}</div><div class="break-all font-mono text-[11.5px]">{{ v.rules }}</div></div>
        </div>
      </div>
    </details>
    <div v-if="egg.installScript">
      <div class="px-4 py-3">
        <h3 class="font-medium">Install script</h3>
        <p class="break-words">{{ lines }} {{ lines === 1 ? 'line' : 'lines' }}, run with {{ egg.installEntrypoint }} inside {{ egg.installImage }}. Read it before you use this template. It downloads and runs what it says here, on your machines.</p>
      </div>
      <div class="h-[340px] overflow-hidden border-t border-line"><CodeEditor :model-value="egg.installScript" lang="shell" readonly class="h-full" /></div>
    </div>
  </div>
</template>
