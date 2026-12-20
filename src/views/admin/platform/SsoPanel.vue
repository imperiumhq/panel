<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Bone from '../../../components/skel/Bone.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Cmd from '../../../shell/ui/Cmd.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import EnterpriseNote from '../../../shell/admin/ui/EnterpriseNote.vue'
import { toast } from '../../../lib/toast'
import { roles } from '../../../lib/admin/data'
import { ApiError, live, message } from '../../../lib/api/client'
import { adminApi } from '../../../lib/api/admin'
import type { ScimStatus, SsoSettings } from '../../../lib/api/contract'

type Kind = 'oidc' | 'saml'
const kind = ref<Kind>('oidc')
const licensed = ref<boolean | null>(live ? null : true)
const scimLicensed = ref<boolean | null>(live ? null : true)
const loadError = ref('')
const errors = reactive<Record<string, string>>({})
const busy = ref('')

const sample: SsoSettings = {
  oidc: { enabled: true, name: 'Sign in with Authentik', issuer: 'https://auth.example.net/application/o/panel', clientId: 'imperium-panel', secret: { set: true }, scopes: 'openid email profile', allowedDomains: ['example.net'], requireFor: ['example.net'], defaultRole: null },
  saml: { enabled: false, name: '', entryPoint: '', idpIssuer: '', idpCert: '', spEntityId: '', allowedDomains: [], requireFor: [], defaultRole: null },
  callbacks: { oidc: 'https://panel.example.net/api/auth/sso/oidc/callback', saml: 'https://panel.example.net/api/auth/sso/saml/callback', metadata: 'https://panel.example.net/api/auth/sso/saml/metadata' },
}

const saved = ref<SsoSettings | null>(live ? null : JSON.parse(JSON.stringify(sample)))
const scim = ref<ScimStatus | null>(live ? null : { enabled: true, baseUrl: 'https://panel.example.net/api/scim/v2', createdAt: new Date(Date.now() - 864e5 * 12).toISOString(), lastUsedAt: new Date(Date.now() - 3600_000).toISOString() })
const freshToken = ref('')

const blank = () => ({ enabled: false, name: '', issuer: '', clientId: '', secret: '', scopes: 'openid email profile', entryPoint: '', idpIssuer: '', idpCert: '', spEntityId: '', allowed: '', require: '', defaultRole: '' })
const d = reactive({ oidc: blank(), saml: blank() })

function fill(s: SsoSettings) {
  saved.value = s
  Object.assign(d.oidc, { enabled: s.oidc.enabled, name: s.oidc.name, issuer: s.oidc.issuer, clientId: s.oidc.clientId, secret: '', scopes: s.oidc.scopes, allowed: s.oidc.allowedDomains.join(', '), require: s.oidc.requireFor.join(', '), defaultRole: s.oidc.defaultRole ?? '' })
  Object.assign(d.saml, { enabled: s.saml.enabled, name: s.saml.name, entryPoint: s.saml.entryPoint, idpIssuer: s.saml.idpIssuer, idpCert: s.saml.idpCert, spEntityId: s.saml.spEntityId, allowed: s.saml.allowedDomains.join(', '), require: s.saml.requireFor.join(', '), defaultRole: s.saml.defaultRole ?? '' })
}
if (!live) fill(sample)

onMounted(async () => {
  if (!live) return
  try {
    fill(await adminApi.sso())
    licensed.value = true
  } catch (e) {
    if (e instanceof ApiError && e.status === 402) licensed.value = false
    else loadError.value = message(e)
  }
  try {
    scim.value = await adminApi.scim()
    scimLicensed.value = true
  } catch (e) {
    scimLicensed.value = e instanceof ApiError && e.status === 402 ? false : null
  }
})

const list = (s: string) => s.split(/[\s,]+/).map((x) => x.trim().replace(/^@/, '').toLowerCase()).filter(Boolean)
const roleOpts = computed(() => [{ value: '', label: 'No admin role' }, ...roles.filter((r) => !r.locked).map((r) => ({ value: r.id, label: r.name, hint: `${r.perms.length} areas` }))])
const cur = computed(() => d[kind.value])
const secretSet = computed(() => !!saved.value?.oidc.secret.set)

function body(k: Kind) {
  const x = d[k]
  const shared = { enabled: x.enabled, name: x.name, allowedDomains: list(x.allowed), requireFor: list(x.require), defaultRole: x.defaultRole || null }
  if (k === 'oidc') return { ...shared, issuer: x.issuer, clientId: x.clientId, scopes: x.scopes, ...(x.secret ? { secret: x.secret } : {}) }
  return { ...shared, entryPoint: x.entryPoint, idpIssuer: x.idpIssuer, idpCert: x.idpCert, spEntityId: x.spEntityId }
}

async function save() {
  const k = kind.value
  for (const key of Object.keys(errors)) delete errors[key]
  if (busy.value) return
  busy.value = 'save'
  try {
    if (live) fill(await adminApi.saveSso({ [k]: body(k) }))
    toast({ title: k === 'oidc' ? 'OIDC saved' : 'SAML saved', body: d[k].enabled ? 'The button shows on the sign-in page.' : 'It is off.' })
  } catch (e) {
    if (e instanceof ApiError && e.field) errors[e.field] = e.message
    toast({ title: 'Could not save single sign-on', body: message(e), tone: 'bad' })
  } finally {
    busy.value = ''
  }
}

const err = (f: string) => errors[`${kind.value}.${f}`] ?? ''

async function makeToken() {
  if (busy.value) return
  busy.value = 'scim'
  try {
    if (live) {
      const r = await adminApi.scimToken()
      freshToken.value = r.token
      scim.value = r
    } else freshToken.value = 'scim_9xQ2…sample'
  } catch (e) {
    toast({ title: 'Could not make a token', body: message(e), tone: 'bad' })
  } finally {
    busy.value = ''
  }
}

async function revoke() {
  if (busy.value) return
  busy.value = 'scim'
  try {
    if (live) {
      await adminApi.revokeScim()
      scim.value = await adminApi.scim()
    } else if (scim.value) scim.value = { ...scim.value, enabled: false, createdAt: null, lastUsedAt: null }
    freshToken.value = ''
    toast({ title: 'SCIM turned off', body: 'Your identity provider can no longer change people here.', tone: 'info' })
  } catch (e) {
    toast({ title: 'Could not turn SCIM off', body: message(e), tone: 'bad' })
  } finally {
    busy.value = ''
  }
}

const ago = (t: string | null) => (t ? new Date(t).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'Never')
</script>

<template>
  <Panel v-if="licensed === null && !loadError" flush><div class="grid gap-4 p-5"><Bone class="h-3 w-40" /><Bone v-for="i in 3" :key="i" class="h-9 w-full" /></div></Panel>

  <Panel v-else-if="loadError" flush><EnterpriseNote title="Could not load single sign-on." :body="loadError" :link="false" /></Panel>

  <Panel v-else-if="licensed === false" flush>
    <template #head><h2 class="h2">Single sign-on</h2></template>
    <EnterpriseNote title="SAML and OIDC single sign-on are part of Imperium Enterprise." body="With a license, staff sign in through Okta, Entra ID, Google Workspace, Authentik or Keycloak, and you can require it for your company domains. Everything above stays free." />
  </Panel>

  <template v-else>
    <Panel flush>
      <template #head><h2 class="h2">Single sign-on</h2></template>
      <template #actions><Seg v-model="kind" :options="[{ id: 'oidc', label: 'OIDC' }, { id: 'saml', label: 'SAML' }]" /></template>
      <div class="divide-y divide-line">
        <Row label="Turned on" :hint="kind === 'oidc' ? 'OpenID Connect, for Authentik, Keycloak, Auth0, Okta and Entra ID.' : 'SAML 2.0, for Okta, Entra ID, Google Workspace and ADFS.'"><Toggle v-model="cur.enabled" /></Row>
        <Row label="Button text" hint="Shown on the sign-in page."><Field :error="err('name')"><input v-model="cur.name" class="field h-9 w-full" :placeholder="kind === 'oidc' ? 'Sign in with Okta' : 'Company sign-in'" /></Field></Row>
        <template v-if="kind === 'oidc'">
          <Row label="Issuer URL" hint="The panel reads the rest from /.well-known/openid-configuration."><Field :error="err('issuer')"><input v-model="cur.issuer" class="field h-9 w-full font-mono text-[12.5px]" placeholder="https://auth.example.com/application/o/panel" spellcheck="false" /></Field></Row>
          <Row label="Client">
            <div class="grid gap-3 sm:grid-cols-2">
              <Field label="Client ID" :error="err('clientId')"><input v-model="cur.clientId" class="field h-9 font-mono text-[12.5px]" spellcheck="false" /></Field>
              <Field label="Client secret" :error="err('secret')" :hint="secretSet ? 'Sealed. Type to replace it.' : undefined"><input v-model="cur.secret" type="password" class="field h-9 font-mono text-[12.5px]" :placeholder="secretSet ? '••••••••' : ''" autocomplete="new-password" /></Field>
            </div>
          </Row>
          <Row label="Redirect URL" hint="Paste this into your identity provider."><Cmd :text="saved?.callbacks.oidc ?? ''" prompt="" /></Row>
        </template>
        <template v-else>
          <Row label="Identity provider" hint="From the SAML app in your provider.">
            <div class="grid gap-3">
              <Field label="Sign-in URL" :error="err('entryPoint')"><input v-model="cur.entryPoint" class="field h-9 font-mono text-[12.5px]" placeholder="https://example.okta.com/app/…/sso/saml" spellcheck="false" /></Field>
              <Field label="Issuer" :error="err('idpIssuer')"><input v-model="cur.idpIssuer" class="field h-9 font-mono text-[12.5px]" placeholder="http://www.okta.com/exk…" spellcheck="false" /></Field>
              <Field label="Signing certificate" :error="err('idpCert')"><textarea v-model="cur.idpCert" rows="4" class="field block h-auto w-full resize-none py-2 font-mono text-[12px] leading-[18px]" placeholder="-----BEGIN CERTIFICATE-----" spellcheck="false" /></Field>
            </div>
          </Row>
          <Row label="For your provider" hint="Reply URL and entity ID. Most providers can read the metadata link.">
            <div class="grid gap-2">
              <Cmd :text="saved?.callbacks.saml ?? ''" prompt="" />
              <Cmd :text="saved?.callbacks.metadata ?? ''" prompt="" />
            </div>
          </Row>
        </template>
        <Row label="Allowed email domains" hint="Only these can sign in this way. Leave empty to trust any verified email."><Field :error="err('allowedDomains')"><input v-model="cur.allowed" class="field h-9 w-full font-mono text-[12.5px]" placeholder="example.com, example.org" spellcheck="false" /></Field></Row>
        <Row label="Require it for" hint="People on these domains can’t use a password or other buttons. Admins always can, so you can’t lock yourself out."><Field :error="err('requireFor')"><input v-model="cur.require" class="field h-9 w-full font-mono text-[12.5px]" placeholder="example.com" spellcheck="false" /></Field></Row>
        <Row label="Role for new people" hint="Accounts made on first sign-in get this admin role."><Field :error="err('defaultRole')"><Select v-model="cur.defaultRole" class="h-9 w-full" :options="roleOpts" /></Field></Row>
      </div>
      <template #foot>
        <span class="pl-2 text-[12px] text-ink-2">Existing accounts are linked by their verified email.</span>
        <button class="btn btn-primary ml-auto h-8" :disabled="!!busy" @click="save"><Spin v-if="busy === 'save'" />Save {{ kind.toUpperCase() }}</button>
      </template>
    </Panel>

    <Panel flush>
      <template #head><h2 class="h2">SCIM provisioning</h2></template>
      <EnterpriseNote v-if="scimLicensed === false" title="SCIM is not on this license." body="It lets Okta or Entra ID add, turn off and group people for you." />
      <div v-else class="divide-y divide-line">
        <Row label="Base URL" hint="Give your provider this and a token."><Cmd :text="scim?.baseUrl ?? ''" prompt="" /></Row>
        <Row label="Token" :hint="scim?.enabled ? `Made ${ago(scim.createdAt)}. Last used ${ago(scim.lastUsedAt).toLowerCase()}.` : 'No token yet. SCIM is off.'">
          <div class="grid gap-2">
            <template v-if="freshToken">
              <Cmd :text="freshToken" prompt="" />
              <p class="flex items-start gap-1.5 text-[12px] leading-[17px] text-ink-2"><Ico name="info" class="mt-px text-[13px]" />Copy it now. It won’t be shown again.</p>
            </template>
            <div class="flex flex-wrap gap-2">
              <button class="btn btn-quiet h-8" :disabled="!!busy" @click="makeToken"><Spin v-if="busy === 'scim'" /><Ico v-else name="key" class="text-[13px]" />{{ scim?.enabled ? 'Make a new token' : 'Make a token' }}</button>
              <button v-if="scim?.enabled" class="btn btn-quiet h-8 text-bad" :disabled="!!busy" @click="revoke">Turn off</button>
            </div>
          </div>
        </Row>
      </div>
    </Panel>
  </template>
</template>
