<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import Select from '../../../components/ui/Select.vue'
import More from '../../../shell/admin/ui/More.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { saveSetting } from '../../../lib/api/admin'
import { since } from '../../../lib/api/admin-people'
import { platformApi } from '../../../lib/api/admin-platform'
import { attempt } from '../../../lib/api/attempt'
import type { MailLogEntry } from '../../../lib/api/contract'
import { demo } from '../../../lib/api/demo'
import { usePaged } from '../../../lib/api/paged'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'

const q = ref('')
const state = ref<'all' | 'sent' | 'failed' | 'skipped'>('all')
const { items, extra, next, loading, loaded, error, more, again } = usePaged<MailLogEntry, { keptDays?: number }>(
  (cursor) => platformApi.mails({ q: q.value.trim() || undefined, state: state.value === 'all' ? undefined : state.value, cursor }),
  () => [q.value.trim(), state.value],
)
const filtered = computed(() => !!q.value.trim() || state.value !== 'all')

const kept = computed(() => extra.value?.keptDays ?? 30)
const spans = computed(() => {
  const days = [7, 14, 30, 90, 180, 365]
  if (kept.value && !days.includes(kept.value)) days.push(kept.value)
  return [...days.sort((a, b) => a - b).map((n) => ({ value: String(n), label: `Kept ${n} days` })), { value: '0', label: 'Keep nothing', hint: 'Nothing new is written down, and the list is emptied' }]
})
const keeping = ref(false)
async function keep(days: string) {
  if (keeping.value || Number(days) === kept.value) return
  keeping.value = true
  if (await saveSetting({ mail: { logDays: Number(days) } })) {
    toast(days === '0' ? { title: 'The mail log is off', body: 'What is in it is deleted within a few minutes.' } : { title: `Emails stay in the log for ${days} days` })
    again()
  }
  keeping.value = false
}

const sending = ref('')
async function resend(m: MailLogEntry) {
  if (sending.value) return
  sending.value = m.id
  const r = await attempt('Could not send it again', () => platformApi.resendMail(m.id))
  sending.value = ''
  if (!r) return
  if (r.sent) toast({ title: 'Sent again', body: `${m.to} gets a new link. The old one stopped working.` })
  else toast({ title: 'It did not go out', body: r.reason, tone: 'bad' }, 6000)
  again()
}

const via = (m: MailLogEntry) => (m.provider === 'smtp' ? 'your mail server' : m.provider === 'resend' ? 'Resend' : 'the provider')
const said = (m: MailLogEntry) => (m.state === 'sent' ? `Taken by ${via(m)}` : m.state === 'failed' ? 'Refused' : 'Not sent')
const time = (t: string) => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
</script>

<template>
  <div>
    <PageHead title="Mail log" body="Every email the panel tried to send, and what the provider said. The text and the links in them are never kept.">
      <button class="btn btn-quiet" @click="go('admin/settings/email')"><Ico name="settings" class="text-[14px]" />Email settings</button>
    </PageHead>

    <Loaded :until="loaded">
      <template #skeleton><SkelTable :rows="8" :h="58" /></template>
      <Panel flush>
        <template #head>
          <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <label class="field field-wrap w-full sm:w-60"><Ico name="search" class="text-[14px] text-ink-3" /><input v-model="q" placeholder="Address, person or subject" /></label>
            <div class="scroll-thin max-w-full overflow-x-auto"><Seg v-model="state" :options="[{ id: 'all', label: 'All' }, { id: 'sent', label: 'Sent' }, { id: 'failed', label: 'Refused' }, { id: 'skipped', label: 'Not sent' }]" /></div>
            <Select v-if="!demo.on" :model-value="String(kept)" class="w-[160px] sm:ml-auto" align="right" :menu-width="240" :options="spans" @update:model-value="(v) => keep(String(v))" />
          </div>
        </template>
        <Empty v-if="!items.length && !error" :title="filtered ? 'No email matches' : kept ? 'No emails yet' : 'The mail log is off'" :body="filtered ? 'Try a shorter search or another filter.' : kept ? 'Invites, password resets and notifications show up here.' : 'Pick how long to keep emails to turn it on.'" />
        <div v-for="m in items" :key="m.id" class="flex items-start gap-3 border-b border-line px-4 py-3 text-[13px] last:border-b-0">
          <Ico :name="m.state === 'sent' ? 'check' : 'warning'" class="mt-0.5 shrink-0 text-[14px]" :class="m.state === 'sent' ? 'text-good' : m.state === 'failed' ? 'text-bad' : 'text-warn'" />
          <div class="min-w-0 flex-1 leading-[19px]">
            <p class="font-medium [overflow-wrap:anywhere]">{{ m.subject }}</p>
            <p class="text-ink-2 [overflow-wrap:anywhere]">To {{ m.to }}<template v-if="m.user">, <button class="font-medium text-ink hover:text-accent" @click="go(`admin/users/${m.user.id}`)">{{ m.user.username }}</button></template></p>
            <p class="text-[12.5px] text-ink-2 [overflow-wrap:anywhere]">{{ said(m) }}<template v-if="m.error">. {{ m.error }}</template><template v-if="m.resentBy">{{ m.error ? ' ' : '. ' }}{{ m.resentBy }} sent it again.</template></p>
            <time class="num text-[12.5px] text-ink-2 sm:hidden" :datetime="m.at" :title="time(m.at)">{{ since(m.at) === 'Active now' ? 'Just now' : since(m.at) }}</time>
          </div>
          <button v-if="m.canResend && !demo.on" class="btn h-7 shrink-0 px-2 text-[12.5px] text-ink-2 hover:text-ink" :disabled="!!sending" @click="resend(m)"><Spin v-if="sending === m.id" />Send again</button>
          <time class="num w-24 shrink-0 text-right text-[12.5px] text-ink-2 max-sm:hidden" :datetime="m.at" :title="time(m.at)">{{ since(m.at) === 'Active now' ? 'Just now' : since(m.at) }}</time>
        </div>
        <template #foot><More :shown="items.length" what="emails" :next="next" :loading="loading" :error="error" @more="more" @again="again" /></template>
      </Panel>
    </Loaded>
  </div>
</template>
