<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Line from '../skel/Line.vue'
import PluginFailed from './PluginFailed.vue'
import { ext, frameFor, frames, unsubscribe } from '../../lib/plugins/host'
import type { Bridge } from '../../lib/plugins/frame'
import type { Where } from '../../lib/plugins/registry'

const props = defineProps<{ owner: string; where: Where }>()
const emit = defineEmits<{ retry: []; hidden: [boolean] }>()

const el = ref<HTMLIFrameElement>()
const height = ref(0)
const ready = ref(false)
const failed = ref<string | null>(null)
const rt = computed(() => ext.runtimes[props.owner])
const name = computed(() => rt.value?.info.name ?? props.owner)
const page = computed(() => props.where.mode === 'page')
const size = computed(() => (page.value ? Math.max(240, height.value) : ready.value && height.value ? height.value : Math.max(72, height.value)))
const shown = ref<boolean | null>(null)
const hidden = computed(() => props.where.mode === 'widget' && !failed.value && (shown.value === false || (shown.value === null && ready.value && height.value === 0)))
watch(hidden, (v) => emit('hidden', v))
let bridge: Bridge | null = null

onMounted(() => {
  const r = rt.value
  if (!r || !el.value) return void (failed.value = 'The plugin is not running.')
  bridge = frameFor(r, el.value, props.where, {
    onReady: () => (ready.value = true),
    onFail: (m) => (failed.value = m),
    onSize: (h) => (height.value = h),
    onVisible: (v) => (shown.value = v),
  })
  frames.add(bridge)
  void bridge.start()
})

onBeforeUnmount(() => {
  if (!bridge) return
  bridge.stop()
  frames.delete(bridge)
  unsubscribe(bridge)
})
</script>

<template>
  <PluginFailed v-if="failed" :name="name" :reason="failed" :retry="() => emit('retry')" :compact="where.mode !== 'page'" />
  <div v-else class="relative">
    <div v-if="!ready" class="absolute inset-x-0 top-0 grid gap-1 px-4 py-3.5" aria-hidden="true">
      <Line class="w-1/3 text-[13px]" />
      <Line class="w-2/3 text-[13px]" />
      <Line v-if="where.mode === 'page'" class="w-1/2 text-[13px]" />
    </div>
    <iframe
      ref="el"
      :title="name"
      class="block w-full border-0 bg-transparent transition-opacity duration-150"
      :class="ready ? 'opacity-100' : 'opacity-0'"
      :style="{ height: `${size}px` }"
    />
  </div>
</template>
