<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import AddonIcon from '../../components/ui/AddonIcon.vue'
import Empty from '../../components/ui/Empty.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import { current } from '../../lib/app/data'
import { ago, compact, size } from '../../lib/data'
import { datapackFile, datapacks, gameVersion, gameVersions, searchDatapacks, type Datapack, type PackHit } from '../../lib/mcextra'
import { send, state } from '../../lib/mock'
import { go } from '../../lib/nav'
import { worlds } from '../../lib/server'
import { toast } from '../../lib/toast'
import { live as apiLive, message, nodeDown, titleFor } from '../../lib/api/client'
import { contentApi, type Item } from '../../lib/api/content'

type Row = Datapack & { rowId?: string; path?: string; projectId?: string }
const rows = ref<Item[]>([])
const loadError = ref('')
async function loadRows() {
  if (!apiLive) return
  loadError.value = ''
  try {
    rows.value = await contentApi.list(current().id, 'datapack')
  } catch (e) {
    rows.value = []
    loadError.value = message(e)
  }
}
watch(() => current().id, loadRows, { immediate: true })
const fail = (e: unknown, what: string) => toast({ title: titleFor(e, what), body: nodeDown(e) ? 'Nothing changed on the server. Try again once the node is back.' : message(e), tone: 'bad' }, 5200)

const bedrock = computed(() => current().loader === 'bedrock')
const proxy = computed(() => ['velocity', 'bungeecord', 'waterfall'].includes(current().loader))
const running = computed(() => state.power === 'running')

const worldList = computed(() =>
  apiLive ? [...new Set(['world', ...rows.value.map((r) => r.world ?? 'world')])].map((name) => ({ name, isDefault: name === 'world' })) : worlds.filter((w) => w.dim === 'overworld' || w.dim === 'custom'),
)
const world = ref(worldList.value.find((w) => w.isDefault)?.name ?? worldList.value[0]?.name ?? 'world')
const worldOptions = computed(() => worldList.value.map((w) => ({ value: w.name, label: w.name, hint: w.isDefault ? 'Active world' : undefined })))
const toRow = (r: Item): Row => ({ id: r.id, rowId: r.id, name: r.name, file: r.path.endsWith('.zip'), size: 0, ago: 0, enabled: r.enabled, desc: r.versionName ? `Version ${r.versionName}` : '', slug: r.projectId, projectId: r.projectId, path: r.path })
const list = computed<Row[]>(() => (apiLive ? rows.value.filter((r) => (r.world ?? 'world') === world.value).map(toRow) : (datapacks[world.value] ?? [])))
const pending = ref(false)

const detected = computed(() => gameVersion(current().version, current().loader))
const version = ref<string>(detected.value ?? 'pick')
const versionOptions = computed(() => [
  ...(detected.value ? [] : [{ value: 'pick', label: 'Pick a version' }]),
  ...gameVersions.map((v) => ({ value: v, label: v, hint: v === detected.value ? 'This server' : undefined })),
])
const versionFilter = computed(() => (version.value === 'pick' ? undefined : version.value))

const query = ref('')
const hits = ref<PackHit[]>([])
const total = ref(0)
const live = ref(true)
const searching = ref(false)
const more = ref(false)
let token = 0
async function search(append = false) {
  const mine = ++token
  if (append) more.value = true
  else searching.value = true
  const r = await searchDatapacks(query.value.trim(), versionFilter.value, append ? hits.value.length : 0)
  if (mine !== token) return
  hits.value = append ? [...hits.value, ...r.hits] : r.hits
  total.value = r.total
  live.value = r.live
  searching.value = false
  more.value = false
}
let timer: ReturnType<typeof setTimeout> | undefined
watch(query, () => {
  clearTimeout(timer)
  timer = setTimeout(() => search(), 300)
})
watch(version, () => search())
search()

const slugs = computed(() => new Set(list.value.map((d) => d.slug).filter(Boolean)))
const has = (p: PackHit) => slugs.value.has(p.slug) || slugs.value.has(p.id)
const installing = ref<string | null>(null)
async function installLive(p: PackHit) {
  installing.value = p.slug
  const target = world.value
  try {
    const file = await datapackFile(p, versionFilter.value)
    const r = await contentApi.install(current().id, { kind: 'datapack', source: 'modrinth', projectId: p.slug, versionId: file?.id, world: target })
    await loadRows()
    pending.value = true
    toast({ title: `${p.name} added to ${target}`, body: `${r.item.path} is in place. Reload to load it.` })
  } catch (e) {
    fail(e, `Could not add ${p.name}`)
  } finally {
    installing.value = null
  }
}
async function install(p: PackHit) {
  if (installing.value || has(p)) return
  if (apiLive) return installLive(p)
  installing.value = p.slug
  const target = world.value
  const [file] = await Promise.all([datapackFile(p, versionFilter.value), new Promise((r) => setTimeout(r, 700))])
  installing.value = null
  if (!file) {
    toast({ title: `No ${versionFilter.value ?? ''} download for ${p.name}`.replace('  ', ' '), body: 'Try another Minecraft version', tone: 'bad' })
    return
  }
  ;(datapacks[target] ??= []).unshift({ id: `${p.slug}-${Date.now()}`, name: p.name, file: true, size: file.size, ago: 0, enabled: true, desc: p.desc, icon: p.icon, slug: p.slug })
  pending.value = true
  toast({ title: `${p.name} added to ${target}`, body: `${file.filename} is in ${target}/datapacks. Reload to load it.` })
}

async function flip(d: Row) {
  if (apiLive && d.rowId) {
    try {
      await contentApi.update(current().id, d.rowId, { enabled: d.enabled })
      await loadRows()
      pending.value = true
      toast({ title: `${d.name} turned ${d.enabled ? 'on' : 'off'}`, body: 'Reload datapacks to apply it' })
    } catch (e) {
      d.enabled = !d.enabled
      fail(e, `Could not turn ${d.name} ${d.enabled ? 'off' : 'on'}`)
    }
    return
  }
  pending.value = true
  toast({ title: `${d.name} turned ${d.enabled ? 'on' : 'off'}`, body: 'Reload datapacks to apply it', action: { label: 'Undo', run: () => (d.enabled = !d.enabled) } })
}

const reloading = ref(false)
function reload() {
  if (reloading.value || !running.value) return
  reloading.value = true
  send('minecraft:reload')
  setTimeout(() => {
    reloading.value = false
    pending.value = false
    toast({ title: 'Datapacks reloaded', body: 'Changes to new land show up as players explore' })
  }, 900)
}

const removing = ref<Row | null>(null)
const removeBusy = ref(false)
async function remove() {
  const d = removing.value
  if (!d || removeBusy.value) return
  removeBusy.value = true
  if (apiLive && d.rowId) {
    try {
      await contentApi.remove(current().id, d.rowId)
      await loadRows()
      removing.value = null
      pending.value = true
      toast({ title: `${d.name} removed`, body: 'Reload or restart to finish' })
    } catch (e) {
      fail(e, `Could not remove ${d.name}`)
    } finally {
      removeBusy.value = false
    }
    return
  }
  setTimeout(() => {
    const arr = datapacks[world.value]
    const i = arr?.indexOf(d) ?? -1
    if (arr && i >= 0) arr.splice(i, 1)
    removing.value = null
    removeBusy.value = false
    pending.value = true
    toast({ title: `${d.name} removed`, body: 'Reload or restart to finish' })
  }, 500)
}
</script>

<template>
  <div v-if="bedrock || proxy" class="sheet">
    <Empty :title="bedrock ? 'Bedrock uses add-ons instead' : 'Proxies do not run worlds'" :body="bedrock ? 'Datapacks are a Java Edition thing. Install behavior and resource packs from Tools.' : 'Add datapacks on the servers behind this proxy.'">
      <button v-if="bedrock" class="btn btn-quiet" @click="go('Tools')">Open Tools</button>
    </Empty>
  </div>

  <div v-else class="grid min-w-0 grid-cols-1 gap-4">
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Installed</h2>
        <span class="hidden font-mono text-[12px] text-ink-2 sm:inline">{{ world }}/datapacks</span>
      </template>
      <template #actions>
        <Select v-model="world" :options="worldOptions" mono class="w-[170px]" align="right" />
      </template>

      <Empty v-if="loadError" title="Could not load the datapacks" :body="loadError">
        <button class="btn btn-quiet" @click="loadRows">Try again</button>
      </Empty>
      <Empty v-else-if="!list.length" :title="`No datapacks in ${world}`" body="Find one below. It goes straight into this world's datapacks folder." />
      <div v-else class="divide-y divide-line">
        <div v-for="d in list" :key="d.id" class="flex items-center gap-3 px-4 py-3">
          <AddonIcon :src="d.icon" :seed="d.id" :size="36" />
          <span class="min-w-0 flex-1">
            <span class="block truncate text-[13.5px] font-medium">{{ d.name }}</span>
            <span class="block truncate text-[12.5px] text-ink-2">{{ d.desc || 'No description' }}</span>
            <span v-if="d.path" class="block truncate font-mono text-[12px] text-ink-2">{{ d.path }}</span>
            <span v-else class="block truncate text-[12px] text-ink-2">{{ d.file ? 'Zip file' : 'Folder' }} · {{ size(d.size) }} · added {{ ago(d.ago) }}</span>
          </span>
          <Toggle v-model="d.enabled" :aria-label="`${d.name} on or off`" @update:model-value="flip(d)" />
          <button class="icon-btn" :aria-label="`Remove ${d.name}`" title="Remove" @click="removing = d"><Ico name="trash" class="text-[15px]" /></button>
        </div>
      </div>

      <div v-if="pending" class="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
        <Ico name="info" class="text-[15px] text-accent" />
        <span class="min-w-0 flex-1 text-[12.5px] text-ink-2">{{ running ? 'Reload so the server picks up your changes' : 'Changes load the next time the server starts' }}</span>
        <button v-if="running" class="btn btn-quiet h-8" :disabled="reloading" @click="reload"><Ico name="restart" class="text-[14px]" :class="reloading && 'animate-spin'" />{{ reloading ? 'Reloading…' : 'Reload datapacks' }}</button>
      </div>
    </Panel>

    <Panel flush>
      <template #head>
        <label class="field field-wrap h-9 min-w-[200px] flex-1 text-ink-2">
          <Ico name="search" class="text-[15px]" />
          <input v-model="query" placeholder="Search datapacks on Modrinth" class="text-[13px] text-ink placeholder:text-ink-2" />
          <span v-if="searching" class="size-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
          <button v-else-if="query" class="shrink-0 text-ink-2 hover:text-ink" aria-label="Clear" @click="query = ''"><Ico name="close" class="text-[14px]" /></button>
        </label>
      </template>
      <template #actions>
        <Select v-model="version" :options="versionOptions" mono class="w-[150px]" align="right" />
      </template>

      <p v-if="version === 'pick'" class="border-b border-line px-4 py-2.5 text-[12.5px] text-ink-2">We could not tell which Minecraft version this server runs. Pick it so you only see datapacks that work.</p>
      <p v-if="!live" class="border-b border-line px-4 py-2.5 text-[12.5px] text-ink-2">Modrinth can't be reached right now, so these are saved examples.</p>
      <div v-if="!hits.length && !searching" class="px-4 py-10 text-center text-[13px] text-ink-2">No datapacks match “{{ query }}”{{ versionFilter ? ` on ${versionFilter}` : '' }}.</div>
      <div class="divide-y divide-line">
        <div v-for="p in hits" :key="p.id" class="flex items-center gap-3 px-4 py-3">
          <AddonIcon :src="p.icon" :seed="p.id" :size="40" />
          <span class="min-w-0 flex-1">
            <span class="flex items-baseline gap-2">
              <a :href="`https://modrinth.com/datapack/${p.slug}`" target="_blank" rel="noopener" class="truncate text-[13.5px] font-medium hover:underline hover:underline-offset-2">{{ p.name }}</a>
              <span class="shrink-0 text-[12px] text-ink-2">by {{ p.author }}</span>
            </span>
            <span class="block truncate text-[12.5px] text-ink-2">{{ p.desc }}</span>
            <span class="mt-0.5 flex items-center gap-1 text-[12px] text-ink-2"><Ico name="download" class="text-[12px]" />{{ compact(p.downloads) }}</span>
          </span>
          <span v-if="has(p)" class="flex shrink-0 items-center gap-1.5 text-[12.5px] text-ink-2"><Ico name="check" class="text-[14px] text-good" />Installed</span>
          <button v-else class="btn btn-quiet h-8 shrink-0" :disabled="!!installing || version === 'pick'" @click="install(p)">
            <span v-if="installing === p.slug" class="size-3.5 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            <Ico v-else name="download" class="text-[14px]" />{{ installing === p.slug ? 'Adding…' : 'Install' }}
          </button>
        </div>
      </div>
      <div v-if="hits.length && hits.length < total" class="flex justify-center border-t border-line px-4 py-3">
        <button class="btn btn-quiet h-8" :disabled="more" @click="search(true)">{{ more ? 'Loading…' : `Show more` }}</button>
      </div>
    </Panel>

    <Modal v-if="removing" :title="`Remove ${removing.name}?`" :body="`It is deleted from ${world}/datapacks. Anything it already built in the world stays.`" @close="removing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white shadow-[0_1px_2px_rgb(0_0_0/0.15)]" :disabled="removeBusy" @click="remove"><Ico name="trash" class="text-[14px]" />{{ removeBusy ? 'Removing…' : 'Remove' }}</button>
      </template>
    </Modal>
  </div>
</template>
