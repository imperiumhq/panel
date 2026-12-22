<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Bone from '../../../components/skel/Bone.vue'
import Ico from '../../../components/Ico.vue'
import Panel from '../../../components/ui/Panel.vue'
import Modal from '../../../components/ui/Modal.vue'
import Check from '../../../shell/ui/Check.vue'
import Spin from '../../../shell/ui/Spin.vue'
import Changes from './Changes.vue'
import Lost from './Lost.vue'
import { reasonText, when } from './words'
import { attempt, reached, templatesApi } from '../../../lib/api/admin-templates'
import { message } from '../../../lib/api/client'
import type { LostValue, TemplateChange, TemplateVersion } from '../../../lib/api/contract'
import { toast } from '../../../lib/toast'

const props = defineProps<{ id: string; name: string; unsaved: boolean; servers: number; can: boolean }>()
const emit = defineEmits<{ saved: [] }>()

const list = ref<TemplateVersion[] | null>(null)
const error = ref('')
const open = ref('')
const changes = ref<Record<string, TemplateChange[]>>({})
const lost = ref<Record<string, LostValue[]>>({})
const asking = ref<TemplateVersion | null>(null)
const apply = ref(false)
const busy = ref(false)

async function load() {
  error.value = ''
  try {
    list.value = await templatesApi.versions(props.id)
  } catch (e) {
    error.value = message(e)
  }
}
onMounted(load)

async function look(v: TemplateVersion) {
  open.value = open.value === v.id ? '' : v.id
  if (!open.value || changes.value[v.id]) return
  const r = await attempt('Could not compare that version', () => templatesApi.version(props.id, v.id))
  if (r) {
    changes.value[v.id] = r.changes
    lost.value[v.id] = r.lost
  }
  else open.value = ''
}

async function restore() {
  const v = asking.value
  if (!v || busy.value) return
  busy.value = true
  const r = await attempt(`Could not go back`, () => templatesApi.restore(props.id, v.id, apply.value))
  busy.value = false
  if (!r) return
  asking.value = null
  open.value = ''
  changes.value = {}
  emit('saved')
  toast({ title: `${r.name} is back to how it was`, body: reached(r), tone: 'good' }, 5200)
}
const startsDiffer = (v: TemplateVersion) => !!changes.value[v.id]?.some((c) => c.part === 'startup' || c.part === 'images')
</script>

<template>
  <Panel flush title="Earlier versions">
    <p v-if="error" class="flex flex-wrap items-center gap-2 px-4 py-4 text-[13px]"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ error }}</span><button type="button" class="btn btn-quiet h-8" @click="load">Try again</button></p>
    <div v-else-if="!list" class="grid gap-4 px-4 py-4"><Bone v-for="i in 3" :key="i" class="h-3 w-56" /></div>
    <p v-else-if="!list.length" class="px-4 py-5 text-[13px] leading-[19px]">Nothing has changed yet. The last 20 versions are kept here from now on.</p>
    <div v-for="v in list ?? []" :key="v.id" class="border-b border-line last:border-b-0">
      <button type="button" class="hov flex w-full items-center gap-3 px-4 py-3 text-left" :aria-expanded="open === v.id" @click="look(v)">
        <Ico name="right" class="shrink-0 text-[13px] transition-transform duration-200" :class="open === v.id && 'rotate-90'" />
        <span class="min-w-0 flex-1 text-[13px] leading-[18px]">
          <span class="block font-medium">{{ reasonText[v.reason] }}</span>
          <span class="block break-words text-[12.5px] text-ink-2">{{ when(v.at) }}{{ v.by ? `, by ${v.by}` : '' }}{{ v.origin ? `, from ${v.origin.repo} at ${v.origin.commit.slice(0, 7)}` : '' }}</span>
        </span>
      </button>
      <div v-if="open === v.id" class="border-t border-line">
        <div v-if="!changes[v.id]" class="flex items-center gap-2 px-4 py-3 text-[13px]"><Spin />Comparing</div>
        <template v-else>
          <p class="border-b border-line px-4 py-3 text-[12.5px] leading-[18px]">{{ changes[v.id]!.length ? 'What going back to it would change.' : 'It is the same as the template now.' }}</p>
          <Changes :changes="changes[v.id]!" />
          <div v-if="changes[v.id]!.length && can" class="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
            <span class="min-w-0 flex-1 text-[12.5px] leading-[18px]">{{ unsaved ? 'Save or discard your changes first.' : '' }}</span>
            <button type="button" class="btn btn-quiet h-8" :disabled="unsaved" @click="((apply = false), (asking = v))"><Ico name="undo" class="text-[14px]" />Go back to this</button>
          </div>
        </template>
      </div>
    </div>

    <Modal v-if="asking" :title="`Go back to the version of ${when(asking.at)}?`" :body="`${servers ? `${servers} ${servers === 1 ? 'server uses' : 'servers use'} ${name} and ${servers === 1 ? 'gets' : 'get'} it from the next restart. ` : ''}How the template is now is kept as a version too.`" @close="asking = null">
      <Lost class="mb-3" :values="lost[asking.id] ?? []" />
      <Check v-if="servers && startsDiffer(asking)" v-model="apply" label="Also change the start command and image" hint="For servers that still use the ones this template has now." />
      <template #foot>
        <button type="button" class="btn btn-quiet h-8" @click="asking = null">Cancel</button>
        <button type="button" class="btn btn-primary ml-auto h-8" :disabled="busy" @click="restore"><Spin v-if="busy" />Go back</button>
      </template>
    </Modal>
  </Panel>
</template>
