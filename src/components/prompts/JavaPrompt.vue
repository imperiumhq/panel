<script setup lang="ts">
import { computed, ref } from 'vue'
import PromptDialog from './PromptDialog.vue'
import Select from '../ui/Select.vue'
import { power } from '../../lib/mock'
import { close, done, neededJava, prompt } from '../../lib/prompts'
import { toast } from '../../lib/toast'
import { currentId } from '../../lib/app/data'
import { ApiError, live, message, titleFor } from '../../lib/api/client'
import { javaImage, promptsApi } from '../../lib/api/prompts'

const images = [
  { value: 21, label: 'Java 21', hint: 'ghcr.io/imperiumhq/java:21' },
  { value: 17, label: 'Java 17', hint: 'ghcr.io/imperiumhq/java:17' },
  { value: 16, label: 'Java 16', hint: 'ghcr.io/imperiumhq/java:16' },
  { value: 11, label: 'Java 11', hint: 'ghcr.io/imperiumhq/java:11' },
  { value: 8, label: 'Java 8', hint: 'ghcr.io/imperiumhq/java:8' },
]

const need = neededJava(prompt.line)
const java = ref(images[0]!.value)
const low = computed(() => java.value < need)
const busy = ref(false)

async function save() {
  if (busy.value || low.value) return
  busy.value = true
  if (live) {
    try {
      const id = currentId.value
      const { images: list } = await promptsApi.images(id)
      const pickd = javaImage(list, java.value)
      if (!pickd) throw new ApiError(422, 'no_image', `This server's template has no Java ${java.value} image. An admin can add one to the template.`)
      await promptsApi.setImage(id, pickd.image)
      done()
      toast({ title: `Switched to Java ${java.value}`, body: 'Starting with the new image' })
      power('start')
    } catch (e) {
      toast({ title: titleFor(e, `Could not switch to Java ${java.value}`), body: message(e), tone: 'bad' }, 5200)
    } finally {
      busy.value = false
    }
    return
  }
  setTimeout(() => {
    busy.value = false
    done()
    toast({ title: `Switched to Java ${java.value}`, body: 'Starting with the new image' })
    power('start')
  }, 800)
}
</script>

<template>
  <PromptDialog
    title="This server needs a newer Java"
    :body="`The server jar was built for Java ${need} or newer, but this server runs an older one. Pick an image and it starts again.`"
    icon="versions"
    confirm="Switch and start"
    busy-label="Switching"
    :busy="busy"
    :disabled="low"
    :error="low ? `Java ${java} is too old for this jar. Pick Java ${need} or newer.` : undefined"
    @later="close"
    @confirm="save"
  >
    <label class="mb-1.5 block text-[12.5px] font-medium">Docker image</label>
    <Select v-model="java" class="w-full" :options="images" />
  </PromptDialog>
</template>
