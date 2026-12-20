<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Toggle from '../../components/ui/Toggle.vue'
import RadioDot from '../../shell/ui/RadioDot.vue'
import { frameworks, rust, type Framework } from '../../lib/rust'
import { toast } from '../../lib/toast'

const pick = ref<Framework>(rust.framework)
const changed = computed(() => pick.value !== rust.framework)
const asking = ref(false)
const installing = ref(false)
const nameOf = (f: Framework) => frameworks.find((x) => x.id === f)!.name
const onDisk = computed(() => [rust.onDisk.oxide && 'Oxide', rust.onDisk.carbon && 'Carbon'].filter(Boolean).join(' and ') || 'No framework files')

function apply() {
  asking.value = false
  installing.value = true
  setTimeout(() => {
    rust.framework = pick.value
    rust.variable = pick.value
    rust.onDisk.oxide = pick.value === 'oxide'
    rust.onDisk.carbon = pick.value.startsWith('carbon')
    installing.value = false
    toast({ title: `${nameOf(pick.value)} is set`, body: pick.value === 'vanilla' ? 'Plugins stop loading after the next restart' : 'Downloaded and merged into the server. Restart to load it.' })
  }, 1400)
}

const ready = computed(() => rust.framework !== 'vanilla')
function setExt(id: string, v: boolean) {
  const e = rust.extensions.find((x) => x.id === id)!
  e.installed = v
  toast({ title: v ? `${e.name} added` : `${e.name} removed`, body: 'Takes effect on the next restart' })
}
</script>

<template>
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
    <Panel title="Plugin framework" flush>
      <template #head>
        <span class="text-[12.5px] text-ink-3">On disk: {{ onDisk }}</span>
      </template>
      <div class="divide-y divide-line">
        <button v-for="f in frameworks" :key="f.id" class="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" @click="pick = f.id">
          <RadioDot :on="pick === f.id" />
          <span class="min-w-0 flex-1">
            <span class="block text-[13.5px] font-medium">{{ f.name }}</span>
            <span class="block text-[12.5px] text-ink-3">{{ f.note }}</span>
          </span>
          <span v-if="rust.framework === f.id" class="text-[12px] text-ink-3">Current</span>
        </button>
      </div>
      <template #foot>
        <span v-if="installing" class="flex items-center gap-2 px-2 text-[12.5px] text-ink-2">
          <span class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
          Downloading {{ nameOf(pick) }}
        </span>
        <span v-else class="px-2 text-[12.5px] text-ink-3">Sets the FRAMEWORK option and installs the latest release.</span>
        <button class="btn btn-primary ml-auto h-8" :disabled="!changed || installing" @click="asking = true">Switch</button>
      </template>
    </Panel>

    <Panel title="Extensions" flush class="h-max">
      <div class="divide-y divide-line">
        <label v-for="e in rust.extensions" :key="e.id" class="flex cursor-pointer items-center gap-4 px-4 py-3.5" :class="!ready && 'pointer-events-none opacity-45'">
          <span class="min-w-0 flex-1">
            <span class="block text-[13px] font-medium">{{ e.name }}</span>
            <span class="block text-[12.5px] text-ink-3">{{ e.desc }}</span>
          </span>
          <Toggle :model-value="e.installed" :disabled="!ready" @update:model-value="(v: boolean) => setExt(e.id, v)" />
        </label>
      </div>
      <p class="border-t border-line px-4 py-3 text-[12px] leading-[18px] text-ink-3">
        <template v-if="ready">Saved to {{ rust.framework === 'oxide' ? 'RustDedicated_Data/Managed' : 'carbon/extensions' }}.</template>
        <template v-else>Extensions need Oxide or Carbon.</template>
      </p>
    </Panel>

    <Modal v-if="asking" :title="`Switch to ${nameOf(pick)}?`" :body="pick === 'vanilla' ? 'Plugins stop loading. Their files stay, so you can switch back later.' : 'Downloads the latest release and merges it into the server. Your plugins, configs and data are kept.'" @close="asking = false">
      <p v-if="pick.startsWith('carbon') && rust.framework === 'oxide'" class="text-[12.5px] leading-[19px] text-ink-2">
        <Ico name="check" class="mr-1 inline text-[13px] text-good" />Carbon runs your Oxide plugins as they are.
      </p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="asking = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="apply">Switch</button>
      </template>
    </Modal>
  </div>
</template>
