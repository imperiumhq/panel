<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Head from '../../components/ui/Head.vue'
import Modal from '../../shell/ui/Dialog.vue'
import Select from '../../components/ui/Select.vue'
import Card from '../../shell/ui/Card.vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import Loaded from '../../components/skel/Loaded.vue'
import Bone from '../../components/skel/Bone.vue'
import { me } from '../../lib/app/data'
import { toast } from '../../lib/toast'
import { live, message } from '../../lib/api/client'
import { user as account } from '../../lib/api/session'
import { accountApi, saveProfile } from '../../lib/api/account'

const display = ref(me.display)
const user = ref(me.name)
const lang = ref('en-GB')
const tz = ref('Europe/Berlin')
const pic = ref(true)
const saving = ref(false)
const dirty = ref(false)

const changing = ref(false)
const nextEmail = ref('')
const pass = ref('')
const sending = ref(false)

const verified = computed(() => !live || !!account.value?.emailVerified)
const resending = ref(false)

async function saveLive() {
  try {
    await saveProfile(display.value.trim(), user.value.trim())
    display.value = me.display
    user.value = me.name
    dirty.value = false
    toast({ title: 'Profile saved' })
  } catch (e) {
    toast({ title: 'Could not save your profile', body: message(e), tone: 'bad' })
  } finally {
    saving.value = false
  }
}

async function resendVerify() {
  resending.value = true
  try {
    await accountApi.resendVerification()
    toast({ title: 'Sent a new link', body: me.email })
  } catch (e) {
    toast({ title: 'Could not send it', body: message(e), tone: 'bad' })
  } finally {
    resending.value = false
  }
}

async function sendLive() {
  try {
    const r = await accountApi.email(nextEmail.value.trim(), pass.value)
    me.pendingEmail = r.pending
    changing.value = false
    nextEmail.value = ''
    pass.value = ''
    toast({ title: 'Check your new inbox', body: `We sent a link to ${me.pendingEmail}.` })
  } catch (e) {
    toast({ title: 'Could not change your email', body: message(e), tone: 'bad' })
  } finally {
    sending.value = false
  }
}

function save() {
  saving.value = true
  if (live) return saveLive()
  setTimeout(() => {
    me.display = display.value
    me.name = user.value
    saving.value = false
    dirty.value = false
    toast({ title: 'Profile saved' })
  }, 700)
}

function reset() {
  display.value = me.display
  user.value = me.name
  dirty.value = false
}

function sendChange() {
  if (!/^\S+@\S+\.\S+$/.test(nextEmail.value) || !pass.value) return
  sending.value = true
  if (live) return sendLive()
  setTimeout(() => {
    me.pendingEmail = nextEmail.value
    sending.value = false
    changing.value = false
    nextEmail.value = ''
    pass.value = ''
    toast({ title: 'Check your new inbox', body: `We sent a link to ${me.pendingEmail}.` })
  }, 800)
}

function cancelChange() {
  const was = me.pendingEmail
  me.pendingEmail = ''
  toast({ title: 'Email change cancelled', action: { label: 'Undo', run: () => (me.pendingEmail = was) } })
}
</script>

<template>
  <div class="grid gap-4">
    <Loaded id="acct-profile">
      <template #skeleton>
        <div class="grid gap-4">
          <Card title="Your details" body="Shown to the people you share servers with.">
            <div class="flex flex-wrap items-center gap-4 pb-5">
              <Bone class="size-14 !rounded-full" />
              <div class="flex gap-2">
                <button class="btn btn-quiet" tabindex="-1"><Ico name="upload" class="text-[14px]" />Upload</button>
                <button class="btn text-ink-2" tabindex="-1">Remove</button>
              </div>
              <p class="w-full text-[12px] text-ink-3 sm:ml-auto sm:w-auto">PNG or JPG, up to 2 MB.</p>
            </div>
            <div class="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
              <Field label="Display name"><div class="field flex h-9 items-center"><Bone class="h-3 w-28" /></div></Field>
              <Field label="Username" hint="Used to sign in and in activity logs."><div class="field flex h-9 items-center"><Bone class="h-3 w-20" /></div></Field>
              <Field label="Language"><div class="field flex h-9 items-center"><Bone class="h-3 w-24" /></div></Field>
              <Field label="Time zone" hint="Schedules and logs use this."><div class="field flex h-9 items-center"><Bone class="h-3 w-16" /></div></Field>
            </div>
            <template #foot>
              <span class="flex items-center text-[12.5px]">&#8203;<Bone class="h-3 w-36" /></span>
              <div class="ml-auto flex gap-2">
                <button class="btn btn-primary" disabled>Save changes</button>
              </div>
            </template>
          </Card>
          <Card title="Email" body="Where we send sign-in links, alerts and receipts.">
            <div class="flex flex-wrap items-center gap-3">
              <Bone class="size-4" />
              <span class="flex min-w-0 flex-1 items-center text-[13.5px]">&#8203;<Bone class="h-3 w-44" /></span>
              <Bone class="h-3 w-14" />
              <button class="btn btn-quiet" tabindex="-1">Change</button>
            </div>
          </Card>
        </div>
      </template>
      <div class="grid gap-4">
        <Card title="Your details" body="Shown to the people you share servers with.">
          <div class="flex flex-wrap items-center gap-4 pb-5">
            <Head v-if="pic" :name="me.name" :size="56" class="!rounded-full" />
            <span v-else class="grid size-14 place-items-center rounded-full bg-ink text-[17px] font-semibold text-ground">{{ me.initials }}</span>
            <div v-if="!live" class="flex gap-2">
              <button class="btn btn-quiet" @click="((pic = true), toast({ title: 'Picture updated' }))"><Ico name="upload" class="text-[14px]" />Upload</button>
              <button class="btn text-ink-2 hover:text-ink" :disabled="!pic" @click="pic = false">Remove</button>
            </div>
            <p v-if="!live" class="w-full text-[12px] text-ink-3 sm:ml-auto sm:w-auto">PNG or JPG, up to 2 MB.</p>
          </div>
          <div class="grid gap-4 border-t border-line pt-5 sm:grid-cols-2" @input="dirty = true">
            <Field label="Display name">
              <input v-model="display" class="field h-9" />
            </Field>
            <Field label="Username" hint="Used to sign in and in activity logs.">
              <label class="field field-wrap h-9">
                <span class="text-ink-3">@</span>
                <input v-model="user" class="h-full" />
              </label>
            </Field>
            <Field v-if="!live" label="Language">
              <Select v-model="lang" class="h-9" :options="[{ value: 'en-GB', label: 'English (UK)' }, { value: 'en-US', label: 'English (US)' }, { value: 'de', label: 'Deutsch' }, { value: 'fr', label: 'Français' }, { value: 'es', label: 'Español' }, { value: 'pt-BR', label: 'Português (Brasil)' }]" @update:model-value="dirty = true" />
            </Field>
            <Field v-if="!live" label="Time zone" hint="Schedules and logs use this.">
              <Select v-model="tz" class="h-9" searchable :options="[{ value: 'Europe/Berlin', label: 'Berlin', hint: 'UTC+1' }, { value: 'Europe/London', label: 'London', hint: 'UTC+0' }, { value: 'America/New_York', label: 'New York', hint: 'UTC−5' }, { value: 'America/Los_Angeles', label: 'Los Angeles', hint: 'UTC−8' }, { value: 'Asia/Tokyo', label: 'Tokyo', hint: 'UTC+9' }, { value: 'Australia/Sydney', label: 'Sydney', hint: 'UTC+11' }]" @update:model-value="dirty = true" />
            </Field>
          </div>
          <template #foot>
            <span class="text-[12.5px] text-ink-3">{{ dirty ? 'You have unsaved changes.' : live ? '' : `Member since ${me.joined}.` }}</span>
            <div class="ml-auto flex gap-2">
              <button v-if="dirty" class="btn btn-quiet" @click="reset">Cancel</button>
              <button class="btn btn-primary" :disabled="!dirty || saving" @click="save"><Spin v-if="saving" />Save changes</button>
            </div>
          </template>
        </Card>

        <Card title="Email" body="Where we send sign-in links, alerts and receipts.">
          <div class="flex flex-wrap items-center gap-3">
            <Ico name="mail" class="text-[16px] text-ink-3" />
            <span class="min-w-0 flex-1 truncate text-[13.5px] font-medium">{{ me.email }}</span>
            <span v-if="verified" class="flex items-center gap-1.5 text-[12.5px] text-good"><Ico name="check" class="text-[13px]" />Verified</span>
            <template v-else>
              <span class="flex items-center gap-1.5 text-[12.5px] text-warn"><Ico name="info" class="text-[13px]" />Not verified</span>
              <button class="btn btn-quiet" :disabled="resending" @click="resendVerify"><Spin v-if="resending" />Send link again</button>
            </template>
            <button class="btn btn-quiet" @click="changing = true">Change</button>
          </div>
          <div v-if="me.pendingEmail" class="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
            <span class="relative flex size-2"><span class="absolute inset-0 animate-ping rounded-full bg-warn/50" /><span class="relative size-2 rounded-full bg-warn" /></span>
            <span class="min-w-0 flex-1 text-[13px] text-ink-2">Confirm the link we sent to <span class="font-medium text-ink">{{ me.pendingEmail }}</span>. Until then we keep using your current email.</span>
            <div v-if="!live" class="flex gap-2">
              <button class="btn text-ink-2 hover:text-ink" @click="cancelChange">Cancel</button>
              <button class="btn btn-quiet" @click="toast({ title: 'Sent it again', body: me.pendingEmail })">Resend</button>
            </div>
          </div>
        </Card>
      </div>
    </Loaded>

    <Modal v-if="changing" title="Change your email" body="We will send a link to the new address. Your email only changes once you click it." @close="changing = false">
      <form class="grid gap-4" @submit.prevent="sendChange">
        <Field label="New email"><input v-model="nextEmail" class="field h-9" placeholder="you@example.com" autofocus /></Field>
        <Field label="Your password"><Password v-model="pass" :tall="false" class="h-9" /></Field>
      </form>
      <template #foot>
        <button class="btn btn-quiet" @click="changing = false">Cancel</button>
        <button class="btn btn-primary ml-auto" :disabled="!/^\S+@\S+\.\S+$/.test(nextEmail) || !pass || sending" @click="sendChange"><Spin v-if="sending" />Send link</button>
      </template>
    </Modal>
  </div>
</template>
