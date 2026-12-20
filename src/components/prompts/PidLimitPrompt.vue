<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../Ico.vue'
import PromptDialog from './PromptDialog.vue'
import { current } from '../../lib/app/data'
import { power } from '../../lib/runtime'
import { close, done, isAdmin } from '../../lib/prompts'

const admin = computed(() => isAdmin())
const snippet = 'docker:\n  container_pid_limit: 2048'
const copied = ref(false)

function copy() {
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
  navigator.clipboard?.writeText(snippet).catch(() => (copied.value = false))
}

function start() {
  done()
  power('start')
}
</script>

<template>
  <PromptDialog
    title="The server hit its process limit"
    :body="admin ? 'It tried to start more threads than the node allows, so it stopped. Raise the limit in the node config, then restart the node service.' : 'It tried to start more threads than this node allows, so it stopped. Only your host can raise the limit.'"
    icon="cpu"
    tone="bad"
    :width="460"
    @later="close"
  >
    <template v-if="admin">
      <p class="mb-1.5 text-[12.5px] font-medium">In config.yml on {{ current().node }}</p>
      <button class="copyable group !mx-0 flex w-full items-start gap-2 rounded-[var(--r-inner)] bg-well !px-3 !py-2.5 text-left" @click="copy">
        <pre class="min-w-0 flex-1 overflow-x-auto font-mono text-[12.5px] leading-[19px]">{{ snippet }}</pre>
        <Ico :name="copied ? 'check' : 'copy'" class="mt-0.5 shrink-0 text-[14px] text-ink-2 group-hover:text-ink" />
      </button>
      <p class="mt-2 text-[12.5px] leading-[19px] text-ink-2">The default is 512. Modded Minecraft and big FiveM servers often need 1024 to 2048.</p>
    </template>
    <p v-else class="text-[13px] leading-[20px] text-ink-2">Send them this: the container hit <span class="font-mono">container_pid_limit</span> on {{ current().node }}.</p>
    <template #foot>
      <button class="btn btn-quiet h-8" @click="close">Not now</button>
      <button class="btn btn-primary ml-auto h-8" @click="start"><Ico name="play" class="text-[13px]" />Start again</button>
    </template>
  </PromptDialog>
</template>
