<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import LimitsCard from './LimitsCard.vue'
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
import { message } from '../../lib/api/client'
import { user as account } from '../../lib/api/session'
import { accountApi, saveProfile } from '../../lib/api/account'

if (account.value) me.pendingEmail = account.value.pendingEmail ?? ''

const display = ref(me.display)
const user = ref(me.name)
const tz = ref(account.value?.timeZone ?? 'UTC')
const saving = ref(false)
const dirty = ref(false)

const changing = ref(false)
const nextEmail = ref('')
const pass = ref('')
const sending = ref(false)

const verified = computed(() => !!account.value?.emailVerified)
const resending = ref(false)
const zones = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? []
const zoneOpts = computed(() => [...new Set(['UTC', tz.value, ...zones])].map((z) => ({ value: z, label: z.replace(/_/g, ' ') })))
const since = computed(() => (account.value?.createdAt ? new Date(account.value.createdAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : ''))

async function save() {
  saving.value = true
  try {
    await saveProfile(display.value.trim(), user.value.trim(), tz.value)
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

async function sendChange() {
  if (!/^\S+@\S+\.\S+$/.test(nextEmail.value) || !pass.value) return
  sending.value = true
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

function reset() {
  display.value = me.display
  user.value = me.name
  tz.value = account.value?.timeZone ?? 'UTC'
  dirty.value = false
}

async function cancelChange() {
  try {
    await accountApi.cancelEmail()
    me.pendingEmail = ''
    toast({ title: 'Email change cancelled' })
  } catch (e) {
    toast({ title: 'Could not cancel it', body: message(e), tone: 'bad' })
  }
}
</script>

<template>
  <div class="grid gap-4">
    <Loaded>
      <template #skeleton>
        <div class="grid gap-4">
          <Card title="Your details" body="Shown to the people you share servers with.">
            <div class="flex flex-wrap items-center gap-4 pb-5">
              <Bone class="size-14 !rounded-full" />
            </div>
            <div class="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
              <Field label="Display name"><div class="field flex h-9 items-center"><Bone class="h-3 w-28" /></div></Field>
              <Field label="Username" hint="Used to sign in and in activity logs."><div class="field flex h-9 items-center"><Bone class="h-3 w-20" /></div></Field>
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
            <Head :name="me.name || '?'" :size="56" class="!rounded-full" />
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
            <Field label="Time zone" hint="Schedules and logs use this.">
              <Select v-model="tz" class="h-9" searchable :options="zoneOpts" @update:model-value="dirty = true" />
            </Field>
          </div>
          <template #foot>
            <span class="text-[12.5px] text-ink-3">{{ dirty ? 'You have unsaved changes.' : since ? `Member since ${since}.` : '' }}</span>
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
            <button class="btn text-ink-2 hover:text-ink" @click="cancelChange">Cancel</button>
          </div>
        </Card>
      </div>
    </Loaded>
    <LimitsCard />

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
