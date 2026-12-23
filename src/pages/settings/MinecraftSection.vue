<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import McServerIcon from '../../components/ui/McServerIcon.vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import { current } from '../../lib/app/data'
import { ago, size } from '../../lib/data'
import { fromProperty, mcColors, mcFormats, parseMotd, toProperty, visibleLength, type Problem } from '../../lib/minecraft'
import { readToChange } from '../../lib/text-file'
import { toast } from '../../lib/toast'
import { webLink } from '../../lib/api/address'
import { can, errorText, fail, loadDetail, rename } from '../../lib/api/settings'
import { currentId } from '../../lib/app/data'
import { limits } from '../../lib/runtime'
import { health, onBack } from '../../lib/api/health'
import { isMissing } from '../../lib/api/files'
import { filesApi } from '../../lib/api/server'

const server = currentId.value

type LogFile = { name: string; size: number; ago: number }
const logFiles = ref<LogFile[]>([])
const logsErr = ref('')

const motdErr = ref('')
const motdReady = ref(false)
async function load() {
  loadDetail()
  motdErr.value = logsErr.value = ''
  filesApi
    .read(server, '/server.properties')
    .then(({ content }) => {
      const m = content.match(/^motd=(.*)$/m)
      saved.value = motd.value = m ? fromProperty(m[1]!) : ''
      motdReady.value = true
    })
    .catch((e) => (motdErr.value = isMissing(e) ? 'There is no server.properties yet. Start the server once and it makes one.' : errorText(e)))
  try {
    const r = await filesApi.list(server, '/logs')
    logFiles.value = r.items
      .filter((f) => f.kind === 'file' && f.name.endsWith('.log'))
      .sort((a, b) => b.modifiedTs - a.modifiedTs)
      .map((f) => ({ name: f.name, size: f.size, ago: Math.max(0, Math.round((Date.now() - f.modifiedTs * (f.modifiedTs < 1e12 ? 1000 : 1)) / 60000)) }))
    log.value = logFiles.value[0]?.name ?? ''
  } catch (e) {
    if (!isMissing(e)) logsErr.value = errorText(e)
  }
}
onMounted(load)
onBack(() => (!motdReady.value || logsErr.value) && load())

async function pushIcon(icon: string | null, ok: () => void) {
  try {
    const r = await rename({ icon })
    if (r.serverIcon?.reason) toast({ title: 'Saved, but players do not see it yet', body: r.serverIcon.reason, tone: 'info' }, 6000)
    else ok()
  } catch (e) {
    fail(e, icon ? 'Could not upload the icon' : 'Could not remove the icon')
  }
}

const saved = ref('')
const motd = ref('')
const area = ref<HTMLTextAreaElement>()
const lines = computed(() => parseMotd(motd.value))
const changed = computed(() => motd.value !== saved.value)
const tooLong = computed(() => motd.value.split('\n').some((l) => visibleLength(l) > 59))

function insert(code: string) {
  const el = area.value
  const at = el?.selectionStart ?? motd.value.length
  const end = el?.selectionEnd ?? at
  const tag = `§${code}`
  motd.value = motd.value.slice(0, at) + tag + motd.value.slice(at, end) + (end > at ? '§r' : '') + motd.value.slice(end)
  nextTick(() => {
    el?.focus()
    const pos = end > at ? end + tag.length + 2 : at + tag.length
    el?.setSelectionRange(pos, pos)
  })
}

function keepTwoLines() {
  const parts = motd.value.split('\n')
  if (parts.length > 2) motd.value = parts.slice(0, 2).join('\n')
}

const savingMotd = ref(false)
async function saveMotd() {
  if (savingMotd.value) return
  savingMotd.value = true
  try {
    const content = await readToChange(server, '/server.properties')
    const line = `motd=${toProperty(motd.value)}`
    const next = /^motd=.*$/m.test(content) ? content.replace(/^motd=.*$/m, () => line) : `${content.replace(/\n?$/, '\n')}${line}\n`
    await filesApi.write(server, '/server.properties', next)
  } catch (e) {
    return fail(e, 'Could not save the message of the day')
  } finally {
    savingMotd.value = false
  }
  saved.value = motd.value
  toast({ title: 'Message of the day saved', body: 'Players see it after the next restart' })
}

const file = ref<HTMLInputElement>()
function pick(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0]
  if (!f) return
  const img = new Image()
  img.onload = () => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const s = Math.min(img.width, img.height)
    const ctx = c.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 64, 64)
    URL.revokeObjectURL(img.src)
    pushIcon(c.toDataURL('image/png'), () => toast({ title: 'Server icon uploaded', body: 'Cropped to 64×64. It shows after the next restart' }))
  }
  img.src = URL.createObjectURL(f)
  ;(e.target as HTMLInputElement).value = ''
}
function removeIcon() {
  pushIcon(null, () => toast({ title: 'Server icon removed', body: 'The default icon shows after the next restart' }))
}
const canIcon = computed(() => can('settings.rename'))

const log = ref('')
const logOptions = computed(() => logFiles.value.map((l) => ({ value: l.name, label: l.name, hint: `${size(l.size)} · ${ago(l.ago)}` })))
const sharing = ref(false)
const shared = ref<{ file: string; url: string; problems: Problem[] } | null>(null)
async function share() {
  if (sharing.value || !log.value) return
  sharing.value = true
  const name = log.value
  try {
    const { content } = await filesApi.read(server, `/logs/${name}`)
    const up = await fetch('https://api.mclo.gs/1/log', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ content }) }).then((r) => r.json() as Promise<{ success: boolean; id?: string; url?: string; error?: string }>)
    if (!up.success || !up.id || !up.url) throw new Error(up.error || 'mclo.gs did not take the log.')
    const info = await fetch(`https://api.mclo.gs/1/insights/${up.id}`)
      .then((r) => r.json() as Promise<{ analysis?: { problems?: { message: string; solutions?: { message: string }[] }[] } }>)
      .catch(() => ({}) as { analysis?: undefined })
    const problems: Problem[] = (info.analysis?.problems ?? []).map((p) => ({ message: p.message, solutions: (p.solutions ?? []).map((x) => x.message) }))
    shared.value = { file: name, url: up.url, problems }
  } catch (e) {
    fail(e, 'Could not share the log')
  } finally {
    sharing.value = false
  }
}
const copied = ref(false)
function copyLink() {
  if (!shared.value) return
  copied.value = true
  setTimeout(() => (copied.value = false), 1500)
  navigator.clipboard?.writeText(shared.value.url).catch(() => (copied.value = false))
}
</script>

<template>
  <div class="grid gap-4">
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Server list</h2>
        <span class="text-[12.5px] text-ink-2">What players see before they join</span>
      </template>
      <div class="px-4 pt-4 pb-4">
        <div class="flex items-center gap-3 rounded-[var(--r-inner)] bg-[#1d1d1b] px-3 py-2.5 font-mono text-[12.5px] leading-[18px] text-white">
          <McServerIcon class="size-12" />
          <span class="min-w-0 flex-1">
            <span class="flex items-baseline justify-between gap-3">
              <span>{{ current().name }}</span>
              <span class="flex items-center gap-2 text-[#aaa]">
                {{ health.players ?? '?' }}/{{ limits.slots || '?' }}
                <span class="flex items-end gap-[1.5px]">
                  <i v-for="b in 5" :key="b" class="w-[2px] bg-[#55ff55]" :style="{ height: `${b * 2 + 1}px` }" />
                </span>
              </span>
            </span>
            <span v-for="(line, i) in lines" :key="i" class="block min-h-[18px] truncate whitespace-pre">
              <span
                v-for="(r, j) in line"
                :key="j"
                :style="{ color: r.color, fontWeight: r.bold ? 700 : 400, fontStyle: r.italic ? 'italic' : 'normal', textDecoration: [r.under && 'underline', r.strike && 'line-through'].filter(Boolean).join(' ') || 'none' }"
              >{{ r.text }}</span>
            </span>
          </span>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3.5">
        <span class="min-w-0 flex-1">
          <span class="block text-[13px] font-medium">Server icon</span>
          <span class="block text-[12.5px] text-ink-2">Any image works. It's cropped square and shrunk to 64×64</span>
        </span>
        <input ref="file" type="file" accept="image/*" class="hidden" @change="pick" />
        <button v-if="current().icon" class="btn btn-quiet" :disabled="!canIcon" @click="removeIcon"><Ico name="trash" class="text-[14px]" />Remove</button>
        <button class="btn btn-quiet" :disabled="!canIcon" @click="file?.click()"><Ico name="upload" class="text-[14px]" />{{ current().icon ? 'Replace' : 'Upload image' }}</button>
      </div>
    </Panel>

    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Message of the day</h2>
        <span class="text-[12.5px] text-ink-2">Two lines, shown under the name</span>
      </template>
      <div class="flex flex-wrap items-center gap-1 border-b border-line px-3 py-2">
        <button
          v-for="c in mcColors"
          :key="c.code"
          :title="`${c.name} (§${c.code})`"
          class="swatch size-[22px] rounded-[6px]"
          :style="{ background: c.hex }"
          @mousedown.prevent
          @click="insert(c.code)"
        />
        <span class="mx-1.5 h-5 w-px bg-line" />
        <button
          v-for="f in mcFormats"
          :key="f.code"
          :title="`${f.name} (§${f.code})`"
          class="fmt grid size-[26px] place-items-center rounded-[6px] text-[12.5px] text-ink-2 hover:text-ink"
          :class="{ 'font-bold': f.code === 'l', italic: f.code === 'o', underline: f.code === 'n', 'line-through': f.code === 'm' }"
          @mousedown.prevent
          @click="insert(f.code)"
        >{{ f.label }}</button>
      </div>
      <textarea
        ref="area"
        v-model="motd"
        rows="2"
        spellcheck="false"
        class="block w-full resize-none bg-transparent px-4 py-3 font-mono text-[13px] leading-[20px] outline-none"
        placeholder="A Minecraft Server"
        :disabled="!motdReady"
        aria-label="Message of the day"
        @input="keepTwoLines"
      />
      <p v-if="motdErr" class="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3 text-[12.5px]" role="alert"><Ico name="warning" class="text-[14px] text-bad" /><span class="min-w-0 flex-1">{{ motdErr }}</span><button class="btn btn-quiet h-7 text-[12px]" @click="load">Try again</button></p>
      <div class="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
        <span class="min-w-0 flex-1 text-[12.5px]" :class="tooLong ? 'text-warn' : 'text-ink-2'">
          {{ tooLong ? 'A line is over 59 characters, so the end gets cut off in the list' : 'Pick a colour or style, then type. Select text first to wrap it' }}
        </span>
        <button class="btn btn-quiet" :disabled="!changed" @click="motd = saved">Undo</button>
        <button class="btn btn-primary" :disabled="!changed || !motdReady || savingMotd || !can('files.write')" @click="saveMotd">{{ savingMotd ? 'Saving' : 'Save' }}</button>
      </div>
    </Panel>

    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Share logs</h2>
        <span class="text-[12.5px] text-ink-2">Upload a log to mclo.gs to get help</span>
      </template>
      <div class="flex flex-wrap items-center gap-2 px-4 py-3.5">
        <Select v-model="log" class="min-w-[240px] flex-1" :options="logOptions" placeholder="No logs yet" mono />
        <button class="btn btn-primary" :disabled="sharing || !log" @click="share">
          <Ico :name="sharing ? 'restart' : 'link'" class="text-[14px]" :class="sharing && 'animate-spin'" />{{ sharing ? 'Uploading…' : 'Share' }}
        </button>
      </div>
      <p v-if="logsErr" class="border-t border-line px-4 py-3 text-[12.5px] text-ink-2">{{ logsErr }}</p>
      <template v-if="shared">
        <div class="flex items-center gap-3 border-t border-line px-4 py-3 text-[13px]">
          <span class="w-16 shrink-0 text-ink-2">Link</span>
          <button class="copyable group flex min-w-0 flex-1 items-center gap-2 text-left font-mono text-[12.5px]" @click="copyLink">
            <span class="truncate">{{ shared.url }}</span>
            <Ico :name="copied ? 'check' : 'copy'" class="shrink-0 text-[14px] text-ink-3 group-hover:text-ink" />
          </button>
          <a class="btn btn-quiet h-8" :href="webLink(shared.url)" target="_blank" rel="noopener"><Ico name="popout" class="text-[14px]" />Open</a>
        </div>
        <div class="border-t border-line px-4 py-3.5">
          <p class="text-[13px] font-medium">{{ shared.problems.length ? `mclo.gs found ${shared.problems.length} problem${shared.problems.length > 1 ? 's' : ''} in ${shared.file}` : `mclo.gs found no problems in ${shared.file}` }}</p>
          <ul v-if="shared.problems.length" class="mt-3 grid gap-3">
            <li v-for="p in shared.problems" :key="p.message" class="flex gap-3">
              <Ico name="warning" class="mt-[3px] shrink-0 text-[14px] text-warn" />
              <span class="min-w-0">
                <span class="block text-[13px]">{{ p.message }}</span>
                <span v-for="s in p.solutions" :key="s" class="block text-[12.5px] leading-[19px] text-ink-2">{{ s }}</span>
              </span>
            </li>
          </ul>
        </div>
      </template>
      <p v-else class="border-t border-line px-4 py-3 text-[12.5px] text-ink-2">The link is public, so anyone you send it to can read the log. Addresses and IPs are hidden by mclo.gs.</p>
    </Panel>
  </div>
</template>

<style scoped>
.swatch {
  box-shadow: inset 0 0 0 1px rgb(0 0 0 / 0.12);
  transition: transform 150ms cubic-bezier(0.23, 1, 0.32, 1);
}
.swatch:active,
.fmt:active {
  transform: scale(0.92);
}
.fmt {
  transition:
    transform 150ms cubic-bezier(0.23, 1, 0.32, 1),
    background-color 150ms,
    color 150ms;
}
.fmt:hover {
  background: color-mix(in srgb, var(--color-ink) 5%, transparent);
}
</style>
