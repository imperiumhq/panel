<script setup lang="ts">
import Dither from './Dither.vue'
import type { LoginStyle } from '../../lib/api/contract'
import { loginStyles } from '../../lib/brand'

defineProps<{ art?: string; compact?: boolean }>()
const model = defineModel<LoginStyle>({ required: true })

const hints: Record<LoginStyle, string> = {
  centered: 'One card in the middle',
  split: 'Form and a brand panel',
  bleed: 'Your image behind the form',
  minimal: 'Logo and fields, no card',
  console: 'Terminal look, mono type',
  showcase: 'Form beside your servers',
}
const styles = (Object.keys(hints) as LoginStyle[]).map((id) => ({ id, name: loginStyles[id], hint: hints[id] }))

function move(e: KeyboardEvent) {
  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
  if (!by) return
  e.preventDefault()
  const i = (styles.findIndex((s) => s.id === model.value) + by + styles.length) % styles.length
  model.value = styles[i]!.id
  ;(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="radio"]')[i]?.focus()
}
</script>

<template>
  <div class="grid gap-2" :class="compact ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-2 sm:grid-cols-3'" role="radiogroup" aria-label="Sign-in style" data-rapid @keydown="move">
    <button v-for="s in styles" :key="s.id" type="button" role="radio" :aria-checked="model === s.id" :tabindex="model === s.id ? 0 : -1" class="look-thumb" :class="model === s.id && 'on'" @click="model = s.id">
      <span class="mini" :class="`mini-${s.id}`">
        <template v-if="s.id === 'centered'">
          <i class="mini-frame" /><span class="mini-form mini-mid"><i class="m-ln m-strong" /><i class="m-ln" /><i class="m-ln" /><i class="m-btn" /></span>
        </template>
        <template v-else-if="s.id === 'split' || s.id === 'showcase'">
          <span class="mini-form mini-left"><i class="m-ln m-strong" /><i class="m-ln" /><i class="m-ln" /><i class="m-btn" /></span>
          <span class="mini-side">
            <img v-if="s.id === 'split' && art" :src="art" alt="" class="absolute inset-0 size-full object-cover" />
            <Dither v-else :cell="2" :fade="s.id === 'split' ? 'left' : 'none'" :strength="s.id === 'split' ? 1 : 0.5" class="absolute inset-0" />
            <span v-if="s.id === 'showcase'" class="mini-list"><i /><i /><i /></span>
            <span v-else class="mini-card" />
          </span>
        </template>
        <template v-else-if="s.id === 'bleed'">
          <img v-if="art" :src="art" alt="" class="absolute inset-0 size-full object-cover" />
          <Dither v-else :cell="2" fade="none" :strength="0.9" class="absolute inset-0 opacity-40" />
          <span class="mini-form mini-mid mini-frost"><i class="m-ln m-strong" /><i class="m-ln" /><i class="m-ln" /><i class="m-btn" /></span>
        </template>
        <template v-else-if="s.id === 'minimal'">
          <span class="mini-form mini-mid mini-bare"><i class="m-logo" /><i class="m-ln m-strong" /><i class="m-ln" /><i class="m-btn" /></span>
        </template>
        <template v-else>
          <span class="mini-form mini-mid mini-term"><i class="m-bar" /><i class="m-ln m-strong caret-ln" /><i class="m-ln" /><i class="m-ln" /><i class="m-btn" /></span>
        </template>
      </span>
      <span class="block text-ink" :class="compact ? 'mt-1.5 truncate text-[12px]' : 'mt-2 text-[12.5px] font-medium'">{{ s.name }}</span>
      <span v-if="!compact" class="block text-[11.5px] leading-[15px] text-ink-2">{{ s.hint }}</span>
    </button>
  </div>
</template>

<style scoped>
.look-thumb {
  display: block;
  padding: 5px 5px 8px;
  border-radius: 12px;
  text-align: left;
  transition:
    box-shadow 0.15s,
    transform 0.15s cubic-bezier(0.23, 1, 0.32, 1);
}
.look-thumb:hover {
  box-shadow: inset 0 0 0 1px var(--color-line);
}
.look-thumb:active {
  transform: scale(0.97);
}
.look-thumb:focus-visible {
  outline: 2px solid var(--focus-ring, var(--color-ink-3));
  outline-offset: 2px;
}
.look-thumb.on {
  box-shadow:
    inset 0 0 0 1px var(--color-accent),
    0 0 0 3px color-mix(in srgb, var(--color-accent) 14%, transparent);
}
.look-thumb > span:not(.mini) {
  padding: 0 3px;
}
.mini {
  position: relative;
  display: flex;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  border-radius: 7px;
  background: var(--page);
  box-shadow: inset 0 0 0 1px var(--color-line);
}
.mini > * {
  pointer-events: none;
}
.mini i {
  display: block;
}
.mini-centered {
  background-image: repeating-linear-gradient(-45deg, color-mix(in srgb, var(--color-ink) 7%, transparent) 0 1px, transparent 1px 5px);
}
.mini-frame {
  position: absolute;
  inset: 0 18%;
  background: var(--color-ground);
  box-shadow:
    1px 0 0 var(--color-line),
    -1px 0 0 var(--color-line);
}
.mini-form {
  position: relative;
  display: grid;
  align-content: center;
  gap: 4px;
}
.mini-mid {
  margin: auto;
  width: 38%;
}
.mini-left {
  width: 48%;
  padding: 0 9%;
  background: var(--color-ground);
}
.mini-side {
  position: relative;
  flex: 1;
  margin: 4px 4px 4px 0;
  overflow: hidden;
  border-radius: 5px;
  background: var(--color-surface);
  box-shadow: 0 0 0 1px var(--color-line);
}
.mini-card {
  position: absolute;
  left: 8%;
  bottom: 9%;
  width: 58%;
  height: 26%;
  border-radius: 3px;
  background: var(--color-ground);
  box-shadow: 0 0 0 1px var(--color-line);
}
.mini-list {
  position: absolute;
  inset: 12% 10% auto;
  display: grid;
  gap: 3px;
  padding: 4px;
  border-radius: 3px;
  background: var(--color-ground);
  box-shadow: 0 0 0 1px var(--color-line);
}
.mini-list i {
  height: 4px;
  border-radius: 2px;
  background: var(--color-edge);
}
.mini-list i::after {
  content: '';
  display: block;
  width: 4px;
  height: 4px;
  margin-left: auto;
  border-radius: 50%;
  background: var(--color-good);
}
.mini-frost,
.mini-term {
  padding: 7px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--color-ground) 84%, transparent);
  box-shadow: 0 0 0 1px var(--color-line);
  -webkit-backdrop-filter: blur(4px);
  backdrop-filter: blur(4px);
}
.mini-console {
  background-image: radial-gradient(color-mix(in srgb, var(--color-ink) 14%, transparent) 0.7px, transparent 0.9px);
  background-size: 5px 5px;
}
.mini-term {
  background: var(--color-ground);
  padding-top: 0;
}
.mini-term .m-bar {
  height: 6px;
  margin: 0 -7px 3px;
  border-bottom: 1px solid var(--color-line);
}
.mini-bare {
  width: 34%;
}
.m-ln {
  height: 4px;
  border-radius: 2px;
  background: var(--color-edge);
}
.m-strong {
  width: 60%;
  background: var(--color-ink);
  opacity: 0.75;
}
.caret-ln {
  position: relative;
}
.caret-ln::after {
  content: '';
  position: absolute;
  right: -6px;
  top: -1px;
  width: 3px;
  height: 6px;
  background: var(--color-accent);
}
.m-btn {
  height: 6px;
  margin-top: 2px;
  border-radius: 2px;
  background: var(--color-accent);
}
.m-logo {
  width: 9px;
  height: 9px;
  margin-bottom: 2px;
  border-radius: 2px;
  background: var(--color-accent);
}
</style>
