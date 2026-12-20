<script setup lang="ts">
import { computed, ref } from 'vue'
import { diff, highlight, type Lang } from '../../lib/code'

const props = defineProps<{ before: string; after: string; lang: Lang }>()
const emit = defineEmits<{ revert: [] }>()
const opened = ref(new Set<number>())

type Item = { type: 'row'; kind: 'same' | 'add' | 'del'; a?: number; b?: number; toks: { c: string; v: string }[]; edge: string; turn: number } | { type: 'fold'; id: number; count: number }

const rows = computed(() => diff(props.before, props.after))
const counts = computed(() => ({ add: rows.value.filter((r) => r.kind === 'add').length, del: rows.value.filter((r) => r.kind === 'del').length }))
const squares = computed(() => {
  const t = counts.value.add + counts.value.del
  if (!t) return []
  const add = Math.round((counts.value.add / t) * 5)
  return Array.from({ length: 5 }, (_, i) => (i < add ? 'add' : 'del'))
})

const items = computed<Item[]>(() => {
  const r = rows.value
  const near = r.map((_, i) => r.slice(Math.max(0, i - 3), i + 4).some((x) => x.kind !== 'same'))
  const out: Item[] = []
  let turn = 0
  for (let i = 0; i < r.length; i++) {
    if (!near[i] && !opened.value.has(i)) {
      let j = i
      while (j < r.length && !near[j]) j++
      if (j - i > 1) {
        out.push({ type: 'fold', id: i, count: j - i })
        i = j - 1
        continue
      }
    }
    const row = r[i]
    const prev = r[i - 1]?.kind
    const next = r[i + 1]?.kind
    const edge = row.kind === 'same' ? '' : [prev !== row.kind && 'top', next !== row.kind && 'bottom'].filter(Boolean).join(' ')
    out.push({ type: 'row', kind: row.kind, a: row.a, b: row.b, toks: highlight(row.text, props.lang)[0], edge, turn: row.kind === 'same' ? 0 : turn++ })
  }
  return out
})

function unfold(id: number, count: number) {
  const s = new Set(opened.value)
  for (let k = id; k < id + count; k++) s.add(k)
  opened.value = s
}
</script>

<template>
  <div class="flex h-full flex-col">
    <div class="flex items-center gap-3 border-b border-line px-4 py-2.5 text-[12.5px]">
      <span class="num flex items-center gap-1.5">
        <b class="font-medium text-[#1fa35c]">+{{ counts.add }}</b>
        <s class="font-medium text-[#e5484d] no-underline">−{{ counts.del }}</s>
        <span class="ml-1 flex gap-[2px]">
          <i v-for="(q, i) in squares" :key="i" class="sq size-[7px] rounded-[2px]" :class="q === 'add' ? 'bg-[#1fa35c]' : 'bg-[#e5484d]'" :style="{ animationDelay: `${120 + i * 45}ms` }" />
        </span>
      </span>
      <span class="text-ink-3">{{ counts.add + counts.del ? 'compared with the saved file' : 'No changes yet' }}</span>
      <button v-if="counts.add + counts.del" class="ml-auto text-[12.5px] font-medium text-ink-2 hover:text-ink" @click="emit('revert')">Revert all</button>
    </div>
    <ol class="scroll-thin m-0 flex-1 list-none overflow-auto px-1.5 py-2 font-mono text-[12.5px] leading-[21px]">
      <template v-for="(it, k) in items" :key="k">
        <li v-if="it.type === 'fold'">
          <button class="my-0.5 flex h-[24px] w-full items-center gap-2 rounded-[7px] pl-[62px] text-left font-sans text-[12px] text-ink-3 hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)] hover:text-ink-2" @click="unfold(it.id, it.count)">
            <span class="tracking-[0.2em]">···</span>
            {{ it.count }} unchanged lines
          </button>
        </li>
        <li
          v-else
          class="row flex"
          :class="[it.kind, it.edge && `edge-${it.edge.replace(' ', '-')}`]"
          :style="{ '--turn': it.turn }"
        >
          <i class="num w-[62px] shrink-0 select-none pr-2 text-right not-italic text-ink-3/60">
            <span class="inline-block w-[22px]">{{ it.kind === 'add' ? '' : it.a }}</span>
            <span class="inline-block w-[22px]">{{ it.kind === 'del' ? '' : it.b }}</span>
          </i>
          <span class="sign w-4 shrink-0 select-none text-center">{{ it.kind === 'add' ? '+' : it.kind === 'del' ? '−' : '' }}</span>
          <code class="flex-1 whitespace-pre pr-6 font-[inherit]" :class="it.kind === 'del' && 'opacity-70'"><span v-for="(t, j) in it.toks" :key="j" :class="`t-${t.c}`">{{ t.v }}</span></code>
        </li>
      </template>
    </ol>
  </div>
</template>

<style scoped>
.sq {
  animation: pop 420ms cubic-bezier(0.3, 1.4, 0.4, 1) both;
}
@keyframes pop {
  from {
    opacity: 0;
    transform: scale(0.4);
  }
}
.row.add,
.row.del {
  animation: rowin 460ms var(--ease-out-soft) both;
  animation-delay: calc(var(--turn) * 40ms);
}
@keyframes rowin {
  from {
    opacity: 0;
    filter: blur(2px);
  }
}
.row.add {
  background: color-mix(in srgb, #1fa35c 11%, transparent);
}
.row.del {
  background: color-mix(in srgb, #e5484d 10%, transparent);
}
.row.add .sign {
  color: #1fa35c;
}
.row.del .sign {
  color: #e5484d;
}
.row.del code {
  text-decoration: line-through;
  text-decoration-color: color-mix(in srgb, #e5484d 45%, transparent);
}
.edge-top {
  border-radius: 7px 7px 0 0;
}
.edge-bottom {
  border-radius: 0 0 7px 7px;
}
.edge-top-bottom {
  border-radius: 7px;
}
.t-key {
  color: #1647d6;
}
.t-str {
  color: #17804f;
}
.t-num {
  color: #b4530b;
}
.t-bool {
  color: #7c3aed;
}
.t-kw {
  color: #c0267a;
}
.t-com,
.t-pun {
  color: var(--color-ink-3);
}
</style>
