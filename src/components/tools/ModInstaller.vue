<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../Ico.vue'
import Empty from '../ui/Empty.vue'
import Modal from '../ui/Modal.vue'
import Panel from '../ui/Panel.vue'
import Seg from '../ui/Seg.vue'
import Select from '../ui/Select.vue'
import Toggle from '../ui/Toggle.vue'
import Check from '../../shell/ui/Check.vue'
import { size } from '../../lib/data'
import { gmodAddons, installedAddons, type GmodAddon } from '../../lib/steam'
import { toast } from '../../lib/toast'

type Installed = (typeof installedAddons)[number]

const tab = ref<'installed' | 'browse'>('installed')
const query = ref('')
const kind = ref<'all' | GmodAddon['kind']>('all')
const busy = ref<string | null>(null)
const removing = ref<Installed | null>(null)
const keepData = ref(true)

const byId = (id: string) => gmodAddons.find((a) => a.id === id)
const have = computed(() => new Set(installedAddons.map((i) => i.id)))
const outdated = computed(() => installedAddons.filter((i) => i.managed && byId(i.id) && byId(i.id)!.version !== i.version))
const dependents = (id: string) => installedAddons.filter((i) => byId(i.id)?.needs?.includes(id)).map((i) => byId(i.id)!.name)

const rows = computed(() => {
  const q = query.value.trim().toLowerCase()
  return installedAddons.filter((i) => !q || (byId(i.id)?.name ?? i.id).toLowerCase().includes(q))
})

const results = computed(() => {
  const q = query.value.trim().toLowerCase()
  return gmodAddons.filter((a) => (kind.value === 'all' || a.kind === kind.value) && (!q || a.name.toLowerCase().includes(q) || a.desc.toLowerCase().includes(q)))
})

function install(a: GmodAddon) {
  if (busy.value) return
  busy.value = a.id
  setTimeout(() => {
    busy.value = null
    const extra = (a.needs ?? []).filter((n) => !have.value.has(n))
    for (const id of [...extra, a.id]) {
      const at = installedAddons.find((i) => i.id === id)
      if (at) at.version = byId(id)!.version
      else installedAddons.push({ id, version: byId(id)!.version, enabled: true, managed: true })
    }
    const names = extra.map((n) => byId(n)!.name)
    toast({ title: `Installed ${a.name}`, body: names.length ? `Also installed ${names.join(' and ')}, which it needs. Restart to load them` : 'Restart the server to load it' })
  }, 1000)
}

function update(i: Installed) {
  const a = byId(i.id)
  if (a) install(a)
}

function updateAll() {
  if (busy.value) return
  busy.value = 'all'
  setTimeout(() => {
    busy.value = null
    const n = outdated.value.length
    for (const i of outdated.value) i.version = byId(i.id)!.version
    toast({ title: `Updated ${n} addon${n === 1 ? '' : 's'}`, body: 'Restart the server to load the new versions' })
  }, 1200)
}

function setEnabled(i: Installed, v: boolean) {
  i.enabled = v
  const name = byId(i.id)?.name ?? i.id
  toast({ title: `${v ? 'Enabled' : 'Disabled'} ${name}`, body: v ? 'It loads on the next restart' : 'Moved out of garrysmod/addons until you turn it back on' })
}

function remove() {
  const i = removing.value
  if (!i) return
  installedAddons.splice(installedAddons.indexOf(i), 1)
  removing.value = null
  toast({ title: `Removed ${byId(i.id)?.name ?? i.id}`, body: keepData.value ? 'Its data folder was kept' : 'Its data folder was deleted too' })
  keepData.value = true
}
</script>

<template>
  <Panel flush class="min-w-0">
    <template #head>
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Addons</h2>
      <span class="text-[12.5px] text-ink-2">Admin mods, DarkRP modules and tools, from GitHub into garrysmod/addons</span>
    </template>

    <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5 sm:px-4">
      <Seg v-model="tab" :options="[{ id: 'installed', label: 'Installed', count: installedAddons.length }, { id: 'browse', label: 'Browse' }]" />
      <label class="field field-wrap h-8 min-w-[160px] flex-1 text-ink-3">
        <Ico name="search" class="text-[14px]" />
        <input v-model="query" :placeholder="tab === 'browse' ? 'Search addons' : 'Search installed'" class="text-[13px] text-ink placeholder:text-ink-3" />
      </label>
      <Select
        v-if="tab === 'browse'"
        v-model="kind"
        class="w-[150px]"
        align="right"
        :options="[
          { value: 'all', label: 'Everything' },
          { value: 'Admin', label: 'Admin' },
          { value: 'DarkRP', label: 'DarkRP' },
          { value: 'Building', label: 'Building' },
          { value: 'Tools', label: 'Tools' },
          { value: 'Logs', label: 'Logs' },
        ]"
      />
      <button v-else-if="outdated.length" class="btn btn-quiet" :disabled="!!busy" @click="updateAll">
        <span v-if="busy === 'all'" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
        <Ico v-else name="update" class="text-[14px]" />Update {{ outdated.length }}
      </button>
    </div>

    <template v-if="tab === 'installed'">
      <Empty v-if="!rows.length" :title="query ? `Nothing matches “${query}”` : 'No addons yet'" :body="query ? 'Search by name.' : 'Find ULX, DarkRP modules and more under Browse.'" />
      <div class="divide-y divide-line">
        <div v-for="i in rows" :key="i.id" class="flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-4">
          <div class="min-w-0 flex-1">
            <div class="flex items-baseline gap-2">
              <span class="truncate text-[13.5px] font-medium" :class="!i.enabled && 'text-ink-2'">{{ byId(i.id)?.name ?? i.id }}</span>
              <span v-if="i.version" class="num shrink-0 text-[12px] text-ink-2">v{{ i.version }}</span>
            </div>
            <p class="truncate text-[12.5px] text-ink-2">
              <span class="font-mono text-[12px]">addons/{{ byId(i.id)?.folder ?? i.id }}</span>
              <template v-if="byId(i.id)"> · {{ size(byId(i.id)!.size) }}</template>
            </p>
            <p v-if="!i.managed" class="mt-0.5 text-[12px] text-ink-2">Added by hand, so updates are up to you</p>
            <p v-else-if="byId(i.id)!.version !== i.version" class="mt-0.5 text-[12px] text-accent">v{{ byId(i.id)!.version }} is out</p>
            <p v-else-if="!i.enabled" class="mt-0.5 text-[12px] text-ink-2">Disabled</p>
          </div>
          <button v-if="i.managed && byId(i.id)!.version !== i.version" class="btn btn-quiet h-8 shrink-0" :disabled="!!busy" @click="update(i)">
            <span v-if="busy === i.id" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            Update
          </button>
          <Toggle :model-value="i.enabled" @update:model-value="setEnabled(i, $event)" />
          <button class="icon-btn" title="Remove" @click="removing = i"><Ico name="trash" class="text-[15px]" /></button>
        </div>
      </div>
    </template>

    <template v-else>
      <Empty v-if="!results.length" :title="`Nothing matches “${query}”`" body="Try ULX, DarkRP or Wiremod." />
      <div class="divide-y divide-line">
        <div v-for="a in results" :key="a.id" class="flex items-center gap-3 px-3 py-3 sm:gap-4 sm:px-4">
          <div class="min-w-0 flex-1">
            <div class="flex items-baseline gap-2">
              <span class="truncate text-[13.5px] font-medium">{{ a.name }}</span>
              <span class="num shrink-0 text-[12px] text-ink-2">v{{ a.version }}</span>
            </div>
            <p class="text-[12.5px] leading-[18px] text-ink-2 [text-wrap:pretty]">{{ a.desc }}</p>
            <p class="mt-0.5 truncate text-[12px] text-ink-2">
              by {{ a.author }} · {{ a.kind }}<template v-if="a.needs"> · Needs {{ a.needs.map((n) => byId(n)!.name).join(', ') }}</template>
            </p>
          </div>
          <span v-if="have.has(a.id)" class="flex shrink-0 items-center gap-1 text-[12.5px] text-ink-2"><Ico name="check" class="text-[13px] text-good" />Installed</span>
          <button v-else class="btn btn-quiet h-8 shrink-0" :disabled="!!busy" @click="install(a)">
            <span v-if="busy === a.id" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            {{ busy === a.id ? 'Installing' : 'Install' }}
          </button>
        </div>
      </div>
    </template>

    <Modal v-if="removing" :title="`Remove ${byId(removing.id)?.name ?? removing.id}?`" body="Deletes its folder from garrysmod/addons. It stops loading on the next restart." @close="removing = null">
      <p v-if="dependents(removing.id).length" class="mb-3 flex items-start gap-2 text-[13px] leading-[19px]">
        <Ico name="warning" class="mt-0.5 shrink-0 text-[14px] text-warn" />
        <span>{{ dependents(removing.id).join(' and ') }} need{{ dependents(removing.id).length === 1 ? 's' : '' }} this and will stop working.</span>
      </p>
      <Check v-model="keepData" hint="Ranks, bans and settings in garrysmod/data">Keep its data</Check>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="remove"><Ico name="trash" class="text-[14px]" />Remove</button>
      </template>
    </Modal>
  </Panel>
</template>
