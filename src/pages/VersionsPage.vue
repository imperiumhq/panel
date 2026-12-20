<script setup lang="ts">
import Check from '../shell/ui/Check.vue'
import Bone from '../components/skel/Bone.vue'
import Line from '../components/skel/Line.vue'
import Loaded from '../components/skel/Loaded.vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import Ico from '../components/Ico.vue'
import LoaderIcon from '../components/ui/LoaderIcon.vue'
import Panel from '../components/ui/Panel.vue'
import Toggle from '../components/ui/Toggle.vue'
import Select from '../components/ui/Select.vue'
import { software } from '../lib/data'
import { buildsFor, versionsFor, type Build } from '../lib/software'
import { toast } from '../lib/toast'
import { current as server } from '../lib/app/data'
import { live as apiLive, message, titleFor } from '../lib/api/client'
import { contentApi } from '../lib/api/content'
import { backupsApi } from '../lib/api/server'

const current = ref({ id: 'paper', version: '1.21.4', build: '232' })
const pick = ref('paper')
const version = ref('')
const build = ref('')
const backup = ref(true)
const keep = ref(true)
const eula = ref(true)
const step = ref(-1)
const showAll = ref(false)

const live = reactive<Record<string, string[] | 'error' | undefined>>({})
const builds = ref<Build[] | 'error' | null>(null)

const known = ref(true)
const supported = ref(true)
async function loadLiveVersions() {
  try {
    const info = await contentApi.versions(server().id)
    supported.value = info.supported
    known.value = software.some((s) => s.id === info.software)
    if (!known.value) return
    current.value = { id: info.software, version: info.current, build: '' }
    pick.value = info.software
    if (info.supported && info.versions.length) live[info.software] = info.versions
  } catch (e) {
    toast({ title: titleFor(e, 'Could not load versions'), body: message(e), tone: 'bad' }, 5200)
  }
}

onMounted(() => {
  if (apiLive) loadLiveVersions()
  for (const s of software)
    versionsFor(s.id)
      .then((v) => (live[s.id] = v))
      .catch(() => (live[s.id] = 'error'))
})

const sel = computed(() => software.find((s) => s.id === pick.value)!)
const cur = computed(() => software.find((s) => s.id === current.value.id)!)
const versionsOf = (id: string) => {
  const l = live[id]
  return Array.isArray(l) ? l : software.find((s) => s.id === id)!.versions
}
const vlist = computed(() => versionsOf(pick.value))
const latestOf = (id: string) => versionsOf(id)[0]
const loadingVersions = computed(() => live[pick.value] === undefined)

watch(
  [pick, () => live[pick.value]],
  () => {
    if (!vlist.value.includes(version.value)) version.value = pick.value === current.value.id ? current.value.version : vlist.value[0]
    if (vlist.value.indexOf(version.value) >= 8) showAll.value = true
  },
  { immediate: true },
)

watch(
  [pick, version],
  async ([id, v]) => {
    builds.value = null
    if (!v) return
    try {
      const b = await buildsFor(id, v)
      if (id !== pick.value || v !== version.value) return
      builds.value = b
      build.value = (b.find((x) => x.channel === 'stable') ?? b[0])?.id ?? ''
    } catch {
      if (id === pick.value && v === version.value) builds.value = 'error'
    }
  },
  { immediate: true },
)

watch(version, (v) => {
  if (vlist.value.indexOf(v) >= 8) showAll.value = true
})

const chosen = computed(() => (Array.isArray(builds.value) ? builds.value.find((b) => b.id === build.value) : undefined))
const crossing = computed(() => sel.value.kind !== cur.value.kind)
const same = computed(() => pick.value === current.value.id && version.value === current.value.version && build.value === current.value.build)
const cmp = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true })
const downgrade = computed(() => sel.value.kind === cur.value.kind && cmp(version.value, current.value.version) < 0)
const outdated = computed(() => cmp(latestOf(current.value.id) ?? '', current.value.version) > 0)

const steps = computed(() => [backup.value ? 'Backing up the server' : null, `Downloading ${sel.value.name} ${version.value}`, 'Swapping the server jar', 'Starting up'].filter(Boolean) as string[])

const switching = computed(() => apiLive && pick.value !== current.value.id)

async function runLive() {
  const id = server().id
  const target = { id: pick.value, version: version.value, build: build.value }
  step.value = 0
  try {
    if (backup.value) await backupsApi.create(id, `Before ${sel.value.name} ${target.version}`, true)
    step.value = backup.value ? 1 : 0
    await contentApi.setVersion(id, target.version, chosen.value ? target.build : undefined)
    step.value = steps.value.length - 1
    current.value = target
    step.value = steps.value.length
    toast({ title: `Switching to ${sel.value.name} ${target.version}`, body: 'The server is reinstalling with the new version. Watch the console for progress.' })
    setTimeout(() => (step.value = -1), 1400)
  } catch (e) {
    step.value = -1
    toast({ title: titleFor(e, `Could not switch to ${sel.value.name} ${target.version}`), body: message(e), tone: 'bad' }, 5200)
  }
}

function run() {
  if (apiLive) return runLive()
  step.value = 0
  const tick = () => {
    if (step.value < steps.value.length) {
      step.value++
      setTimeout(tick, 900 + Math.random() * 600)
    } else {
      current.value = { id: pick.value, version: version.value, build: build.value }
      toast({ title: `Now running ${sel.value.name} ${version.value}`, body: backup.value ? 'A locked backup of the old setup is in Backups.' : undefined })
      setTimeout(() => (step.value = -1), 1400)
    }
  }
  setTimeout(tick, 900)
}

const groups = ['Plugins', 'Mods', 'Vanilla', 'Proxy'] as const
const groupNote = { Plugins: 'Runs plugins', Mods: 'Runs mods', Vanilla: 'No add-ons', Proxy: 'Links servers' }
</script>

<template>
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
    <Panel title="Server software" flush>
      <template #actions>
        <span class="num flex items-center gap-2 pr-2 text-[12.5px] text-ink-3">
          Running {{ cur.name }} {{ current.version }}<template v-if="current.build">, build {{ current.build }}</template>
          <button v-if="outdated" class="font-medium text-accent hover:underline" @click="((pick = current.id), (version = latestOf(current.id)))">{{ latestOf(current.id) }} is out</button>
        </span>
      </template>
      <Loaded id="srv-versions">
        <template #skeleton>
          <div v-for="g in groups" :key="g" class="border-b border-line last:border-b-0">
            <div class="flex items-baseline gap-2 px-4 pb-1 pt-3.5">
              <span class="text-[13px] font-semibold">{{ g }}</span>
              <span class="text-[12px] text-ink-3">{{ groupNote[g] }}</span>
            </div>
            <div class="grid grid-cols-1 gap-2 p-3 pt-2 md:grid-cols-2">
              <div v-for="(s, i) in software.filter((x) => x.kind === g)" :key="s.id" class="flex items-start gap-3 rounded-[var(--r-inner)] bg-ground/60 p-3 shadow-[0_0_0_1px_var(--color-line)]">
                <Bone class="size-10 shrink-0" />
                <span class="min-w-0 flex-1">
                  <Line class="text-[13.5px]" :style="{ width: `${28 + ((i * 23) % 25)}%` }" />
                  <span class="relative mt-0.5 block text-[12.5px] leading-[17px]">
                    <span class="invisible">{{ s.desc }}</span>
                    <span class="absolute inset-0 flex flex-col overflow-hidden">
                      <span class="flex h-[17px] shrink-0 items-center"><Bone class="h-2 w-full" /></span>
                      <span class="flex h-[17px] shrink-0 items-center"><Bone class="h-2 w-3/5" /></span>
                      <span class="flex h-[17px] shrink-0 items-center"><Bone class="h-2 w-2/5" /></span>
                    </span>
                  </span>
                  <Line class="mt-1 w-24 text-[12px]" />
                </span>
              </div>
            </div>
          </div>
        </template>
        <div v-for="g in groups" :key="g" class="border-b border-line last:border-b-0">
          <div class="flex items-baseline gap-2 px-4 pb-1 pt-3.5">
            <span class="text-[13px] font-semibold">{{ g }}</span>
            <span class="text-[12px] text-ink-3">{{ groupNote[g] }}</span>
          </div>
          <div class="grid grid-cols-1 gap-2 p-3 pt-2 md:grid-cols-2">
            <button
              v-for="s in software.filter((x) => x.kind === g)"
              :key="s.id"
              class="flex items-start gap-3 rounded-[var(--r-inner)] p-3 text-left transition-[background-color,box-shadow]"
              :class="pick === s.id ? 'bg-ground shadow-[0_0_0_1.5px_var(--color-accent),0_0_0_5px_var(--color-accent-tint)]' : 'bg-ground/60 shadow-[0_0_0_1px_var(--color-line)] hover:bg-ground'"
              @click="pick = s.id"
            >
              <LoaderIcon :name="s.id" :size="40" />
              <span class="min-w-0 flex-1">
                <span class="flex items-baseline gap-2">
                  <span class="text-[13.5px] font-semibold">{{ s.name }}</span>
                  <span v-if="s.id === current.id" class="text-[12px] text-good">Current</span>
                </span>
                <span class="mt-0.5 block text-[12.5px] leading-[17px] text-ink-2">{{ s.desc }}</span>
                <span class="num mt-1 flex items-center gap-1.5 text-[12px] text-ink-3">
                  <template v-if="live[s.id] === undefined"><span class="skel h-2 w-24 rounded-full" /></template>
                  <template v-else>Newest {{ latestOf(s.id) }}<template v-if="live[s.id] === 'error'"> · saved list</template></template>
                </span>
              </span>
            </button>
          </div>
        </div>
      </Loaded>
    </Panel>

    <Panel flush class="h-max xl:sticky xl:top-[76px]">
      <template #head>
        <LoaderIcon :name="sel.id" :size="22" :tile="false" class="-mr-1" />
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">{{ pick === current.id ? `Change ${sel.name} version` : `Switch to ${sel.name}` }}</h2>
      </template>

      <div v-if="step >= 0" class="p-5">
        <div class="text-[13px] font-medium">{{ step >= steps.length ? `Now running ${sel.name} ${version}` : `Switching to ${sel.name} ${version}` }}</div>
        <ol class="mt-4 space-y-3">
          <li v-for="(s, i) in steps" :key="s" class="flex items-center gap-3 text-[13px]" :class="i > step ? 'text-ink-3' : 'text-ink'">
            <span v-if="i < step" class="grid size-5 place-items-center rounded-full bg-good text-white"><Ico name="check" class="text-[12px]" /></span>
            <span v-else-if="i === step" class="size-5 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            <span v-else class="size-5 rounded-full shadow-[inset_0_0_0_1.5px_var(--color-edge)]" />
            {{ s }}
          </li>
        </ol>
      </div>

      <template v-else>
        <div class="divide-y divide-line">
          <div class="px-4 py-3.5">
            <div class="mb-2 flex items-baseline">
              <span class="text-[13px] font-medium">{{ sel.kind === 'Proxy' ? 'Version' : 'Minecraft version' }}</span>
              <span v-if="vlist.length > 8" class="ml-auto">
                <button class="text-[12px] text-ink-3 hover:text-ink" @click="showAll = !showAll">{{ showAll ? 'Fewer' : `All ${vlist.length}` }}</button>
              </span>
            </div>
            <div v-if="loadingVersions" class="grid grid-cols-4 gap-1.5">
              <span v-for="i in 8" :key="i" class="skel h-8 rounded-[var(--r-ctl)]" />
            </div>
            <div v-else class="grid grid-cols-4 gap-1.5">
              <button
                v-for="v in showAll ? vlist : vlist.slice(0, 8)"
                :key="v"
                class="num relative h-8 truncate rounded-[var(--r-ctl)] px-1 text-[12.5px] font-medium transition-colors"
                :class="version === v ? 'bg-ink text-ground' : 'bg-ground text-ink-2 shadow-[0_0_0_1px_var(--color-line)] hover:text-ink'"
                @click="version = v"
              >
                {{ v }}
                <span v-if="pick === current.id && v === current.version && version !== v" class="absolute right-1 top-1 size-1.5 rounded-full bg-good" />
              </button>
            </div>
          </div>

          <div class="px-4 py-3.5">
            <div class="mb-2 flex items-baseline">
              <span class="text-[13px] font-medium">Build</span>
              <span class="ml-2 text-[12px] text-ink-3">The newest stable one is picked for you</span>
            </div>
            <div v-if="builds === null" class="space-y-1.5">
              <span v-for="i in 3" :key="i" class="skel block h-8 rounded-[var(--r-ctl)]" />
            </div>
            <div v-else-if="builds === 'error' || !builds.length" class="text-[12.5px] text-ink-3">The newest build is used.</div>
            <template v-else>
              <Select
                v-model="build"
                mono
                class="w-full"
                :options="
                  builds.map((b) => ({
                    value: b.id,
                    label: (b.label ?? `#${b.id}`) + (pick === current.id && version === current.version && b.id === current.build ? '  ·  installed' : ''),
                    hint: [b.when !== undefined ? (b.when === 0 ? 'Today' : b.when === 1 ? 'Yesterday' : `${b.when} days ago`) : '', b.channel !== 'stable' ? b.channel[0].toUpperCase() + b.channel.slice(1) : 'Stable', b.notes[0] ?? ''].filter(Boolean).join(' · '),
                    dot: b.channel === 'stable' ? 'var(--color-good)' : 'var(--color-warn)',
                  }))
                "
              />
              <div v-if="chosen?.notes.length" class="mt-3">
                <div class="text-[12px] text-ink-3">What changed in {{ chosen.label ?? `build ${chosen.id}` }}</div>
                <ul class="mt-1.5 space-y-1">
                  <li v-for="n in chosen.notes.slice(0, 5)" :key="n" class="flex gap-2 text-[12.5px] leading-[18px] text-ink-2">
                    <span class="mt-[7px] size-1 shrink-0 rounded-full bg-ink-3" /><span class="min-w-0">{{ n }}</span>
                  </li>
                </ul>
              </div>
              <div v-if="chosen && chosen.channel !== 'stable'" class="mt-3 flex items-start gap-2 text-[12.5px] leading-[18px] text-ink-2">
                <Ico name="warning" class="mt-px shrink-0 text-[14px] text-warn" />
                This is an {{ chosen.channel }} build. Fine for testing, risky for a live world.
              </div>
            </template>
          </div>

          <label class="flex items-center gap-4 px-4 py-3.5">
            <div class="min-w-0 flex-1">
              <div class="text-[13px] font-medium">Back up first</div>
              <div class="text-[12px] text-ink-3">A locked backup you can restore in one click</div>
            </div>
            <Toggle v-model="backup" />
          </label>
          <label class="flex items-center gap-4 px-4 py-3.5">
            <div class="min-w-0 flex-1">
              <div class="text-[13px] font-medium">Keep {{ cur.kind === 'Mods' ? 'mods' : 'plugins' }} and configs</div>
              <div class="text-[12px] text-ink-3">{{ crossing ? `${sel.name} can't load them. They stay in place, switched off.` : 'Everything carries over as it is' }}</div>
            </div>
            <Toggle v-model="keep" :disabled="crossing" />
          </label>
          <Check v-model="eula" class="w-full px-4 py-3.5">I agree to the Minecraft EULA</Check>
        </div>
        <div v-if="downgrade" class="flex items-start gap-2.5 border-t border-line px-4 py-3 text-[12.5px] text-ink-2">
          <Ico name="warning" class="mt-px text-[15px] text-warn" />
          Going to an older version can break worlds. Keep the backup on.
        </div>
      </template>

      <template v-if="step < 0" #foot>
        <span class="pl-2 text-[12px] text-ink-3">{{ switching ? 'Switching software is not in the panel yet' : same ? 'Already running this' : !supported ? 'The panel can not list versions for this software' : 'Takes about a minute' }}</span>
        <button class="btn btn-primary ml-auto h-8" :disabled="same || !eula || !version || switching || !known" @click="run">
          <Ico name="swap" class="text-[14px]" />{{ pick === current.id ? 'Change' : 'Switch' }} to {{ sel.name }} {{ version }}
        </button>
      </template>
    </Panel>
  </div>
</template>
