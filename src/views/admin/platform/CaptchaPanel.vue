<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Ico from '../../../components/Ico.vue'
import Panel from '../../../components/ui/Panel.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Captcha from '../../../shell/ui/Captcha.vue'
import Spin from '../../../shell/ui/Spin.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import Sealed from '../../../shell/admin/ui/Sealed.vue'
import { errorFor, saveSetting, SET } from '../../../lib/api/admin'
import { settings } from '../../../lib/admin/data'
import { toast } from '../../../lib/toast'

const d = reactive({ on: false, site: '', secret: '', sealed: false })
const sync = () => Object.assign(d, settings.captcha)
watch(() => ({ ...settings.captcha }), sync, { immediate: true })
const dirty = computed(() => (Object.keys(d) as (keyof typeof d)[]).some((k) => d[k] !== settings.captcha[k]))

const proof = ref('')
const trying = ref(false)
watch(() => d.site, () => ((proof.value = ''), (trying.value = false)))
const needsProof = computed(() => d.on && (!settings.captcha.on || d.site !== settings.captcha.site) && !proof.value)

const busy = ref(false)
async function save() {
  busy.value = true
  const ok = await saveSetting({ captcha: { enabled: d.on, siteKey: d.site.trim(), secret: d.secret === SET ? { set: true } : d.secret || null } })
  busy.value = false
  if (!ok) return
  trying.value = false
  proof.value = ''
  toast({ title: d.on ? 'The captcha is on' : 'The captcha is off' })
}
</script>

<template>
  <Panel flush>
    <template #head><h2 class="h2">Cloudflare Turnstile</h2></template>
    <template #actions><Toggle v-model="d.on" aria-label="Use the captcha" /></template>
    <div class="divide-y divide-line">
      <p class="px-5 py-4 text-[13px] leading-[19px] text-ink-2">Shown when people sign in, sign up or ask for a new password. Passkeys and the Discord, GitHub and Google buttons work without it.</p>
      <Row label="Site key">
        <input v-model="d.site" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" />
        <p v-if="errorFor('captcha.siteKey')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('captcha.siteKey') }}</p>
      </Row>
      <Row label="Secret key" hint="From dash.cloudflare.com, then Turnstile.">
        <Sealed v-model="d.secret" v-model:sealed="d.sealed" class="h-9" />
        <p v-if="errorFor('captcha.secret')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('captcha.secret') }}</p>
      </Row>
      <Row v-if="d.on && d.site.trim()" label="Try it" hint="Pass the check once here before it guards the sign-in page.">
        <Captcha v-if="trying" :key="d.site" v-model="proof" :site-key="d.site.trim()" action="login" />
        <button v-else class="btn btn-quiet h-9" @click="trying = true">Show the check</button>
        <p v-if="proof" class="mt-2 flex items-center gap-1.5 text-[12.5px] text-ink-2"><Ico name="check" class="text-[13px] text-good" />It works with this site key.</p>
      </Row>
    </div>
    <template #foot>
      <span class="min-w-0 flex-1 pl-2 text-[12px] leading-[17px] text-ink-2">{{ needsProof ? 'Try it once before you save.' : 'Locked out? Start the panel with CAPTCHA_OFF=1.' }}</span>
      <button class="btn btn-quiet h-8" :disabled="!dirty" @click="sync">Discard</button>
      <button class="btn btn-primary h-8" :disabled="!dirty || needsProof || busy" @click="save"><Spin v-if="busy" />Save</button>
    </template>
  </Panel>
</template>
