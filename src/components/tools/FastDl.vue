<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../Ico.vue'
import Modal from '../ui/Modal.vue'
import Panel from '../ui/Panel.vue'
import { size } from '../../lib/data'
import { fastdl, fastdlUrl } from '../../lib/steam'
import { toast } from '../../lib/toast'
import { live } from '../../lib/api/settings'

const asking = ref(false)
const busy = ref(false)
const copied = ref(false)
const url = computed(() => fastdlUrl())

function copy() {
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
  navigator.clipboard?.writeText(url.value).catch(() => (copied.value = false))
}

function flip() {
  if (busy.value) return
  busy.value = true
  const on = !fastdl.enabled
  setTimeout(() => {
    busy.value = false
    asking.value = false
    fastdl.enabled = on
    if (on) fastdl.token = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10)
    toast(on ? { title: 'FastDL is on', body: 'Wrote sv_downloadurl to server.cfg. Restart to use it' } : { title: 'FastDL is off', body: 'Removed sv_downloadurl. Players download from the server again' })
  }, 900)
}
</script>

<template>
  <Panel flush class="min-w-0">
    <template #head>
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">FastDL</h2>
      <span class="text-[12.5px] text-ink-2">Players download maps and models over the web, not the game port</span>
    </template>
    <template v-if="!live" #actions>
      <button class="btn" :class="fastdl.enabled ? 'btn-quiet' : 'btn-primary'" @click="asking = true">{{ fastdl.enabled ? 'Turn off' : 'Turn on' }}</button>
    </template>

    <div v-if="live" class="flex items-start gap-2.5 px-4 py-3.5 text-[13px] leading-[19px]">
      <Ico name="info" class="mt-0.5 shrink-0 text-[14px] text-ink-2" />
      <span>This panel doesn't host FastDL yet. Point sv_downloadurl in server.cfg at your own web host for now.</span>
    </div>
    <div v-else class="flex items-start gap-2.5 px-4 py-3.5 text-[13px] leading-[19px]">
      <Ico :name="fastdl.enabled ? 'check' : 'info'" class="mt-0.5 shrink-0 text-[14px]" :class="fastdl.enabled ? 'text-good' : 'text-ink-2'" />
      <span v-if="fastdl.enabled">On. Players have pulled <span class="num">{{ size(fastdl.served) }}</span> through it this month.</span>
      <span v-else>Off. Joining players download custom content from the game server at about 20 KB/s.</span>
    </div>

    <div v-if="fastdl.enabled && !live" class="divide-y divide-line border-t border-line">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-[13px]">
        <span class="w-28 shrink-0 text-ink-2">Download URL</span>
        <button class="copyable group flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-[6px] font-mono text-[12.5px]" title="Copy" @click="copy">
          <span class="truncate">{{ url }}</span>
          <Ico :name="copied ? 'check' : 'copy'" class="shrink-0 text-[14px] text-ink-2 group-hover:text-ink" :class="copied && '!text-good'" />
        </button>
      </div>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-[13px]">
        <span class="w-28 shrink-0 text-ink-2">Set in</span>
        <span class="min-w-0 flex-1 break-all font-mono text-[12.5px]">{{ fastdl.config }}</span>
      </div>
      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-3 text-[13px]">
        <span class="w-28 shrink-0 text-ink-2">Folders</span>
        <span class="min-w-0 flex-1 font-mono text-[12.5px] leading-[19px]">{{ fastdl.folders.join(', ') }}</span>
      </div>
      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-3 text-[13px]">
        <span class="w-28 shrink-0 text-ink-2">File types</span>
        <span class="min-w-0 flex-1 font-mono text-[12.5px] leading-[19px]">{{ fastdl.extensions.join(' ') }}</span>
      </div>
      <p class="px-4 py-3 text-[12.5px] leading-[19px] text-ink-2">Turning FastDL off and on again makes a new link, so old links stop working.</p>
    </div>

    <Modal
      v-if="asking"
      :title="fastdl.enabled ? 'Turn off FastDL?' : 'Turn on FastDL?'"
      :body="
        fastdl.enabled
          ? 'The link stops working straight away. Players download content from the game server again, which is much slower.'
          : 'Files in the folders below become downloadable by anyone with the link. Only content files are served, never configs or Lua.'
      "
      @close="asking = false"
    >
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="busy" @click="asking = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="busy" @click="flip">
          <span v-if="busy" class="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          {{ fastdl.enabled ? 'Turn off' : 'Turn on' }}
        </button>
      </template>
    </Modal>
  </Panel>
</template>
