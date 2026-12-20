<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Panel from '../../components/ui/Panel.vue'
import Bone from '../../components/skel/Bone.vue'
import Loaded from '../../components/skel/Loaded.vue'
import { toast } from '../../lib/toast'
import { can, detail, errorText, fail, fieldOf, loadDetail, rename } from '../../lib/api/settings'

const settings = reactive({ name: '', desc: '' })
const name = ref('')
const desc = ref('')
const dirty = computed(() => name.value.trim() !== settings.name || desc.value.trim() !== settings.desc)
const ready = ref(false)
const saving = ref(false)
const bad = ref<{ field: string; text: string } | null>(null)
const loadError = ref('')

onMounted(async () => {
  const srv = await loadDetail(true)
  if (srv) {
    settings.name = name.value = srv.name
    settings.desc = desc.value = srv.description
  } else loadError.value = detail.error
  ready.value = true
})

async function push(next: { name: string; desc: string }, undo?: { name: string; desc: string }) {
  saving.value = true
  bad.value = null
  try {
    const r = await rename({ name: next.name, description: next.desc })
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
    <Loaded :until="ready">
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
                <p class="mt-1.5 text-[12px] text-ink-3">Only people with access see this. It is not the in-game message.</p>
              </div>
            </div>
            <template #foot>
              <span class="pl-2 text-[12px] text-ink-3">Up to date</span>
              <button class="btn btn-quiet ml-auto h-8" disabled>Discard</button>
              <button class="btn btn-primary h-8" disabled>Save</button>
            </template>
          </Panel>
        </div>
      </template>
      <div class="flex flex-col gap-4">
      <p v-if="loadError" class="flex items-center gap-2 text-[12.5px] text-ink-2"><Ico name="warning" class="text-[14px] text-bad" />{{ loadError }}</p>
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
              <span class="num text-[12px] text-ink-3">{{ desc.length }}/160</span>
            </div>
            <textarea v-model="desc" maxlength="160" rows="2" class="field mt-1.5 block h-auto w-full resize-none py-2 leading-[19px]" :disabled="!can('settings.rename')" :class="bad?.field === 'description' && '!shadow-[0_0_0_1px_var(--color-bad)]'" />
            <p v-if="bad?.field === 'description'" class="mt-1.5 text-[12px] text-bad">{{ bad.text }}</p>
            <p class="mt-1.5 text-[12px] text-ink-3">Only people with access see this. It is not the in-game message.</p>
          </div>
        </div>
        <template #foot>
          <span class="pl-2 text-[12px] text-ink-3">{{ dirty ? 'Not saved yet' : 'Up to date' }}</span>
          <button class="btn btn-quiet ml-auto h-8" :disabled="!dirty" @click="((name = settings.name), (desc = settings.desc))">Discard</button>
          <button class="btn btn-primary h-8" :disabled="!dirty || !name.trim() || saving" @click="saveGeneral">Save</button>
        </template>
      </Panel>

      </div>
    </Loaded>


  </div>
</template>
