<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { highlight, type Lang } from '../../lib/code'

const props = defineProps<{ lang: Lang; readonly?: boolean; original?: string; wrap?: boolean }>()
const text = defineModel<string>({ required: true })
const emit = defineEmits<{ save: []; cursor: [line: number, col: number, sel: number] }>()

const ta = ref<HTMLTextAreaElement>()
const line = ref(1)
const focused = ref(false)

const lines = computed(() => highlight(text.value, props.lang))
const changed = computed(() => {
  if (props.original === undefined) return new Set<number>()
  const before = new Set(props.original.split('\n'))
  const s = new Set<number>()
  text.value.split('\n').forEach((l, i) => {
    if (!before.has(l)) s.add(i + 1)
  })
  return s
})

function track() {
  const el = ta.value
  if (!el) return
  const before = el.value.slice(0, el.selectionStart)
  const parts = before.split('\n')
  line.value = parts.length
  emit('cursor', parts.length, parts.at(-1)!.length + 1, el.selectionEnd - el.selectionStart)
}

function key(e: KeyboardEvent) {
  const el = ta.value!
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    emit('save')
    return
  }
  if (props.readonly) return
  if (e.key === 'Tab') {
    e.preventDefault()
    const { selectionStart: a, selectionEnd: b } = el
    text.value = text.value.slice(0, a) + '  ' + text.value.slice(b)
    nextTick(() => {
      el.selectionStart = el.selectionEnd = a + 2
      track()
    })
  }
  if (e.key === 'Enter') {
    e.preventDefault()
    const { selectionStart: a, selectionEnd: b } = el
    const cur = text.value.slice(0, a).split('\n').at(-1)!
    let pad = cur.match(/^\s*/)![0]
    if (/:\s*$/.test(cur) && props.lang === 'yaml') pad += '  '
    text.value = text.value.slice(0, a) + '\n' + pad + text.value.slice(b)
    nextTick(() => {
      el.selectionStart = el.selectionEnd = a + 1 + pad.length
      track()
    })
  }
}

function goTo(n: number) {
  const el = ta.value
  if (!el) return
  const idx = text.value.split('\n').slice(0, n - 1).join('\n').length + (n > 1 ? 1 : 0)
  el.focus()
  el.selectionStart = el.selectionEnd = idx
  track()
}

defineExpose({ goTo, focus: () => ta.value?.focus() })
</script>

<template>
  <div class="code scroll-thin relative h-full overflow-auto font-mono text-[12.5px] leading-[21px]" :class="wrap && 'wrapped'">
    <div class="relative flex min-h-full w-max min-w-full py-3">
      <div class="sticky left-0 z-[2] w-[52px] shrink-0 select-none bg-ground pr-3 text-right text-ink-3/60">
        <div v-for="(_, i) in lines" :key="i" class="relative h-[21px]" :class="focused && line === i + 1 && 'text-ink'">
          <span v-if="changed.has(i + 1)" class="absolute left-[3px] top-[3px] h-[15px] w-[3px] rounded-full bg-accent" />
          {{ i + 1 }}
        </div>
      </div>
      <div class="relative min-w-0 flex-1">
        <div v-if="focused" class="pointer-events-none absolute -left-[52px] right-0 h-[21px] bg-[color-mix(in_srgb,var(--color-accent)_6%,transparent)]" :style="{ top: `${(line - 1) * 21}px` }" />
        <pre class="relative m-0 pr-8 font-[inherit]" aria-hidden="true"><div v-for="(l, i) in lines" :key="i" class="h-[21px] whitespace-pre"><span v-for="(t, j) in l" :key="j" :class="`t-${t.c}`">{{ t.v }}</span>{{ l.length ? '' : ' ' }}</div></pre>
        <textarea
          ref="ta"
          v-model="text"
          :readonly="readonly"
          spellcheck="false"
          autocapitalize="off"
          autocomplete="off"
          wrap="off"
          class="absolute inset-0 resize-none overflow-hidden whitespace-pre bg-transparent pr-8 font-[inherit] text-transparent caret-[var(--color-accent)] outline-none selection:bg-[color-mix(in_srgb,var(--color-accent)_22%,transparent)] selection:text-transparent"
          @keydown="key"
          @keyup="track"
          @click="track"
          @input="track"
          @focus="((focused = true), track())"
          @blur="focused = false"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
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
.t-com {
  color: var(--color-ink-3);
}
.t-pun {
  color: color-mix(in srgb, var(--color-ink-3) 80%, transparent);
}
.t-warn {
  color: #b4530b;
  font-weight: 500;
}
.t-err {
  color: #dc2626;
}
.t-plain {
  color: var(--color-ink);
}
</style>
