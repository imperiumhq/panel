<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Modal from '../components/ui/Modal.vue'
import { addPlace, loadMap, loadPlayers, meta, stateFor } from '../lib/api/players'
import Ico from '../components/Ico.vue'
import PlayerFace from '../components/ui/PlayerFace.vue'
import Panel from '../components/ui/Panel.vue'
import Pix from '../components/ui/Pix.vue'
import Seg from '../components/ui/Seg.vue'
import Check from '../shell/ui/Check.vue'
import ActionModal from '../components/admin/ActionModal.vue'
import MapCanvas from '../components/admin/MapCanvas.vue'
import PlayerCard from '../components/admin/PlayerCard.vue'
import { live, onBack } from '../lib/api/health'
import { can, settingsFor } from '../lib/api/settings'
import { current, currentId } from '../lib/app/data'
import { actionsFor, grid, mapSize, worldPos, type GPlayer, type McWorld } from '../lib/gameadmin'

const server = currentId.value
const settingsApi = settingsFor(server)

const s = computed(() => stateFor(server, current().game))
const info = computed(() => meta[server])
const mapError = ref('')
async function refresh() {
  await loadPlayers(server, current().game)
  try {
    await loadMap(server, current().game)
    mapError.value = ''
  } catch (e) {
    mapError.value = e instanceof Error ? e.message : 'The map could not be loaded.'
  }
}
async function loadSize() {
  if (current().game !== 'rust' || !can('startup.read')) return
  const st = await settingsApi.startup().catch(() => null)
  const v = st?.variables.find((x) => /(WORLD|MAP|LEVEL)_?SIZE/i.test(x.env))
  const n = Number(v?.value || v?.default)
  if (Number.isFinite(n) && n >= 1000 && n <= 6000) s.value.size = n
}
onMounted(() => loadSize().finally(refresh))
onBack(refresh)
const span = computed(() => mapSize(s.value))
const isRust = computed(() => s.value.game === 'rust')
const world = ref<McWorld>('overworld')

const names = ref(current().game !== 'rust')
const places = ref(true)
const sleepers = ref(true)
const showGrid = ref(true)

const cells = computed(() => (isRust.value ? Math.floor(span.value / 146.3) : 0))
const label = (c: number, r: number) => grid((c + 0.5) / cells.value, (r + 0.5) / cells.value, span.value)

const online = computed(() => s.value.players.filter((p) => p.online && p.placed && (isRust.value || (p.world ?? 'overworld') === world.value)))
const sleeping = computed(() => (isRust.value && sleepers.value ? s.value.players.filter((p) => !p.online && p.sleeping) : []))
const landmarks = computed(() => (isRust.value ? s.value.places : ((s.value.places as { world?: string }[]).filter((p) => (p.world ?? 'overworld') === world.value) as typeof s.value.places)))
const everyone = computed(() => s.value.players.filter((p) => p.online))
const lost = computed(() => !!info.value?.loaded && info.value.reachable && everyone.value.length > 0 && !everyone.value.some((p) => p.placed))

const picked = ref<string | null>(null)
const player = computed(() => s.value.players.find((p) => p.id === picked.value) ?? null)
const spot = ref<{ u: number; v: number } | null>(null)
watch(world, () => (spot.value = null))
watch(() => current().game, (g) => (names.value = g !== 'rust'))

const map = ref<InstanceType<typeof MapCanvas>>()
function choose(p: GPlayer, fly = false) {
  if (!isRust.value && p.world && p.world !== world.value) world.value = p.world
  picked.value = p.id
  if (fly && p.placed) setTimeout(() => map.value?.focus(p.u, p.v), 0)
}

function ground(u: number, v: number) {
  spot.value = { u, v }
}

const where = (u: number, v: number) => {
  const w = worldPos(s.value.game, u, v, span.value)
  return isRust.value ? `${grid(u, v, span.value)} · ${w.x}, ${w.z}` : `x ${w.x}, z ${w.z}`
}

const tp = computed(() => actionsFor(s.value.game).find((a) => a.id === 'teleport')!)
const teleporting = ref(false)

const query = ref('')
const list = computed(() => everyone.value.filter((p) => !query.value || p.name.toLowerCase().includes(query.value.toLowerCase())))

const naming = ref(false)
const placeName = ref('')
const savingPlace = ref(false)
async function savePlace() {
  const n = placeName.value.trim()
  if (!n || !spot.value || savingPlace.value) return
  savingPlace.value = true
  const ok = await addPlace(s.value, isRust.value ? 'overworld' : world.value, n, spot.value.u, spot.value.v)
  savingPlace.value = false
  if (ok) {
    naming.value = false
    placeName.value = ''
  }
}

const timer = setInterval(() => document.visibilityState === 'visible' && refresh(), 10000)
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
    <section class="sheet flow-root min-w-0 p-1.5">
      <header class="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2 py-1.5 pl-3 pr-1.5">
        <Seg
          v-if="!isRust"
          v-model="world"
          :options="[
            { id: 'overworld', label: 'Overworld' },
            { id: 'nether', label: 'Nether' },
            { id: 'end', label: 'The End' },
          ]"
        />
        <span v-else class="min-w-0 text-[13px]">
          <span class="font-semibold tracking-[-0.01em]">Player positions</span>
        </span>
        <div class="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <Check v-model="names">Names</Check>
          <Check v-model="places">{{ isRust ? 'Monuments' : 'Places' }}</Check>
          <Check v-if="isRust" v-model="sleepers">Sleepers</Check>
          <Check v-if="isRust" v-model="showGrid">Grid</Check>
        </div>
      </header>
      <p v-if="mapError || (info?.loaded && !info.reachable)" class="flex items-start gap-2 px-3 pb-2 text-[12.5px] leading-[18px] text-ink-2"><Ico name="info" class="mt-px shrink-0 text-[14px] text-warn" />{{ mapError || (live() ? 'The game did not answer, so no players show on the map. Places still work.' : 'The server is not running, so no players show on the map. Places still work.') }}</p>
      <p v-else-if="lost" class="flex items-start gap-2 px-3 pb-2 text-[12.5px] leading-[18px] text-ink-2"><Ico name="info" class="mt-px shrink-0 text-[14px]" />The game does not say where players are by itself. {{ isRust ? 'The Rust plugin for this panel adds that.' : 'A map plugin for this panel adds that.' }} Saved places still work.</p>
      <div class="inset aspect-square w-full overflow-hidden sm:aspect-auto sm:h-[min(68vh,720px)] sm:min-h-[360px]">
        <MapCanvas ref="map" :cells="cells" :show-grid="isRust && showGrid" :label="label" @ground="ground">
          <template #default="{ place, size }">
            <template v-if="places">
              <span v-for="m in landmarks" :key="m.id" class="absolute flex -translate-x-1/2 -translate-y-[4.5px] flex-col items-center" :style="place(m.u, m.v)">
                <span class="mark" :class="m.kind === 'spawn' && 'mark-spawn'" />
                <span v-if="size >= 560" class="place-label mt-1 whitespace-nowrap text-[10.5px] font-medium">{{ m.name }}</span>
              </span>
            </template>
            <span v-for="p in sleeping" :key="p.id" class="sleeper absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full" :title="`${p.name}, asleep`" :style="place(p.u, p.v)" />
            <span v-if="spot" class="spot absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full" :style="place(spot.u, spot.v)" />
            <button
              v-for="p in online"
              :key="p.id"
              data-marker
              class="pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 items-center"
              :style="place(p.u, p.v)"
              :title="p.name"
              @click="choose(p)"
            >
              <PlayerFace v-if="!isRust" :name="p.name" :size="picked === p.id ? 22 : 18" class="head" :class="picked === p.id && 'head-on'" />
              <span v-else class="dot" :class="[picked === p.id && 'dot-on', p.health === 0 && 'dot-dead', p.admin && 'dot-admin']" />
              <span v-if="names || picked === p.id" class="tag absolute left-full ml-1.5 whitespace-nowrap rounded-[5px] px-1.5 py-px text-[11px] font-medium" :class="picked === p.id && 'tag-on'">{{ p.name }}</span>
            </button>
          </template>
          <template #over="{ reset, k }">
            <div class="pointer-events-none absolute inset-x-3 bottom-3 flex items-end gap-2">
              <div v-if="spot" class="pointer-events-auto flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[12px] bg-ground py-1.5 pl-3 pr-1.5 shadow-[0_0_0_1px_var(--color-line),0_2px_6px_rgb(23_23_23/0.08)]" @pointerdown.stop>
                <span class="flex min-w-0 items-center gap-1.5 text-[12.5px]">
                  <Ico name="location" class="shrink-0 text-[13px] text-accent" />
                  <span class="num truncate">{{ where(spot.u, spot.v) }}</span>
                </span>
                <button v-if="player && player.online && can('map.teleport')" class="btn btn-primary h-7 px-2.5 text-[12.5px]" @click="teleporting = true">Teleport {{ player.name }} here</button>
                <span v-else class="text-[12px] text-ink-2">Pick a player to send them here</span>
                <button v-if="can('map.edit')" class="btn btn-quiet h-7 px-2.5 text-[12.5px]" @click="naming = true">Save as a place</button>
                <button class="icon-btn size-7" title="Clear" @click="spot = null"><Ico name="close" class="text-[14px]" /></button>
              </div>
              <button v-if="k > 1" class="btn btn-quiet pointer-events-auto ml-auto h-8" @pointerdown.stop @click="reset()">Show all</button>
            </div>
          </template>
        </MapCanvas>
      </div>
    </section>

    <div class="grid h-max min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <PlayerCard v-if="player" :key="player.id" :state="s" :player="player" :point="spot" :world="world" closable @close="picked = null" />
      <Panel flush>
        <template #head>
          <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Online</h2>
          <span class="num text-[12.5px] text-ink-2">{{ everyone.length }}</span>
        </template>
        <div class="border-b border-line px-3 py-2">
          <label class="field field-wrap w-full text-ink-2">
            <Ico name="search" class="text-[14px]" />
            <input v-model="query" placeholder="Find a player" class="text-ink placeholder:text-ink-2" />
          </label>
        </div>
        <div class="scroll-thin max-h-[420px] divide-y divide-line overflow-y-auto">
          <button
            v-for="p in list"
            :key="p.id"
            class="flex w-full items-center gap-3 px-4 py-2 text-left text-[13px] transition-colors"
            :class="picked === p.id ? 'bg-[color-mix(in_srgb,var(--color-accent)_7%,transparent)]' : 'hover:bg-[color-mix(in_srgb,var(--color-ink)_2.5%,transparent)]'"
            @click="choose(p, true)"
          >
            <PlayerFace v-if="!isRust" :name="p.name" :size="24" />
            <Pix v-else :seed="p.name" :size="24" />
            <span class="min-w-0 flex-1">
              <span class="block truncate font-medium">{{ p.name }}</span>
              <span class="num block truncate text-[12px] text-ink-2">{{ !p.placed ? 'Place not known' : isRust ? grid(p.u, p.v, span) : p.world === 'nether' ? 'Nether' : p.world === 'end' ? 'The End' : 'Overworld' }}{{ p.ping ? `, ${p.ping} ms` : '' }}</span>
            </span>
            <Ico name="location" class="shrink-0 text-[14px] text-ink-2" />
          </button>
          <p v-if="!list.length" class="px-4 py-4 text-[12.5px] text-ink-2">{{ query ? 'No player matches.' : info?.loaded ? 'Nobody is online right now.' : 'Loading' }}</p>
        </div>
      </Panel>
    </div>

    <Modal v-if="naming && spot" title="Save this spot" :body="`Name it so staff can send players to ${where(spot.u, spot.v)}.`" :width="400" @close="naming = false">
      <input v-model="placeName" class="field w-full" placeholder="Shop, arena, base…" maxlength="64" @keydown.enter="savePlace" />
      <template #foot>
        <button class="btn btn-quiet h-8" @click="naming = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="!placeName.trim() || savingPlace" @click="savePlace"><Ico name="location" class="text-[14px]" />{{ savingPlace ? 'Saving…' : 'Save place' }}</button>
      </template>
    </Modal>

    <ActionModal v-if="teleporting && player" :state="s" :player="player" :action="tp" :point="spot" :world="world" @close="teleporting = false" @done="spot = null" />
  </div>
</template>

<style scoped>
.dot {
  display: block;
  width: 11px;
  height: 11px;
  border-radius: 999px;
  background: var(--color-accent);
  box-shadow:
    0 0 0 2px #fff,
    0 1px 3px rgb(0 0 0 / 0.3);
  transition:
    width 0.15s,
    height 0.15s;
}
.dot-admin {
  background: #f59e0b;
}
.dot-dead {
  background: var(--color-bad);
}
.dot-on {
  width: 15px;
  height: 15px;
  box-shadow:
    0 0 0 2px #fff,
    0 0 0 4px var(--color-accent);
}
.head {
  border-radius: 4px;
  box-shadow:
    0 0 0 2px #fff,
    0 1px 3px rgb(0 0 0 / 0.35);
}
.head-on {
  box-shadow:
    0 0 0 2px #fff,
    0 0 0 4px var(--color-accent);
}
.tag {
  color: var(--color-ink);
  background: color-mix(in srgb, var(--color-ground) 90%, transparent);
  box-shadow: 0 0 0 1px var(--color-line);
}
.tag-on {
  color: #fff;
  background: var(--color-accent);
  box-shadow: none;
}
.mark {
  display: block;
  width: 9px;
  height: 9px;
  border-radius: 2px;
  background: #1f1f1d;
  box-shadow: 0 0 0 1.5px #fff;
}
.mark-spawn {
  border-radius: 999px;
  background: #fff;
  box-shadow: 0 0 0 2.5px #1f1f1d;
}
.place-label {
  color: #1f1f1d;
  -webkit-text-stroke: 3px rgb(255 255 255 / 0.85);
  paint-order: stroke fill;
}
.sleeper {
  background: #6b6b66;
  box-shadow: 0 0 0 1.5px rgb(255 255 255 / 0.85);
}
.spot {
  box-shadow:
    0 0 0 2px #fff,
    0 0 0 3.5px var(--color-accent);
}
</style>
