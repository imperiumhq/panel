<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Copy from '../../components/cross/Copy.vue'
import Loaded from '../../components/skel/Loaded.vue'
import Rows from '../../components/skel/Rows.vue'
import Empty from '../../components/ui/Empty.vue'
import Panel from '../../components/ui/Panel.vue'
import type { SftpDetails } from '../../lib/api/contract'
import { onBack } from '../../lib/api/health'
import { errorText, settingsFor } from '../../lib/api/settings'
import { currentId } from '../../lib/app/data'
import { go } from '../../lib/app/route'

const settingsApi = settingsFor(currentId.value)

const sftp = ref<SftpDetails | null>(null)
const error = ref('')

async function load() {
  error.value = ''
  try {
    sftp.value = await settingsApi.sftp()
  } catch (e) {
    error.value = errorText(e)
  }
}
onMounted(load)
onBack(() => !sftp.value && load())

const ready = computed(() => sftp.value?.ready !== false)
const keysOnly = computed(() => sftp.value?.passwords === false)
const rows = computed(() =>
  sftp.value
    ? [
        { k: 'Host', v: sftp.value.host },
        { k: 'Port', v: String(sftp.value.port) },
        { k: 'Username', v: sftp.value.username },
        ...(sftp.value.fingerprint ? [{ k: 'Fingerprint', v: sftp.value.fingerprint }] : []),
      ]
    : [],
)
</script>

<template>
  <Panel flush>
    <template #head>
      <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">SFTP</h2>
      <span class="text-[12.5px] text-ink-2">For big uploads and editing with your own tools</span>
    </template>
    <template v-if="sftp && ready" #actions>
      <a class="btn btn-quiet" :href="`sftp://${encodeURIComponent(sftp.username)}@${sftp.host}:${sftp.port}`"><Ico name="popout" class="text-[14px]" />Open in your SFTP app</a>
    </template>
    <Loaded :until="!!sftp || !!error">
      <template #skeleton><Rows :n="4" /></template>
      <Empty v-if="!sftp" title="Can't load the SFTP details" :body="error"><button class="btn btn-quiet" @click="load"><Ico name="restart" class="text-[15px]" />Try again</button></Empty>
      <div v-else class="divide-y divide-line text-[13px]">
        <p v-if="!ready" class="flex items-start gap-2.5 px-4 py-3.5 leading-[19px]" role="alert"><Ico name="warning" class="mt-[3px] text-[14px] text-warn" /><span class="min-w-0">SFTP does not work on this node yet. {{ sftp.message }}</span></p>
        <div v-for="r in rows" :key="r.k" class="flex min-h-12 items-center gap-4 px-4 py-2" :class="!ready && 'opacity-50'">
          <span class="w-20 shrink-0 text-ink-2 sm:w-24">{{ r.k }}</span>
          <span class="num min-w-0 flex-1 break-all font-mono text-[12.5px]">{{ r.v }}</span>
          <Copy :text="r.v" :title="`Copy the ${r.k.toLowerCase()}`" />
        </div>
        <div class="flex min-h-12 items-center gap-4 px-4 py-2">
          <span class="w-20 shrink-0 text-ink-2 sm:w-24">{{ keysOnly ? 'Sign in' : 'Password' }}</span>
          <span v-if="keysOnly" class="min-w-0 flex-1 leading-[19px]">With an <button class="font-medium underline decoration-edge underline-offset-2 hover:text-accent" @click="go('account/ssh')">SSH key</button> from your account. This node takes no passwords, because they would not travel safely.</span>
          <span v-else class="min-w-0 flex-1 leading-[19px]">The one you sign in here with, or an <button class="font-medium underline decoration-edge underline-offset-2 hover:text-accent" @click="go('account/ssh')">SSH key</button> from your account. SFTP can not ask for a two-step code, so a key is safer.</span>
        </div>
        <p class="px-4 py-3 text-[12.5px] leading-[19px] text-ink-2">In FileZilla, open File, Site Manager, add a new site, pick SFTP and paste these in.{{ keysOnly ? ' Set Logon Type to Key file and pick your private key.' : '' }}</p>
      </div>
    </Loaded>
  </Panel>
</template>
