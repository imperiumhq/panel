<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import FileJobs from '../components/files/FileJobs.vue'
import Ico from '../components/Ico.vue'
import Loaded from '../components/skel/Loaded.vue'
import Rows from '../components/skel/Rows.vue'
import Empty from '../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../components/ui/Menu.vue'
import Modal from '../components/ui/Modal.vue'
import Panel from '../components/ui/Panel.vue'
import { message } from '../lib/api/client'
import { isMissing, makeFolder, removeFiles, renameFile } from '../lib/api/files'
import * as ft from '../lib/api/filetools'
import { onBack, restartNow } from '../lib/api/health'
import { filesApi } from '../lib/api/server'
import { can, fail } from '../lib/api/settings'
import { currentId } from '../lib/app/data'
import { getProp, setProp } from '../lib/code'
import { size } from '../lib/data'
import { deskOf } from '../lib/docs'
import { go } from '../lib/nav'
import { nameProblem, topNames } from '../lib/paths'
import { power, state } from '../lib/runtime'
import { readToChange } from '../lib/text-file'
import { toast } from '../lib/toast'
import { worldsFrom, type World } from '../lib/worlds'

const server = currentId.value
const FILE = '/server.properties'

const worlds = ref<World[]>([])
const sizes = ref<Record<string, number>>({})
const seed = ref('')
const loaded = ref(false)
const error = ref('')
const off = computed(() => state.power === 'offline')
const mayWrite = computed(() => can('files.write'))

async function props(change = false) {
  try {
    return change ? await readToChange(server, FILE) : (await filesApi.read(server, FILE)).content
  } catch (e) {
    if (isMissing(e)) return ''
    throw e
  }
}

async function load() {
  error.value = ''
  try {
    const [text, found] = await Promise.all([props(), ft.toolsApi.search(server, '/', 'level.dat', false)])
    worlds.value = worldsFrom(
      found.filter((f) => !f.directory).map((f) => f.path),
      getProp(text, 'level-name').trim() || 'world',
    )
    seed.value = getProp(text, 'level-seed').trim()
    loaded.value = true
    ft.toolsApi.sizes(server, '/').then(
      (all) => (sizes.value = Object.fromEntries(all.map((x) => [x.path.replace(/^\//, ''), x.bytes]))),
      () => {},
    )
  } catch (e) {
    error.value = message(e)
  }
}
onMounted(load)
onBack(load)

const bytes = (w: World) => (w.folders.length && w.folders.every((f) => sizes.value[f] !== undefined) ? w.folders.reduce((a, f) => a + sizes.value[f]!, 0) : null)
const parts = (w: World) => (!w.made ? 'It is made when the server starts.' : [w.folders.length === 3 ? 'With its nether and end' : w.folders.length === 2 ? 'With one more dimension' : '', bytes(w) === null ? '' : size(bytes(w)!)].filter(Boolean).join(', '))

const busy = ref('')

async function activate(name: string, nextSeed?: string) {
  if (busy.value) return false
  busy.value = name
  try {
    let text = setProp(await props(true), 'level-name', name)
    if (nextSeed !== undefined) text = setProp(text, 'level-seed', nextSeed)
    await filesApi.write(server, FILE, text.replace(/^\n/, ''))
    await load()
    return true
  } catch (e) {
    fail(e, `Could not switch to ${name}`)
    return false
  } finally {
    busy.value = ''
  }
}

async function use(w: World) {
  if (await activate(w.name)) toast({ title: `${w.name} is next`, body: off.value ? 'It loads when you start the server.' : 'It loads on the next restart.', action: restartNow(server) }, 6000)
}

const making = ref<{ name: string; seed: string } | null>(null)
const nameBad = computed(() => (making.value ? (/[^\w.\- ]/.test(making.value.name.trim()) ? 'Use letters, numbers, dashes and spaces.' : nameProblem(making.value.name, worlds.value.map((w) => w.name))) : ''))
async function make() {
  const m = making.value
  if (!m?.name.trim() || nameBad.value) return
  if (!(await activate(m.name.trim(), m.seed.trim()))) return
  making.value = null
  toast({ title: `${m.name.trim()} is next`, body: off.value ? 'The server makes it when it starts.' : 'The server makes it on the next restart.', action: restartNow(server) }, 6000)
}

const wiping = ref<{ world: World; how: 'reset' | 'delete' } | null>(null)
async function wipe() {
  const x = wiping.value
  if (!x || busy.value) return
  busy.value = x.world.name
  let ok = true
  for (const f of x.world.folders) {
    const at = f.split('/')
    ok = (await removeFiles(server, at.slice(0, -1), [at.at(-1)!])) && ok
  }
  busy.value = ''
  wiping.value = null
  if (ok) toast({ title: x.how === 'reset' ? `${x.world.name} starts fresh` : `Moved ${x.world.name} to the trash`, body: 'The old one waits in the trash in Files for a few days.', tone: 'info' }, 6000)
  await load()
}

const renaming = ref<{ world: World; name: string } | null>(null)
const renameBad = computed(() => (renaming.value ? (/[^\w.\- ]/.test(renaming.value.name.trim()) ? 'Use letters, numbers, dashes and spaces.' : nameProblem(renaming.value.name, worlds.value.filter((w) => w !== renaming.value!.world).map((w) => w.name))) : ''))
async function rename() {
  const r = renaming.value
  const to = r?.name.trim()
  if (!r || !to || renameBad.value || to === r.world.name || busy.value) return
  busy.value = r.world.name
  renaming.value = null
  let ok = true
  for (const f of r.world.folders) ok = ok && (await renameFile(server, [], f, to + f.slice(r.world.name.length)))
  busy.value = ''
  if (ok && r.world.active) await activate(to)
  else await load()
  if (ok) toast({ title: `Renamed to ${to}` })
}

const picker = ref<HTMLInputElement>()
async function onPick(ev: Event) {
  const el = ev.target as HTMLInputElement
  const list = el.files ? ft.picked(el.files) : []
  el.value = ''
  if (!list.length) return
  const top = topNames(list)
  if (!list.some((x) => x.file.name === 'level.dat' && x.dir === top[0])) return void toast({ title: 'That is not a world folder', body: 'Pick the folder that has level.dat in it.', tone: 'bad' }, 5200)
  if (worlds.value.some((w) => w.folders.includes(top[0]!))) return void toast({ title: `${top[0]} is already here`, body: 'Rename the folder on your computer first, or delete the one on the server.', tone: 'bad' }, 5200)
  if (!(await makeFolder(server, [], top[0]!))) return
  await ft.upload(server, [], list)
  await load()
}

function files(w: World) {
  const d = deskOf(server)
  d.active = ''
  d.path = w.name.split('/')
  go('Files')
}

function items(w: World): MenuItem[] {
  const out: MenuItem[] = []
  if (w.made) {
    out.push({ label: 'Open in Files', icon: 'folderopen', run: () => files(w) })
    if (can('files.archive') && can('files.read-content')) out.push({ label: 'Download', icon: 'download', run: () => void ft.downloadMany(server, [], w.folders) })
  }
  if (w.made && off.value && mayWrite.value && !w.name.includes('/')) out.push({ label: 'Rename', icon: 'edit', run: () => (renaming.value = { world: w, name: w.name }) })
  if (w.made && can('files.delete') && (off.value || !w.active)) {
    out.push({ sep: true, label: '' })
    out.push(w.active ? { label: 'Start fresh', icon: 'restart', danger: true, run: () => (wiping.value = { world: w, how: 'reset' }) } : { label: 'Delete', icon: 'trash', danger: true, run: () => (wiping.value = { world: w, how: 'delete' }) })
  }
  return out
}
</script>

<template>
  <div>
    <input ref="picker" type="file" webkitdirectory class="hidden" aria-hidden="true" tabindex="-1" @change="onPick" />
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Worlds</h2>
        <span v-if="seed" class="num truncate text-[12.5px] text-ink-2">Seed for new worlds: {{ seed }}</span>
      </template>
      <template v-if="mayWrite" #actions>
        <button class="btn btn-quiet" :disabled="!loaded" @click="picker?.click()"><Ico name="upload" class="text-[15px]" />Upload a world</button>
        <button class="btn btn-primary" :disabled="!loaded || !!busy" @click="making = { name: '', seed: '' }"><Ico name="plus" class="text-[15px]" />New world</button>
      </template>
      <FileJobs :server="server" />
      <Loaded :until="loaded || !!error">
        <template #skeleton><Rows :n="3" tall /></template>
        <Empty v-if="error && !loaded" title="Can't load the worlds" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
        <ul v-else class="divide-y divide-line">
          <li v-for="w in worlds" :key="w.name" class="flex min-h-[60px] items-center gap-3 px-4 py-2.5 text-[13px]">
            <Ico name="worlds" class="shrink-0 text-[17px]" :class="w.active ? 'text-accent' : 'text-ink-2'" />
            <span class="min-w-0 flex-1">
              <span class="block truncate font-medium">{{ w.name }}</span>
              <span class="num block truncate text-[12px] text-ink-2">{{ parts(w) || 'One dimension' }}</span>
            </span>
            <span v-if="busy === w.name" class="size-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            <span v-else-if="w.active" class="shrink-0 text-[12.5px] text-ink-2">{{ off ? 'Loads on start' : 'Set to load' }}</span>
            <button v-else-if="mayWrite" class="btn btn-quiet h-8" :disabled="!!busy" @click="use(w)">Use this one</button>
            <Menu v-if="items(w).length" :items="items(w)" />
          </li>
        </ul>
        <p v-if="loaded && error" class="border-t border-line px-4 py-3 text-[12.5px]" role="alert">{{ error }}</p>
      </Loaded>
      <template v-if="loaded && !off" #foot>
        <span class="min-w-0 flex-1 px-2 text-[12.5px] leading-[18px] text-ink-2">Stop the server to rename the world it uses or start it fresh.</span>
        <button v-if="can('power.stop') && state.power === 'running'" class="btn btn-quiet h-8" @click="power('stop')"><Ico name="stop" class="text-[14px]" />Stop server</button>
      </template>
    </Panel>

    <Modal v-if="making" title="New world" body="The server makes it the next time it starts. The one you have now stays where it is." @close="making = null">
      <label class="block">
        <span class="mb-1.5 block text-[12.5px] font-medium">Name</span>
        <input v-model="making.name" class="field w-full" placeholder="survival" maxlength="64" spellcheck="false" autocomplete="off" @keydown.enter="make" />
      </label>
      <label class="mt-3 block">
        <span class="mb-1.5 block text-[12.5px] font-medium">Seed</span>
        <input v-model="making.seed" class="field w-full font-mono" placeholder="Leave empty for a random one" maxlength="64" spellcheck="false" autocomplete="off" @keydown.enter="make" />
      </label>
      <p v-if="nameBad" class="mt-1.5 text-[12px] text-bad" role="alert">{{ nameBad }}</p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="making = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!making.name.trim() || !!nameBad || !!busy" @click="make">Use it next</button>
      </template>
    </Modal>

    <Modal v-if="renaming" :title="`Rename ${renaming.world.name}`" @close="renaming = null">
      <label class="block">
        <span class="mb-1.5 block text-[12.5px] font-medium">New name</span>
        <input v-model="renaming.name" class="field w-full" maxlength="64" spellcheck="false" autocomplete="off" @keydown.enter="rename" />
      </label>
      <p v-if="renameBad" class="mt-1.5 text-[12px] text-bad" role="alert">{{ renameBad }}</p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="renaming = null">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!renaming.name.trim() || !!renameBad || renaming.name.trim() === renaming.world.name" @click="rename">Rename</button>
      </template>
    </Modal>

    <Modal v-if="wiping" :title="wiping.how === 'reset' ? `Start ${wiping.world.name} fresh?` : `Delete ${wiping.world.name}?`" :body="`${wiping.how === 'reset' ? 'The server makes a new world with this name when it starts.' : 'Its nether and end go with it.'} The old files go to the trash, where they wait for a few days in case you want them back.`" @close="!busy && (wiping = null)">
      <template #foot>
        <button class="btn btn-quiet h-8" :disabled="!!busy" @click="wiping = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" :disabled="!!busy" @click="wipe"><Ico name="trash" class="text-[14px]" />{{ busy ? 'Working' : wiping.how === 'reset' ? 'Start fresh' : 'Delete' }}</button>
      </template>
    </Modal>
  </div>
</template>
