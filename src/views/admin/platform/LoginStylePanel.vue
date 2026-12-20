<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Panel from '../../../components/ui/Panel.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import Dither from '../../../shell/ui/Dither.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import { toast } from '../../../lib/toast'
import { applyBrand, brand } from '../../../lib/brand'
import { ApiError, apiUrl, message } from '../../../lib/api/client'
import { adminApi, type ApiServer } from '../../../lib/api/admin'
import type { BrandingSettings, LoginStyle } from '../../../lib/api/contract'

const styles: { id: LoginStyle; name: string; hint: string }[] = [
  { id: 'centered', name: 'Centered', hint: 'One card in the middle' },
  { id: 'split', name: 'Split', hint: 'Form and a brand panel' },
  { id: 'bleed', name: 'Full bleed', hint: 'Your image behind the form' },
  { id: 'minimal', name: 'Minimal', hint: 'Logo and fields, no card' },
  { id: 'console', name: 'Console', hint: 'Terminal look, mono type' },
  { id: 'showcase', name: 'Showcase', hint: 'Form beside your servers' },
]

const base = reactive({ style: brand.login.style as LoginStyle, tagline: '', showServers: false })
const d = reactive({ ...base })
const background = ref<string | null>(null)
const busy = ref<'' | 'save' | 'upload' | 'remove'>('')
const error = ref('')
const file = ref<HTMLInputElement>()
const list = ref<ApiServer[] | null>(null)
const listError = ref('')
const flipping = ref<string>('')

const dirty = computed(() => d.style !== base.style || d.tagline.trim() !== base.tagline || d.showServers !== base.showServers)
const art = computed(() => (background.value ? apiUrl(background.value) : ''))

function take(b: BrandingSettings) {
  Object.assign(base, { style: b.login.style, tagline: b.login.tagline, showServers: b.login.showServers })
  background.value = b.login.background
  applyBrand({ name: b.name || 'Imperium', logoUrl: b.logoUrl || null, accent: b.accent || null, hideAttribution: brand.hideAttribution, login: b.login })
}

onMounted(async () => {
  try {
    take(await adminApi.branding())
    Object.assign(d, base)
  } catch {}
  try {
    list.value = (await adminApi.servers({ limit: 100 })).items
  } catch (e) {
    listError.value = e instanceof ApiError && e.status === 403 ? 'Picking servers needs the servers permission.' : message(e)
  }
})

async function save() {
  if (busy.value || !dirty.value) return
  error.value = ''
  busy.value = 'save'
  try {
    take(await adminApi.saveLogin({ style: d.style, tagline: d.tagline.trim(), showServers: d.showServers }))
    Object.assign(d, base)
    toast({ title: 'Sign-in page saved' })
  } catch (e) {
    error.value = message(e)
  } finally {
    busy.value = ''
  }
}

async function upload(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0]
  ;(e.target as HTMLInputElement).value = ''
  if (!f || busy.value) return
  error.value = ''
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) return (error.value = 'Pick a PNG, JPEG or WebP image.')
  if (f.size > 4 * 1024 * 1024) return (error.value = 'That image is over the 4 MB limit.')
  busy.value = 'upload'
  try {
    take(await adminApi.uploadBackground(f))
    toast({ title: 'Background uploaded' })
  } catch (err) {
    error.value = message(err)
  } finally {
    busy.value = ''
  }
}

async function remove() {
  if (busy.value) return
  busy.value = 'remove'
  error.value = ''
  try {
    take(await adminApi.removeBackground())
    toast({ title: 'Background removed' })
  } catch (e) {
    error.value = message(e)
  } finally {
    busy.value = ''
  }
}

async function flip(s: ApiServer, on: boolean) {
  if (flipping.value) return
  flipping.value = s.id
  const was = !!s.public
  s.public = on
  try {
    await adminApi.updateServer(s.id, { public: on })
  } catch (e) {
    s.public = was
    toast({ title: 'Could not change that server', body: message(e) })
  } finally {
    flipping.value = ''
  }
}
</script>

<template>
  <Panel flush>
    <template #head><h2 class="h2">Sign-in page</h2></template>
    <div class="divide-y divide-line">
      <Row label="Style" hint="How the sign-in, sign-up and reset pages look. Every style keeps your name, logo and colour.">
        <div class="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Sign-in style">
          <button v-for="s in styles" :key="s.id" type="button" role="radio" :aria-checked="d.style === s.id" class="look-thumb" :class="d.style === s.id && 'on'" @click="d.style = s.id">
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
            <span class="mt-2 block text-[12.5px] font-medium text-ink">{{ s.name }}</span>
            <span class="block text-[11.5px] leading-[15px] text-ink-2">{{ s.hint }}</span>
          </button>
        </div>
      </Row>

      <Row label="Tagline" hint="A short line under your name on the Split and Showcase styles.">
        <Field>
          <input v-model="d.tagline" class="field h-9 w-full" maxlength="140" :placeholder="'Game servers, run from one place.'" />
        </Field>
      </Row>

      <Row label="Background image" hint="Used by Split and Full bleed. Without one they draw a pattern in your accent colour. PNG, JPEG or WebP, up to 4 MB.">
        <div class="flex flex-wrap items-center gap-3">
          <span class="bg-thumb grid h-14 w-24 shrink-0 place-items-center overflow-hidden rounded-[8px] bg-surface">
            <img v-if="art" :src="art" alt="Current background" class="size-full object-cover" />
            <Dither v-else :cell="2" fade="left" class="size-full" />
          </span>
          <input ref="file" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" @change="upload" />
          <button type="button" class="btn btn-quiet h-8" :disabled="!!busy" @click="file?.click()"><Spin v-if="busy === 'upload'" />{{ art ? 'Replace' : 'Upload' }}</button>
          <button v-if="art" type="button" class="btn h-8 text-ink-2 hover:text-ink" :disabled="!!busy" @click="remove"><Spin v-if="busy === 'remove'" />Remove</button>
        </div>
      </Row>

      <Row label="Public servers" hint="Showcase can list servers you pick, with their game, status and player count. Nothing else about them is shown. Off by default.">
        <div class="grid gap-3">
          <label class="flex cursor-pointer items-center gap-3 text-[13px]"><Toggle v-model="d.showServers" />{{ d.showServers ? 'Shown on Showcase' : 'Hidden' }}</label>
          <template v-if="d.showServers">
            <p v-if="listError" class="text-[12.5px] text-ink-2">{{ listError }}</p>
            <p v-else-if="list && !list.length" class="text-[12.5px] text-ink-2">There are no servers yet.</p>
            <ul v-else-if="list" class="server-pick max-h-[264px] divide-y divide-line overflow-y-auto rounded-[10px]">
              <li v-for="s in list" :key="s.id">
                <label class="flex cursor-pointer items-center gap-3 px-3 py-2.5">
                  <ServerIcon :game="s.game" :size="22" />
                  <span class="min-w-0 flex-1 truncate text-[13px]">{{ s.name }}</span>
                  <Toggle :model-value="!!s.public" :disabled="flipping === s.id" @update:model-value="(v: boolean) => flip(s, v)" />
                </label>
              </li>
            </ul>
          </template>
        </div>
      </Row>
    </div>
    <template #foot>
      <span class="pl-2 text-[12px]" :class="error ? 'text-bad' : 'text-ink-2'">{{ error || 'Server picks save right away.' }}</span>
      <button class="btn btn-primary ml-auto h-8" :disabled="!dirty || !!busy" @click="save"><Spin v-if="busy === 'save'" />Save sign-in page</button>
    </template>
  </Panel>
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
  outline: 2px solid var(--focus-ring);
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
.bg-thumb,
.server-pick {
  box-shadow: inset 0 0 0 1px var(--color-line);
}
</style>
