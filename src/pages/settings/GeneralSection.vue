<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Panel from '../../components/ui/Panel.vue'
import Bone from '../../components/skel/Bone.vue'
import Loaded from '../../components/skel/Loaded.vue'
import { toast } from '../../lib/toast'
import Empty from '../../components/ui/Empty.vue'
import Ico from '../../components/Ico.vue'
import Toggle from '../../components/ui/Toggle.vue'
import { onBack } from '../../lib/api/health'
import { can, detail, errorText, fail, fieldOf, loadDetail, rename, settingsFor } from '../../lib/api/settings'
import { currentId } from '../../lib/app/data'

const server = currentId.value
const settingsApi = settingsFor(server)

const settings = reactive({ name: '', desc: '' })
const name = ref('')
const desc = ref('')
const dirty = computed(() => name.value.trim() !== settings.name || desc.value.trim() !== settings.desc)
const ready = ref(false)
const saving = ref(false)
const bad = ref<{ field: string; text: string } | null>(null)
const loadError = ref('')

const crash = ref(true)
const switching = ref(false)

async function load() {
  loadError.value = ''
  const srv = await loadDetail(true)
  if (!srv) {
    loadError.value = detail.error || 'This server could not be loaded.'
    return
  }
  settings.name = name.value = srv.name
  settings.desc = desc.value = srv.description
  crash.value = srv.crashRestart
  ready.value = true
}
onMounted(load)
onBack(() => !ready.value && load())

async function setCrash(on: boolean) {
  if (switching.value) return
  switching.value = true
  crash.value = on
  try {
    const r = await settingsApi.rename({ crashRestart: on })
    if (typeof r.crashRestart === 'boolean') crash.value = r.crashRestart
    if (detail.server) detail.server.crashRestart = crash.value
    toast({ title: crash.value ? 'It starts again after a crash' : 'It stays off after a crash', body: r.synced === false ? 'The node is away. It gets this when it is back.' : undefined })
  } catch (e) {
    crash.value = !on
    fail(e, 'Could not save that setting')
  } finally {
    switching.value = false
  }
}

async function push(next: { name: string; desc: string }, undo?: { name: string; desc: string }) {
  saving.value = true
  bad.value = null
  try {
    const r = await rename({ name: next.name, description: next.desc }, server)
    settings.name = name.value = r.name
    settings.desc = desc.value = r.description
    if (undo) toast({ title: 'Saved', action: { label: 'Undo', run: () => push(undo) } })
  } catch (e) {
    bad.value = { field: fieldOf(e), text: errorText(e) }
    if (!fieldOf(e)) fail(e, 'Could not save')
  } finally {
    saving.value = false
  }
}

function saveGeneral() {
  if (!name.value.trim() || saving.value) return
  push({ name: name.value.trim(), desc: desc.value.trim() }, { name: settings.name, desc: settings.desc })
}
</script>

<template>
  <div>
    <Loaded :until="ready || !!loadError">
      <template #skeleton>
        <div class="flex flex-col gap-4">
          <Panel title="General" flush>
            <div class="space-y-4 p-4">
              <div>
                <label class="block text-[13px] font-medium">Server name</label>
                <div class="field mt-1.5 flex w-full items-center"><Bone class="h-2.5 w-28" /></div>
              </div>
              <div>
                <div class="flex items-baseline justify-between">
                  <label class="text-[13px] font-medium">Description</label>
                  <span class="text-[12px]">&nbsp;</span>
                </div>
                <div class="field mt-1.5 block h-auto w-full py-2 leading-[19px]"><div class="flex h-[38px] items-start pt-[5px]"><Bone class="h-2.5 w-3/5" /></div></div>
                <p class="mt-1.5 text-[12px] text-ink-2">Only people with access see this. It is not the in-game message.</p>
              </div>
            </div>
            <template #foot>
              <span class="pl-2 text-[12px] text-ink-2">Up to date</span>
              <button class="btn btn-quiet ml-auto h-8" disabled>Discard</button>
              <button class="btn btn-primary h-8" disabled>Save</button>
            </template>
          </Panel>
        </div>
      </template>
      <Panel v-if="!ready" title="General" flush>
        <Empty title="Can't load the settings" :body="loadError"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
      </Panel>
      <div v-else class="flex flex-col gap-4">
      <Panel title="General" flush>
        <div class="space-y-4 p-4">
          <div>
            <label class="block text-[13px] font-medium">Server name</label>
            <input v-model="name" maxlength="40" class="field mt-1.5 w-full" :disabled="!can('settings.rename')" :class="(!name.trim() || bad?.field === 'name') && '!shadow-[0_0_0_1px_var(--color-bad)]'" />
            <p v-if="bad?.field === 'name'" class="mt-1.5 text-[12px] text-bad">{{ bad.text }}</p>
          </div>
          <div>
            <div class="flex items-baseline justify-between">
              <label class="text-[13px] font-medium">Description</label>
              <span class="num text-[12px] text-ink-2">{{ desc.length }}/160</span>
            </div>
            <textarea v-model="desc" maxlength="160" rows="2" class="field mt-1.5 block h-auto w-full resize-none py-2 leading-[19px]" :disabled="!can('settings.rename')" :class="bad?.field === 'description' && '!shadow-[0_0_0_1px_var(--color-bad)]'" />
            <p v-if="bad?.field === 'description'" class="mt-1.5 text-[12px] text-bad">{{ bad.text }}</p>
            <p class="mt-1.5 text-[12px] text-ink-2">Only people with access see this. It is not the in-game message.</p>
          </div>
        </div>
        <template #foot>
          <span class="pl-2 text-[12px] text-ink-2">{{ dirty ? 'Not saved yet' : 'Up to date' }}</span>
          <button class="btn btn-quiet ml-auto h-8" :disabled="!dirty" @click="((name = settings.name), (desc = settings.desc))">Discard</button>
          <button class="btn btn-primary h-8" :disabled="!dirty || !name.trim() || saving || !can('settings.rename')" @click="saveGeneral">{{ saving ? 'Saving' : 'Save' }}</button>
        </template>
      </Panel>

      <Panel title="When it crashes" flush>
        <label class="flex cursor-pointer items-center gap-4 px-4 py-3.5">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">Start it again after a crash</span>
            <span class="block text-[12.5px] leading-[18px] text-ink-2">If it keeps crashing within a minute, it stays off so you can look at why.</span>
          </span>
          <Toggle :model-value="crash" :disabled="switching || !can('settings.rename')" aria-label="Start it again after a crash" @update:model-value="setCrash" />
        </label>
      </Panel>
      </div>
    </Loaded>


  </div>
</template>
