<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Menu from '../../components/ui/Menu.vue'
import Modal from '../../shell/ui/Dialog.vue'
import Card from '../../shell/ui/Card.vue'
import Field from '../../shell/ui/Field.vue'
import Otp from '../../shell/ui/Otp.vue'
import Password from '../../shell/ui/Password.vue'
import Qr from '../../shell/ui/Qr.vue'
import Spin from '../../shell/ui/Spin.vue'
import Strength from '../../shell/ui/Strength.vue'
import { me } from '../../lib/app/data'
import { passkeys, sessions, type Passkey, type Session } from '../../lib/app/account'
import { toast } from '../../lib/toast'
import Loaded from '../../components/skel/Loaded.vue'
import Bone from '../../components/skel/Bone.vue'
import { message } from '../../lib/api/client'
import { user as account } from '../../lib/api/session'
import { accountApi, addPasskey as addLivePasskey, loadPasskeys, loadSessions, passkeyName } from '../../lib/api/account'

const fail = (title: string) => (e: unknown) => toast({ title, body: message(e), tone: 'bad' })

const loaded = ref(false)
onMounted(() => {
  Promise.all([loadPasskeys().catch(fail('Could not load your passkeys')), loadSessions().catch(fail('Could not load your sessions'))]).finally(() => (loaded.value = true))
})

const hasPw = computed(() => account.value?.hasPassword !== false)
const cur = ref('')
const next = ref('')
const again = ref('')
const savingPw = ref(false)
const mismatch = computed(() => again.value.length > 0 && again.value !== next.value)
const pwReady = computed(() => (cur.value || !hasPw.value) && next.value.length >= 10 && again.value === next.value)
async function savePw() {
  if (!pwReady.value) return
  savingPw.value = true
  try {
    await accountApi.password(cur.value, next.value)
    cur.value = next.value = again.value = ''
    toast({ title: hasPw.value ? 'Password changed' : 'Password set', body: 'Every other device was signed out.' })
    if (account.value) account.value.hasPassword = true
    loadSessions().catch(() => {})
  } catch (e) {
    fail('Could not change your password')(e)
  } finally {
    savingPw.value = false
  }
}

const secret = ref('')
const otpUrl = ref('')
const starting = ref(false)
const offPass = ref('')
const offCode = ref('')
const offBusy = ref(false)
const codes = ref<string[]>([])
const setup = ref<0 | 1 | 2>(0)
const otpState = ref<'idle' | 'busy' | 'bad' | 'good'>('idle')
const showCodes = ref(false)
const regen = ref(false)
const remaining = ref<number | null>(null)
const regenPass = ref('')
const regenCode = ref('')
const regenBusy = ref(false)
const turnOff = ref(false)
const copied = ref(false)

async function startSetup() {
  starting.value = true
  try {
    const r = await accountApi.twoFactorStart()
    secret.value = r.secret.replace(/(.{4})/g, '$1 ').trim()
    otpUrl.value = r.url
    setup.value = 1
  } catch (e) {
    fail('Could not start two-step setup')(e)
  } finally {
    starting.value = false
  }
}

async function check(code: string) {
  otpState.value = 'busy'
  try {
    const r = await accountApi.twoFactorConfirm(code)
    codes.value = r.recoveryCodes
    otpState.value = 'good'
    setTimeout(() => {
      setup.value = 2
      otpState.value = 'idle'
    }, 500)
  } catch (e) {
    otpState.value = 'bad'
    toast({ title: 'That code did not work', body: message(e), tone: 'bad' })
  }
}

async function turnOffNow() {
  offBusy.value = true
  try {
    await accountApi.twoFactorOff(offPass.value ? { password: offPass.value } : { code: offCode.value })
    me.twoFactor = false
    if (account.value) account.value.twoFactor = false
    turnOff.value = false
    offPass.value = offCode.value = ''
    toast({ title: 'Two-step sign-in is off' })
  } catch (e) {
    fail('Could not turn it off')(e)
  } finally {
    offBusy.value = false
  }
}

function downloadCodes() {
  const url = URL.createObjectURL(new Blob([codes.value.join('\n') + '\n'], { type: 'text/plain' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'imperium-recovery-codes.txt'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function finish() {
  me.twoFactor = true
  if (account.value) account.value.twoFactor = true
  setup.value = 0
  toast({ title: 'Two-step sign-in is on', body: 'You will need a code next time you sign in.' })
}
function copySecret() {
  navigator.clipboard?.writeText(secret.value.replace(/ /g, '')).catch(() => {})
  toast({ title: 'Key copied' })
}
function copyCodes() {
  navigator.clipboard?.writeText(codes.value.join('\n')).catch(() => {})
  copied.value = true
  setTimeout(() => (copied.value = false), 1400)
}

const adding = ref(false)
async function addPasskey() {
  adding.value = true
  try {
    await addLivePasskey(passkeyName())
    toast({ title: 'Passkey added', body: 'You can sign in with it now.' })
  } catch (e) {
    if ((e as Error)?.name === 'NotAllowedError' || (e as Error)?.name === 'AbortError') toast({ title: 'No passkey added', body: 'The request was cancelled or timed out.', tone: 'info' })
    else fail('Could not add the passkey')(e)
  } finally {
    adding.value = false
  }
}

async function removeKey(p: Passkey) {
  try {
    await accountApi.removePasskey(String(p.id))
    passkeys.splice(passkeys.indexOf(p), 1)
    toast({ title: `Removed ${p.name}` })
  } catch (e) {
    fail(`Could not remove ${p.name}`)(e)
  }
}
const renaming = ref<Passkey | null>(null)
const newName = ref('')
async function rename() {
  const p = renaming.value
  const name = newName.value.trim()
  renaming.value = null
  if (!p || !name || name === p.name) return
  try {
    const r = await accountApi.renamePasskey(String(p.id), name)
    p.name = r.name
    toast({ title: 'Passkey renamed' })
  } catch (e) {
    fail('Could not rename the passkey')(e)
  }
}

async function openCodes() {
  regenPass.value = regenCode.value = ''
  remaining.value = null
  regen.value = true
  try {
    remaining.value = (await accountApi.recoveryState()).remaining
  } catch (e) {
    fail('Could not check your recovery codes')(e)
  }
}

async function makeCodes() {
  regenBusy.value = true
  try {
    const r = await accountApi.newRecoveryCodes(regenPass.value ? { password: regenPass.value } : { code: regenCode.value })
    codes.value = r.recoveryCodes
    regen.value = false
    showCodes.value = true
  } catch (e) {
    fail('Could not make new codes')(e)
  } finally {
    regenBusy.value = false
  }
}

async function revoke(s: Session) {
  try {
    await accountApi.revokeSession(String(s.id))
    sessions.splice(sessions.indexOf(s), 1)
    toast({ title: `Signed out ${s.browser} on ${s.os}` })
  } catch (e) {
    fail('Could not sign it out')(e)
  }
}
async function revokeOthers() {
  const gone = sessions.filter((s) => !s.current)
  if (!gone.length) return
  const done = await Promise.allSettled(gone.map((s) => accountApi.revokeSession(String(s.id))))
  await loadSessions().catch(() => {})
  const n = done.filter((d) => d.status === 'fulfilled').length
  toast({ title: `Signed out ${n} other ${n === 1 ? 'device' : 'devices'}`, tone: n === gone.length ? undefined : 'bad' })
}
</script>

<template>
  <div class="grid gap-4">
    <Loaded :until="loaded">
      <template #skeleton>
        <div class="grid gap-4">
          <Card title="Password" body="Use at least 10 characters. A passphrase works well.">
            <div class="grid gap-4 sm:max-w-[420px]">
              <Field label="Current password"><div class="field h-9" /></Field>
              <Field label="New password"><div class="field h-9" /></Field>
              <Field label="Type it again"><div class="field h-9" /></Field>
            </div>
            <template #foot>
              <span class="text-[12.5px] text-ink-3">Forgot your current one?</span>
              <button class="btn btn-primary ml-auto" disabled>Change password</button>
            </template>
          </Card>
          <Card title="Two-step sign-in" body="Ask for a code from your phone as well as your password.">
            <div class="flex flex-wrap items-center gap-3">
              <Bone class="size-4" />
              <div class="min-w-0 flex-1">
                <div class="flex items-center text-[13.5px]">&#8203;<Bone class="h-3 w-32" /></div>
                <div class="flex items-center text-[12.5px]">&#8203;<Bone class="h-2.5 w-24" /></div>
              </div>
              <Bone class="h-8 w-28" />
            </div>
          </Card>
          <Card title="Passkeys" body="Sign in with your fingerprint, face or a security key. No password needed." flush>
            <ul class="divide-y divide-line">
              <li v-for="i in 2" :key="i" class="flex items-center gap-3 px-5 py-3">
                <Bone class="size-4" />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center text-[13.5px]">&#8203;<Bone class="h-3" :class="i === 1 ? 'w-36' : 'w-24'" /></div>
                  <div class="flex items-center text-[12.5px]">&#8203;<Bone class="h-2.5 w-52 max-w-full" /></div>
                </div>
                <span class="size-7" />
              </li>
            </ul>
            <template #foot>
              <span class="flex items-center text-[12.5px]">&#8203;<Bone class="h-2.5 w-16" /></span>
              <button class="btn btn-quiet ml-auto" tabindex="-1"><Ico name="plus" class="text-[14px]" />Add a passkey</button>
            </template>
          </Card>
          <Card title="Where you're signed in" body="Sign out anything you don't recognise." flush>
            <ul class="divide-y divide-line">
              <li v-for="i in 3" :key="i" class="flex items-center gap-3 px-5 py-3">
                <Bone class="size-4" />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center text-[13.5px]">&#8203;<Bone class="h-3" :class="i === 1 ? 'w-32' : 'w-40'" /></div>
                  <div class="flex items-center text-[12.5px]">&#8203;<Bone class="h-2.5 w-56 max-w-full" /></div>
                </div>
                <Bone v-if="i > 1" class="h-8 w-[72px]" />
              </li>
            </ul>
            <template #foot>
              <span class="text-[12.5px] text-ink-3">A sign-in lasts 30 days, or 12 hours without Keep me signed in.</span>
              <button class="btn ml-auto text-bad" tabindex="-1"><Ico name="logout" class="text-[14px]" />Sign out everywhere else</button>
            </template>
          </Card>
        </div>
      </template>
      <div class="grid gap-4">
        <Card title="Password" :body="hasPw ? 'Use at least 10 characters. A passphrase works well.' : 'You have none yet, because you signed up with another account. Set one to sign in without it.'">
          <form class="grid gap-4 sm:max-w-[420px]" @submit.prevent="savePw">
            <Field v-if="hasPw" label="Current password"><Password v-model="cur" :tall="false" class="h-9" /></Field>
            <Field label="New password"><Password v-model="next" :tall="false" class="h-9" placeholder="At least 10 characters" autocomplete="new-password" /></Field>
            <Strength v-if="next" :value="next" />
            <Field label="Type it again" :error="mismatch ? 'These do not match yet.' : undefined"><Password v-model="again" :tall="false" class="h-9" placeholder="Same as above" autocomplete="new-password" /></Field>
          </form>
          <template #foot>
            <a v-if="hasPw" href="#/forgot" class="text-[12.5px] text-ink-3 hover:text-ink">Forgot your current one?</a>
            <button class="btn btn-primary ml-auto" :disabled="!pwReady || savingPw" @click="savePw"><Spin v-if="savingPw" />{{ hasPw ? 'Change password' : 'Set password' }}</button>
          </template>
        </Card>

        <Card title="Two-step sign-in" body="Ask for a code from your phone as well as your password.">
          <div class="flex flex-wrap items-center gap-3">
            <Ico name="phone" class="text-[16px] text-ink-3" />
            <div class="min-w-0 flex-1">
              <div class="text-[13.5px] font-medium">Authenticator app</div>
              <div class="text-[12.5px]" :class="me.twoFactor ? 'text-good' : 'text-ink-3'">{{ me.twoFactor ? 'On' : 'Off' }}</div>
            </div>
            <template v-if="me.twoFactor">
              <button class="btn btn-quiet" @click="openCodes">Recovery codes</button>
              <button class="btn text-bad hover:bg-[color-mix(in_srgb,var(--color-bad)_8%,transparent)]" @click="turnOff = true">Turn off</button>
            </template>
            <button v-else class="btn btn-dark" :disabled="starting" @click="startSetup"><Spin v-if="starting" />Set up</button>
          </div>
        </Card>

        <Card title="Passkeys" body="Sign in with your fingerprint, face or a security key. No password needed." flush>
          <ul class="divide-y divide-line">
            <li v-for="p in passkeys" :key="p.id" class="flex items-center gap-3 px-5 py-3">
              <Ico name="fingerprint" class="text-[16px] text-ink-3" />
              <div class="min-w-0 flex-1">
                <div class="truncate text-[13.5px] font-medium">{{ p.name }}</div>
                <div class="text-[12.5px] text-ink-3">Added {{ p.added }} · Last used {{ p.used.toLowerCase() }}</div>
              </div>
              <Menu :items="[{ label: 'Rename', icon: 'edit', run: () => ((renaming = p), (newName = p.name)) }, { sep: true, label: '' }, { label: 'Remove', icon: 'trash', danger: true, run: () => removeKey(p) }]" />
            </li>
            <li v-if="!passkeys.length" class="px-5 py-4 text-[13px] text-ink-3">No passkeys yet.</li>
          </ul>
          <template #foot>
            <span class="text-[12.5px] text-ink-3">{{ passkeys.length }} {{ passkeys.length === 1 ? 'passkey' : 'passkeys' }}</span>
            <button class="btn btn-quiet ml-auto" :disabled="adding" @click="addPasskey"><Spin v-if="adding" /><Ico v-else name="plus" class="text-[14px]" />{{ adding ? 'Waiting for your device' : 'Add a passkey' }}</button>
          </template>
        </Card>

        <Card title="Where you're signed in" body="Sign out anything you don't recognise." flush>
          <TransitionGroup tag="ul" name="row" class="divide-y divide-line">
            <li v-for="s in sessions" :key="s.id" class="flex items-center gap-3 px-5 py-3">
              <Ico :name="s.device" class="text-[16px] text-ink-3" />
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-baseline gap-x-2 text-[13.5px] font-medium">
                  {{ s.browser }} on {{ s.os }}
                  <span v-if="s.current" class="text-[12px] font-normal text-ink-3">This device</span>
                </div>
                <div class="truncate text-[12.5px] text-ink-3">{{ s.city }} · <span class="font-mono text-[12px]">{{ s.ip }}</span> · <span :class="s.current && 'text-good'">{{ s.active }}</span></div>
              </div>
              <button v-if="!s.current" class="btn btn-quiet h-8" @click="revoke(s)">Sign out</button>
            </li>
          </TransitionGroup>
          <template #foot>
            <span class="text-[12.5px] text-ink-3">A sign-in lasts 30 days, or 12 hours without Keep me signed in.</span>
            <button class="btn ml-auto text-bad hover:bg-[color-mix(in_srgb,var(--color-bad)_8%,transparent)]" :disabled="sessions.length < 2" @click="revokeOthers"><Ico name="logout" class="text-[14px]" />Sign out everywhere else</button>
          </template>
        </Card>
      </div>
    </Loaded>

    <Modal v-if="setup === 1" title="Scan this code" body="Open your authenticator app, like 1Password, Authy or Google Authenticator, and scan it." :width="440" @close="setup = 0">
      <div class="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div class="rounded-[calc(var(--r-inner)+4px)] p-1.5 shadow-[inset_0_0_0_1px_var(--color-line)]"><Qr v-if="otpUrl" :text="otpUrl" :size="148" /></div>
        <div class="min-w-0 flex-1 self-stretch">
          <p class="text-[12.5px] text-ink-3">Can't scan it? Type this key instead.</p>
          <button class="mt-1.5 flex w-full items-center gap-2 rounded-[var(--r-ctl)] bg-surface px-2.5 py-2 text-left font-mono text-[12px] leading-[18px] shadow-[inset_0_0_0_1px_var(--color-line)] hover:text-accent" @click="copySecret">
            <span class="flex-1">{{ secret }}</span><Ico name="copy" class="text-[13px] text-ink-3" />
          </button>
        </div>
      </div>
      <div class="mt-5 border-t border-line pt-4">
        <p class="mb-2.5 text-[12.5px] font-medium text-ink-2">Then enter the 6-digit code it shows</p>
        <Otp :state="otpState" :autofocus="false" @done="check" />
      </div>
      <template #foot>
        <button class="btn btn-quiet" @click="setup = 0">Cancel</button>
        <span class="ml-auto text-[12.5px] text-ink-3">Step 1 of 2</span>
      </template>
    </Modal>

    <Modal v-if="setup === 2 || showCodes" title="Save your recovery codes" body="If you lose your phone, each of these gets you in once. Keep them somewhere safe, like a password manager." :width="440" @close="((setup === 2 ? finish() : null), (showCodes = false))">
      <ol class="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-[var(--r-inner)] bg-surface px-4 py-3.5 font-mono text-[13px] shadow-[inset_0_0_0_1px_var(--color-line)]">
        <li v-for="(c, i) in codes" :key="c" class="flex gap-2.5"><span class="w-4 text-right text-ink-3">{{ i + 1 }}</span>{{ c }}</li>
      </ol>
      <div class="mt-3 flex gap-2">
        <button class="btn btn-quiet h-8" @click="copyCodes"><Ico :name="copied ? 'check' : 'copy'" class="text-[14px]" :class="copied && 'text-good'" />{{ copied ? 'Copied' : 'Copy all' }}</button>
        <button class="btn btn-quiet h-8" @click="downloadCodes"><Ico name="download" class="text-[14px]" />Download</button>
      </div>
      <template #foot>
        <span class="text-[12.5px] text-ink-3">{{ setup === 2 ? 'Step 2 of 2' : 'Your old codes stopped working' }}</span>
        <button v-if="setup === 2" class="btn btn-primary ml-auto" @click="finish">I saved them</button>
        <button v-else class="btn btn-primary ml-auto" @click="showCodes = false">Done</button>
      </template>
    </Modal>

    <Modal v-if="turnOff" title="Turn off two-step sign-in?" body="Anyone with your password could get in. We recommend keeping it on." @close="turnOff = false">
      <form class="grid gap-4" @submit.prevent="turnOffNow">
        <Field label="Your password" hint="No password on this account? Enter a code from your app instead."><Password v-model="offPass" :tall="false" class="h-9" /></Field>
        <Field v-if="!offPass" label="Or a code from your app"><input v-model="offCode" class="field h-9 font-mono" inputmode="numeric" maxlength="8" placeholder="123456" /></Field>
      </form>
      <template #foot>
        <button class="btn btn-quiet" @click="turnOff = false">Keep it on</button>
        <button class="btn btn-danger ml-auto" :disabled="(!offPass && !offCode) || offBusy" @click="turnOffNow"><Spin v-if="offBusy" />Turn off</button>
      </template>
    </Modal>

    <Modal v-if="renaming" title="Rename passkey" @close="renaming = null">
      <input v-model="newName" class="field h-9 w-full" maxlength="64" @keydown.enter="rename" />
      <template #foot>
        <button class="btn btn-quiet" @click="renaming = null">Cancel</button>
        <button class="btn btn-primary ml-auto" @click="rename">Save</button>
      </template>
    </Modal>

    <Modal v-if="regen" title="Recovery codes" :body="remaining === null ? 'Checking how many you have left.' : `You have ${remaining} unused ${remaining === 1 ? 'code' : 'codes'}. Making new ones stops the old ones from working.`" @close="regen = false">
      <form class="grid gap-4" @submit.prevent="makeCodes">
        <Field label="Your password" hint="No password on this account? Enter a code from your app instead."><Password v-model="regenPass" :tall="false" class="h-9" /></Field>
        <Field v-if="!regenPass" label="Or a code from your app"><input v-model="regenCode" class="field h-9 font-mono" inputmode="numeric" maxlength="8" placeholder="123456" /></Field>
      </form>
      <template #foot>
        <button class="btn btn-quiet" @click="regen = false">Cancel</button>
        <button class="btn btn-primary ml-auto" :disabled="(!regenPass && !regenCode) || regenBusy" @click="makeCodes"><Spin v-if="regenBusy" />Make new codes</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.btn-danger {
  color: #fff;
  background: var(--color-bad);
  box-shadow:
    0 0 0 1px var(--color-ground),
    0 1px 2px rgb(0 0 0 / 0.15);
}
.row-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s var(--ease-out-soft);
}
.row-leave-to {
  opacity: 0;
  transform: translateX(8px);
}
</style>
