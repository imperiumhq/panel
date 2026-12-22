<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../Ico.vue'
import Seg from '../ui/Seg.vue'
import Dialog from '../../shell/ui/Dialog.vue'
import Field from '../../shell/ui/Field.vue'
import Spin from '../../shell/ui/Spin.vue'
import { ApiError, message } from '../../lib/api/client'
import { absolute, pluginsApi } from '../../lib/plugins/http'
import { act, installed, installError, permissionInfo, verificationText } from '../../lib/plugins/admin'
import { changesOf } from '../../lib/plugins/changes'
import { reload } from '../../lib/plugins/host'
import type { AdminPlugin } from '../../lib/plugins/admin'
import type { InstallResult, Permission } from '../../lib/plugins/sdk/protocol'

const props = withDefaults(defineProps<{ kind?: 'plugin' | 'theme'; update?: string; approve?: AdminPlugin }>(), { kind: 'plugin' })
const emit = defineEmits<{ close: [] }>()

const from = ref<'file' | 'link' | 'registry'>('file')
const registryId = ref('')
const registryVersion = ref('')
const sigName = ref('')
const sigPicker = ref<HTMLInputElement>()
const refused = ref<{ title: string; body: string } | null>(null)
const url = ref('')
const signature = ref('')
const file = ref<File | null>(null)
const picker = ref<HTMLInputElement>()
const over = ref(false)
const busy = ref(false)
const error = ref('')
const fromApprove = (p: AdminPlugin): InstallResult => ({
  plugin: p,
  update: true,
  addedPermissions: p.enabledAt ? p.requested.filter((x) => !p.permissions.includes(x)) : [],
  review: { permissions: p.requested, network: p.network, images: p.images ?? [], signature: p.signature, unverified: p.signature !== 'verified', verification: p.verification },
})
const review = ref<InstallResult | null>(props.approve ? fromApprove(props.approve) : null)

const item = computed(() => review.value?.plugin ?? null)
const changes = ref(changesOf(undefined, { id: '' }))
const changed = computed(() => added.value.size + changes.value.network.length + changes.value.images.length > 0)
const noun = computed(() => ((item.value?.kind ?? props.kind) === 'theme' ? 'theme' : 'plugin'))
const validUrl = computed(() => /^https:\/\/\S+$/.test(url.value.trim()))
const validSig = computed(() => signature.value.length <= 4000)
const validId = computed(() => /^[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)+$/.test(registryId.value.trim()))
const validVersion = computed(() => /^[0-9A-Za-z.+-]{1,64}$/.test(registryVersion.value.trim()))
const ready = computed(() => (from.value === 'file' ? !!file.value : from.value === 'link' ? validUrl.value : validId.value && validVersion.value) && validSig.value)
const ver = computed(() => (review.value ? verificationText(review.value.review.verification) : null))

async function pickSig(f: File | undefined | null) {
  if (!f) return
  if (f.size > 4000) return void (error.value = 'That signature file is too big.')
  signature.value = (await f.text()).trim()
  sigName.value = f.name
}
const perms = computed<Permission[]>(() => (review.value?.review.permissions ?? []).filter((p) => p in permissionInfo))
const added = computed(() => new Set(review.value?.update ? review.value.addedPermissions : []))
const hostFields = computed(() => (item.value?.kind === 'plugin' ? (item.value.settingsSchema ?? []).filter((f) => f.type === 'host' && f.for.includes('network')).map((f) => f.label) : []))
const ordered = computed(() => [...perms.value].sort((a, b) => Number(added.value.has(b)) - Number(added.value.has(a))))
const reason = computed(() => props.approve?.disabledReason ?? '')
const mismatch = computed(() => !!props.update && !!item.value && item.value.id !== props.update)
const alreadyOn = computed(() => !!item.value?.enabled)

function pick(f: File | undefined | null) {
  error.value = ''
  if (!f) return
  if (!/\.(imp|zip)$/i.test(f.name)) return void (error.value = 'Pick a .imp package.')
  if (f.size > 20 * 1024 * 1024) return void (error.value = 'That file is over the 20 MB limit.')
  file.value = f
}

function drop(e: DragEvent) {
  over.value = false
  pick(e.dataTransfer?.files[0])
}

async function upload() {
  if (!ready.value || busy.value) return
  busy.value = true
  error.value = ''
  refused.value = null
  const sig = signature.value.trim() || undefined
  const before = installed.value.map((p) => ({ id: p.id, trusted: p.trusted, network: p.network, images: p.images }))
  try {
    const got =
      from.value === 'file'
        ? await pluginsApi.installFile(file.value!, sig)
        : from.value === 'link'
          ? await pluginsApi.installUrl({ url: url.value.trim(), signature: sig })
          : await pluginsApi.installUrl({ registry: registryId.value.trim(), version: registryVersion.value.trim() })
    changes.value = changesOf(before.find((p) => p.id === got.plugin.id), got.plugin.kind === 'plugin' ? got.plugin : { id: got.plugin.id })
    review.value = got
    await reload()
  } catch (e) {
    refused.value = e instanceof ApiError ? installError(e.code) : null
    error.value = message(e)
  } finally {
    busy.value = false
  }
}

async function turnOn() {
  const r = review.value
  if (!r || busy.value) return
  if (alreadyOn.value) return emit('close')
  busy.value = true
  const done = await act(() => pluginsApi.enable(r.plugin.id, r.review.permissions), `${r.plugin.name} is on`, `Could not turn on ${r.plugin.name}`)
  busy.value = false
  if (done) emit('close')
}

async function leave() {
  const r = review.value
  if (!r || busy.value) return emit('close')
  if (r.update) return emit('close')
  busy.value = true
  await act(() => pluginsApi.remove(r.plugin.id), '', `Could not remove ${r.plugin.name}`)
  busy.value = false
  emit('close')
}

const info = (p: Permission) => permissionInfo[p]
</script>

<template>
  <Dialog :title="review && item ? (review.update && !approve ? `Updated ${item.name}` : `Turn on ${item.name}?`) : update ? `Update ${noun}` : `Install a ${noun}`" :body="review ? undefined : `Upload a .imp package or paste a link to one. It stays off until you have seen what it asks for.`" :width="review ? 540 : 480" @close="review ? leave() : emit('close')">
    <template v-if="!review">
      <Seg v-model="from" :options="[{ id: 'file', label: 'File' }, { id: 'link', label: 'Link' }, { id: 'registry', label: 'Registry' }]" />
      <div v-if="from === 'file'" class="mt-4">
        <div
          class="grid justify-items-center gap-1.5 rounded-[var(--r-inner)] bg-surface px-5 py-7 text-center shadow-[inset_0_0_0_1px_var(--color-line)] transition-shadow"
          :class="over && 'shadow-[inset_0_0_0_1.5px_var(--color-accent)]'"
          @dragover.prevent="over = true"
          @dragleave="over = false"
          @drop.prevent="drop"
        >
          <Ico name="upload" class="text-[18px] text-ink-3" />
          <div v-if="file" class="max-w-full truncate text-[13px] font-medium">{{ file.name }}</div>
          <div v-else class="text-[13px] text-ink-2">Drop a .imp file here</div>
          <button class="btn btn-quiet mt-2 h-8" @click="picker?.click()">{{ file ? 'Choose another' : 'Choose a file' }}</button>
          <input ref="picker" type="file" accept=".imp,.zip" class="hidden" @change="pick(($event.target as HTMLInputElement).files?.[0])" />
        </div>
      </div>
      <form v-else-if="from === 'registry'" class="mt-4" @submit.prevent="upload">
        <div class="grid gap-3 sm:grid-cols-[1fr_120px]">
          <Field label="Plugin id">
            <input v-model="registryId" class="field h-9 w-full font-mono text-[12.5px]" placeholder="acme.player-notes" spellcheck="false" autocomplete="off" />
          </Field>
          <Field label="Version">
            <input v-model="registryVersion" class="field h-9 w-full font-mono text-[12.5px]" placeholder="1.2.0" spellcheck="false" autocomplete="off" />
          </Field>
        </div>
        <p class="mt-2 text-[12.5px] leading-[18px] text-ink-2">Plugins in the Imperium registry have been reviewed. The package and its signature are fetched together.</p>
        <button type="submit" class="hidden" />
      </form>
      <form v-else class="mt-4" @submit.prevent="upload">
        <Field label="Package link" hint="An https link to a .imp file, for example a GitHub release.">
          <input v-model="url" class="field h-9 w-full font-mono text-[12.5px]" placeholder="https://example.net/player-notes-1.2.0.imp" spellcheck="false" autocomplete="off" />
        </Field>
      </form>
      <div v-if="from === 'file'" class="mt-3 flex items-center gap-2 text-[12.5px] text-ink-2">
        <Ico name="shield" class="shrink-0 text-[14px] text-ink-3" />
        <span class="min-w-0 flex-1 truncate">{{ sigName ? sigName : 'Have the .imp.sig file? Add it to check the signature.' }}</span>
        <button class="btn btn-quiet h-7 shrink-0 px-2.5 text-[12.5px]" @click="sigPicker?.click()">{{ sigName ? 'Change' : 'Add signature' }}</button>
        <input ref="sigPicker" type="file" accept=".sig" class="hidden" @change="pickSig(($event.target as HTMLInputElement).files?.[0])" />
      </div>
      <div v-else-if="from === 'link'" class="mt-4">
        <Field label="Signature" hint="Optional. The panel also looks for a .imp.sig file next to the link. Paste one here if it lives somewhere else.">
          <input v-model="signature" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" autocomplete="off" />
        </Field>
      </div>
      <div v-if="error && refused" class="mt-4 flex items-start gap-2.5 border-t border-line pt-3.5">
        <Ico name="ban" class="mt-[2px] shrink-0 text-[15px] text-bad" />
        <div class="min-w-0 text-[12.5px] leading-[18px] text-ink-2">
          <div class="text-[13px] font-medium text-ink">{{ refused.title }}</div>
          <p class="mt-0.5">{{ refused.body }}</p>
          <p class="mt-1 text-ink-2">{{ error }}</p>
        </div>
      </div>
      <p v-else-if="error" class="mt-3 flex items-start gap-2 text-[12.5px] leading-[18px] text-ink-2"><Ico name="warning" class="mt-px shrink-0 text-[14px] text-bad" />{{ error }}</p>
    </template>

    <template v-else-if="item">
      <div class="flex items-center gap-3">
        <img v-if="item.icon" :src="absolute(item.icon.url)" alt="" class="size-9 shrink-0 object-contain" />
        <Ico v-else :name="noun === 'theme' ? 'palette' : 'plugins'" class="shrink-0 text-[22px] text-ink-3" />
        <div class="min-w-0">
          <div class="truncate text-[14px] font-medium">{{ item.name }} <span class="num font-mono text-[12px] text-ink-2">{{ item.version }}</span></div>
          <div class="truncate text-[12.5px] text-ink-2">{{ item.author?.name ?? 'Unknown author' }} · <span class="font-mono text-[12px]">{{ item.id }}</span></div>
        </div>
      </div>
      <p v-if="item.description" class="mt-3 text-[13px] leading-[20px] text-ink-2">{{ item.description }}</p>

      <div class="mt-4 grid gap-2 text-[12.5px] leading-[18px]">
        <p v-if="ver" class="flex items-start gap-2 text-ink-2">
          <Ico :name="ver.icon" class="mt-px shrink-0 text-[14px]" :class="ver.tone" />
          <span><span class="font-medium text-ink">{{ ver.text }}</span><template v-if="ver.detail">. {{ ver.detail }}</template><template v-if="review.review.verification.status === 'unverified'">. Only turn it on if you trust where it came from.</template></span>
        </p>
        <p v-if="item.packageHash" class="flex items-start gap-2 text-ink-2">
          <Ico name="filecode" class="mt-px shrink-0 text-[14px] text-ink-3" />
          <span class="min-w-0">SHA-256 <span class="break-all font-mono text-[12px] text-ink">{{ item.packageHash }}</span></span>
        </p>
        <p v-if="ver?.revoked" class="flex items-start gap-2 text-ink-2">
          <Ico name="ban" class="mt-px shrink-0 text-[14px] text-bad" />
          <span><span class="font-medium text-ink">Revoked by Imperium</span>. {{ ver.revoked }}</span>
        </p>
        <p v-if="approve && reason" class="flex items-start gap-2 text-ink-2"><Ico name="info" class="mt-px shrink-0 text-[14px] text-ink-3" />{{ reason }}</p>
        <p v-else-if="!approve && review.update && alreadyOn" class="flex items-start gap-2 text-ink-2"><Ico name="check" class="mt-px shrink-0 text-[14px] text-good" />Now on {{ item.version }}. {{ changed ? 'It stayed on. Look at what is new below.' : 'It asks for nothing new, so it stayed on.' }}</p>
        <p v-else-if="!approve && review.update" class="flex items-start gap-2 text-ink-2"><Ico name="pause" class="mt-px shrink-0 text-[14px] text-warn" />Now on {{ item.version }}. {{ item.disabledReason || (changed ? 'It asks for more than before, so it is off until you approve.' : 'It is off.') }}</p>
        <p v-if="changes.lostTrust" class="flex items-start gap-2 text-ink-2"><Ico name="info" class="mt-px shrink-0 text-[14px] text-ink-3" />It is no longer trusted, so it runs in its sandbox.</p>
        <p v-if="mismatch" class="flex items-start gap-2 text-ink-2"><Ico name="warning" class="mt-px shrink-0 text-[14px] text-bad" />This package is {{ item.id }}, not the plugin you meant to update. It was added as a separate {{ noun }}.</p>
      </div>

      <template v-if="item.kind === 'plugin'">
        <h4 class="mt-5 text-[13px] font-medium">{{ changed ? 'It asks for' : 'It can' }}</h4>
        <ul v-if="ordered.length" class="mt-2 divide-y divide-line rounded-[var(--r-inner)] bg-surface shadow-[inset_0_0_0_1px_var(--color-line)]">
          <li v-for="p in ordered" :key="p" class="flex items-start gap-3 px-3.5 py-2.5">
            <Ico :name="info(p).icon" class="mt-[2px] shrink-0 text-[15px]" :class="info(p).risky ? 'text-warn' : 'text-ink-3'" />
            <div class="min-w-0 flex-1">
              <div class="text-[13px] font-medium">{{ info(p).label }}</div>
              <div class="text-[12.5px] leading-[18px] text-ink-2">{{ info(p).body }}</div>
              <div v-if="p === 'network' && review.review.network.length" class="mt-1 flex flex-wrap gap-x-3 font-mono text-[12px] text-ink">
                <span v-for="d in review.review.network" :key="d">{{ d }}<span v-if="changes.network.includes(d)" class="ml-1.5 font-sans font-medium text-accent">New</span></span>
              </div>
              <div v-if="p === 'network' && hostFields.length" class="mt-1 text-[12.5px] leading-[18px] text-ink-2">Plus the host an admin fills in under {{ hostFields.join(', ') }} in its settings.</div>
            </div>
            <span v-if="added.has(p)" class="shrink-0 text-[12px] font-medium text-accent">New</span>
          </li>
        </ul>
        <p v-else class="mt-1 text-[12.5px] text-ink-2">Nothing beyond showing up in the panel.</p>
        <div v-if="review.review.images?.length" class="mt-3 text-[12.5px] leading-[18px] text-ink-2">
          <span>Shows pictures from</span>
          <span class="ml-1 inline-flex flex-wrap gap-x-3 font-mono text-[12px] text-ink"><span v-for="d in review.review.images" :key="d">{{ d }}<span v-if="changes.images.includes(d)" class="ml-1.5 font-sans font-medium text-accent">New</span></span></span>
          <span class="block">The panel fetches them, so those sites never see your visitors. The plugin writes each address, so what it knows can reach those sites that way.</span>
        </div>
        <p class="mt-3 text-[12.5px] leading-[18px] text-ink-2">Its panel code runs in a sandbox and always acts as the person using it, so it never sees more than they can.</p>
      </template>
      <p v-else class="mt-4 text-[12.5px] leading-[18px] text-ink-2">Themes never run code. They only change colours, fonts, corners and the logo.</p>
    </template>

    <template #foot>
      <button v-if="!review" class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <button v-else-if="!alreadyOn" class="btn btn-quiet h-8" :disabled="busy" @click="leave">{{ review.update ? 'Leave it off' : 'Do not install' }}</button>
      <button v-if="!review" class="btn btn-primary ml-auto h-8" :disabled="!ready || busy" @click="upload"><Spin v-if="busy" />Continue</button>
      <button v-else class="btn btn-primary ml-auto h-8" :disabled="busy" @click="turnOn"><Spin v-if="busy" />{{ alreadyOn ? 'Done' : 'Turn on' }}</button>
    </template>
  </Dialog>
</template>
