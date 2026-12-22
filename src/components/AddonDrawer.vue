<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Ico from './Ico.vue'
import AddonIcon from './ui/AddonIcon.vue'
import { compact, days, type Addon } from '../lib/data'
import { bullets, detailsOf, plainText, versionsOf, type Details, type Version } from '../lib/live'
import { current } from '../lib/app/data'
import { gameVersion } from '../lib/mcextra'

const props = defineProps<{ addon: Addon; kind: 'plugins' | 'mods'; busy?: string; locked?: boolean }>()
const emit = defineEmits<{ close: []; install: [version: string]; remove: [] }>()

const game = computed(() => gameVersion(current().version, current().loader) ?? '')
const versions = ref<Version[] | null>(null)
const details = ref<Details | null>(null)
const pick = ref('')
const shot = ref(0)
const more = ref(false)

async function load() {
  versions.value = null
  details.value = null
  shot.value = 0
  more.value = false
  const a = props.addon
  const [v, d] = await Promise.all([versionsOf(a, props.kind, current().loader), detailsOf(a)])
  if (a !== props.addon) return
  versions.value = v
  details.value = d
  const fits = v.find((x) => x.channel === 'release' && x.games.includes(game.value)) ?? v.find((x) => x.channel === 'release') ?? v[0]
  pick.value = fits?.number ?? a.latest
}
watch(() => props.addon.id, load, { immediate: true })

const latest = computed(() => versions.value?.find((v) => v.channel === 'release') ?? versions.value?.[0])
const newer = computed(() => {
  if (!versions.value || !props.addon.installed) return []
  const i = versions.value.findIndex((v) => v.number === props.addon.installed)
  return i > 0 ? versions.value.slice(0, i) : []
})
const changes = computed(() => {
  const src = newer.value.length ? newer.value : latest.value ? [latest.value] : []
  return src.flatMap((v) => bullets(v.changelog, 4)).slice(0, 6)
})
const about = computed(() => plainText(details.value?.body ?? '', more.value ? 2400 : 520))
const gallery = computed(() => (details.value?.gallery.length ? details.value.gallery : props.addon.banner ? [{ url: props.addon.banner }] : []))
const fitsGame = (v: Version) => !!game.value && v.games.includes(game.value)
const newestGame = (v: Version) => [...v.games].sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0]

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <div class="back fixed inset-0 z-[85] bg-[rgb(23_23_23/0.14)]" @mousedown="emit('close')" />
    <aside class="drawer fixed bottom-3 right-3 top-3 z-[86] flex w-[480px] flex-col overflow-hidden rounded-[16px] bg-ground text-ink shadow-[0_0_0_1px_rgb(23_23_23/0.08),0_24px_64px_-16px_rgb(23_23_23/0.35)]">
      <div class="scroll-thin min-h-0 flex-1 overflow-y-auto">
        <div class="relative">
          <div v-if="gallery.length" class="relative aspect-[16/8] overflow-hidden bg-surface">
            <img v-for="(g, i) in gallery.slice(0, 6)" :key="g.url" :src="g.url" alt="" referrerpolicy="no-referrer" class="absolute inset-0 size-full object-cover transition-opacity duration-500" :class="i === shot ? 'opacity-100' : 'opacity-0'" />
            <div class="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-ground to-transparent" />
            <div v-if="gallery.length > 1" class="absolute bottom-3 right-4 flex gap-1">
              <button v-for="(g, i) in gallery.slice(0, 6)" :key="g.url" class="h-1.5 rounded-full transition-all duration-300" :class="i === shot ? 'w-5 bg-ink' : 'w-1.5 bg-ink/25 hover:bg-ink/45'" @click="shot = i" />
            </div>
          </div>
          <div v-else-if="!details" class="skel aspect-[16/8]" />
          <div v-else class="dots aspect-[16/5] bg-accent/40" />
          <button class="icon-btn absolute right-3 top-3 !bg-ground/85 backdrop-blur" title="Close" @click="emit('close')"><Ico name="close" class="text-[17px]" /></button>
        </div>

        <header class="relative -mt-7 flex items-end gap-3.5 px-5">
          <AddonIcon :src="addon.icon" :seed="addon.id" :size="64" class="shadow-[0_0_0_4px_var(--color-ground),0_6px_16px_-6px_rgb(0_0_0/0.25)]" />
          <div class="min-w-0 flex-1 pb-0.5">
            <h2 class="truncate text-[18px] font-semibold tracking-[-0.02em]">{{ addon.name }}</h2>
            <div class="truncate text-[12.5px] text-ink-2">by {{ addon.author }} on {{ addon.source }}</div>
          </div>
        </header>

        <p class="px-5 pt-3 text-[13.5px] leading-[20px]">{{ addon.desc }}</p>

        <div class="mx-5 mt-4 grid grid-cols-3 divide-x divide-line rounded-[var(--r-inner)] shadow-[0_0_0_1px_var(--color-line)]">
          <div class="px-3 py-2.5">
            <div class="text-[11.5px] text-ink-3">Downloads</div>
            <div class="num text-[14px] font-semibold">{{ compact(addon.downloads) }}</div>
          </div>
          <div class="px-3 py-2.5">
            <div class="text-[11.5px] text-ink-3">Updated</div>
            <div class="num text-[14px] font-semibold">{{ days(addon.updated) }}</div>
          </div>
          <div class="px-3 py-2.5">
            <div class="text-[11.5px] text-ink-3">{{ addon.installed ? 'You have' : 'Latest' }}</div>
            <div class="num truncate text-[14px] font-semibold">{{ addon.installed ?? latest?.number ?? '…' }}</div>
          </div>
        </div>

        <section v-if="changes.length" class="mx-5 mt-5">
          <h3 class="text-[13px] font-semibold">{{ newer.length ? `New since ${addon.installed}` : `What's in ${latest?.number}` }}</h3>
          <ul class="mt-2 space-y-1.5">
            <li v-for="c in changes" :key="c" class="flex gap-2.5 text-[13px] leading-[19px] text-ink-2">
              <span class="mt-[7px] size-1 shrink-0 rounded-full bg-ink-3" />{{ c }}
            </li>
          </ul>
        </section>

        <section v-if="about" class="mx-5 mt-5">
          <h3 class="text-[13px] font-semibold">About</h3>
          <p class="mt-1.5 whitespace-pre-line text-[13px] leading-[20px] text-ink-2">{{ about }}<template v-if="!more && (details?.body.length ?? 0) > 520">…</template></p>
          <button v-if="(details?.body.length ?? 0) > 520" class="mt-1 text-[12.5px] font-medium text-accent hover:underline" @click="more = !more">{{ more ? 'Show less' : 'Read more' }}</button>
          <div v-if="details?.links.length || details?.license" class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px]">
            <a v-for="l in details!.links" :key="l.label" :href="l.url" target="_blank" rel="noopener" class="flex items-center gap-1 text-ink-2 hover:text-ink"><Ico name="popout" class="text-[12px]" />{{ l.label }}</a>
            <span v-if="details?.license" class="text-ink-3">{{ details.license }} licence</span>
          </div>
        </section>

        <section class="mt-5 pb-5">
          <h3 class="px-5 text-[13px] font-semibold">Versions</h3>
          <div class="mt-2 px-3">
            <template v-if="!versions">
              <div v-for="i in 4" :key="i" class="flex h-[46px] items-center gap-3 px-2">
                <span class="skel size-3.5 rounded-full" />
                <span class="flex-1 space-y-1.5"><span class="skel block h-2.5 w-24 rounded-full" /><span class="skel block h-2 w-16 rounded-full" /></span>
                <span class="skel h-2.5 w-28 rounded-full" />
              </div>
            </template>
            <div v-else-if="!versions.length" class="px-2 py-3 text-[13px] text-ink-3">Couldn't load versions right now.</div>
            <label
              v-for="v in versions ?? []"
              :key="v.number"
              class="flex h-[46px] cursor-pointer items-center gap-3 rounded-[var(--r-inner)] px-2 transition-colors"
              :class="pick === v.number ? 'bg-[color-mix(in_srgb,var(--color-accent)_7%,transparent)]' : 'hover:bg-[color-mix(in_srgb,var(--color-ink)_4%,transparent)]'"
            >
              <input v-model="pick" type="radio" :value="v.number" class="size-3.5 accent-[var(--color-accent)]" />
              <span class="min-w-0 flex-1">
                <span class="num flex items-center gap-2 text-[13px] font-medium">
                  <span class="truncate">{{ v.number }}</span>
                  <span v-if="v.number === addon.installed" class="shrink-0 text-[12px] font-normal text-good">Installed</span>
                  <span v-else-if="v.channel !== 'release'" class="shrink-0 text-[12px] font-normal capitalize text-warn">{{ v.channel }}</span>
                </span>
                <span class="num block text-[12px] text-ink-3">{{ days(v.date) }} · {{ compact(v.downloads) }} downloads</span>
              </span>
              <span class="num flex shrink-0 items-center gap-1.5 text-[12px]" :class="fitsGame(v) ? 'text-ink-2' : 'text-ink-3'">
                <Ico v-if="fitsGame(v)" name="check" class="text-[13px] text-good" />
                {{ fitsGame(v) ? `Works with ${game}` : v.games.length ? `Made for ${newestGame(v)}` : 'Any version' }}
              </span>
            </label>
          </div>
        </section>
      </div>

      <footer class="foot flex items-center gap-2 px-4 py-3">
        <button v-if="addon.installed" class="btn btn-quiet h-8 !text-bad" @click="emit('remove')"><Ico name="trash" class="text-[14px]" />Remove</button>
        <a v-else-if="addon.url" :href="addon.url" target="_blank" rel="noopener" class="btn btn-quiet h-8"><Ico name="popout" class="text-[14px]" />{{ addon.source }}</a>
        <span v-if="busy" class="ml-auto flex h-8 items-center gap-2 px-2 text-[12.5px] text-ink-2">
          <span class="size-3.5 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />{{ busy === 'install' ? 'Installing' : 'Updating' }}
        </span>
        <button v-else-if="pick === addon.installed" class="btn btn-quiet ml-auto h-8" disabled><Ico name="check" class="text-[14px]" />Installed</button>
        <button v-else class="btn btn-primary ml-auto h-8" :disabled="locked || !pick" @click="emit('install', pick)">
          <Ico :name="addon.installed ? 'swap' : 'plus'" class="text-[14px]" />{{ addon.installed ? `Switch to ${pick}` : `Install ${pick}` }}
        </button>
      </footer>
    </aside>
  </Teleport>
</template>

<style scoped>
.back {
  animation: fade 0.2s var(--ease-out-soft) both;
}
.drawer {
  animation: slide 0.42s var(--ease-out-soft) both;
}
@keyframes fade {
  from {
    opacity: 0;
  }
}
@keyframes slide {
  from {
    opacity: 0;
    transform: translateX(24px);
    filter: blur(3px);
  }
}
</style>
