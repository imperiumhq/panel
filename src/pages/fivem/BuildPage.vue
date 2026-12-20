<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import RadioDot from '../../shell/ui/RadioDot.vue'
import { artifacts, fivem, gameBuilds } from '../../lib/fivem'
import { toast } from '../../lib/toast'

const pick = ref<typeof fivem.artifact>(fivem.artifact)
const changed = computed(() => pick.value !== fivem.artifact)
const confirming = ref(false)
const rec = artifacts.find((a) => a.channel === 'Recommended')!
const latest = artifacts.find((a) => a.channel === 'Latest')!

const label = (v: typeof fivem.artifact) => (v === 'recommended' ? `Recommended, now ${rec.build}` : v === 'latest' ? `Latest, now ${latest.build}` : `Build ${v}`)

function save() {
  fivem.artifact = pick.value
  confirming.value = false
  toast({ title: 'Server build saved', body: 'Reinstall to download it. Resources and server.cfg are kept.' })
}

const build = ref(fivem.gameBuild)
function saveBuild(v: number) {
  build.value = v
  fivem.gameBuild = v
  toast({ title: v ? `Game build ${v} enforced` : 'Game build not enforced', body: v ? 'Players join on this DLC build after a restart' : 'Removed sv_enforceGameBuild from server.cfg' })
}
</script>

<template>
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
    <Panel title="Server build" flush>
      <template #head>
        <span class="text-[12.5px] text-ink-3">FXServer for Linux, from the Cfx.re build list</span>
      </template>
      <div class="divide-y divide-line">
        <button
          v-for="opt in [
            { v: 'recommended' as const, name: 'Always the recommended build', sub: `Updates when Cfx.re marks a new one. Now ${rec.build}, txAdmin ${rec.txadmin}.` },
            { v: 'latest' as const, name: 'Always the latest build', sub: `Newest fixes first, sometimes new bugs. Now ${latest.build}.` },
          ]"
          :key="opt.v"
          class="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]"
          @click="pick = opt.v"
        >
          <RadioDot :on="pick === opt.v" />
          <span class="min-w-0 flex-1">
            <span class="block text-[13.5px] font-medium">{{ opt.name }}</span>
            <span class="block text-[12.5px] text-ink-3">{{ opt.sub }}</span>
          </span>
          <span v-if="fivem.artifact === opt.v" class="text-[12px] text-ink-3">Current</span>
        </button>
        <div class="px-4 pb-1 pt-3.5 text-[12px] text-ink-3">Or stay on one build</div>
        <button
          v-for="a in artifacts"
          :key="a.build"
          class="flex w-full items-center gap-3.5 px-4 py-2.5 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]"
          @click="pick = a.build"
        >
          <RadioDot :on="pick === a.build" />
          <span class="num w-14 text-[13.5px] font-medium">{{ a.build }}</span>
          <span class="w-28 text-[12.5px]" :class="a.channel === 'Recommended' ? 'text-good' : a.channel === 'Latest' ? 'text-accent' : 'text-ink-3'">{{ a.channel }}</span>
          <span class="hidden flex-1 text-[12.5px] text-ink-3 sm:block">txAdmin {{ a.txadmin }}</span>
          <span class="ml-auto text-[12.5px] text-ink-3">{{ a.ago }}</span>
          <span v-if="fivem.artifact === a.build" class="text-[12px] text-ink-3">Current</span>
        </button>
      </div>
      <template #foot>
        <span class="px-2 text-[12.5px] text-ink-3">{{ changed ? `Switching to: ${label(pick)}` : `Running: ${label(fivem.artifact)}` }}</span>
        <button class="btn btn-quiet ml-auto h-8" :disabled="!changed" @click="pick = fivem.artifact">Undo</button>
        <button class="btn btn-primary h-8" :disabled="!changed" @click="confirming = true">Save</button>
      </template>
    </Panel>

    <div class="grid h-max gap-4">
      <Panel title="Game build">
        <p class="mb-3 text-[12.5px] leading-[19px] text-ink-2">Which GTA V update players load. Newer builds unlock DLC cars, clothes and map parts. Everyone joins on this build.</p>
        <Select :model-value="build" :options="gameBuilds" searchable @update:model-value="(v) => saveBuild(v as number)" />
      </Panel>
      <Panel title="How updates work">
        <ul class="grid gap-2.5 text-[12.5px] leading-[19px] text-ink-2">
          <li class="flex gap-2.5"><Ico name="download" class="mt-0.5 shrink-0 text-[14px] text-ink-3" />A new build downloads when you reinstall. It takes about a minute.</li>
          <li class="flex gap-2.5"><Ico name="lock" class="mt-0.5 shrink-0 text-[14px] text-ink-3" />Resources, server.cfg and the txAdmin data are kept.</li>
          <li class="flex gap-2.5"><Ico name="backups" class="mt-0.5 shrink-0 text-[14px] text-ink-3" />A backup is taken first, so you can go back.</li>
        </ul>
      </Panel>
    </div>

    <Modal v-if="confirming" :title="`Switch to ${label(pick)}?`" body="The new build downloads on the next reinstall. Your resources, server.cfg and txAdmin data stay as they are." @close="confirming = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="confirming = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="save">Save build</button>
      </template>
    </Modal>
  </div>
</template>
