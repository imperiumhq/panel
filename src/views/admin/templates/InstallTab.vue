<script setup lang="ts">
import { computed } from 'vue'
import CodeEditor from '../../../components/code/CodeEditor.vue'
import Panel from '../../../components/ui/Panel.vue'
import Field from '../../../shell/ui/Field.vue'
import type { TemplateForm } from '../../../lib/admin/template-form'

const f = defineModel<TemplateForm>({ required: true })
const lines = computed(() => (f.value.installScript ? f.value.installScript.split('\n').length : 0))
</script>

<template>
  <Panel flush>
    <div class="grid gap-3 border-b border-line px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_220px]">
      <Field label="Install container" hint="Runs once before the first start, and on every reinstall."><input v-model="f.installImage" class="field h-9 font-mono text-[12.5px]" placeholder="ghcr.io/pterodactyl/installers:alpine" maxlength="255" spellcheck="false" /></Field>
      <Field label="Entrypoint" hint="The shell that runs the script, like bash or ash."><input v-model="f.installEntrypoint" class="field h-9 font-mono text-[12.5px]" placeholder="ash" maxlength="191" spellcheck="false" /></Field>
    </div>
    <div class="h-[520px] overflow-hidden"><CodeEditor v-model="f.installScript" lang="shell" class="h-full" /></div>
    <template #foot><span class="num pl-2 text-[12.5px] leading-[18px] text-ink-2">{{ lines ? `${lines} ${lines === 1 ? 'line' : 'lines'}. ` : 'Empty, so new servers start with an empty folder. ' }}It runs in /mnt/server, which becomes the files of the server.</span></template>
  </Panel>
</template>
