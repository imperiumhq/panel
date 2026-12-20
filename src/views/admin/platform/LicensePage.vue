<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Bone from '../../../components/skel/Bone.vue'
import Modal from '../../../components/ui/Modal.vue'
import Panel from '../../../components/ui/Panel.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import EnterpriseNote from '../../../shell/admin/ui/EnterpriseNote.vue'
import { toast } from '../../../lib/toast'
import { live, message, ApiError } from '../../../lib/api/client'
import { adminApi } from '../../../lib/api/admin'
import { enterpriseFeatures, type LicenseStatus } from '../../../lib/api/contract'
import { ENTERPRISE_URL, featureLabels, sampleLicense } from '../../../lib/admin/enterprise'

const status = ref<LicenseStatus | null>(live ? null : JSON.parse(JSON.stringify(sampleLicense)))
const loadError = ref('')
const text = ref('')
const error = ref('')
const busy = ref(false)
const replacing = ref(false)
const removing = ref(false)

onMounted(async () => {
  if (!live) return
  try {
    status.value = await adminApi.license()
  } catch (e) {
    loadError.value = message(e)
  }
})

const lic = computed(() => status.value?.license ?? null)
const showForm = computed(() => !lic.value || replacing.value)
const date = (t: string) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
const daysTo = (t: string) => Math.ceil((Date.parse(t) - Date.now()) / 86_400_000)

const expiry = computed(() => {
  const s = status.value
  if (!s?.license) return ''
  const left = daysTo(s.license.expiresAt)
  if (s.state === 'active') return left <= 30 ? `Runs out in ${left} ${left === 1 ? 'day' : 'days'}. Renew it to keep Enterprise on.` : `Valid for another ${left} days.`
  if (s.state === 'grace') return `Ran out. Enterprise features keep working until ${date(s.graceEndsAt!)}, then turn off. Servers are never affected.`
  return 'Ran out. Enterprise features are off. Everything else keeps working.'
})

async function add() {
  error.value = ''
  const v = text.value.trim()
  if (!v) return (error.value = 'Paste the license key you got by email.')
  if (busy.value) return
  busy.value = true
  if (!live) {
    setTimeout(() => {
      busy.value = false
      replacing.value = false
      text.value = ''
      toast({ title: 'License added', body: 'Enterprise features are on.' })
    }, 700)
    return
  }
  try {
    status.value = await adminApi.setLicense(v)
    text.value = ''
    replacing.value = false
    toast({ title: 'License added', body: `${status.value.license?.customer ?? 'Enterprise'} is on this panel now.` })
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : message(e)
  } finally {
    busy.value = false
  }
}

async function remove() {
  if (busy.value) return
  busy.value = true
  try {
    if (live) {
      await adminApi.removeLicense()
      status.value = await adminApi.license()
    } else status.value = { ...sampleLicense, state: 'none', license: null, features: [], graceEndsAt: null, nodes: { used: 4, seats: null, over: false } }
    removing.value = false
    toast({ title: 'License removed', body: 'Enterprise features are off. Servers keep running.', tone: 'info' })
  } catch (e) {
    toast({ title: 'Could not remove the license', body: message(e), tone: 'bad' })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div>
    <PageHead title="License" body="Imperium is open source and free to run. An Enterprise license adds single sign-on, SCIM, audit export and retention, and lets you hide the Powered by Imperium label." />

    <div v-if="!status && !loadError" class="sheet p-5"><Bone class="h-3 w-40" /><div class="mt-5 grid gap-4"><Bone v-for="i in 4" :key="i" class="h-3 w-full" /></div></div>
    <div v-else-if="loadError" class="sheet"><EnterpriseNote title="Could not load the license." :body="loadError" :link="false" /></div>

    <div v-else-if="status" class="grid gap-4">
      <Panel v-if="lic" flush>
        <template #head><h2 class="h2">{{ lic.customer }}</h2></template>
        <template #actions>
          <button class="btn btn-quiet h-8" @click="replacing = !replacing">{{ replacing ? 'Cancel' : 'Replace key' }}</button>
          <button class="btn btn-quiet h-8 text-bad" @click="removing = true">Remove</button>
        </template>
        <div class="divide-y divide-line">
          <Row label="Status">
            <p class="flex items-start gap-2 text-[13px] leading-[19px]">
              <Ico :name="status.state === 'active' ? 'check' : 'warning'" class="mt-0.5 shrink-0 text-[14px]" :class="status.state === 'active' ? 'text-good' : status.state === 'grace' ? 'text-warn' : 'text-bad'" />
              <span><span class="font-medium">{{ status.state === 'active' ? 'Active' : status.state === 'grace' ? 'In its grace period' : 'Expired' }}</span><span class="text-ink-2">{{ ' · ' + expiry }}</span></span>
            </p>
          </Row>
          <Row label="Expires"><span class="text-[13px]">{{ date(lic.expiresAt) }}</span></Row>
          <Row label="Nodes" :hint="status.nodes.over ? undefined : 'Each node in Admin, Nodes uses one seat.'">
            <p class="flex items-start gap-2 text-[13px] leading-[19px]">
              <span class="num font-medium">{{ status.nodes.used }} of {{ lic.seats }}</span>
              <span v-if="status.nodes.over" class="flex items-start gap-1.5 text-ink-2"><Ico name="warning" class="mt-0.5 shrink-0 text-[13px] text-warn" />More nodes than the license covers. Nothing stops working; add seats when you renew.</span>
            </p>
          </Row>
          <Row label="Contact"><span class="text-[13px]">{{ lic.email }}</span></Row>
          <Row label="License ID"><span class="font-mono text-[12.5px]">{{ lic.id }}</span></Row>
          <Row label="Features" hint="What this key turns on.">
            <ul class="grid gap-2">
              <li v-for="f in enterpriseFeatures" :key="f" class="flex items-start gap-2.5 text-[13px] leading-[19px]">
                <Ico :name="status.features.includes(f) ? 'check' : 'close'" class="mt-0.5 shrink-0 text-[14px]" :class="status.features.includes(f) ? 'text-good' : 'text-ink-2'" />
                <span><span class="block" :class="!status.features.includes(f) && 'text-ink-2'">{{ featureLabels[f].name }}</span><span class="block text-[12px] text-ink-2">{{ featureLabels[f].hint }}</span></span>
              </li>
            </ul>
          </Row>
        </div>
      </Panel>

      <Panel v-if="showForm" flush>
        <template #head><h2 class="h2">{{ lic ? 'Replace the key' : 'Add a license' }}</h2></template>
        <div class="grid gap-3 px-4 py-4">
          <Field :error="error" hint="It starts with IMPERIUM-LICENSE-v1. The panel checks it offline and never calls home.">
            <textarea v-model="text" rows="4" class="field block h-auto w-full resize-none py-2 font-mono text-[12px] leading-[18px]" placeholder="IMPERIUM-LICENSE-v1.…" spellcheck="false" autocomplete="off" />
          </Field>
          <p v-if="!status.keyConfigured" class="flex items-start gap-2 text-[12.5px] leading-[18px] text-ink-2"><Ico name="warning" class="mt-px shrink-0 text-[13px] text-warn" />This build has no license public key, so no key can be checked. Set LICENSE_PUBLIC_KEY on the API.</p>
        </div>
        <template #foot>
          <span class="pl-2 text-[12px] text-ink-2">{{ status.state === 'invalid' ? status.error : 'Only admins can see this page.' }}</span>
          <button class="btn btn-primary ml-auto h-8" :disabled="busy" @click="add"><Spin v-if="busy" />{{ lic ? 'Replace' : 'Add license' }}</button>
        </template>
      </Panel>

      <div v-if="!lic" class="sheet">
        <EnterpriseNote title="No license on this panel." body="Everything you see in Admin keeps working without one. Two-factor, passkeys and Discord, GitHub and Google sign-in are always free." />
        <div class="flex flex-wrap gap-2 border-t border-line px-4 py-3">
          <a :href="ENTERPRISE_URL" target="_blank" rel="noopener" class="btn btn-quiet h-8"><Ico name="popout" class="text-[13px]" />Get a license</a>
        </div>
      </div>
    </div>

    <Modal v-if="removing" title="Remove the license?" body="Single sign-on, SCIM, audit export and the hidden label turn off at once. Servers, people and settings stay as they are." :width="420" @close="removing = false">
      <template #foot>
        <button class="btn btn-quiet h-8" @click="removing = false">Keep it</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="busy" @click="remove"><Spin v-if="busy" />Remove license</button>
      </template>
    </Modal>
  </div>
</template>
