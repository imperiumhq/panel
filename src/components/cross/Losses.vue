<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../Ico.vue'
import Check from '../../shell/ui/Check.vue'
import { message } from '../../lib/api/client'
import { size } from '../../lib/data'
import { goesWith, lockedIn, lockedText, type Loss } from '../../lib/losses'

const props = defineProps<{ load: () => Promise<Loss[]> }>()
const emit = defineEmits<{ ready: [list: Loss[]] }>()
const agreed = defineModel<boolean>({ required: true })

const list = ref<Loss[]>([])
const loading = ref(true)
const error = ref('')
const locked = computed(() => lockedIn(list.value))

async function look() {
  loading.value = true
  error.value = ''
  agreed.value = false
  try {
    list.value = await props.load()
    agreed.value = !locked.value
    emit('ready', list.value)
  } catch (e) {
    error.value = message(e)
  } finally {
    loading.value = false
  }
}
onMounted(look)
defineExpose({ look })
</script>

<template>
  <div class="mb-4 text-[13px] leading-[20px]">
    <p v-if="loading" class="flex items-center gap-2 text-ink-2" role="status"><span class="size-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />Looking at what goes with it</p>
    <div v-else-if="error" class="flex flex-wrap items-center gap-2" role="alert"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ error }}</span><button type="button" class="btn btn-quiet h-7 text-[12px]" @click="look">Try again</button></div>
    <template v-else>
      <p class="text-ink-2">This is deleted for good:</p>
      <ul class="num mt-1 list-disc pl-5 marker:text-ink-2">
        <li v-for="x in goesWith(list, size)" :key="x" class="break-words">{{ x }}</li>
      </ul>
      <Check v-if="locked" v-model="agreed" class="mt-3" :label="lockedText(locked)" :hint="locked === 1 ? 'Someone locked it so it would stay. Download it first if you still need it.' : 'Someone locked them so they would stay. Download them first if you still need them.'" />
    </template>
  </div>
</template>
