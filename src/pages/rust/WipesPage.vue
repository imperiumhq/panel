<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Empty from '../../components/ui/Empty.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Seg from '../../components/ui/Seg.vue'
import Select from '../../components/ui/Select.vue'
import TimePicker from '../../components/ui/TimePicker.vue'
import Check from '../../shell/ui/Check.vue'
import RadioDot from '../../shell/ui/RadioDot.vue'
import { days, rust, wipeFiles, wipeNames, wipes, type WipeSchedule, type WipeType } from '../../lib/rust'
import { toast } from '../../lib/toast'

const types: { id: WipeType; sub: string }[] = [
  { id: 'map', sub: 'A new map. Players keep their blueprints.' },
  { id: 'blueprints', sub: 'A new map, and everyone learns blueprints again.' },
  { id: 'full', sub: 'Everything players have, including names and teams.' },
]

const type = ref<WipeType>('map')
const seedMode = ref<'random' | 'custom' | 'keep'>('random')
const seed = ref('')
const asking = ref(false)
const running = ref<number | null>(null)
const seedOk = computed(() => seedMode.value !== 'custom' || /^\d{1,10}$/.test(seed.value))

function wipe() {
  asking.value = false
  running.value = 0
  const steps = ['Stopping the server', 'Removing files', 'Setting the seed', 'Starting again']
  const tick = () => {
    if (running.value === null) return
    if (running.value >= steps.length - 1) {
      const s = seedMode.value === 'keep' ? rust.seed : seedMode.value === 'custom' ? Number(seed.value) : Math.floor(Math.random() * 2 ** 31)
      rust.seed = s
      wipes.history.unshift({ id: Date.now(), type: type.value, when: 'Just now', by: 'hand', files: wipeFiles[type.value].length, seed: s })
      running.value = null
      toast({ title: `${wipeNames[type.value]} done`, body: `Seed ${s}. The server is starting with the new map.` })
      return
    }
    running.value++
    setTimeout(tick, 900)
  }
  setTimeout(tick, 900)
}
const runSteps = ['Stopping the server', 'Removing files', 'Setting the seed', 'Starting again']

const adding = ref(false)
const nType = ref<WipeType>('map')
const nCad = ref<WipeSchedule['cadence']>('weekly')
const nDay = ref(4)
const nTime = ref('19:00')
const nRandom = ref(true)
const nWarn = ref(true)
const tz = Intl.DateTimeFormat().resolvedOptions().timeZone

function cadenceText(s: Pick<WipeSchedule, 'cadence' | 'day' | 'time'>) {
  if (s.cadence === 'forced') return `On the monthly forced wipe at ${s.time}`
  return `${s.cadence === 'weekly' ? 'Every' : 'Every other'} ${days[s.day]} at ${s.time}`
}

function addSchedule() {
  wipes.schedules.push({ id: Date.now(), type: nType.value, cadence: nCad.value, day: nCad.value === 'forced' ? 4 : nDay.value, time: nTime.value, random: nRandom.value, warn: nWarn.value, next: nCad.value === 'forced' ? 'Thu 1 Jan, ' + nTime.value : `${days[nDay.value].slice(0, 3)}, ${nTime.value}` })
  adding.value = false
  toast({ title: 'Wipe scheduled', body: cadenceText({ cadence: nCad.value, day: nDay.value, time: nTime.value }) })
}

const removing = ref<WipeSchedule | null>(null)
function removeSchedule() {
  if (!removing.value) return
  wipes.schedules.splice(wipes.schedules.indexOf(removing.value), 1)
  removing.value = null
}
</script>

<template>
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
    <div class="grid h-max gap-4">
      <Panel title="Wipe now" flush>
        <template #head>
          <span class="text-[12.5px] text-ink-3">The server stops, files go, and it starts on a new map</span>
        </template>
        <div class="divide-y divide-line">
          <button v-for="t in types" :key="t.id" class="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]" @click="type = t.id">
            <RadioDot :on="type === t.id" />
            <span class="min-w-0 flex-1">
              <span class="block text-[13.5px] font-medium">{{ wipeNames[t.id] }}</span>
              <span class="block text-[12.5px] text-ink-3">{{ t.sub }}</span>
            </span>
          </button>
          <div class="px-4 py-3.5">
            <div class="mb-2 text-[12.5px] font-medium">Map seed</div>
            <div class="flex flex-wrap items-center gap-3">
              <Seg v-model="seedMode" :options="[{ id: 'random', label: 'New random seed' }, { id: 'custom', label: 'Choose a seed' }, { id: 'keep', label: `Keep ${rust.seed}` }]" />
              <input v-if="seedMode === 'custom'" v-model="seed" class="field h-8 w-36 font-mono text-[13px]" inputmode="numeric" placeholder="1847382" />
            </div>
          </div>
          <div class="px-4 py-3.5">
            <div class="mb-1.5 text-[12.5px] font-medium">Removed from <span class="font-mono">server/{{ rust.identity }}</span></div>
            <p class="font-mono text-[12px] leading-[19px] text-ink-3">{{ wipeFiles[type].join('  ') }}</p>
          </div>
        </div>
        <template #foot>
          <span v-if="running !== null" class="flex items-center gap-2 px-2 text-[12.5px] text-ink-2">
            <span class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
            {{ runSteps[running] }}
          </span>
          <button class="btn btn-primary ml-auto h-8" :disabled="running !== null || !seedOk" @click="asking = true">Wipe now</button>
        </template>
      </Panel>

      <Panel title="Recent wipes" flush>
        <Empty v-if="!wipes.history.length" title="No wipes yet" body="Wipes you run here or on a schedule show up here." />
        <div class="divide-y divide-line">
          <div v-for="h in wipes.history.slice(0, 10)" :key="h.id" class="flex items-center gap-4 px-4 py-3 text-[13px]">
            <Ico :name="h.failed ? 'warning' : 'check'" class="shrink-0 text-[15px]" :class="h.failed ? 'text-bad' : 'text-good'" />
            <span class="min-w-0 flex-1">
              <span class="block font-medium">{{ wipeNames[h.type] }}<span class="font-normal text-ink-3"> · {{ h.by === 'schedule' ? 'Scheduled' : 'Started by hand' }}</span></span>
              <span class="block text-[12.5px]" :class="h.failed ? 'text-bad' : 'text-ink-3'">{{ h.failed ?? `${h.files} kinds of files removed · seed ${h.seed}` }}</span>
            </span>
            <span class="shrink-0 text-[12.5px] text-ink-3">{{ h.when }}</span>
          </div>
        </div>
      </Panel>
    </div>

    <Panel title="Scheduled wipes" flush class="h-max">
      <template #actions>
        <button class="btn btn-quiet h-8" @click="adding = true"><Ico name="plus" class="text-[14px]" />Add</button>
      </template>
      <Empty v-if="!wipes.schedules.length" title="Nothing scheduled" body="Add the weekly wipe here, and the forced wipe on the first Thursday." />
      <div class="divide-y divide-line">
        <div v-for="s in wipes.schedules" :key="s.id" class="flex items-start gap-3 px-4 py-3.5">
          <Ico name="schedules" class="mt-0.5 shrink-0 text-[15px] text-ink-3" />
          <div class="min-w-0 flex-1">
            <div class="text-[13px] font-medium">{{ wipeNames[s.type] }}</div>
            <div class="text-[12.5px] text-ink-2">{{ cadenceText(s) }}</div>
            <div class="mt-0.5 text-[12px] text-ink-3">Next {{ s.next }} · {{ s.random ? 'new seed' : 'same seed' }}{{ s.warn ? ' · warns players' : '' }}</div>
          </div>
          <button class="icon-btn" title="Remove" @click="removing = s"><Ico name="trash" class="text-[15px]" /></button>
        </div>
      </div>
      <p class="border-t border-line px-4 py-3 text-[12px] leading-[18px] text-ink-3">Times are in {{ tz }}. With warnings on, players see a message 15, 5 and 1 minutes before.</p>
    </Panel>

    <Modal v-if="asking" :title="`${wipeNames[type]} now?`" body="This can't be undone. Take a backup first if you might want this map back." @close="asking = false">
      <p class="text-[12.5px] leading-[19px] text-ink-2">{{ wipeFiles[type].length }} kinds of files go from server/{{ rust.identity }}. The map uses {{ seedMode === 'keep' ? `seed ${rust.seed} again` : seedMode === 'custom' ? `seed ${seed}` : 'a new random seed' }}.</p>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="asking = false">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.15)]" @click="wipe">Wipe</button>
      </template>
    </Modal>

    <Modal v-if="adding" title="Schedule a wipe" body="Runs on its own, even when nobody is around." :width="460" @close="adding = false">
      <div class="grid gap-4">
        <div>
          <label class="mb-1.5 block text-[12.5px] font-medium">Wipe</label>
          <Select v-model="nType" :options="types.map((t) => ({ value: t.id, label: wipeNames[t.id], hint: t.sub }))" />
        </div>
        <div>
          <label class="mb-1.5 block text-[12.5px] font-medium">How often</label>
          <Seg v-model="nCad" :options="[{ id: 'weekly', label: 'Every week' }, { id: 'biweekly', label: 'Every other week' }, { id: 'forced', label: 'Forced wipe' }]" />
          <p v-if="nCad === 'forced'" class="mt-1.5 text-[12px] text-ink-3">Facepunch's monthly update, on the first Thursday.</p>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div v-if="nCad !== 'forced'">
            <label class="mb-1.5 block text-[12.5px] font-medium">Day</label>
            <Select v-model="nDay" :options="days.map((d, i) => ({ value: i, label: d }))" />
          </div>
          <div>
            <label class="mb-1.5 block text-[12.5px] font-medium">Time</label>
            <TimePicker v-model="nTime" />
          </div>
        </div>
        <div class="grid gap-2.5">
          <Check v-model="nRandom">New random seed each wipe</Check>
          <Check v-model="nWarn" hint="15, 5 and 1 minutes before">Warn players in chat</Check>
        </div>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="adding = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="addSchedule">Add schedule</button>
      </template>
    </Modal>

    <Modal v-if="removing" :title="`Stop this ${wipeNames[removing.type].toLowerCase()}?`" :body="cadenceText(removing) + '. Past wipes stay in the list.'" @close="removing = null">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = null">Cancel</button>
        <button class="btn ml-auto h-8 !bg-bad !text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.15)]" @click="removeSchedule">Remove</button>
      </template>
    </Modal>
  </div>
</template>
