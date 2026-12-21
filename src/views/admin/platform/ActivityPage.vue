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
import Check from '../../../shell/ui/Check.vue'
import { sentence } from '../../../lib/admin/activity'
import { canAdmin } from '../../../lib/api/admin'
import { platformApi } from '../../../lib/api/admin-platform'
import type { AdminActivity } from '../../../lib/api/contract'
import { usePaged } from '../../../lib/api/paged'
import { go } from '../../../lib/app/route'

const kind = ref<'all' | 'signin' | 'account' | 'server'>('all')
const q = ref('')
const failed = ref(false)
const span = ref('0')
const from = computed(() => (span.value === '0' ? undefined : new Date(Date.now() - Number(span.value) * 86_400_000).toISOString()))

const { items, next, loading, loaded, error, more, again } = usePaged<AdminActivity>(
  (cursor) => platformApi.activity({ kind: kind.value === 'all' ? undefined : kind.value, q: q.value.trim() || undefined, failed: failed.value ? '1' : undefined, since: from.value, limit: 50, cursor }),
  () => [kind.value, q.value.trim(), failed.value, span.value],
)
const filtered = computed(() => kind.value !== 'all' || !!q.value.trim() || failed.value || span.value !== '0')

const icons = { signin: 'key', account: 'players', server: 'gamepad' } as const
const clock = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const rows = computed(() => items.value.map((a) => ({ a, ...sentence(a), when: clock.format(new Date(a.at)) })))
</script>

<template>
  <div>
    <PageHead title="Activity" body="Sign-ins, account changes and what people do on their servers. What staff change in Admin is in the audit log.">
      <button class="btn btn-quiet" @click="go('admin/audit')"><Ico name="scroll" class="text-[14px]" />Audit log</button>
    </PageHead>
    <Loaded :until="loaded">
      <template #skeleton><SkelTable :rows="10" :h="54" /></template>
      <Panel flush>
        <template #head>
          <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <label class="field field-wrap w-full sm:w-60"><Ico name="search" class="text-[14px] text-ink-3" /><input v-model="q" placeholder="Person, server or address" /></label>
            <div class="scroll-thin max-w-full overflow-x-auto"><Seg v-model="kind" :options="[{ id: 'all', label: 'All' }, { id: 'signin', label: 'Sign-ins' }, { id: 'account', label: 'Accounts' }, { id: 'server', label: 'Servers' }]" /></div>
            <Select v-model="span" class="w-[150px]" :options="[{ value: '0', label: 'Any time' }, { value: '1', label: 'Last 24 hours' }, { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }]" />
            <Check v-model="failed">Only what failed</Check>
          </div>
        </template>
        <Empty v-if="!rows.length && !error" :title="filtered ? 'Nothing matches' : 'Nothing happened yet'" :body="filtered ? 'Try a longer time or fewer filters.' : 'Sign-ins and changes show up here.'" />
        <div v-for="r in rows" :key="r.a.id" class="flex items-start gap-3 border-b border-line px-4 py-3 text-[13px] last:border-b-0">
          <Ico :name="r.a.failed ? 'warning' : icons[r.a.kind]" class="mt-0.5 shrink-0 text-[14px]" :class="r.a.failed ? 'text-bad' : 'text-ink-3'" />
          <div class="min-w-0 flex-1 leading-[19px]">
            <p class="[overflow-wrap:anywhere]">
              <button v-if="r.a.actor.id && canAdmin('admin.users.read')" class="font-medium hover:text-accent" @click="go(`admin/users/${r.a.actor.id}`)">{{ r.who }}</button>
              <span v-else class="font-medium">{{ r.who }}</span>
              {{ r.text }}
              <button v-if="r.a.server && canAdmin('admin.servers.read')" class="font-medium hover:text-accent" @click="go(`admin/servers/${r.a.server.id}`)">{{ r.a.server.name }}</button>
              <span v-else-if="r.a.server" class="font-medium">{{ r.a.server.name }}</span>
            </p>
            <p class="truncate text-[12.5px] text-ink-2">{{ [r.note, r.a.subject, r.a.ip].filter(Boolean).join(' · ') }}<span class="num sm:hidden">{{ r.note || r.a.subject || r.a.ip ? ' · ' : '' }}{{ r.when }}</span></p>
          </div>
          <time class="num shrink-0 text-[12.5px] text-ink-2 max-sm:hidden" :datetime="r.a.at">{{ r.when }}</time>
        </div>
        <template #foot><More :shown="rows.length" what="entries" :next="next" :loading="loading" :error="error" @more="more" @again="again" /></template>
      </Panel>
    </Loaded>
  </div>
</template>
