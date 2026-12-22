<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Bone from '../../../components/skel/Bone.vue'
import Panel from '../../../components/ui/Panel.vue'
import Check from '../../../shell/ui/Check.vue'
import Spin from '../../../shell/ui/Spin.vue'
import Changes from './Changes.vue'
import Lost from './Lost.vue'
import { attempt, count, reached, refreshShelf, templatesApi } from '../../../lib/api/admin-templates'
import { message } from '../../../lib/api/client'
import type { TemplatePart, TemplateUpdate } from '../../../lib/api/contract'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'

const props = defineProps<{ id: string; name: string; unsaved: boolean; can: boolean }>()
const emit = defineEmits<{ saved: [] }>()

const up = ref<TemplateUpdate | null | undefined>(undefined)
const error = ref('')
const keep = ref<TemplatePart[]>([])
const apply = ref(false)
const busy = ref('')

async function load() {
  error.value = ''
  up.value = undefined
  try {
    const u = await templatesApi.update(props.id)
    up.value = u
    keep.value = (u?.match.mine ?? []).filter((p) => u!.match.changes.some((c) => c.part === p))
  } catch (e) {
    error.value = message(e)
  }
}
onMounted(load)

const starts = computed(() => !!up.value?.match.changes.some((c) => (c.part === 'startup' || c.part === 'images') && !keep.value.includes(c.part)))

async function take() {
  const u = up.value
  if (!u || busy.value) return
  busy.value = 'take'
  const r = await attempt(`Could not update ${props.name}`, () => templatesApi.takeUpdate(props.id, { sha: u.sha, keep: keep.value, apply: starts.value && apply.value }))
  busy.value = ''
  if (!r) return load()
  toast({ title: `${props.name} is up to date`, body: reached(r), tone: 'good' }, 5200)
  void refreshShelf()
  emit('saved')
}

async function skip() {
  const u = up.value
  if (!u || busy.value) return
  busy.value = 'skip'
  const ok = await attempt('Could not skip it', () => templatesApi.skipUpdate(props.id, u.sha).then(() => true))
  busy.value = ''
  if (!ok) return
  toast({ title: 'Skipped this version', body: 'You hear about it again when the next one is out.', tone: 'info' })
  void refreshShelf()
  go(`admin/templates/${props.id}`)
}
</script>

<template>
  <Panel v-if="error"><p class="flex flex-wrap items-center gap-2 text-[13px]"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ error }}</span><button type="button" class="btn btn-quiet h-8" @click="load">Try again</button></p></Panel>
  <Panel v-else-if="up === undefined"><div class="grid gap-4"><Bone v-for="i in 4" :key="i" class="h-3 w-64" /></div></Panel>
  <Panel v-else-if="!up"><p class="text-[13px]">This template is up to date with the store.</p></Panel>
  <Panel v-else flush>
    <template #head><h2 class="h2">New version in the store</h2></template>
    <template #actions><a :href="up.link" target="_blank" rel="noopener noreferrer" class="btn btn-quiet h-8"><Ico name="popout" class="text-[14px]" />See the file</a></template>
    <div class="grid gap-2 border-b border-line px-4 py-3.5 text-[13px] leading-[19px]">
      <p class="break-words">From {{ up.repo }} at {{ up.commit.slice(0, 7) }}{{ up.license ? `, ${up.license} licence` : ', no licence given' }}.</p>
      <p v-if="up.match.mine === null">The panel can not tell which differences are your own. Tick what you want to keep.</p>
      <p v-else-if="up.match.mine.length">Parts you changed yourself are kept, unless you untick them. For variables that means the ones you changed, new ones still come along.</p>
      <p v-for="n in up.notes" :key="n" class="flex items-start gap-2 break-words"><Ico name="info" class="mt-[3px] shrink-0 text-[14px]" />{{ n }}</p>
    </div>
    <Changes v-model:keep="keep" :changes="up.match.changes" :mine="up.match.mine" :choose="can" />
    <div v-if="can" class="grid gap-3 border-t border-line px-4 py-3.5">
      <Lost :changes="up.match.changes" :servers="up.match.servers" :keep="keep" :mine="up.match.mine" />
      <Check v-if="starts && up.match.servers" v-model="apply" label="Also change the start command and image of servers that still use the old ones" />
      <div class="flex flex-wrap items-center gap-2">
        <span class="min-w-0 flex-1 basis-[220px] text-[12.5px] leading-[18px]">{{ unsaved ? 'Save or discard your changes first.' : up.match.servers ? `${count(up.match.servers, 'server')} ${up.match.servers === 1 ? 'uses' : 'use'} this template. Nothing restarts by itself.` : 'No server uses this template yet.' }}</span>
        <button type="button" class="btn btn-quiet" :disabled="!!busy || up.skipped" @click="skip"><Spin v-if="busy === 'skip'" />{{ up.skipped ? 'Skipped' : 'Skip this version' }}</button>
        <button type="button" class="btn btn-primary" :disabled="!!busy || unsaved" @click="take"><Spin v-if="busy === 'take'" />Update template</button>
      </div>
    </div>
  </Panel>
</template>
