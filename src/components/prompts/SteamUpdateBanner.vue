<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../Ico.vue'
import Modal from '../ui/Modal.vue'
import Spin from '../../shell/ui/Spin.vue'
import { current } from '../../lib/app/data'
import { power, state } from '../../lib/mock'
import { steamFor } from '../../lib/prompts'
import { toast } from '../../lib/toast'

const info = computed(() => steamFor())
const show = computed(() => !!info.value && info.value.latest > info.value.installed && !info.value.hidden)
const asking = ref(false)
const games: Record<string, string> = { rust: 'Rust', gmod: 'Garry’s Mod', valheim: 'Valheim', palworld: 'Palworld', terraria: 'Terraria', cs2: 'Counter-Strike 2', ark: 'ARK', '7dtd': '7 Days to Die', dayz: 'DayZ' }
const game = computed(() => games[current().game] ?? 'game')

function ask() {
  if (!info.value || info.value.busy) return
  if (state.online.length) asking.value = true
  else run()
}

function run() {
  const i = info.value
  if (!i || i.busy) return
  asking.value = false
  i.busy = true
  setTimeout(() => {
    i.installed = i.latest
    i.busy = false
    toast({ title: 'Update installed', body: i.autoUpdate ? 'Restarted, the update ran on start.' : 'Reinstalled. Your saves and configs are kept.' })
  }, i.autoUpdate ? 2600 : 3400)
  power('restart')
}
</script>

<template>
  <div v-if="show && info" class="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-3 py-2.5">
    <Ico name="update" class="shrink-0 text-[15px] text-accent" />
    <p class="min-w-0 flex-1 basis-[260px] text-[13px] leading-[19px]">
      <span class="font-medium">A {{ game }} update is out on Steam.</span>
      <span class="text-ink-2"> Build <span class="num font-mono">{{ info.installed }}</span> to <span class="num font-mono">{{ info.latest }}</span>.</span>
    </p>
    <div class="flex items-center gap-1.5 max-sm:ml-[27px]">
      <button class="btn btn-quiet h-7 px-2.5 text-[12.5px]" :disabled="info.busy" @click="info.hidden = true">Later</button>
      <button class="btn btn-primary h-7 px-2.5 text-[12.5px]" :disabled="info.busy" @click="ask">
        <Spin v-if="info.busy" :size="12" />{{ info.busy ? 'Updating' : 'Update now' }}
      </button>
    </div>
  </div>

  <Modal v-if="asking && info" title="Update now?" :body="`${state.online.length} player${state.online.length === 1 ? ' is' : 's are'} online. ${info.autoUpdate ? 'The server restarts and updates on start.' : 'The server reinstalls the game files. Saves and configs are kept.'} It takes a few minutes.`" @close="asking = false">
    <template #foot>
      <button class="btn btn-quiet h-8" @click="asking = false">Cancel</button>
      <button class="btn btn-primary ml-auto h-8" @click="run">Update and restart</button>
    </template>
  </Modal>
</template>
