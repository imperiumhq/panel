<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Bone from '../../components/skel/Bone.vue'
import Panel from '../../components/ui/Panel.vue'
import AppShell from '../../shell/AppShell.vue'
import Spin from '../../shell/ui/Spin.vue'
import Ask from './Ask.vue'
import Choose from './Choose.vue'
import Connect from './Connect.vue'
import Machines from './Machines.vue'
import Problems from './Problems.vue'
import Report from './Report.vue'
import Unlock from './Unlock.vue'
import Working from './Working.vue'
import { discard, finish, im, open, refresh, run, undo, watchImport, working } from './store'

let stop = () => {}
onMounted(() => (stop = watchImport()))
onBeforeUnmount(() => stop())

const v = open
const connecting = ref(false)
const ask = ref<'run' | 'undo' | 'finish' | 'discard' | null>(null)

const planning = computed(() => !!v.value?.preview && !working.value && (v.value.state === 'ready' || (v.value.state === 'failed' && !!v.value.readAt)))
const again = computed(() => !!v.value?.importedAt)
const left = computed(() => (v.value?.machines ?? []).reduce((a, m) => a + m.servers.filter((s) => s.state !== 'imperium' && s.state !== 'elsewhere').length, 0))
const failed = computed(() => (v.value?.state === 'failed' ? { reading: 'The old panel could not be read', importing: 'The import stopped', undoing: 'The undo stopped' }[v.value.failedAt ?? 'reading'] : ''))
const when = (t: string | null) => (t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '')
const servers = computed(() => v.value?.preview?.groups.find((g) => g.id === 'servers'))

async function sync() {
  if (v.value?.canReread) await refresh()
  else connecting.value = true
}

async function confirmed() {
  const what = ask.value
  ask.value = null
  if (what === 'run') await run()
  else if (what === 'undo') await undo()
  else if (what === 'finish') await finish(left.value > 0)
  else if (what === 'discard') await discard()
}

const texts = computed(() => ({
  run: { title: again.value ? 'Import the changes?' : 'Start the import?', body: again.value ? 'What changed in the old panel since the last sync is brought over. Servers that run on Imperium already are left alone.' : 'This adds everything you chose to Imperium. Nothing changes on the old panel, and no server is touched yet.', action: again.value ? 'Import changes' : 'Import', danger: false },
  undo: { title: 'Undo the import?', body: 'Everything this import made is deleted from Imperium, with every change made to it since. Accounts and servers that were here before stay. The old panel and its machines are not touched.', action: 'Undo the import', danger: true },
  finish: { title: 'Finish the import?', body: `${left.value ? `${left.value === 1 ? 'One server still runs' : `${left.value} servers still run`} on Wings and can not be moved from here afterwards. ` : ''}The connection to the old panel, its APP_KEY and everything that was read are deleted. After this it can not be undone.`, action: 'Finish', danger: left.value > 0 },
  discard: { title: 'Drop what was read?', body: 'Nothing has been added to Imperium yet. The connection details and everything that was read are deleted.', action: 'Drop it', danger: false },
}))

const acceptRisk = () => {
  const go = im.ask?.go
  im.ask = null
  go?.()
}
</script>

<template>
  <AppShell :crumbs="['Import from Pterodactyl']">
    <section class="pb-6 pt-7 sm:pt-9">
      <h1 class="text-[26px] font-semibold leading-none tracking-[-0.03em]">Import from Pterodactyl</h1>
      <p class="mt-3 max-w-[620px] text-pretty text-[14px] leading-[21px] text-ink-2">Bring a whole Pterodactyl or Pelican panel over. First the data, while everything keeps running. Then the machines, one at a time, and back again if something is wrong.</p>
    </section>

    <div v-if="!im.data && !im.error" class="sheet p-5"><Bone class="h-3 w-40" /><div class="mt-5 grid gap-4"><Bone v-for="i in 4" :key="i" class="h-3 w-full" /></div></div>
    <div v-else-if="!im.data" class="sheet flex items-start gap-2 p-5 text-[13px] leading-[19px]"><Ico name="warning" class="mt-px shrink-0 text-[15px] text-warn" />{{ im.error }}</div>

    <div v-else class="grid grid-cols-[minmax(0,1fr)] gap-4 pb-10">
      <Panel v-if="failed">
        <div class="flex flex-wrap items-start gap-x-4 gap-y-3">
          <Ico name="warning" class="mt-[2px] shrink-0 text-[15px] text-warn" />
          <div class="min-w-0 flex-1 basis-[240px] text-[13px] leading-[19px]">
            <p class="font-medium">{{ failed }}</p>
            <p class="break-words text-ink-2">{{ v!.error }}</p>
          </div>
          <button v-if="v!.failedAt === 'importing'" class="btn btn-primary h-8" :disabled="!!im.busy" @click="run"><Spin v-if="im.busy === 'run'" />Go on</button>
          <button v-else-if="v!.failedAt === 'undoing'" class="btn btn-primary h-8" :disabled="!!im.busy" @click="undo"><Spin v-if="im.busy === 'undo'" />Go on</button>
          <button v-else-if="v!.canReread" class="btn btn-quiet h-8" :disabled="!!im.busy" @click="refresh"><Spin v-if="im.busy === 'refresh'" />Try again</button>
        </div>
      </Panel>

      <Working v-if="v && working" :view="v" />
      <Connect v-else-if="!v || connecting || (v.state === 'failed' && !v.readAt)" :again="!!v?.readAt" @done="connecting = false" />

      <template v-if="v && planning && !connecting">
        <Panel>
          <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div class="min-w-0 flex-1 basis-[260px]">
              <h2 class="text-[14px] font-medium tracking-[-0.01em]">{{ v.label }}</h2>
              <p class="mt-0.5 text-[13px] leading-[19px] text-ink-2">Read on {{ when(v.readAt) }}. {{ servers ? `${servers.fresh + servers.matched} of ${servers.found} servers can come over.` : '' }}</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button class="btn btn-quiet" :disabled="!!im.busy" @click="sync"><Spin v-if="im.busy === 'refresh'" />Read again</button>
              <button v-if="!again" class="btn btn-quiet" :disabled="!!im.busy" @click="ask = 'discard'">Drop</button>
              <button class="btn btn-primary" :disabled="!!im.busy || v.preview!.blocked" @click="ask = 'run'"><Spin v-if="im.busy === 'run'" />{{ again ? 'Import changes' : 'Import' }}</button>
            </div>
          </div>
        </Panel>
        <Panel v-if="v.preview!.problems.length" title="Good to know before you start" flush><Problems :list="v.preview!.problems" /></Panel>
        <Choose :view="v" />
      </template>

      <template v-if="v && again && !working && !connecting">
        <Machines v-if="v.state === 'imported'" :view="v" />
        <Report v-if="v.state === 'imported'" :view="v" />
        <Panel v-if="v.state === 'imported'" title="When you are ready" flush>
          <div class="divide-y divide-line">
            <div class="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3.5">
              <p class="min-w-0 flex-1 basis-[260px] text-[13px] leading-[19px]"><span class="block font-medium">Sync again</span><span class="text-ink-2">Do this right before you move a machine, so the latest changes come along. You see them before anything is saved.</span></p>
              <button class="btn btn-quiet" :disabled="!!im.busy" @click="sync"><Spin v-if="im.busy === 'refresh'" />{{ v.canReread ? 'Sync again' : 'Upload a new dump' }}</button>
            </div>
            <div class="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3.5">
              <p class="min-w-0 flex-1 basis-[260px] text-[13px] leading-[19px]"><span class="block font-medium">Undo</span><span class="text-ink-2">{{ im.data.undoBlocked ?? 'Deletes only what the import made. Possible until a server runs on Imperium.' }}</span></p>
              <button class="btn btn-quiet" :disabled="!!im.busy || !!im.data.undoBlocked" @click="ask = 'undo'">Undo the import</button>
            </div>
            <div class="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3.5">
              <p class="min-w-0 flex-1 basis-[260px] text-[13px] leading-[19px]"><span class="block font-medium">Finish</span><span class="text-ink-2">Deletes the connection, the APP_KEY and everything that was read. Machines can still go back to Wings.</span></p>
              <button class="btn" :class="left ? 'btn-quiet' : 'btn-primary'" :disabled="!!im.busy" @click="ask = 'finish'">Finish</button>
            </div>
          </div>
        </Panel>
      </template>

      <Panel v-if="im.data.past.length && !working" title="Earlier imports" flush>
        <div v-for="p in im.data.past" :key="p.id" class="flex items-start gap-3 border-b border-line px-4 py-3 text-[13px] leading-[19px] last:border-b-0">
          <Ico name="check" class="mt-[2px] shrink-0 text-[14px] text-good" />
          <div class="min-w-0 flex-1">
            <p class="break-words">{{ p.label }}{{ p.state === 'undone' ? `, undone. ${p.report?.undone?.removed ?? 0} things were removed.` : `, finished. ${p.report?.groups.servers?.created ?? 0} servers were new.` }}</p>
            <p v-if="p.report?.undone?.kept.length" class="break-words text-ink-2">Kept: {{ p.report.undone.kept.join('. ') }}.</p>
            <p class="text-ink-2">{{ when(p.finishedAt) }}</p>
          </div>
        </div>
      </Panel>
    </div>

    <Unlock v-if="im.unlock" />
    <Ask v-if="im.ask" :title="im.ask.title" :body="im.ask.body" :action="im.ask.action" @close="im.ask = null" @go="acceptRisk" />
    <Ask v-if="ask" v-bind="texts[ask]" @close="ask = null" @go="confirmed" />
  </AppShell>
</template>
