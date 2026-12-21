<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Field from '../../shell/ui/Field.vue'
import LoginStylePick from '../../shell/ui/LoginStylePick.vue'
import SignInPreview from './SignInPreview.vue'
import { apiUrl } from '../../lib/api/client'
import { brand, showBrand } from '../../lib/brand'
import { accents } from '../../lib/tweaks'
import { accentOk, draft, have, logoOk, problemAt, takeBranding } from './draft'

const p = draft.panel
const art = computed(() => (brand.login.background ? apiUrl(brand.login.background) : ''))
const colours = Object.entries(accents).map(([id, [hex]]) => ({ name: id[0]!.toUpperCase() + id.slice(1), hex }))
const colour = computed(() => (p.accent.trim() || colours[0]!.hex).toLowerCase())

const logo = ref(p.logo.trim())
const logoBad = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
let tried = 0

function tryLogo(url: string) {
  const n = ++tried
  logoBad.value = false
  if (!url || !logoOk.value) return (logo.value = '')
  const img = new Image()
  img.onload = () => n === tried && (logo.value = url)
  img.onerror = () => {
    if (n !== tried) return
    logo.value = ''
    logoBad.value = true
  }
  img.src = url
}
watch(
  () => p.logo.trim(),
  (url) => {
    clearTimeout(timer)
    timer = setTimeout(() => tryLogo(url), 400)
  },
)

watch(
  () => [p.name, logo.value, p.accent, p.style] as const,
  () => showBrand({ name: p.name.trim() || 'Imperium', logoUrl: logo.value || null, accent: accentOk.value && p.accent.trim() ? p.accent.trim() : null, hideAttribution: brand.hideAttribution, login: { ...brand.login, style: p.style } }),
  { immediate: true },
)

onBeforeUnmount(() => {
  clearTimeout(timer)
  tried++
  if (have.branding) takeBranding(have.branding)
})
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-5">
    <div class="grid grid-cols-[minmax(0,1fr)] gap-3">
      <SignInPreview :look="p.style" />
      <LoginStylePick v-model="p.style" :art="art" compact />
    </div>
    <div class="grid gap-4 sm:grid-cols-2">
      <Field label="Name" :error="!p.name.trim() ? 'The panel needs a name.' : problemAt('name')">
        <input v-model="p.name" class="field h-9" maxlength="64" aria-label="Panel name" autocomplete="off" />
      </Field>
      <Field label="Logo" :error="(!logoOk ? 'Use a full link, like https://example.com/logo.svg.' : problemAt('logoUrl')) || (logoBad ? 'That link does not open as an image.' : '')">
        <input v-model="p.logo" class="field h-9" type="url" placeholder="https://example.com/logo.svg" aria-label="Link to a logo image" spellcheck="false" />
      </Field>
    </div>
    <Field label="Accent colour" :error="!accentOk ? 'Use a colour like #2563ff.' : problemAt('accent')">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <div class="flex items-center gap-2" role="group" aria-label="Accent colours" data-rapid>
          <button v-for="c in colours" :key="c.hex" type="button" class="swatch" :class="colour === c.hex && 'on'" :style="{ '--c': c.hex }" :title="c.name" :aria-label="c.name" :aria-pressed="colour === c.hex" @click="p.accent = c.hex" />
        </div>
        <input v-model="p.accent" class="field h-9 w-28 font-mono text-[12.5px]" placeholder="#2563ff" aria-label="Accent colour as a hex code" spellcheck="false" />
      </div>
    </Field>
  </div>
</template>

<style scoped>
.swatch {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--c);
  transition:
    box-shadow 0.15s,
    transform 0.15s cubic-bezier(0.23, 1, 0.32, 1);
}
.swatch.on {
  box-shadow:
    0 0 0 2px var(--color-ground),
    0 0 0 3.5px var(--c);
}
.swatch:active {
  transform: scale(0.94);
}
.swatch:focus-visible {
  outline: 2px solid var(--focus-ring, var(--color-ink-3));
  outline-offset: 4px;
}
</style>
