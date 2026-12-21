<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Empty from '../../components/ui/Empty.vue'
import Menu from '../../components/ui/Menu.vue'
import Card from '../../shell/ui/Card.vue'
import { apiKeys, type ApiKey } from '../../lib/app/account'
import { toast } from '../../lib/toast'
import Loaded from '../../components/skel/Loaded.vue'
import Bone from '../../components/skel/Bone.vue'
import { message } from '../../lib/api/client'
import { accountApi, loadKeys } from '../../lib/api/account'
import { user } from '../../lib/api/session'
import { adminScopes, scopeText } from '../../lib/app/scopes'
import KeyDialog from '../../components/keys/KeyDialog.vue'

const loaded = ref(false)
onMounted(() =>
  loadKeys()
    .catch((e) => toast({ title: 'Could not load your keys', body: message(e), tone: 'bad' }))
    .finally(() => (loaded.value = true)),
)

const open = ref(false)
const admin = computed(() => (user.value?.admin ? adminScopes.map((x) => x.id) : (user.value?.adminRole?.permissions ?? [])))

function copyPrefix(p: string) {
  navigator.clipboard?.writeText(p).catch(() => {})
  toast({ title: 'Prefix copied', body: p })
}

async function revoke(k: ApiKey) {
  try {
    await accountApi.removeKey(String(k.id))
    apiKeys.splice(apiKeys.indexOf(k), 1)
    toast({ title: `Revoked ${k.name}`, body: 'Anything using it stops working now.' })
  } catch (e) {
    toast({ title: `Could not revoke ${k.name}`, body: message(e), tone: 'bad' })
  }
}
</script>

<template>
  <div class="grid gap-4">
    <Loaded :until="loaded">
      <template #skeleton>
        <div class="grid gap-4">
          <Card title="Your keys" body="For bots and scripts that work with your servers." flush>
            <template #actions><button class="btn btn-primary" tabindex="-1"><Ico name="plus" class="text-[14px]" />Create key</button></template>
            <ul class="divide-y divide-line">
              <li v-for="i in 2" :key="i" class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_150px_120px_32px]">
                <div class="min-w-0">
                  <div class="flex items-center text-[13.5px]">&#8203;<Bone class="h-3" :class="i === 1 ? 'w-24' : 'w-28'" /></div>
                  <div class="flex items-center text-[12.5px]">&#8203;<Bone class="h-2.5 w-56 max-w-full" /></div>
                </div>
                <div class="text-[12.5px] max-sm:hidden"><div class="text-ink-3">Last used</div><div class="flex items-center">&#8203;<Bone class="h-2.5 w-16" /></div></div>
                <div class="text-[12.5px] max-sm:hidden"><div class="text-ink-3">Expires</div><div class="flex items-center">&#8203;<Bone class="h-2.5 w-14" /></div></div>
                <span class="size-7" />
              </li>
            </ul>
            <template #foot>
              <span class="text-[12.5px] text-ink-3">Send it as <span class="font-mono text-[12px] text-ink-2">Authorization: Bearer imp_…</span></span>
              <span class="ml-auto flex items-center gap-1.5 text-[12.5px] font-medium text-ink">API docs<Ico name="popout" class="text-[13px]" /></span>
            </template>
          </Card>
        </div>
      </template>
      <div class="grid gap-4">
        <Card title="Your keys" body="For bots and scripts that work with your servers." flush>
          <template #actions><button class="btn btn-primary" @click="open = true"><Ico name="plus" class="text-[14px]" />Create key</button></template>
          <Empty v-if="!apiKeys.length" title="No keys yet" body="Make one for a Discord bot, a status page or your own scripts." />
          <TransitionGroup v-else tag="ul" name="row" class="divide-y divide-line">
            <li v-for="k in apiKeys" :key="k.id" class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_150px_120px_32px]">
              <div class="min-w-0">
                <div class="truncate text-[13.5px] font-medium">{{ k.name }}</div>
                <div class="truncate text-[12.5px] text-ink-3"><span class="font-mono text-[12px] text-ink-2">{{ k.prefix }}…</span> · {{ scopeText(k.scopes) }}</div>
                <div v-if="k.ips.length" class="truncate text-[12.5px] text-ink-2" :title="k.ips.join(', ')">Only from {{ k.ips.join(', ') }}</div>
              </div>
              <div class="text-[12.5px] max-sm:hidden"><div class="text-ink-3">Last used</div><div class="text-ink-2">{{ k.used }}</div><div v-if="k.from" class="num truncate text-ink-2">{{ k.from }}</div></div>
              <div class="text-[12.5px] max-sm:hidden"><div class="text-ink-3">Expires</div><div :class="k.expires === 'Never' ? 'text-warn' : 'text-ink-2'">{{ k.expires }}</div></div>
              <Menu :items="[{ label: 'Copy prefix', icon: 'copy', run: () => copyPrefix(k.prefix) }, { sep: true, label: '' }, { label: 'Revoke', icon: 'trash', danger: true, run: () => revoke(k) }]" />
            </li>
          </TransitionGroup>
          <template #foot>
            <span class="text-[12.5px] text-ink-3">Send it as <span class="font-mono text-[12px] text-ink-2">Authorization: Bearer imp_…</span></span>
            <a href="https://imperiumpanel.com/docs" target="_blank" rel="noopener" class="ml-auto flex items-center gap-1.5 text-[12.5px] font-medium text-ink hover:text-accent">API docs<Ico name="popout" class="text-[13px]" /></a>
          </template>
        </Card>
      </div>
    </Loaded>

    <KeyDialog v-if="open" title="Make an API key" body="Give it only what it needs. It can never change your account." :admin="admin" start="see" :make="accountApi.createKey" @made="loadKeys" @close="open = false" />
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
