<script setup lang="ts">
import { onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Panel from '../../../components/ui/Panel.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import WebhookDialog from './WebhookDialog.vue'
import { eventsText } from '../../../lib/admin/webhooks'
import { since } from '../../../lib/api/admin-people'
import { platformApi } from '../../../lib/api/admin-platform'
import { message } from '../../../lib/api/client'
import type { Webhook } from '../../../lib/api/contract'
import { demo } from '../../../lib/api/demo'
import { go } from '../../../lib/app/route'

const list = ref<Webhook[]>([])
const loaded = ref(false)
const problem = ref('')
const adding = ref(false)
async function load() {
  problem.value = ''
  try {
    list.value = await platformApi.webhooks()
  } catch (e) {
    problem.value = message(e)
  }
  loaded.value = true
}
onMounted(load)

const look = (w: Webhook) => (!w.enabled ? (['stop', 'text-ink-3', 'Off'] as const) : w.failingSince ? (['warning', 'text-bad', w.lastError ?? 'Failing'] as const) : w.lastOkAt ? (['check', 'text-good', `Last answer ${since(w.lastOkAt).toLowerCase()}`] as const) : (['clock', 'text-ink-3', 'Nothing sent yet'] as const))
</script>

<template>
  <div>
    <PageHead title="Webhooks" body="Tell your own systems when something happens. Every message is signed, and tried again if it does not arrive.">
      <button v-if="!demo.on" class="btn btn-primary" @click="adding = true"><Ico name="plus" class="text-[15px]" />New webhook</button>
    </PageHead>
    <Loaded :until="loaded">
      <template #skeleton><SkelTable :rows="3" :h="62" :toolbar="false" :lead="false" /></template>
      <Panel flush>
        <Empty v-if="problem" title="Could not load the webhooks" :body="problem"><button class="btn btn-quiet" @click="load">Try again</button></Empty>
        <Empty v-else-if="!list.length" title="No webhooks yet" body="Add one to keep a billing system, a status page or a script up to date." />
        <button v-for="w in list" v-else :key="w.id" class="flex w-full items-center gap-4 border-b border-line px-4 py-3 text-left text-[12.5px] last:border-b-0 hov" @click="go(`admin/webhooks/${w.id}`)">
          <span class="min-w-0 flex-1"><span class="block truncate text-[13px] font-medium">{{ w.name }}</span><span class="block truncate text-ink-2">{{ w.host }} · {{ eventsText(w.events) }}</span></span>
          <span class="flex min-w-0 max-w-[50%] items-center gap-1.5 text-ink-2"><Ico :name="look(w)[0]" class="shrink-0 text-[13px]" :class="look(w)[1]" /><span class="truncate">{{ look(w)[2] }}</span></span>
          <Ico name="right" class="shrink-0 text-[13px] text-ink-3" />
        </button>
      </Panel>
    </Loaded>
    <WebhookDialog v-if="adding" :edit="null" @saved="load" @close="adding = false" />
  </div>
</template>
