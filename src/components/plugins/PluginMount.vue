<script setup lang="ts">
import { computed, onErrorCaptured, ref, watch } from 'vue'
import Line from '../skel/Line.vue'
import NotYet from './PluginMissing.vue'
import PluginFailed from './PluginFailed.vue'
import PluginFrame from './PluginFrame.vue'
import RenderHost from './RenderHost.vue'
import { currentId } from '../../lib/app/data'
import { contextFor, ext, restartPlugin } from '../../lib/plugins/host'
import { parseKey, type Mountable } from '../../lib/plugins/registry'

const props = defineProps<{ entry?: Mountable; missing?: string }>()
const emit = defineEmits<{ hidden: [boolean] }>()

const tries = ref(0)
const failed = ref<string | null>(null)
const rt = computed(() => (props.entry ? ext.runtimes[props.entry.owner] : undefined))
const name = computed(() => rt.value?.info.name ?? props.entry?.owner ?? 'This plugin')
const where = computed(() => (props.entry && props.entry.mount.kind !== 'inline' ? props.entry.mount.where : undefined))
const key = computed(() => `${tries.value}:${where.value?.area === 'server' ? currentId.value : ''}`)
const ctx = computed(() => (props.entry && where.value ? contextFor(props.entry.owner, where.value) : null))
const owner = computed(() => (props.entry ? props.entry.owner : props.missing ? parseKey(props.missing)?.plugin : undefined))
const ownerRt = computed(() => (owner.value ? ext.runtimes[owner.value] : undefined))
const ownerFailed = computed(() => (ownerRt.value?.status === 'failed' ? (ownerRt.value.error ?? 'It stopped working.') : null))
const waiting = computed(() => !props.entry && !!props.missing && !!parseKey(props.missing) && (!ext.loaded || ext.runtimes[parseKey(props.missing)!.plugin]?.status === 'loading'))

watch(key, () => (failed.value = null))
watch(failed, (f) => f && emit('hidden', false))

function retry() {
  failed.value = null
  tries.value++
}

onErrorCaptured((e) => {
  failed.value = e instanceof Error ? e.message : String(e)
  return false
})
</script>

<template>
  <div v-if="waiting" class="grid gap-1 py-4" aria-busy="true">
    <Line class="w-1/3 text-[14px]" />
    <Line class="w-2/3 text-[14px]" />
  </div>
  <PluginFailed v-else-if="!entry && ownerFailed" :name="ownerRt?.info.name ?? 'This plugin'" :reason="ownerFailed" :retry="() => restartPlugin(owner!)" />
  <NotYet v-else-if="!entry || entry.mount.kind === 'inline'" />
  <PluginFailed v-else-if="failed" :name="name" :reason="failed" :retry="retry" :compact="where?.mode !== 'page'" />
  <PluginFrame v-else-if="entry.mount.kind === 'frame'" :key="key" :owner="entry.owner" :where="entry.mount.where" @retry="retry" @hidden="emit('hidden', $event)" />
  <RenderHost v-else-if="entry.mount.kind === 'render' && ctx" :key="key" :render="entry.mount.render" :ctx="ctx" :widget="where?.mode === 'widget'" @fail="failed = $event" @hidden="emit('hidden', $event)" />
  <component :is="entry.mount.component" v-else-if="entry.mount.kind === 'component'" :key="key" :ctx="ctx" />
</template>
