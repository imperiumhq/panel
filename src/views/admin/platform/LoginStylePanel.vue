<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Panel from '../../../components/ui/Panel.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import ServerIcon from '../../../components/ui/ServerIcon.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import Dither from '../../../shell/ui/Dither.vue'
import LoginStylePick from '../../../shell/ui/LoginStylePick.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import DidNotLoad from '../../../shell/admin/ui/DidNotLoad.vue'
import { toast } from '../../../lib/toast'
import { applyBrand, brand } from '../../../lib/brand'
import { ApiError, apiUrl, message } from '../../../lib/api/client'
import { adminApi, type ApiServer } from '../../../lib/api/admin'
import type { BrandingSettings, LoginStyle } from '../../../lib/api/contract'

const base = reactive({ style: brand.login.style as LoginStyle, tagline: '', showServers: false })
const d = reactive({ ...base })
const background = ref<string | null>(null)
const busy = ref<'' | 'save' | 'upload' | 'remove'>('')
const error = ref('')
const file = ref<HTMLInputElement>()
const list = ref<ApiServer[] | null>(null)
const listError = ref('')
const loadError = ref('')
const flipping = ref<string>('')

const dirty = computed(() => d.style !== base.style || d.tagline.trim() !== base.tagline || d.showServers !== base.showServers)
const art = computed(() => (background.value ? apiUrl(background.value) : ''))

function take(b: BrandingSettings) {
  Object.assign(base, { style: b.login.style, tagline: b.login.tagline, showServers: b.login.showServers })
  background.value = b.login.background
  applyBrand({ name: b.name || 'Imperium', logoUrl: b.logoUrl || null, accent: b.accent || null, hideAttribution: brand.hideAttribution, login: b.login })
}

async function load() {
  loadError.value = ''
  try {
    take(await adminApi.branding())
    Object.assign(d, base)
  } catch (e) {
    loadError.value = message(e)
    return
  }
  try {
    list.value = (await adminApi.servers({ limit: 100 })).items
  } catch (e) {
    listError.value = e instanceof ApiError && e.status === 403 ? 'Picking servers needs the servers permission.' : message(e)
  }
}
onMounted(load)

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
  <DidNotLoad v-if="loadError" title="Can't load the sign-in page" :body="loadError" @again="load" />
  <Panel v-else flush>
    <template #head><h2 class="h2">Sign-in page</h2></template>
    <div class="divide-y divide-line">
      <Row label="Style" hint="How the sign-in, sign-up and reset pages look. Every style keeps your name, logo and colour.">
        <LoginStylePick v-model="d.style" :art="art" />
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
.bg-thumb,
.server-pick {
  box-shadow: inset 0 0 0 1px var(--color-line);
}
</style>
