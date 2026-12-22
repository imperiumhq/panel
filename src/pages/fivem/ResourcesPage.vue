<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Loaded from '../../components/skel/Loaded.vue'
import Rows from '../../components/skel/Rows.vue'
import Empty from '../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../components/ui/Menu.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Toggle from '../../components/ui/Toggle.vue'
import { message } from '../../lib/api/client'
import { isMissing, removeFiles } from '../../lib/api/files'
import { toolsApi } from '../../lib/api/filetools'
import { live, onBack } from '../../lib/api/health'
import { command } from '../../lib/api/players'
import { filesApi } from '../../lib/api/server'
import { can, fail } from '../../lib/api/settings'
import { currentId } from '../../lib/app/data'
import { deskOf, openLater } from '../../lib/docs'
import { useGrow } from '../../lib/grow'
import { go } from '../../lib/nav'
import { toast } from '../../lib/toast'
import { readToChange } from '../../lib/text-file'
import { resourcesFrom, setStart, startsWith } from '../../lib/worlds'

const server = currentId.value
const CFG = '/server.cfg'

type Res = ReturnType<typeof resourcesFrom>[number]
const list = ref<Res[]>([])
const cfg = ref<string | null>(null)
const loaded = ref(false)
const error = ref('')
const query = ref('')
const busy = ref('')

async function readCfg(change = false) {
  try {
    return change ? await readToChange(server, CFG) : (await filesApi.read(server, CFG)).content
  } catch (e) {
    if (isMissing(e)) return null
    throw e
  }
}

async function load() {
  error.value = ''
  try {
    const empty = (e: unknown) => {
      if (isMissing(e)) return []
      throw e
    }
    const [text, a, b] = await Promise.all([readCfg(), toolsApi.search(server, '/resources', 'fxmanifest.lua', false).catch(empty), toolsApi.search(server, '/resources', '__resource.lua', false).catch(empty)])
    cfg.value = text
    list.value = resourcesFrom([...a, ...b].map((f) => f.path))
    loaded.value = true
  } catch (e) {
    error.value = message(e)
  }
}
onMounted(load)
onBack(load)

const on = (r: Res) => cfg.value !== null && startsWith(cfg.value, r.name, r.group)
const byGroup = (r: Res) => on(r) && !startsWith(cfg.value!, r.name)
const shown = computed(() => list.value.filter((r) => `${r.name} ${r.group}`.toLowerCase().includes(query.value.trim().toLowerCase())))
const more = ref<HTMLElement>()
const rows = useGrow(shown, more)

async function flip(r: Res, v: boolean) {
  if (busy.value) return
  busy.value = r.name
  try {
    const now = await readCfg(true)
    if (now === null) throw new Error('missing')
    const next = setStart(now, r.name, v)
    await filesApi.write(server, CFG, next)
    cfg.value = next
    toast({ title: v ? `${r.name} starts with the server` : `${r.name} no longer starts with the server`, body: 'It is saved in server.cfg.' })
  } catch (e) {
    fail(e, 'Could not change server.cfg')
  } finally {
    busy.value = ''
  }
}

async function run(r: Res, verb: 'ensure' | 'stop') {
  if (await command(server, `${verb} ${r.name}`)) toast({ title: verb === 'ensure' ? `Restarting ${r.name}` : `Stopping ${r.name}`, body: 'The console shows what it says.' })
}

const removing = ref<Res | null>(null)
async function remove() {
  const r = removing.value
  removing.value = null
  if (!r) return
  if (on(r) && !byGroup(r)) await flip(r, false)
  const at = r.path.split('/')
  if (await removeFiles(server, at.slice(0, -1), [r.name])) toast({ title: `Moved ${r.name} to the trash`, body: 'You can put it back from the trash in Files.', tone: 'info' })
  await load()
}

function files(r: Res) {
  const d = deskOf(server)
  d.active = ''
  d.path = r.path.split('/')
  go('Files')
}
function openCfg() {
  openLater(server, 'server.cfg')
  go('Files')
}

const commands = computed(() => live() && can('console.send'))
function items(r: Res): MenuItem[] {
  return [
    ...(commands.value ? [{ label: 'Start or restart now', icon: 'restart' as const, run: () => run(r, 'ensure') }, { label: 'Stop now', icon: 'stop' as const, run: () => run(r, 'stop') }] : []),
    { label: 'Open in Files', icon: 'folderopen', run: () => files(r) },
    ...(can('files.delete') ? [{ sep: true, label: '' }, { label: 'Delete', icon: 'trash' as const, danger: true, run: () => (removing.value = r) }] : []),
  ]
}
</script>

<template>
  <div>
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Resources</h2>
        <span v-if="loaded" class="num text-[12.5px] text-ink-2">{{ list.length }}</span>
      </template>
      <template #actions>
        <label class="field field-wrap w-40 sm:w-52"><Ico name="search" class="text-[14px] text-ink-2" /><input v-model="query" placeholder="Find a resource" aria-label="Find a resource" /></label>
        <button v-if="can('files.read-content')" class="btn btn-quiet" @click="openCfg"><Ico name="filecode" class="text-[14px]" />server.cfg</button>
      </template>
      <Loaded :until="loaded || !!error">
        <template #skeleton><Rows :n="6" /></template>
        <Empty v-if="error && !loaded" title="Can't load the resources" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
        <Empty v-else-if="!list.length" title="No resources yet" body="Put them in the resources folder. They show up here with a switch to start them with the server."><button class="btn btn-quiet" @click="go('Files')">Open Files</button></Empty>
        <p v-else-if="!shown.length" class="px-4 py-12 text-center text-[13px] text-ink-2">Nothing here matches “{{ query }}”.</p>
        <template v-else>
          <p v-if="cfg === null" class="flex items-start gap-2 border-b border-line px-4 py-3 text-[12.5px] leading-[19px]"><Ico name="warning" class="mt-[3px] text-[14px] text-warn" />There is no server.cfg next to the resources folder, so the panel can't tell what starts with the server.</p>
          <ul class="divide-y divide-line">
            <li v-for="r in rows" :key="r.path" class="flex min-h-[52px] items-center gap-3 px-4 py-2 text-[13px]">
              <Ico name="mods" class="shrink-0 text-[16px] text-ink-2" />
              <span class="min-w-0 flex-1">
                <span class="block truncate font-medium">{{ r.name }}</span>
                <span class="block truncate text-[12px] text-ink-2">{{ byGroup(r) ? `Starts with ${r.group}` : on(r) ? 'Starts with the server' : r.group || 'In resources' }}</span>
              </span>
              <span v-if="busy === r.name" class="size-3.5 shrink-0 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
              <Toggle v-if="cfg !== null" :model-value="on(r)" :disabled="!!busy || byGroup(r) || !can('files.write')" :aria-label="`Start ${r.name} with the server`" @update:model-value="flip(r, $event)" />
              <Menu :items="items(r)" />
            </li>
          </ul>
          <div ref="more" />
        </template>
      </Loaded>
    </Panel>

    <Modal v-if="removing" :title="`Delete ${removing.name}?`" body="Its folder goes to the trash and it no longer starts with the server. It waits there for a few days, so you can put it back." @close="removing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white" @click="remove"><Ico name="trash" class="text-[14px]" />Delete</button>
      </template>
    </Modal>
  </div>
</template>
