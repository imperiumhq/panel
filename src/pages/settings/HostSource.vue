<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Seg from '../../components/ui/Seg.vue'
import Select from '../../components/ui/Select.vue'
import { errorText, importsApi, type HostFile, type HostKey, type HostSource } from '../../lib/api/settings'
import { size } from '../../lib/data'
import { above, inside } from '../../lib/imports'

const props = defineProps<{ server: string; start: { protocol: HostSource['protocol']; host: string; path: string } | null; disabled: boolean }>()
const ready = defineModel<HostSource | null>({ required: true })

const ports = { sftp: 22, ftp: 21, ftps: 21 }
const f = reactive({ protocol: 'sftp' as HostSource['protocol'], host: '', port: 22 as number | '', username: '', password: '', key: '', path: '/', auth: 'password' as 'password' | 'key' })
const withKey = computed(() => f.protocol === 'sftp' && f.auth === 'key')
const filled = computed(() => !!f.host.trim() && !!f.username.trim() && Number(f.port) > 0 && Number(f.port) < 65536 && (!withKey.value || f.key.includes('PRIVATE KEY')))

const busy = ref(false)
const problem = ref('')
const stranger = ref<{ key: HostKey; trusted: string | null } | null>(null)
const files = ref<HostFile[]>([])
let turn = 0

function reset() {
  turn++
  busy.value = false
  problem.value = ''
  stranger.value = null
  ready.value = null
}
watch(() => f.protocol, (p) => (f.port = ports[p]))
watch(() => [f.protocol, f.host, f.port, f.username, f.password, f.key, f.auth], reset, { flush: 'sync' })
watch(
  () => props.start,
  (s) => {
    if (s) Object.assign(f, { protocol: s.protocol, host: s.host, path: s.path })
  },
  { immediate: true },
)

const source = (path: string, key?: HostKey): HostSource => ({
  protocol: f.protocol,
  host: f.host.trim(),
  port: Number(f.port),
  username: f.username.trim(),
  secret: withKey.value ? f.key : f.password,
  keyAuth: withKey.value,
  path,
  ...(key ? { hostKey: key.fingerprint, hostKeyKind: key.kind } : {}),
})

async function look(path = f.path.trim() || '/', key?: HostKey) {
  if (busy.value || !filled.value || props.disabled) return
  const mine = ++turn
  busy.value = true
  problem.value = ''
  const from = source(path, key)
  try {
    const r = await importsApi.look(props.server, from)
    if (mine !== turn) return
    if (!r.ok) {
      ready.value = null
      stranger.value = { key: r.hostKey, trusted: r.trusted }
      return
    }
    stranger.value = null
    files.value = [...r.files].sort((a, b) => Number(b.kind === 'directory') - Number(a.kind === 'directory') || a.name.localeCompare(b.name))
    f.path = r.path
    ready.value = { ...from, path: r.path }
  } catch (e) {
    if (mine === turn) problem.value = errorText(e)
  } finally {
    if (mine === turn) busy.value = false
  }
}

async function forget() {
  if (busy.value) return
  busy.value = true
  problem.value = ''
  try {
    await importsApi.forgetHost(props.server, f.host.trim(), Number(f.port))
    busy.value = false
    await look()
  } catch (e) {
    problem.value = errorText(e)
    busy.value = false
  }
}

defineExpose({ look: () => look() })
</script>

<template>
  <div class="grid grid-cols-1 gap-3.5 @[640px]:grid-cols-[132px_minmax(0,1fr)_96px]">
    <div class="min-w-0">
      <span class="mb-1.5 block text-[12.5px] font-medium">Protocol</span>
      <Select
        v-model="f.protocol"
        class="w-full"
        :options="[
          { value: 'sftp', label: 'SFTP', hint: 'What most hosts use' },
          { value: 'ftps', label: 'FTPS', hint: 'FTP with encryption' },
          { value: 'ftp', label: 'FTP', hint: 'Not encrypted' },
        ]"
      />
    </div>
    <label class="block min-w-0">
      <span class="mb-1.5 block text-[12.5px] font-medium">Address</span>
      <input v-model="f.host" class="field w-full font-mono" placeholder="files.oldhost.com" spellcheck="false" autocomplete="off" />
    </label>
    <label class="block min-w-0">
      <span class="mb-1.5 block text-[12.5px] font-medium">Port</span>
      <input v-model.number="f.port" type="number" min="1" max="65535" class="field num w-full font-mono" />
    </label>
    <label class="block min-w-0 @[640px]:col-span-3">
      <span class="mb-1.5 block text-[12.5px] font-medium">User name</span>
      <input v-model="f.username" class="field w-full font-mono" spellcheck="false" autocomplete="off" />
    </label>
    <div class="min-w-0 @[640px]:col-span-3">
      <div class="mb-1.5 flex min-h-7 items-center justify-between gap-3">
        <span class="text-[12.5px] font-medium">{{ withKey ? 'Private key' : 'Password' }}</span>
        <Seg v-if="f.protocol === 'sftp'" v-model="f.auth" :options="[{ id: 'password', label: 'Password' }, { id: 'key', label: 'Key' }]" />
      </div>
      <textarea v-if="withKey" v-model="f.key" rows="4" aria-label="Private key" class="field block h-auto w-full resize-y py-2 font-mono text-[12px] leading-[18px]" placeholder="-----BEGIN OPENSSH PRIVATE KEY-----" spellcheck="false" />
      <input v-else v-model="f.password" type="password" aria-label="Password" class="field w-full" autocomplete="new-password" />
      <p class="mt-1.5 text-[12.5px] leading-[19px] text-ink-2">{{ f.protocol === 'ftp' ? 'FTP sends the password and the files without encryption. Use SFTP if your old host has it.' : withKey ? 'A key that has its own password does not work here. The key is used for this import and not saved.' : 'It is used for this import and not saved.' }}</p>
    </div>

    <p v-if="problem" class="flex items-start gap-2 text-[12.5px] leading-[19px] @[640px]:col-span-3" role="alert"><Ico name="warning" class="mt-[3px] text-[14px] text-bad" /><span class="min-w-0 break-words">{{ problem }}</span></p>

    <div v-if="stranger" class="rounded-[var(--r-inner)] px-3.5 py-3 text-[13px] shadow-[inset_0_0_0_1px_var(--color-line)] @[640px]:col-span-3" role="alert">
      <div class="flex items-start gap-2.5">
        <Ico :name="stranger.trusted ? 'warning' : 'key'" class="mt-0.5 text-[14px]" :class="stranger.trusted ? 'text-bad' : 'text-ink-2'" />
        <div class="min-w-0 flex-1">
          <p class="font-medium">{{ stranger.trusted ? `${f.host.trim()} shows another key than before` : `Is this really ${f.host.trim()}?` }}</p>
          <p class="mt-0.5 text-[12.5px] leading-[19px] text-ink-2">{{ stranger.trusted ? 'That happens when a host is set up again, and also when someone sits between you and it. Nothing was sent. Ask your old host before you go on.' : 'This server has not met it before, so nothing was sent yet. If your old host shows the fingerprint of its key somewhere, compare it.' }}</p>
          <dl class="mt-2.5 grid gap-1.5 text-[12.5px]">
            <div v-if="stranger.trusted"><dt class="text-ink-2">The key you trusted</dt><dd class="break-all font-mono text-[12px]">{{ stranger.trusted }}</dd></div>
            <div><dt class="text-ink-2">{{ stranger.trusted ? 'The key it shows now' : 'Its key' }}{{ stranger.key.kind ? `, ${stranger.key.kind}` : '' }}</dt><dd class="break-all font-mono text-[12px]">{{ stranger.key.fingerprint }}</dd></div>
          </dl>
          <div class="mt-3 flex flex-wrap gap-2">
            <button type="button" class="btn btn-quiet h-8" :disabled="busy" @click="reset">Cancel</button>
            <button v-if="stranger.trusted" type="button" class="btn btn-quiet h-8 !text-bad" :disabled="busy" @click="forget">Forget the old key</button>
            <button v-else type="button" class="btn btn-primary h-8" :disabled="busy" @click="look(undefined, stranger.key)">{{ busy ? 'Connecting' : 'Trust it and connect' }}</button>
          </div>
        </div>
      </div>
    </div>

    <div v-else-if="ready" class="min-w-0 @[640px]:col-span-3">
      <div class="mb-1.5 flex items-center justify-between gap-3">
        <span class="text-[12.5px] font-medium">Copy this folder</span>
        <span v-if="busy" class="size-3 animate-spin rounded-full border-2 border-accent/25 border-t-accent" role="status" aria-label="Opening the folder" />
      </div>
      <div class="overflow-hidden rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
        <div class="flex items-center gap-2 border-b border-line py-1.5 pl-1.5 pr-3">
          <button type="button" class="btn btn-quiet h-7 px-2" aria-label="Up one folder" :disabled="busy || ready.path === '/'" @click="look(above(ready.path))"><Ico name="arrowleft" class="text-[13px]" /></button>
          <span class="min-w-0 flex-1 truncate font-mono text-[12.5px]">{{ ready.path }}</span>
        </div>
        <ul class="scroll-thin max-h-[240px] divide-y divide-line overflow-y-auto text-[13px]">
          <li v-if="!files.length" class="px-3.5 py-3 text-[12.5px] text-ink-2">This folder is empty.</li>
          <li v-for="x in files" :key="x.name">
            <button v-if="x.kind === 'directory'" type="button" class="flex w-full items-center gap-2.5 px-3.5 py-2 text-left hover:bg-[color-mix(in_srgb,var(--color-ink)_5%,transparent)]" :disabled="busy" @click="look(inside(ready.path, x.name))"><Ico name="files" class="text-[14px] text-accent" /><span class="min-w-0 flex-1 truncate">{{ x.name }}</span></button>
            <span v-else class="flex items-center gap-2.5 px-3.5 py-2"><Ico name="file" class="text-[14px] text-ink-2" /><span class="min-w-0 flex-1 truncate">{{ x.name }}</span><span class="num shrink-0 text-[12px] text-ink-2">{{ size(x.size) }}</span></span>
          </li>
        </ul>
      </div>
      <p class="mt-1.5 text-[12.5px] leading-[19px] text-ink-2">Everything in it is copied, with its subfolders. Links are left out.</p>
    </div>

    <div v-else class="flex items-end gap-3 @[640px]:col-span-3">
      <label class="block min-w-0 flex-1">
        <span class="mb-1.5 block text-[12.5px] font-medium">Folder there</span>
        <input v-model="f.path" class="field w-full font-mono" placeholder="/" spellcheck="false" />
      </label>
      <button type="button" class="btn btn-primary" :disabled="busy || !filled || disabled" @click="look()"><Ico name="link" class="text-[14px]" />{{ busy ? 'Connecting' : 'Connect' }}</button>
    </div>
  </div>
</template>
