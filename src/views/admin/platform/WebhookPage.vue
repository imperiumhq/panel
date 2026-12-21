<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import More from '../../../shell/admin/ui/More.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import Cmd from '../../../shell/ui/Cmd.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Note from '../../../shell/ui/Note.vue'
import Spin from '../../../shell/ui/Spin.vue'
import WebhookDialog from './WebhookDialog.vue'
import { sub } from '../../../lib/admin/nav'
import { eventName } from '../../../lib/admin/webhooks'
import { since } from '../../../lib/api/admin-people'
import { platformApi } from '../../../lib/api/admin-platform'
import { attempt } from '../../../lib/api/attempt'
import { message } from '../../../lib/api/client'
import type { Webhook, WebhookDelivery } from '../../../lib/api/contract'
import { demo } from '../../../lib/api/demo'
import { usePaged } from '../../../lib/api/paged'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'

const id = sub.value
const hook = ref<Webhook | null>(null)
const problem = ref('')
async function load() {
  try {
    hook.value = (await platformApi.webhooks()).find((w) => w.id === id) ?? null
    problem.value = hook.value ? '' : 'It may have been deleted.'
  } catch (e) {
    problem.value = message(e)
  }
}
onMounted(load)

const state = ref<'all' | 'failed' | 'waiting'>('all')
const { items, next, loading, loaded, error, more, again } = usePaged<WebhookDelivery>((cursor) => platformApi.deliveries(id, { state: state.value === 'all' ? undefined : state.value, cursor }), () => state.value)
const refresh = () => (load(), again())

const busy = ref('')
async function test() {
  busy.value = 'test'
  const r = await attempt('Could not send a test', () => platformApi.testWebhook(id))
  busy.value = ''
  if (r) toast(r.state === 'sent' ? { title: 'It arrived', body: `${hook.value?.host} answered ${r.status} in ${r.tookMs} ms.` } : { title: 'It did not arrive', body: r.error ?? undefined, tone: 'bad' }, 6000)
  refresh()
}
async function turn(on: boolean) {
  busy.value = 'turn'
  const r = await attempt('Could not change the webhook', () => platformApi.editWebhook(id, { enabled: on }))
  busy.value = ''
  if (r) hook.value = r
  again()
}
async function retry(d: WebhookDelivery) {
  if (await attempt('Could not send it again', () => platformApi.retryDelivery(id, d.id))) setTimeout(refresh, 1200)
}

const editing = ref(false)
const asking = ref<'secret' | 'delete' | null>(null)
const secret = ref('')
async function confirm() {
  const what = asking.value
  busy.value = 'ask'
  if (what === 'secret') {
    const r = await attempt('Could not make a new secret', () => platformApi.newSecret(id))
    if (r) secret.value = r.secret
    asking.value = null
  } else if (await attempt('Could not delete the webhook', () => platformApi.dropWebhook(id).then(() => true))) {
    toast({ title: `Deleted ${hook.value?.name}` })
    go('admin/webhooks')
  }
  busy.value = ''
}
const menu = computed<MenuItem[]>(() => [{ label: 'Edit', icon: 'edit', run: () => (editing.value = true) }, { label: 'New secret', icon: 'key', run: () => (asking.value = 'secret') }, { sep: true, label: '' }, { label: 'Delete', icon: 'trash', danger: true, run: () => (asking.value = 'delete') }])

const open = ref('')
const text = (d: WebhookDelivery) => (d.state === 'sent' ? `Answered ${d.status} in ${d.tookMs} ms` : d.state === 'waiting' ? (d.tries ? `${d.error} Tried ${d.tries} ${d.tries === 1 ? 'time' : 'times'}, again ${soon(d.nextAt)}.` : 'On its way') : `${d.error} Gave up after ${d.tries} ${d.tries === 1 ? 'try' : 'tries'}.`)
function soon(t: string | null) {
  const mins = t ? Math.round((new Date(t).getTime() - Date.now()) / 60_000) : 0
  return mins < 2 ? 'in a minute' : mins < 90 ? `in ${mins} minutes` : `in ${Math.round(mins / 60)} hours`
}
</script>

<template>
  <div>
    <div v-if="problem" class="sheet mt-9"><Empty title="This webhook is not here" :body="problem"><button class="btn btn-quiet" @click="go('admin/webhooks')">Back to webhooks</button></Empty></div>
    <template v-else>
      <PageHead :title="hook?.name ?? 'Webhook'" :body="hook ? `Goes to ${hook.host}` : undefined" :back="{ n: 'Webhooks', to: 'admin/webhooks' }">
        <template v-if="hook && !demo.on">
          <label class="flex cursor-pointer items-center gap-2.5 pr-2 text-[13px]">{{ hook.enabled ? 'On' : 'Off' }}<Toggle :model-value="hook.enabled" :disabled="!!busy" @update:model-value="turn" /></label>
          <button class="btn btn-quiet" :disabled="!hook.enabled || !!busy" @click="test"><Spin v-if="busy === 'test'" /><Ico v-else name="send" class="text-[14px]" />Send a test</button>
          <Menu :items="menu" />
        </template>
      </PageHead>
      <Note v-if="hook?.failingSince" class="mb-4" tone="bad" :title="`Nothing gets through since ${since(hook.failingSince).toLowerCase()}`" :body="`${hook.lastError ?? ''} It is turned off after 7 days without an answer.`" />
      <Loaded :until="loaded">
        <template #skeleton><SkelTable :rows="6" :h="54" :lead="false" /></template>
        <Panel flush>
          <template #head><h2 class="h2">Deliveries</h2></template>
          <template #actions><Seg v-model="state" :options="[{ id: 'all', label: 'All' }, { id: 'failed', label: 'Failed' }, { id: 'waiting', label: 'Waiting' }]" /><button class="icon-btn size-8" title="Refresh" @click="refresh"><Ico name="restart" class="text-[14px]" /></button></template>
          <Empty v-if="!items.length && !error" title="Nothing sent yet" :body="state === 'all' ? 'Every event you picked shows up here. They are kept for 30 days.' : 'Nothing matches this filter.'" />
          <div v-for="d in items" :key="d.id" class="border-b border-line last:border-b-0">
            <button class="flex w-full items-start gap-3 px-4 py-3 text-left text-[12.5px] hov" :aria-expanded="open === d.id" @click="open = open === d.id ? '' : d.id">
              <Ico :name="d.state === 'sent' ? 'check' : d.state === 'failed' ? 'warning' : 'clock'" class="mt-0.5 shrink-0 text-[14px]" :class="d.state === 'sent' ? 'text-good' : d.state === 'failed' ? 'text-bad' : 'text-warn'" />
              <span class="min-w-0 flex-1 leading-[18px]"><span class="block truncate font-mono text-[12.5px]">{{ eventName(d.event) }}</span><span class="block text-ink-2">{{ text(d) }}</span></span>
              <span class="shrink-0 text-ink-2">{{ since(d.at) }}</span>
              <Ico name="down" class="mt-0.5 shrink-0 text-[13px] text-ink-3 transition-transform" :class="open === d.id && 'rotate-180'" />
            </button>
            <div v-if="open === d.id" class="px-4 pb-4 sm:pl-[42px]">
              <pre class="inset scroll-thin max-h-[260px] overflow-auto px-3.5 py-3 font-mono text-[12px] leading-[18px]">{{ JSON.stringify({ id: d.eventId, event: d.event, at: d.at, data: d.payload }, null, 2) }}</pre>
              <button v-if="d.state !== 'waiting' && d.event !== 'ping' && hook?.enabled && !demo.on" class="btn btn-quiet mt-3 h-8" @click="retry(d)"><Ico name="restart" class="text-[13px]" />Send again</button>
            </div>
          </div>
          <template #foot><More :shown="items.length" what="deliveries" :next="next" :loading="loading" :error="error" @more="more" @again="again" /></template>
        </Panel>
      </Loaded>
    </template>

    <WebhookDialog v-if="editing && hook" :edit="hook" @saved="load" @close="editing = false" />
    <Dialog v-if="asking" :title="asking === 'secret' ? 'Make a new secret?' : `Delete ${hook?.name}?`" :body="asking === 'secret' ? 'The old one stops working right away, so your side has to change with it.' : 'Nothing is sent any more, and its deliveries are gone.'" @close="asking = null">
      <template #foot><button class="btn btn-quiet h-8" @click="asking = null">Cancel</button><button class="btn btn-primary ml-auto h-8" :disabled="!!busy" @click="confirm"><Spin v-if="busy === 'ask'" />{{ asking === 'secret' ? 'Make a new secret' : 'Delete webhook' }}</button></template>
    </Dialog>
    <Dialog v-if="secret" title="Copy the new secret" body="You can not see it again." :width="520" @close="secret = ''"><Cmd :text="secret" prompt="" /><template #foot><button class="btn btn-primary ml-auto h-8" @click="secret = ''">Done</button></template></Dialog>
  </div>
</template>
