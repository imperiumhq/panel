<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Check from '../../../shell/ui/Check.vue'
import { diff } from '../../../lib/code'
import { partText } from './words'
import type { TemplateChange, TemplatePart } from '../../../lib/api/contract'

const props = defineProps<{ changes: TemplateChange[]; mine?: TemplatePart[] | null; choose?: boolean }>()
const keep = defineModel<TemplatePart[]>('keep', { default: () => [] })

type Line = { kind: 'same' | 'add' | 'del'; text: string } | { kind: 'fold'; count: number }
const opened = ref<TemplatePart[]>(props.changes.length <= 3 ? props.changes.map((c) => c.part) : [])
const whole = ref<TemplatePart[]>([])
const toggle = (list: TemplatePart[], p: TemplatePart) => (list.includes(p) ? list.filter((x) => x !== p) : [...list, p])

const MAX = 2500
function lines(c: TemplateChange): Line[] {
  const split = (s: string) => (s ? s.replace(/\r\n/g, '\n') : '')
  const long = c.before.length + c.after.length > 200_000
  const rows = long ? [] : diff(split(c.before), split(c.after)).filter((r) => r.text !== '' || (c.before && c.after))
  if (whole.value.includes(c.part)) return rows.slice(0, MAX * 4)
  const near = rows.map((_, i) => rows.slice(Math.max(0, i - 2), i + 3).some((x) => x.kind !== 'same'))
  const out: Line[] = []
  for (let i = 0; i < rows.length && out.length < MAX; i++) {
    if (near[i]) {
      out.push(rows[i]!)
      continue
    }
    let j = i
    while (j < rows.length && !near[j]) j++
    out.push({ kind: 'fold', count: j - i })
    i = j - 1
  }
  return out
}
const shown = computed(() => new Map(props.changes.filter((c) => opened.value.includes(c.part)).map((c) => [c.part, lines(c)])))
</script>

<template>
  <div class="divide-y divide-line">
    <div v-for="c in changes" :key="c.part">
      <div class="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2">
        <button type="button" class="flex min-w-0 flex-1 items-center gap-2 text-left text-[13px] font-medium" :aria-expanded="opened.includes(c.part)" @click="opened = toggle(opened, c.part)">
          <Ico name="right" class="text-[13px] transition-transform duration-200" :class="opened.includes(c.part) && 'rotate-90'" />
          <span class="truncate">{{ partText[c.part] }}</span>
          <span v-if="mine?.includes(c.part)" class="truncate text-[12.5px] font-normal text-ink-2">you changed this yourself</span>
        </button>
        <Check v-if="choose" :model-value="keep.includes(c.part)" label="Keep mine" @update:model-value="keep = toggle(keep, c.part)" />
      </div>
      <div v-if="opened.includes(c.part)" class="scroll-thin max-h-[380px] overflow-auto border-t border-line py-1.5 font-mono text-[12px] leading-[19px]">
        <p v-if="!shown.get(c.part)?.length" class="px-4 py-1 font-sans text-[12.5px]">This is too long to compare here.</p>
        <div class="w-max min-w-full">
          <template v-for="(l, i) in shown.get(c.part)" :key="i">
            <button v-if="l.kind === 'fold'" type="button" class="block px-4 py-0.5 text-left font-sans text-[12px] text-ink-2 hover:text-ink" @click="whole = toggle(whole, c.part)">{{ l.count }} {{ l.count === 1 ? 'line' : 'lines' }} the same</button>
            <div v-else class="flex whitespace-pre px-4" :class="l.kind">
              <span class="w-4 shrink-0 select-none" aria-hidden="true">{{ l.kind === 'add' ? '+' : l.kind === 'del' ? '-' : '' }}</span><span class="sr-only">{{ l.kind === 'add' ? 'Added: ' : l.kind === 'del' ? 'Removed: ' : '' }}</span>{{ l.text || ' ' }}
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.add {
  background: color-mix(in srgb, var(--color-good) 11%, transparent);
}
.del {
  background: color-mix(in srgb, var(--color-bad) 10%, transparent);
}
</style>
