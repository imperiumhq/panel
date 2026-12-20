<script setup lang="ts">
import Ico from '../../components/Ico.vue'
import Panel from '../../components/ui/Panel.vue'
import Bone from '../../components/skel/Bone.vue'
import Loaded from '../../components/skel/Loaded.vue'
import { onMounted, reactive, ref } from 'vue'
import { copy, sftp as mock } from '../../lib/server'
import { current } from '../../lib/app/data'
import { ApiError } from '../../lib/api/client'
import { user } from '../../lib/api/session'
import { can, errorText, live, settingsApi } from '../../lib/api/settings'

const sftp = reactive({ ...mock })
const ready = ref(!live)
const guess = ref(false)
const err = ref('')

onMounted(async () => {
  if (!live) return
  if (!can('files.sftp')) {
    err.value = 'You need the SFTP permission on this server to connect.'
    ready.value = true
    return
  }
  try {
    const r = await settingsApi.sftp()
    Object.assign(sftp, { host: r.host, port: r.port, user: r.username })
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      const addr = current().address
      Object.assign(sftp, { host: addr.replace(/:\d+$/, '') || current().node, port: 2022, user: `${user.value?.username ?? 'you'}.${current().id}` })
      guess.value = true
    } else err.value = errorText(e)
  } finally {
    ready.value = true
  }
})
</script>

<template>
    <Panel flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">SFTP</h2>
        <span class="text-[12.5px] text-ink-3">For big uploads and editing with your own tools</span>
      </template>
      <template #actions>
        <a class="btn btn-quiet" :href="`sftp://${sftp.user}@${sftp.host}:${sftp.port}`"><Ico name="popout" class="text-[14px]" />Open in FileZilla</a>
      </template>
      <Loaded id="set-sftp" :until="ready">
        <template #skeleton>
          <div class="divide-y divide-line text-[13px]">
            <div v-for="k in ['Host', 'Port', 'Username']" :key="k" class="flex h-12 items-center gap-4 px-4">
              <span class="w-24 text-ink-2">{{ k }}</span>
              <span class="min-w-0 flex-1"><Bone class="h-2.5" :class="k === 'Port' ? 'w-10' : 'w-40'" /></span>
              <Bone class="mr-1.5 size-4" />
            </div>
            <div class="flex h-12 items-center gap-4 px-4">
              <span class="w-24 text-ink-2">Password</span>
              <span class="flex-1 text-ink-2">The one you use to sign in here</span>
            </div>
            <div class="flex items-start gap-2.5 px-4 py-3 text-[12.5px] leading-[18px] text-ink-2">
              <Ico name="info" class="mt-px text-[15px] text-ink-3" />
              <span>In FileZilla, open <span class="font-medium text-ink">File, Site Manager</span>, add a new site, pick <span class="font-medium text-ink">SFTP</span> and paste these in. Or use the button above and it fills them for you.</span>
            </div>
          </div>
        </template>
      <div v-if="err" class="flex items-start gap-2.5 px-4 py-3.5 text-[12.5px] leading-[18px] text-ink-2"><Ico name="warning" class="mt-px text-[15px] text-bad" />{{ err }}</div>
      <div v-else class="divide-y divide-line text-[13px]">
        <div v-for="r in [
          { k: 'Host', v: sftp.host },
          { k: 'Port', v: String(sftp.port) },
          { k: 'Username', v: sftp.user },
        ]" :key="r.k" class="group flex h-12 items-center gap-4 px-4">
          <span class="w-24 text-ink-2">{{ r.k }}</span>
          <span class="min-w-0 flex-1">
            <button class="copyable num max-w-full truncate rounded-[6px] font-mono text-[12.5px]" :title="`Click to copy the ${r.k.toLowerCase()}`" @click="copy(r.v, `${r.k} copied`)">{{ r.v }}</button>
          </span>
          <button class="icon-btn size-7" :title="`Copy ${r.k.toLowerCase()}`" @click="copy(r.v, `${r.k} copied`)"><Ico name="copy" class="text-[14px]" /></button>
        </div>
        <div class="flex h-12 items-center gap-4 px-4">
          <span class="w-24 text-ink-2">Password</span>
          <span class="flex-1 text-ink-2">The one you use to sign in here</span>
        </div>
        <div class="flex items-start gap-2.5 px-4 py-3 text-[12.5px] leading-[18px] text-ink-2">
          <Ico name="info" class="mt-px text-[15px] text-ink-3" />
          <span>In FileZilla, open <span class="font-medium text-ink">File, Site Manager</span>, add a new site, pick <span class="font-medium text-ink">SFTP</span> and paste these in. Or use the button above and it fills them for you.</span>
        </div>
        <div v-if="guess" class="flex items-start gap-2.5 px-4 py-3 text-[12.5px] leading-[18px] text-ink-2">
          <Ico name="warning" class="mt-px text-[15px] text-warn" />
          <span>The panel did not send this node's SFTP details, so the host and port are our best guess. The username is right.</span>
        </div>
      </div>
      </Loaded>
    </Panel>

</template>
