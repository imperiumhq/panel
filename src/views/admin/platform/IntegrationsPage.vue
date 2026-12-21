<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Panel from '../../../components/ui/Panel.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { canAdmin, rawSettings, saveSetting } from '../../../lib/api/admin'
import { platformApi } from '../../../lib/api/admin-platform'
import { attempt } from '../../../lib/api/attempt'
import { demo } from '../../../lib/api/demo'
import { toast } from '../../../lib/toast'

const saved = computed(() => !!rawSettings.value?.integrations.curseforgeKey.set)
const may = computed(() => !demo.on && canAdmin('admin.settings.edit'))
const key = ref('')
const replacing = ref(false)
const busy = ref('')
const result = ref<{ ok: boolean; error: string | null } | null>(null)

async function test(k?: string) {
  busy.value = 'test'
  result.value = await attempt('Could not test the key', () => platformApi.testCurseforge(k))
  busy.value = ''
  return result.value
}
async function save() {
  const k = key.value.trim()
  if (!k || busy.value) return
  const r = await test(k)
  if (!r?.ok) return
  busy.value = 'save'
  const ok = await saveSetting({ integrations: { curseforgeKey: k } })
  busy.value = ''
  if (!ok) return
  key.value = ''
  replacing.value = false
  toast({ title: 'CurseForge key saved' })
}
async function remove() {
  busy.value = 'remove'
  if (await saveSetting({ integrations: { curseforgeKey: null } })) result.value = null
  busy.value = ''
}
</script>

<template>
  <div>
    <PageHead title="Integrations" body="Keys for services that scripts use through the panel. Modrinth, Hangar and the Steam Workshop work without one." />
    <Panel flush>
      <Row label="CurseForge" hint="Only for CurseForge mods that scripts install through the API. To search CurseForge in the panel, add the Minecraft tools plugin, which has its own key.">
        <div v-if="saved && !replacing" class="flex flex-wrap items-center gap-2 text-[13px]">
          <Ico name="lock" class="text-[13px] text-ink-3" /><span class="min-w-0 flex-1 text-ink-2">Key saved. Nobody can read it back.</span>
          <template v-if="may">
            <button class="btn btn-quiet h-8" :disabled="!!busy" @click="test()"><Spin v-if="busy === 'test'" />Test</button>
            <button class="btn btn-quiet h-8" @click="((replacing = true), (result = null))">Replace</button>
            <button class="btn h-8 text-ink-2 hover:text-ink" :disabled="!!busy" @click="remove">Remove</button>
          </template>
        </div>
        <p v-else-if="!may" class="text-[13px] text-ink-2">Not set up.</p>
        <form v-else class="flex flex-wrap gap-2" @submit.prevent="save">
          <input v-model="key" type="password" class="field h-9 min-w-0 flex-1 font-mono text-[12.5px]" autocomplete="off" spellcheck="false" aria-label="CurseForge key" @input="result = null" />
          <button class="btn btn-primary h-9" :disabled="!key.trim() || !!busy"><Spin v-if="busy" />Test and save</button>
          <button v-if="replacing" type="button" class="btn btn-quiet h-9" @click="replacing = false">Cancel</button>
        </form>
        <p v-if="result" class="mt-2 flex items-start gap-1.5 text-[12.5px] leading-[18px] text-ink-2"><Ico :name="result.ok ? 'check' : 'warning'" class="mt-0.5 shrink-0 text-[13px]" :class="result.ok ? 'text-good' : 'text-bad'" />{{ result.ok ? 'CurseForge accepts this key.' : result.error }}</p>
      </Row>
    </Panel>
  </div>
</template>
