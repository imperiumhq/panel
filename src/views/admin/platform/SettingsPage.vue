<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Bone from '../../../components/skel/Bone.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Cmd from '../../../shell/ui/Cmd.vue'
import Field from '../../../shell/ui/Field.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import PluginMount from '../../../components/plugins/PluginMount.vue'
import type { IconRole } from '../../../components/Ico.vue'
import { CORE, settings as settingsRegistry } from '../../../lib/plugins/registry'
import { ext } from '../../../lib/plugins/host'
import Row from '../../../shell/admin/ui/Row.vue'
import Sealed from '../../../shell/admin/ui/Sealed.vue'
import Tabs from '../../../shell/admin/ui/Tabs.vue'
import BrandPanel from './BrandPanel.vue'
import SetupPanel from './SetupPanel.vue'
import SsoPanel from './SsoPanel.vue'
import CustomizePolicyPanel from './CustomizePolicyPanel.vue'
import { creationModes, policy } from '../../../lib/app/policy'
import { loadBrand } from '../../../lib/brand'
import { canAdmin } from '../../../lib/api/admin'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { settings } from '../../../lib/admin/data'
import { pageFor } from '../../../lib/admin/areas'
import { sub } from '../../../lib/admin/nav'
import { demo } from '../../../lib/api/demo'
import { user } from '../../../lib/api/session'
import { errorFor, mailTest, rawSettings, saveSetting, settingsBody } from '../../../lib/api/admin'

type S = 'general' | 'personalization' | 'sign-in' | 'sign-ups' | 'servers' | 'email' | 'captcha'
const sections: { id: S; label: string; i: string; hint: string }[] = [
  { id: 'general', label: 'General', i: 'settings', hint: 'Name, address, logo and defaults' },
  { id: 'personalization', label: 'Personalization', i: 'palette', hint: 'How much people can change the look of the panel' },
  { id: 'sign-in', label: 'Sign-in', i: 'key', hint: 'Passwords, two-factor and single sign-on' },
  { id: 'sign-ups', label: 'Sign-ups', i: 'invite', hint: 'Who can make an account' },
  { id: 'servers', label: 'Creating servers', i: 'server', hint: 'Who can make new servers' },
  { id: 'email', label: 'Email', i: 'mail', hint: 'How the panel sends mail' },
  { id: 'captcha', label: 'Captcha', i: 'shield', hint: 'Stop bots at sign-in and sign-up' },
]
for (const x of sections) settingsRegistry.add({ id: x.id, area: 'admin', title: x.label, icon: x.i as IconRole, hint: x.hint, mount: { kind: 'inline' } })
const shown = computed(() =>
  settingsRegistry.list((e) => e.area === 'admin').map((e) => ({ id: e.id as S, label: e.title, i: e.icon as string, hint: e.hint ?? (e.owner === CORE ? '' : `Added by ${ext.runtimes[e.owner]?.info.name ?? e.owner}`), entry: e })),
)
const modes = creationModes.filter((m) => m.value === 'anyone' || m.value === 'admins')
if (rawSettings.value) policy.creation = rawSettings.value.creation
const current = computed<S>({
  get: () => (shown.value.some((s) => s.id === sub.value) ? (sub.value as S) : 'general'),
  set: (v) => go(v === 'general' ? 'admin/settings' : `admin/settings/${v}`),
})
const meta = computed(() => shown.value.find((s) => s.id === current.value)!)

const snap = () => JSON.parse(JSON.stringify({ s: settings, p: { creation: policy.creation, perUser: policy.perUser, billingUrl: policy.billingUrl } }))
const base = ref(snap())
const d = ref(snap())
const dirty = computed(() => JSON.stringify(d.value) !== JSON.stringify(base.value))
const changed = computed(() => {
  const out: S[] = []
  const a = d.value.s
  const b = base.value.s
  const diff = (keys: string[]) => keys.some((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
  if (diff(['name', 'url', 'theme', 'logo', 'favicon'])) out.push('general')
  if (diff(['oauth'])) out.push('sign-in')
  if (diff(['signups'])) out.push('sign-ups')
  if (JSON.stringify(d.value.p) !== JSON.stringify(base.value.p)) out.push('servers')
  if (diff(['mail'])) out.push('email')
  if (diff(['captcha'])) out.push('captcha')
  return out
})

const urlOk = (u: string) => /^https?:\/\/[^\s/]+\.[^\s]+$/.test(u.trim())
const errors = computed(() => {
  const e: Record<string, string> = {}
  if (!d.value.s.name.trim()) e.name = 'The panel needs a name.'
  if (d.value.s.url.trim() && !urlOk(d.value.s.url)) e.url = 'Use a full address, like https://panel.example.com'
  if (d.value.p.creation === 'billing' && !urlOk(d.value.p.billingUrl)) e.billingUrl = 'People need somewhere to go. Use a full address.'
  if (d.value.p.creation === 'limited' && (d.value.p.perUser < 1 || !Number.isInteger(d.value.p.perUser))) e.perUser = 'At least 1.'
  return e
})
const bad = computed(() => Object.keys(errors.value).length > 0)

function apply(v: ReturnType<typeof snap>) {
  Object.assign(settings, JSON.parse(JSON.stringify(v.s)))
  Object.assign(policy, v.p)
}
const saving = ref(false)
async function save() {
  if (bad.value || saving.value) return
  const before = base.value
  saving.value = true
  apply(d.value)
  const ok = await saveSetting({ ...settingsBody(), creation: d.value.p.creation === 'admins' ? 'admins' : 'anyone' })
  saving.value = false
  if (!ok) return apply(before)
  loadBrand()
  const keep = d.value.p
  Object.assign(policy, keep)
  base.value = snap()
  d.value = snap()
  toast({ title: 'Settings saved' })
}
function discard() {
  d.value = JSON.parse(JSON.stringify(base.value))
}

const providers = [
  { id: 'discord' as const, name: 'Discord', where: 'discord.com/developers/applications' },
  { id: 'github' as const, name: 'GitHub', where: 'github.com/settings/developers' },
  { id: 'google' as const, name: 'Google', where: 'console.cloud.google.com/apis/credentials' },
]
const callback = (p: string) => `${d.value.s.url.replace(/\/$/, '')}/auth/${p}/callback`

const sees = computed(() => {
  const p = d.value.p
  if (p.creation === 'anyone') return 'People see New server on their home page and can make servers until they hit their own limits.'
  if (p.creation === 'limited') return `People see New server until they have ${p.perUser} ${p.perUser === 1 ? 'server' : 'servers'}. After that it tells them they’ve used their free ones.`
  if (p.creation === 'admins') return 'People don’t see New server. An admin makes servers for them from Admin, then Servers.'
  return `People don’t see New server. Their home page sends them to ${p.billingUrl || 'your billing page'} instead, and servers show up once they’re paid for.`
})

const testTo = ref(user.value?.email ?? '')
const testing = ref<'idle' | 'busy' | 'ok' | 'bad'>('idle')
async function testMail() {
  testing.value = 'busy'
  const r = await mailTest(testTo.value.trim() || undefined)
  testing.value = r?.sent ? 'ok' : 'bad'
}
</script>

<template>
  <div>
    <PageHead title="Settings" body="How the panel looks, who can get in and what they can do once they’re there." />

    <Loaded>
      <template #skeleton>
        <div class="grid gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
          <div class="grid content-start gap-3 max-lg:hidden"><Bone v-for="i in 7" :key="i" class="h-3.5 w-28" /></div>
          <div class="sheet p-5"><Bone class="h-3 w-28" /><div class="mt-6 grid gap-6"><div v-for="i in 5" :key="i" class="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"><Bone class="h-3 w-24" /><Bone class="h-9 w-full" /></div></div></div>
        </div>
      </template>

      <div class="lg:hidden"><div class="scroll-thin -mx-1 overflow-x-auto px-1"><Tabs v-model="current" :options="shown.map((s) => ({ id: s.id, label: s.label, dot: changed.includes(s.id) ? 'bg-accent' : undefined }))" /></div></div>

      <div class="grid gap-6 pb-24 max-lg:mt-5 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav class="h-max max-lg:hidden lg:sticky lg:top-[76px]">
          <button
            v-for="s in shown"
            :key="s.id"
            class="flex h-9 w-full items-center gap-2.5 rounded-[var(--r-ctl)] px-2.5 text-left text-[13px] transition-colors"
            :class="current === s.id ? 'bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)] font-medium text-ink' : 'text-ink-2 hover:text-ink'"
            @click="current = s.id"
          >
            <Ico :name="s.i as never" class="text-[15px]" :class="current === s.id ? 'text-ink' : 'text-ink-3'" />
            <span class="flex-1">{{ s.label }}</span>
            <Ico v-if="changed.includes(s.id)" name="edit" class="text-[12px] text-accent" title="Changed, not saved" />
          </button>
        </nav>

        <Transition name="tab" mode="out-in">
          <div :key="current" class="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
            <div>
              <h2 class="text-[17px] font-semibold tracking-[-0.015em]">{{ meta.label }}</h2>
              <p class="mt-0.5 text-[13px] text-ink-3">{{ meta.hint }}</p>
            </div>

            <template v-if="current === 'general'">
              <Panel flush>
                <div class="divide-y divide-line">
                  <Row label="Panel name" hint="Shown in the browser tab, emails and the sign-in page."><Field :error="errors.name || errorFor('general.name', 'general')"><input v-model="d.s.name" class="field h-9 w-full" /></Field></Row>
                  <Row label="Address" hint="Where people open the panel. Links in emails use it."><Field :error="errors.url || errorFor('general.url')"><input v-model="d.s.url" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" /></Field></Row>
                  <Row label="Logo and icon" hint="Links to a PNG or SVG. The icon shows in the browser tab.">
                    <div class="grid gap-3 sm:grid-cols-2">
                      <Field label="Logo" :error="errorFor('branding.logo')"><input v-model="d.s.logo" class="field h-9 font-mono text-[12.5px]" placeholder="https://example.com/logo.svg" spellcheck="false" /></Field>
                      <Field label="Icon" :error="errorFor('branding.favicon')"><input v-model="d.s.favicon" class="field h-9 font-mono text-[12.5px]" placeholder="https://example.com/icon.png" spellcheck="false" /></Field>
                    </div>
                  </Row>
                </div>
              </Panel>
              <BrandPanel />
              <SetupPanel v-if="canAdmin('admin') && !demo.on" />
            </template>

            <CustomizePolicyPanel v-else-if="current === 'personalization'" />

            <template v-else-if="current === 'sign-in'">
              <Panel flush>
                <template #head><h2 class="h2">Sign in with</h2><span class="text-[12.5px] text-ink-3">Shown as buttons on the sign-in page</span></template>
                <div v-for="p in providers" :key="p.id" class="border-b border-line last:border-b-0">
                  <label class="flex cursor-pointer items-center gap-3 px-4 py-3.5">
                    <span class="min-w-0 flex-1">
                      <span class="block text-[13px] font-medium">{{ p.name }}</span>
                      <span class="block text-[12px] text-ink-3">{{ d.s.oauth[p.id].on ? (d.s.oauth[p.id].id ? 'Turned on' : 'Needs a client ID and secret') : 'Off' }}</span>
                    </span>
                    <Toggle v-model="d.s.oauth[p.id].on" />
                  </label>
                  <div class="grid transition-[grid-template-rows] duration-300 ease-[var(--ease-out-soft)]" :class="d.s.oauth[p.id].on ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'">
                    <div class="min-h-0 overflow-hidden">
                      <div class="grid gap-3 px-4 pb-4 sm:grid-cols-2">
                        <Field label="Client ID"><input v-model="d.s.oauth[p.id].id" class="field h-9 font-mono text-[12.5px]" spellcheck="false" /></Field>
                        <Field label="Client secret"><Sealed v-model="d.s.oauth[p.id].secret" v-model:sealed="d.s.oauth[p.id].sealed" class="h-9" @save="toast({ title: `${p.name} secret sealed`, body: 'Save settings to keep it.' })" /></Field>
                        <Field class="sm:col-span-2" label="Redirect URL" :hint="`Paste this into ${p.where}.`"><Cmd :text="callback(p.id)" /></Field>
                      </div>
                    </div>
                  </div>
                </div>
              </Panel>

              <SsoPanel v-if="canAdmin('admin')" />
            </template>

            <template v-else-if="current === 'sign-ups'">
              <Panel flush>
                <div class="divide-y divide-line">
                  <Row label="Who can sign up">
                    <div class="grid gap-2">
                      <button
                        v-for="o in [
                          { id: 'open', t: 'Anyone', b: 'The sign-in page has a Create account link.' },
                          { id: 'invite', t: 'Invite only', b: 'People need a link from an admin or a server owner.' },
                          { id: 'off', t: 'Nobody', b: 'Only admins can make accounts.' },
                        ]"
                        :key="o.id"
                        class="flex items-start gap-3 rounded-[var(--r-inner)] px-3.5 py-3 text-left transition-shadow"
                        :class="d.s.signups === o.id ? 'shadow-[inset_0_0_0_1.5px_var(--color-ink)]' : 'opt-idle'"
                        @click="d.s.signups = o.id as never"
                      >
                        <span class="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full" :class="d.s.signups === o.id ? 'bg-ink' : 'shadow-[inset_0_0_0_1.5px_var(--color-edge)]'"><span v-if="d.s.signups === o.id" class="size-1.5 rounded-full bg-ground" /></span>
                        <span><span class="block text-[13px] font-medium">{{ o.t }}</span><span class="block text-[12px] text-ink-3">{{ o.b }}</span></span>
                      </button>
                    </div>
                  </Row>
                </div>
              </Panel>
            </template>

            <template v-else-if="current === 'servers'">
              <Panel flush>
                <div class="grid gap-2 px-4 py-4 sm:grid-cols-2">
                  <button
                    v-for="m in modes"
                    :key="m.value"
                    class="flex items-start gap-3 rounded-[var(--r-inner)] px-3.5 py-3 text-left transition-shadow"
                    :class="d.p.creation === m.value ? 'shadow-[inset_0_0_0_1.5px_var(--color-ink)]' : 'opt-idle'"
                    @click="d.p.creation = m.value"
                  >
                    <span class="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full" :class="d.p.creation === m.value ? 'bg-ink' : 'shadow-[inset_0_0_0_1.5px_var(--color-edge)]'"><span v-if="d.p.creation === m.value" class="size-1.5 rounded-full bg-ground" /></span>
                    <span><span class="block text-[13px] font-medium">{{ m.label }}</span><span class="block text-[12px] leading-[17px] text-ink-3">{{ m.hint }}</span></span>
                  </button>
                </div>
                <Transition name="tab" mode="out-in">
                  <div v-if="d.p.creation === 'limited'" key="limited" class="border-t border-line">
                    <Row label="Free servers per person" hint="Staff with a role aren’t counted.">
                      <Field :error="errors.perUser"><label class="field field-wrap h-9 w-36"><input v-model.number="d.p.perUser" type="number" min="1" class="num" /><span class="text-[12px] text-ink-3">servers</span></label></Field>
                    </Row>
                  </div>
                  <div v-else-if="d.p.creation === 'billing'" key="billing" class="border-t border-line">
                    <Row label="Billing page URL" hint="Where people go to buy a server, like your WHMCS or Paymenter store.">
                      <Field :error="errors.billingUrl"><input v-model="d.p.billingUrl" class="field h-9 w-full font-mono text-[12.5px]" placeholder="https://billing.example.com/store" spellcheck="false" /></Field>
                    </Row>
                  </div>
                </Transition>
                <div class="flex items-start gap-3 border-t border-line px-4 py-3.5">
                  <Ico name="eye" class="mt-px text-[14px] text-ink-3" />
                  <p class="text-[12.5px] leading-[19px] text-ink-2"><span class="font-medium text-ink">What people see.</span>{{ ' ' + sees }}</p>
                </div>
              </Panel>
              <Panel flush>
                <div class="divide-y divide-line text-[12.5px]">
                  <div class="flex items-start gap-3 px-4 py-3.5">
                    <Ico name="shield" class="mt-px text-[14px] text-ink-3" />
                    <p class="leading-[19px] text-ink-2">Admins can always make servers for anyone from <button class="font-medium text-ink hover:underline" @click="go('admin/servers')">Admin, then Servers</button>, whatever you pick here.</p>
                  </div>
                  <div v-if="pageFor('import')" class="flex items-start gap-3 px-4 py-3.5">
                    <Ico name="swap" class="mt-px text-[14px] text-ink-3" />
                    <p class="leading-[19px] text-ink-2">Importing from Pterodactyl is only for admins. People never see it. <button class="font-medium text-ink hover:underline" @click="go('import')">Open import</button></p>
                  </div>
                </div>
              </Panel>
            </template>

            <template v-else-if="current === 'email'">
              <Panel flush>
                <div class="divide-y divide-line">
                  <Row label="Send with"><Seg v-model="d.s.mail.provider" size="md" :options="[{ id: 'resend', label: 'Resend' }, { id: 'smtp', label: 'SMTP' }]" /></Row>
                  <Row label="From" hint="Has to be a domain your provider lets you send from."><input v-model="d.s.mail.from" class="field h-9 w-full" /></Row>
                  <Row label="Replies go to"><input v-model="d.s.mail.replyTo" class="field h-9 w-full" /></Row>
                  <template v-if="d.s.mail.provider === 'resend'">
                    <Row label="API key" hint="From resend.com/api-keys. Sending access is enough."><Sealed v-model="d.s.mail.key" v-model:sealed="d.s.mail.sealed" class="h-9" /></Row>
                  </template>
                  <template v-else>
                    <Row label="Server">
                      <div class="grid grid-cols-[minmax(0,1fr)_96px_120px] gap-2">
                        <input v-model="d.s.mail.host" class="field h-9 font-mono text-[12.5px]" spellcheck="false" />
                        <input v-model.number="d.s.mail.port" type="number" class="field num h-9 font-mono" />
                        <Select v-model="d.s.mail.secure" class="h-9" :options="[{ value: 'starttls', label: 'STARTTLS' }, { value: 'tls', label: 'TLS' }, { value: 'none', label: 'None' }]" />
                      </div>
                    </Row>
                    <Row label="Sign in">
                      <div class="grid gap-2 sm:grid-cols-2">
                        <input v-model="d.s.mail.user" class="field h-9 font-mono text-[12.5px]" spellcheck="false" />
                        <Sealed v-model="d.s.mail.password" v-model:sealed="d.s.mail.passwordSealed" class="h-9" />
                      </div>
                    </Row>
                  </template>
                </div>
              </Panel>
              <Panel flush>
                <template #head><h2 class="h2">Send a test</h2></template>
                <div class="flex flex-wrap items-center gap-2 px-4 py-4">
                  <input v-model="testTo" type="email" class="field h-9 min-w-0 flex-1" />
                  <button class="btn btn-quiet h-9" :disabled="testing === 'busy'" @click="testMail"><Spin v-if="testing === 'busy'" /><Ico v-else name="send" class="text-[14px]" />Send test</button>
                </div>
                <Transition name="tab">
                  <div v-if="testing === 'ok' || testing === 'bad'" class="flex items-start gap-3 border-t border-line px-4 py-3 text-[12.5px]">
                    <Ico :name="testing === 'ok' ? 'check' : 'warning'" class="mt-px text-[14px]" :class="testing === 'ok' ? 'text-good' : 'text-bad'" />
                    <span v-if="testing === 'ok'"><span class="font-medium">Sent.</span><span class="text-ink-2">{{ ` It should reach ${testTo} within a minute. Check spam if it doesn’t.` }}</span></span>
                    <span v-else><span class="font-medium">It didn’t go out.</span><span class="text-ink-2"> Check the mail settings, save, then try again.</span></span>
                  </div>
                </Transition>
                <template #foot><span class="pl-2 text-[12px] text-ink-3">Tests use the saved settings. Save first if you changed them.</span></template>
              </Panel>
            </template>

            <template v-else-if="current === 'captcha'">
              <Panel flush>
                <template #head><h2 class="h2">Cloudflare Turnstile</h2></template>
                <template #actions><Toggle v-model="d.s.captcha.on" /></template>
                <div :class="!d.s.captcha.on && 'pointer-events-none opacity-45'" class="divide-y divide-line">
                  <Row label="Site key"><input v-model="d.s.captcha.site" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" /></Row>
                  <Row label="Secret key" hint="From dash.cloudflare.com, then Turnstile."><Sealed v-model="d.s.captcha.secret" v-model:sealed="d.s.captcha.sealed" class="h-9" /></Row>
                </div>
              </Panel>
            </template>

            <Panel v-else-if="meta.entry.owner !== CORE" flush>
              <PluginMount :entry="meta.entry" />
            </Panel>

          </div>
        </Transition>
      </div>

      <Transition name="bar">
        <div v-if="dirty" class="fixed inset-x-0 bottom-5 z-30 flex justify-center px-4 md:left-[var(--side-w)]">
          <div class="raised flex w-full max-w-[560px] items-center gap-3 rounded-[var(--r-card)] py-2 pl-4 pr-2">
            <span class="min-w-0 flex-1 truncate text-[13px]">{{ bad ? 'Fix the marked fields to save' : `Unsaved changes in ${changed.map((c) => sections.find((s) => s.id === c)!.label).join(', ')}` }}</span>
            <button class="btn btn-quiet h-8" @click="discard">Discard</button>
            <button class="btn btn-primary h-8" :disabled="bad || saving" @click="save"><Spin v-if="saving" />Save</button>
          </div>
        </div>
      </Transition>
    </Loaded>
  </div>
</template>

<style scoped>
.tab-enter-active,
.tab-leave-active {
  transition:
    opacity 0.16s var(--ease-out-soft),
    transform 0.24s var(--ease-out-soft);
}
.tab-enter-from {
  opacity: 0;
  transform: translateY(4px);
}
.tab-leave-to {
  opacity: 0;
}
.bar-enter-active,
.bar-leave-active {
  transition:
    opacity 0.2s var(--ease-out-soft),
    transform 0.3s var(--ease-out-soft);
}
.bar-enter-from,
.bar-leave-to {
  opacity: 0;
  transform: translateY(12px);
}
</style>
