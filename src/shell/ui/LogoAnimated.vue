<script setup lang="ts">
import { ref } from 'vue'

withDefaults(defineProps<{ size?: number; wordmark?: boolean; loop?: boolean; still?: boolean }>(), { size: 32, wordmark: true, loop: false, still: false })

const run = ref(0)
const replay = () => {
  run.value += 1
}
defineExpose({ replay })
</script>

<template>
  <span :key="run" class="ihq" :class="{ 'ihq-loop': loop, 'ihq-still': still }" :style="{ fontSize: `${size}px` }" role="img" aria-label="Imperium">
    <svg class="ihq-mark" viewBox="10 6 44 52" fill="currentColor" aria-hidden="true">
      <g class="ihq-l">
        <path class="ihq-ls" d="M14 6H28a2 2 0 0 1 2 2V50a2 2 0 0 1-2 2H14a4 4 0 0 1-4-4v-3a4 4 0 0 1 4-4h4a3 3 0 0 0 3-3V20a3 3 0 0 0-3-3h-4a4 4 0 0 1-4-4v-3a4 4 0 0 1 4-4Z" />
      </g>
      <g class="ihq-r">
        <path class="ihq-rs" d="M50 12H36a2 2 0 0 0-2 2V56a2 2 0 0 0 2 2H50a4 4 0 0 0 4-4v-3a4 4 0 0 0-4-4h-4a3 3 0 0 1-3-3V26a3 3 0 0 1 3-3h4a4 4 0 0 0 4-4v-3a4 4 0 0 0-4-4Z" />
      </g>
    </svg>
    <span v-if="wordmark" class="ihq-word" aria-hidden="true"><span class="ihq-a">Imperium</span></span>
  </span>
</template>

<style scoped>
.ihq {
  display: inline-flex;
  align-items: center;
  gap: 0.27em;
  line-height: 1;
  color: var(--color-ink, #171717);
  --ihq-ease: cubic-bezier(0.23, 1, 0.32, 1);
  --ihq-spring: cubic-bezier(0.3, 1.32, 0.4, 1);
}
.ihq-mark {
  flex: none;
  width: 0.846em;
  height: 1em;
  overflow: visible;
}
.ihq-l,
.ihq-r,
.ihq-ls,
.ihq-rs {
  transform-box: fill-box;
}
.ihq-l {
  animation: ihq-il 0.7s var(--ihq-ease) both;
}
.ihq-r {
  animation: ihq-ir 0.7s var(--ihq-ease) both;
}
.ihq-ls {
  animation: ihq-sl 0.65s var(--ihq-spring) 0.5s both;
}
.ihq-rs {
  animation: ihq-sr 0.65s var(--ihq-spring) 0.5s both;
}
.ihq-word {
  display: inline-flex;
  font-family: var(--font-sans, 'Geist Variable', system-ui, sans-serif);
  font-size: 0.885em;
  font-weight: 600;
  letter-spacing: -0.04em;
  white-space: nowrap;
}
.ihq-a {
  animation: ihq-wa 0.8s var(--ihq-ease) 0.72s both;
}
.ihq-loop .ihq-l,
.ihq-loop .ihq-r {
  animation: 2.4s cubic-bezier(0.45, 0, 0.55, 1) infinite;
}
.ihq-loop .ihq-l {
  animation-name: ihq-bl;
}
.ihq-loop .ihq-r {
  animation-name: ihq-br;
}
.ihq-loop .ihq-ls,
.ihq-loop .ihq-rs,
.ihq-loop .ihq-a {
  animation: none;
}
@keyframes ihq-il {
  from {
    transform: translateX(-16px);
    opacity: 0;
  }
}
@keyframes ihq-ir {
  from {
    transform: translateX(16px);
    opacity: 0;
  }
}
@keyframes ihq-sl {
  from {
    transform: translateY(3px);
  }
}
@keyframes ihq-sr {
  from {
    transform: translateY(-3px);
  }
}
@keyframes ihq-wa {
  from {
    clip-path: inset(-0.2em 100% -0.2em 0);
    transform: translateX(-0.2em);
    opacity: 0;
  }
  to {
    clip-path: inset(-0.2em -0.1em -0.2em 0);
  }
}
@keyframes ihq-bl {
  50% {
    transform: translate(-3px, 3px);
  }
}
@keyframes ihq-br {
  50% {
    transform: translate(3px, -3px);
  }
}
.ihq-still *,
.ihq-still {
  animation: none !important;
}
</style>
