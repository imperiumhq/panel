<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import { loadTurnstile } from '../../lib/turnstile'

const props = defineProps<{ siteKey: string; action: 'login' | 'signup' | 'forgot' }>()
const token = defineModel<string>({ required: true })
const box = ref<HTMLElement>()
const problem = ref('')
let id = ''
let gone = false
let widget: Awaited<ReturnType<typeof loadTurnstile>> | null = null

async function show() {
  problem.value = ''
  try {
    widget = await loadTurnstile()
  } catch {
    problem.value = 'The bot check did not load. An ad blocker or your network may stop it.'
    return
  }
  if (gone || !box.value) return
  id = widget.render(box.value, {
    sitekey: props.siteKey,
    action: props.action,
    theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
    size: 'flexible',
    callback: (t) => ((token.value = t), (problem.value = '')),
    'expired-callback': () => (token.value = ''),
    'error-callback': () => ((token.value = ''), (problem.value = 'The bot check could not start here. Reload the page, or tell an admin.'), true),
  })
}

function reset() {
  token.value = ''
  if (widget && id) widget.reset(id)
}
defineExpose({ reset })

onMounted(show)
onBeforeUnmount(() => {
  gone = true
  if (widget && id) widget.remove(id)
})
</script>

<template>
  <div class="grid gap-1.5">
    <div ref="box" class="min-h-[65px] w-full" />
    <p v-if="problem" class="flex items-start gap-1.5 text-[12px] leading-[17px] text-bad">
      <Ico name="info" class="mt-px text-[13px]" />
      <span>{{ problem }} <button v-if="!id" type="button" class="font-medium text-ink hover:text-accent" @click="show">Try again</button></span>
    </p>
  </div>
</template>
