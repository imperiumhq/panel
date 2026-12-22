<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../Ico.vue'
import PromptDialog from './PromptDialog.vue'
import { current, currentId } from '../../lib/app/data'
import { go } from '../../lib/app/route'
import { power } from '../../lib/runtime'
import { close, done, isAdmin } from '../../lib/prompts'

const admin = computed(() => isAdmin())
const id = currentId.value

function open() {
  done()
  go(`admin/servers/${id}`)
}

function start() {
  done()
  power('start', id)
}
</script>

<template>
  <PromptDialog
    title="The server hit its process limit"
    :body="admin ? 'It tried to start more threads than it is allowed, so it stopped. Raise the process limit of this server, then start it again.' : 'It tried to start more threads than it is allowed, so it stopped. Only your host can raise the limit.'"
    icon="cpu"
    tone="bad"
    :width="460"
    @later="close"
  >
    <p class="text-[13px] leading-[20px] text-ink-2">{{ admin ? 'Modded Minecraft and big FiveM servers often need 1024 to 2048.' : `Send them this: ${current().name} on ${current().node} ran out of processes and needs a higher limit.` }}</p>
    <template #foot>
      <button class="btn btn-quiet h-8" @click="close">Not now</button>
      <button v-if="admin" class="btn btn-quiet ml-auto h-8" @click="open">Open in admin</button>
      <button class="btn btn-primary h-8" :class="!admin && 'ml-auto'" @click="start"><Ico name="play" class="text-[13px]" />Start again</button>
    </template>
  </PromptDialog>
</template>
