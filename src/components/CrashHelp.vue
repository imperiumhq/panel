<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from './Ico.vue'
import Modal from './ui/Modal.vue'
import Select from './ui/Select.vue'
import { crashReports, type CrashReport, type Diagnosis } from '../lib/crashes'
import { ago, size } from '../lib/data'
import { go } from '../lib/nav'
import { toast } from '../lib/toast'
import { currentId } from '../lib/app/data'
import { message } from '../lib/api/client'
import { shareCrash, type LiveCrash } from '../lib/api/crashes'

const props = defineProps<{ reports?: LiveCrash[] }>()
const emit = defineEmits<{ close: [] }>()

const list = computed<CrashReport[]>(() => props.reports ?? crashReports)
const pick = ref(list.value[0]?.name ?? '')
const report = computed(() => list.value.find((r) => r.name === pick.value) ?? list.value[0]!)
const options = computed(() => list.value.map((r) => ({ value: r.name, label: r.name, hint: `${size(r.size)} · ${ago(r.ago)}` })))
const open = ref<string | null>(null)
const sharing = ref(false)
const copied = ref<string | null>(null)

function copy(text: string) {
  copied.value = text
  setTimeout(() => copied.value === text && (copied.value = null), 1500)
  navigator.clipboard?.writeText(`/${text}`).catch(() => (copied.value = null))
}

function act(d: Diagnosis) {
  const to = d.action?.to
  if (to === 'startup') go('Settings', 'Startup')
  else if (to === 'plugins') go('Content', 'Plugins')
  else if (to === 'versions') go('Content', 'Versions')
  else go('Files')
  emit('close')
}

async function shareLive(r: LiveCrash) {
  try {
    const url = await shareCrash(currentId.value, r)
    navigator.clipboard?.writeText(url).catch(() => {})
    toast({ title: 'Link copied', body: url })
  } catch (e) {
    toast({ title: 'Could not share it', body: message(e), tone: 'bad' })
  } finally {
    sharing.value = false
  }
}

function share() {
  if (sharing.value) return
  sharing.value = true
  if (props.reports) return void shareLive(report.value as LiveCrash)
  setTimeout(() => {
    sharing.value = false
    const url = `https://mclo.gs/${Math.random().toString(36).slice(2, 9)}`
    navigator.clipboard?.writeText(url).catch(() => {})
    toast({ title: 'Link copied', body: url })
  }, 800)
}
</script>

<template>
  <Modal title="Crash help" body="Imperium reads crash reports and logs, then explains what went wrong and how to fix it." :width="620" @close="emit('close')">
    <div class="-mx-5 -mb-4 max-h-[min(560px,62vh)] overflow-y-auto border-t border-line">
      <div class="px-5 pt-4">
        <Select v-model="pick" :options="options" mono />
      </div>

      <div class="px-5 pt-4">
        <p class="break-words font-mono text-[12.5px] leading-[19px] text-bad">{{ report.exception }}</p>
        <p class="mt-1.5 text-[13px] leading-[20px] text-ink-2">{{ report.description }}</p>
        <a v-if="reports && (report as LiveCrash).shared" :href="(report as LiveCrash).shared!" target="_blank" rel="noreferrer" class="mt-1.5 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink hover:text-accent">{{ (report as LiveCrash).shared }}<Ico name="popout" class="text-[13px]" /></a>
      </div>

      <div class="mt-4 divide-y divide-line border-t border-line">
        <section v-for="d in report.diagnoses" :key="d.id" class="px-5 py-4">
          <div class="flex items-start gap-3">
            <Ico name="warning" class="mt-[3px] shrink-0 text-[15px] text-warn" />
            <div class="min-w-0 flex-1">
              <h4 class="text-[13.5px] font-semibold tracking-[-0.01em]">{{ d.title }}</h4>
              <p class="mt-1 text-[13px] leading-[20px] text-ink-2">{{ d.explanation }}</p>
              <p class="mt-2 text-[13px] leading-[20px]"><span class="font-medium">Fix:</span> {{ d.fix }}</p>
              <button v-if="d.command" class="copyable group mt-2 flex w-full min-w-0 items-center gap-2 rounded-[var(--r-inner)] bg-well px-3 py-2 text-left font-mono text-[12px]" @click="copy(d.command)">
                <span class="truncate">/{{ d.command }}</span>
                <Ico :name="copied === d.command ? 'check' : 'copy'" class="ml-auto shrink-0 text-[14px] text-ink-3 group-hover:text-ink" />
              </button>
              <div class="mt-3 flex flex-wrap items-center gap-2">
                <button v-if="d.action" class="btn btn-quiet h-8" @click="act(d)">{{ d.action.label }}<Ico name="arrowright" class="text-[13px]" /></button>
                <button class="btn h-8 px-2.5 text-ink-2 hover:text-ink" :aria-expanded="open === d.id" @click="open = open === d.id ? null : d.id">
                  <Ico name="down" class="text-[13px] transition-transform" :class="open === d.id && 'rotate-180'" />{{ open === d.id ? 'Hide the lines' : 'Show the lines' }}
                </button>
              </div>
              <pre v-if="open === d.id" class="mt-3 overflow-x-auto rounded-[var(--r-inner)] bg-[#1d1d1b] px-3 py-2.5 font-mono dark:bg-[#121211] dark:shadow-[0_0_0_1px_var(--color-line)] text-[12px] leading-[19px] text-[#d6d6d2]"><code>{{ d.evidence.join('\n') }}</code></pre>
            </div>
          </div>
        </section>
      </div>

      <div v-if="report.suspected.length" class="border-t border-line px-5 py-4">
        <h4 class="text-[13px] font-semibold">Likely involved</h4>
        <ul class="mt-2 grid gap-1.5">
          <li v-for="s in report.suspected" :key="s.name" class="flex flex-wrap items-baseline gap-x-2 text-[13px]">
            <span class="font-medium">{{ s.name }}</span>
            <span class="font-mono text-[12px] text-ink-2">{{ s.version }}</span>
            <span class="text-ink-2">{{ s.why }}</span>
          </li>
        </ul>
      </div>
    </div>
    <template #foot>
      <button class="btn btn-quiet h-8" :disabled="sharing" @click="share"><Ico name="link" class="text-[14px]" />{{ sharing ? 'Uploading…' : 'Share on mclo.gs' }}</button>
      <button class="btn btn-primary ml-auto h-8" @click="emit('close')">Done</button>
    </template>
  </Modal>
</template>
