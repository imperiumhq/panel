<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Empty from '../../components/ui/Empty.vue'
import Menu from '../../components/ui/Menu.vue'
import Modal from '../../shell/ui/Dialog.vue'
import Card from '../../shell/ui/Card.vue'
import Cmd from '../../shell/ui/Cmd.vue'
import Field from '../../shell/ui/Field.vue'
import Spin from '../../shell/ui/Spin.vue'
import { sshKeys, type SshKey } from '../../lib/app/account'
import { toast } from '../../lib/toast'
import Loaded from '../../components/skel/Loaded.vue'
import Bone from '../../components/skel/Bone.vue'
import { live, message } from '../../lib/api/client'
import { current, me, servers } from '../../lib/app/data'
import { accountApi, addSsh, loadSsh } from '../../lib/api/account'

onMounted(() => live && loadSsh().catch((e) => toast({ title: 'Could not load your SSH keys', body: message(e), tone: 'bad' })))

const sftp = computed(() => {
  const s = servers.length ? current() : undefined
  const host = s?.address.split(':')[0] || location.hostname
  const name = `${me.name}.${s?.id ?? 'server'}`
  return { host, name, cmd: `sftp -P 2022 ${name}@${host}` }
})

async function addLive() {
  try {
    await addSsh(name.value.trim(), key.value.trim())
    open.value = false
    name.value = key.value = ''
    toast({ title: 'SSH key added', body: 'It works on every server you can open.' })
  } catch (e) {
    toast({ title: 'Could not add the key', body: message(e), tone: 'bad' })
  } finally {
    busy.value = false
  }
}

const open = ref(false)
const name = ref('')
const key = ref('')
const busy = ref(false)
const bad = computed(() => key.value.trim().length > 0 && !/^(ssh-(ed25519|rsa)|ecdsa-sha2-nistp\d+) [A-Za-z0-9+/=]{16,}/.test(key.value.trim()))

function add() {
  if (!name.value.trim() || bad.value || !key.value.trim()) return
  busy.value = true
  if (live) return addLive()
  setTimeout(() => {
    const fp = 'SHA256:' + Array.from({ length: 32 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 58)]).join('')
    sshKeys.unshift({ id: Date.now(), name: name.value.trim(), fp, added: 'Today', used: 'Never' })
    busy.value = false
    open.value = false
    name.value = key.value = ''
    toast({ title: 'SSH key added', body: 'It works on every server you can open.' })
  }, 600)
}

async function remove(k: SshKey) {
  if (live) {
    try {
      await accountApi.removeSsh(String(k.id))
      sshKeys.splice(sshKeys.indexOf(k), 1)
      toast({ title: `Removed ${k.name}` })
    } catch (e) {
      toast({ title: `Could not remove ${k.name}`, body: message(e), tone: 'bad' })
    }
    return
  }
  const i = sshKeys.indexOf(k)
  sshKeys.splice(i, 1)
  toast({ title: `Removed ${k.name}`, action: { label: 'Undo', run: () => sshKeys.splice(i, 0, k) } })
}
</script>

<template>
  <div class="grid gap-4">
    <Loaded id="acct-ssh">
      <template #skeleton>
        <div class="grid gap-4">
          <Card title="Keys" body="Add the public half of a key. We never see the private one." flush>
            <template #actions><button class="btn btn-primary" tabindex="-1"><Ico name="plus" class="text-[14px]" />Add key</button></template>
            <ul class="divide-y divide-line">
              <li class="flex items-center gap-3 px-5 py-3.5">
                <Bone class="size-4" />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center text-[13.5px]">&#8203;<Bone class="h-3 w-24" /></div>
                  <div class="flex items-center text-[11.5px]">&#8203;<Bone class="h-2.5 w-72 max-w-full" /></div>
                </div>
                <div class="shrink-0 text-[12.5px] max-sm:hidden">
                  <div class="flex items-center justify-end">&#8203;<Bone class="h-2.5 w-24" /></div>
                  <div class="flex items-center justify-end">&#8203;<Bone class="h-2.5 w-16" /></div>
                </div>
                <span class="size-7" />
              </li>
            </ul>
          </Card>
          <Card title="Connect with SFTP" body="Use your username and any key above. Each server has its own folder.">
            <div class="inset flex items-center gap-2 py-1 pl-3.5 pr-1">
              <span class="font-mono text-[12.5px] text-ink-3">$</span>
              <span class="flex min-w-0 flex-1 items-center py-2 font-mono text-[12.5px]">&#8203;<Bone class="h-3 w-80 max-w-full" /></span>
              <button class="btn btn-quiet h-8 shrink-0 px-2.5 text-[12.5px]" tabindex="-1"><Ico name="copy" class="text-[14px]" /><span class="hidden sm:inline">Copy</span></button>
            </div>
            <div class="mt-3 grid">
              <p class="invisible col-start-1 row-start-1 text-[12.5px] leading-[19px]">In FileZilla or WinSCP, use host <span class="font-mono text-[12px]">sftp://falkenstein1.example.net:2022</span> and username <span class="font-mono text-[12px]">luckyz.smp</span>.</p>
              <div class="col-start-1 row-start-1 grid content-start">
                <div class="flex h-[19px] items-center"><Bone class="h-2.5 w-full max-w-[520px]" /></div>
              </div>
            </div>
          </Card>
        </div>
      </template>
      <div class="grid gap-4">
        <Card title="Keys" body="Add the public half of a key. We never see the private one." flush>
          <template #actions><button class="btn btn-primary" @click="open = true"><Ico name="plus" class="text-[14px]" />Add key</button></template>
          <Empty v-if="!sshKeys.length" title="No SSH keys" body="Add one to use SFTP without typing your password." />
          <TransitionGroup v-else tag="ul" name="row" class="divide-y divide-line">
            <li v-for="k in sshKeys" :key="k.id" class="flex items-center gap-3 px-5 py-3.5">
              <Ico name="key" class="text-[16px] text-ink-3" />
              <div class="min-w-0 flex-1">
                <div class="truncate text-[13.5px] font-medium">{{ k.name }}</div>
                <div class="truncate font-mono text-[11.5px] text-ink-3">{{ k.fp }}</div>
              </div>
              <div class="shrink-0 text-right text-[12.5px] max-sm:hidden"><div class="text-ink-2">Added {{ k.added }}</div><div class="text-ink-3">Used {{ k.used.toLowerCase() }}</div></div>
              <Menu :items="[{ label: 'Remove', icon: 'trash', danger: true, run: () => remove(k) }]" />
            </li>
          </TransitionGroup>
        </Card>

        <Card title="Connect with SFTP" body="Use your username and any key above. Each server has its own folder.">
          <template v-if="live">
            <Cmd :text="sftp.cmd" />
            <p class="mt-3 text-[12.5px] leading-[19px] text-ink-3">In FileZilla or WinSCP, use host <span class="font-mono text-[12px] text-ink-2">sftp://{{ sftp.host }}:2022</span> and username <span class="font-mono text-[12px] text-ink-2">{{ sftp.name }}</span>. Each server's SFTP tab has its exact details.</p>
          </template>
          <template v-else>
          <Cmd text="sftp -P 2022 luckyz.smp@falkenstein1.example.net" />
          <p class="mt-3 text-[12.5px] leading-[19px] text-ink-3">In FileZilla or WinSCP, use host <span class="font-mono text-[12px] text-ink-2">sftp://falkenstein1.example.net:2022</span> and username <span class="font-mono text-[12px] text-ink-2">luckyz.smp</span>.</p>
          </template>
        </Card>
      </div>
    </Loaded>

    <Modal v-if="open" title="Add an SSH key" body="Paste your public key. It usually ends in .pub." :width="480" @close="open = false">
      <div class="grid gap-4">
        <Field label="Name"><input v-model="name" class="field h-9" placeholder="Work laptop" /></Field>
        <Field label="Public key" :error="bad ? 'That does not look like a public key. It should start with ssh-ed25519 or ssh-rsa.' : undefined" hint="Run cat ~/.ssh/id_ed25519.pub to see yours.">
          <textarea v-model="key" rows="4" spellcheck="false" class="field h-auto resize-none py-2 font-mono text-[12px] leading-[18px]" placeholder="ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAA… you@laptop" />
        </Field>
      </div>
      <template #foot>
        <button class="btn btn-quiet" @click="open = false">Cancel</button>
        <button class="btn btn-primary ml-auto" :disabled="!name.trim() || !key.trim() || bad || busy" @click="add"><Spin v-if="busy" />Add key</button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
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
