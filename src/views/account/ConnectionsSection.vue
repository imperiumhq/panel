<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Brand from '../../shell/ui/Brand.vue'
import Card from '../../shell/ui/Card.vue'
import Spin from '../../shell/ui/Spin.vue'
import { connections } from '../../lib/app/account'
import { passkeys } from '../../lib/app/account'
import { toast } from '../../lib/toast'
import Loaded from '../../components/skel/Loaded.vue'
import Bone from '../../components/skel/Bone.vue'
import { live, message } from '../../lib/api/client'
import { hashQuery } from '../../lib/api/session'
import { accountApi, loadConnections } from '../../lib/api/account'

const busy = ref('')
const hasPassword = false

const linkErrors: Record<string, string> = {
  oauth_unavailable: 'That sign-in method is not set up on this panel.',
  oauth_denied: 'The connection was cancelled.',
  oauth_state: 'That took too long. Try again.',
  oauth_failed: 'We could not finish connecting it. Try again.',
  oauth_taken: 'That account is already connected to someone else here.',
  oauth_already_linked: 'You already connected an account from there. Disconnect it first.',
}

onMounted(() => {
  if (!live) return
  loadConnections().catch((e) => toast({ title: 'Could not load your connections', body: message(e), tone: 'bad' }))
  const q = hashQuery()
  const linked = connections.find((c) => c.id === q.get('linked'))
  const err = q.get('error')
  if (linked) toast({ title: `${linked.name} connected`, body: `You can sign in with ${linked.name} now.` })
  else if (err) toast({ title: 'Not connected', body: linkErrors[err] ?? 'Something went wrong. Try again.', tone: 'bad' })
  if (linked || err) history.replaceState(null, '', `${location.pathname}#/account/connections`)
})

async function disconnectLive(c: (typeof connections)[number]) {
  busy.value = c.id
  try {
    await accountApi.unlink(c.id)
    c.as = ''
    toast({ title: `${c.name} disconnected` })
  } catch (e) {
    toast({ title: `Could not disconnect ${c.name}`, body: message(e), tone: 'bad' })
  } finally {
    busy.value = ''
  }
}

function connect(c: (typeof connections)[number]) {
  busy.value = c.id
  if (live) return void (location.href = `/api/auth/oauth/${c.id}`)
  setTimeout(() => {
    c.as = c.id === 'google' ? 'luckyz@example.com' : 'luckyz'
    busy.value = ''
    toast({ title: `${c.name} connected`, body: `You can sign in with ${c.name} now.` })
  }, 1100)
}

function disconnect(c: (typeof connections)[number]) {
  if (live) return disconnectLive(c)
  const others = connections.filter((x) => x.as && x.id !== c.id).length + passkeys.length + (hasPassword ? 1 : 0)
  if (!others) return toast({ title: 'Keep at least one way in', body: 'Add a passkey or another account first.', tone: 'bad' })
  const was = c.as
  c.as = ''
  toast({ title: `${c.name} disconnected`, action: { label: 'Undo', run: () => (c.as = was) } })
}
</script>

<template>
  <Loaded id="acct-connections">
    <template #skeleton>
      <Card title="Sign-in accounts" body="Sign in with any account connected here. Your admin decides which ones are offered." flush>
        <ul class="divide-y divide-line">
          <li v-for="i in 3" :key="i" class="flex items-center gap-3.5 px-5 py-3.5">
            <Bone class="size-5" />
            <div class="min-w-0 flex-1">
              <div class="flex items-center text-[13.5px]">&#8203;<Bone class="h-3 w-16" /></div>
              <div class="flex items-center text-[12.5px]">&#8203;<Bone class="h-2.5" :class="i === 3 ? 'w-24' : 'w-36'" /></div>
            </div>
            <Bone class="h-8" :class="i === 3 ? 'w-[76px]' : 'w-[88px]'" />
          </li>
        </ul>
        <template #foot>
          <span class="text-[12.5px] leading-[18px] text-ink-3">Discord also links your roles if your community uses the Discord bot.</span>
        </template>
      </Card>
    </template>
    <Card title="Sign-in accounts" body="Sign in with any account connected here. Your admin decides which ones are offered." flush>
      <ul class="divide-y divide-line">
        <li v-for="c in connections" :key="c.id" class="flex items-center gap-3.5 px-5 py-3.5">
          <Brand :name="c.id" :size="20" />
          <div class="min-w-0 flex-1">
            <div class="text-[13.5px] font-medium">{{ c.name }}</div>
            <div class="truncate text-[12.5px] text-ink-3">{{ c.as ? `Connected as ${c.as}` : 'Not connected' }}</div>
          </div>
          <button v-if="c.as" class="btn text-ink-2 hover:text-bad" @click="disconnect(c)">Disconnect</button>
          <button v-else class="btn btn-quiet" :disabled="busy === c.id" @click="connect(c)"><Spin v-if="busy === c.id" />Connect</button>
        </li>
      </ul>
      <template #foot>
        <span class="text-[12.5px] leading-[18px] text-ink-3">Discord also links your roles if your community uses the Discord bot.</span>
      </template>
    </Card>
  </Loaded>
</template>
