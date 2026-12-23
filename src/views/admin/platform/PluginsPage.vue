<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Bone from '../../../components/skel/Bone.vue'
import InstallDialog from '../../../components/plugins/InstallDialog.vue'
import SettingsDialog from '../../../components/plugins/SettingsDialog.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import ConfirmSelf from '../../../shell/admin/ui/ConfirmSelf.vue'
import TypeConfirm from '../../../shell/admin/ui/TypeConfirm.vue'
import { ext, reload } from '../../../lib/plugins/host'
import { absolute } from '../../../lib/plugins/http'
import { act, blockedBy, installed, installedThemes, lastChecked, permissionInfo, pluginActions, verificationText } from '../../../lib/plugins/admin'
import Dialog from '../../../shell/ui/Dialog.vue'
import { ApiError } from '../../../lib/api/client'
import { pluginsApi } from '../../../lib/plugins/http'
import type { AdminPlugin } from '../../../lib/plugins/admin'

type Row = AdminPlugin

const cols = 'minmax(0,1fr) minmax(0,200px) 44px 32px'
const installing = ref<{ update?: string; approve?: Row } | null>(null)
const editing = ref<Row | null>(null)
const trusting = ref<Row | null>(null)
const removing = ref<Row | null>(null)
const busy = ref<string | null>(null)

const rows = computed(() => [...installed.value].sort((a, b) => a.name.localeCompare(b.name)))

const policy = computed(() => ext.data?.policy ?? null)
const policyBusy = ref(false)
const confirmStrict = ref(false)
const checking = ref(false)
const wouldStop = computed(() => [...rows.value, ...installedThemes.value].filter((p) => p.enabled && p.signature !== 'verified'))

async function setPolicy(on: boolean) {
  if (policyBusy.value || !policy.value || policy.value.forced) return
  if (on && wouldStop.value.length && !confirmStrict.value) return void (confirmStrict.value = true)
  confirmStrict.value = false
  policyBusy.value = true
  await act(() => pluginsApi.setPolicy({ verifiedOnly: on }), on ? 'Only verified plugins can run now' : 'Unverified plugins are allowed again', 'Could not change the setting')
  policyBusy.value = false
}

async function checkNow() {
  if (checking.value) return
  checking.value = true
  await act(
    async () => {
      const r = await pluginsApi.checkRevocations()
      if (r.error) throw new ApiError(502, 'revocations_failed', r.error)
      return r
    },
    'Checked the revocation list',
    'Could not check the revocation list',
  )
  checking.value = false
}

const ver = (p: Row) => verificationText(p.verification)
const blocked = (p: Row) => blockedBy(p, !!policy.value?.verifiedOnly)

function status(p: Row): { text: string; icon: 'warning' | 'shield' | 'check' | 'pause'; tone: string } {
  const rt = ext.runtimes[p.id]
  if (p.verification.revoked) return { text: 'Off, revoked', icon: 'warning', tone: 'text-bad' }
  if (p.signature === 'invalid') return { text: 'Off, signature invalid', icon: 'warning', tone: 'text-bad' }
  if (!p.enabled && p.enabledAt && p.requested.some((x) => !p.permissions.includes(x))) return { text: 'Off, wants new permissions', icon: 'warning', tone: 'text-warn' }
  if (!p.enabled && p.disabledReason) return { text: p.disabledReason, icon: 'warning', tone: 'text-warn' }
  if (!p.enabled && !!policy.value?.verifiedOnly && p.signature !== 'verified') return { text: 'Off, not verified', icon: 'pause', tone: 'text-ink-3' }
  if (!p.enabled) return { text: 'Off', icon: 'pause', tone: 'text-ink-3' }
  if (rt?.status === 'failed') return { text: `Failed: ${rt.error ?? 'it stopped'}`, icon: 'warning', tone: 'text-bad' }
  if (p.runtime.state === 'restarting') return { text: 'Its server side crashed and is restarting', icon: 'warning', tone: 'text-bad' }
  if (p.trusted) return { text: 'On, trusted', icon: 'shield', tone: 'text-warn' }
  return { text: 'On', icon: 'check', tone: 'text-good' }
}

const needsReview = (p: Row) => !p.enabledAt || p.requested.some((x) => !p.permissions.includes(x))

async function toggle(p: Row, on: boolean) {
  if (busy.value) return
  if (on && blocked(p)) return
  if (on && needsReview(p)) return void (installing.value = { approve: p })
  busy.value = p.id
  await (on ? pluginActions.enable(p.id, p.name, p.requested) : pluginActions.disable(p.id, p.name))
  busy.value = null
}

async function remove(p: Row) {
  removing.value = null
  await pluginActions.remove(p.id, p.name)
}

const reading = ref('')
const logs = computed(() => rows.value.find((p) => p.id === reading.value))

function menu(p: Row): MenuItem[] {
  return [
    { label: 'Settings', icon: 'sliders', run: () => (editing.value = p) },
    { label: 'Logs', icon: 'scroll', run: () => (reading.value = p.id) },
    { label: 'Update', icon: 'update', run: () => (installing.value = { update: p.id }) },
    p.trusted ? { label: 'Run in sandbox', icon: 'lock', run: () => void pluginActions.sandbox(p.id, p.name) } : { label: 'Trust this plugin', icon: 'shield', run: () => (trusting.value = p) },
    { sep: true, label: '' },
    { label: 'Uninstall', icon: 'trash', danger: true, run: () => (removing.value = p) },
  ]
}

const perms = (p: Row) => p.permissions.map((x) => permissionInfo[x]?.label ?? x).join(', ')
</script>

<template>
  <div>
    <PageHead title="Plugins" body="Add features to the panel. A plugin only gets the permissions you approve, and it always acts as the person using it.">
      <button class="btn btn-primary" @click="installing = {}"><Ico name="plus" class="text-[15px]" />Install plugin</button>
    </PageHead>

    <div v-if="!ext.loaded" class="sheet p-5"><div class="grid gap-4"><Bone v-for="i in 3" :key="i" class="h-10 w-full" /></div></div>
    <Panel v-else flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Installed</h2>
        <span class="num text-[12.5px] text-ink-3">{{ rows.length }}</span>
      </template>
      <p v-if="ext.failedToLoad" class="flex items-start gap-2 border-b border-line px-4 py-2.5 text-[12.5px] leading-[18px] text-ink-2"><Ico name="warning" class="mt-px shrink-0 text-[14px] text-bad" />Could not load plugins from the API. The list may be out of date.</p>
      <Empty v-if="!rows.length" title="No plugins yet" body="Install one from a .imp file or a link. You review what it can do before it is added.">
        <button class="btn btn-quiet" @click="installing = {}"><Ico name="plus" class="text-[14px]" />Install plugin</button>
      </Empty>
      <template v-else>
        <div class="hidden items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-3 md:grid" :style="{ gridTemplateColumns: cols }">
          <span>Plugin</span><span>Status</span><span>On</span><span />
        </div>
        <div v-for="p in rows" :key="p.id" class="prow grid items-center gap-x-5 gap-y-2 border-b border-line px-4 py-3.5 last:border-b-0" :style="{ '--cols': cols }">
          <div class="flex min-w-0 items-start gap-3">
            <img v-if="p.icon" :src="absolute(p.icon.url)" alt="" class="mt-px size-7 shrink-0 object-contain" />
            <Ico v-else name="plugins" class="mt-[3px] shrink-0 text-[18px] text-ink-3" />
            <div class="min-w-0">
              <div class="flex min-w-0 items-baseline gap-2">
                <span class="truncate text-[13.5px] font-medium">{{ p.name }}</span>
                <span class="num shrink-0 font-mono text-[11.5px] text-ink-2">{{ p.version }}</span>
              </div>
              <p class="mt-0.5 line-clamp-2 text-[12.5px] leading-[18px] text-ink-2">{{ p.description || 'No description.' }}</p>
              <p class="mt-1 truncate text-[12px] text-ink-2" :title="perms(p)">
                {{ p.author?.name ?? 'Unknown author' }}
              </p>
              <p class="mt-0.5 flex min-w-0 items-start gap-1.5 text-[12px] leading-[17px] text-ink-2">
                <Ico :name="ver(p).icon" class="mt-[2px] shrink-0 text-[12px]" :class="ver(p).tone" />
                <span class="min-w-0">{{ ver(p).text }}<template v-if="ver(p).detail">. {{ ver(p).detail }}</template></span>
              </p>
              <p v-if="ver(p).revoked" class="mt-0.5 flex min-w-0 items-start gap-1.5 text-[12px] leading-[17px] text-ink-2">
                <Ico name="ban" class="mt-[2px] shrink-0 text-[12px] text-bad" />
                <span class="min-w-0">Revoked by Imperium. {{ ver(p).revoked }}</span>
              </p>
            </div>
          </div>
          <div class="flex min-w-0 items-start gap-1.5 text-[12.5px] max-md:col-start-1 max-md:pl-10">
            <Ico :name="status(p).icon" class="mt-[2px] shrink-0 text-[13px]" :class="status(p).tone" />
            <span class="line-clamp-2 text-ink-2" :title="status(p).text">{{ status(p).text }}</span>
          </div>
          <div class="max-md:col-start-2 max-md:row-start-1 max-md:self-start"><Toggle :model-value="p.enabled" :disabled="busy === p.id || (!p.enabled && blocked(p))" :aria-label="`Turn ${p.name} ${p.enabled ? 'off' : 'on'}`" @update:model-value="toggle(p, $event)" /></div>
          <div class="flex justify-end max-md:col-start-3 max-md:row-start-1 max-md:self-start"><Menu :items="menu(p)" /></div>
        </div>
      </template>
    </Panel>

    <Panel v-if="policy" flush class="mt-4">
      <div class="divide-y divide-line">
        <div class="flex items-start gap-4 px-4 py-3.5">
          <div class="min-w-0 flex-1">
            <div class="text-[13.5px] font-medium">Only allow verified plugins</div>
            <p class="mt-0.5 text-[12.5px] leading-[18px] text-ink-2">Imperium reviews the source of verified plugins and signs the exact package. With this on, unverified plugins cannot be installed or turned on.</p>
            <p v-if="policy.forced" class="mt-1 flex items-center gap-1.5 text-[12.5px] text-ink-2"><Ico name="lock" class="shrink-0 text-[13px] text-ink-3" />Set by the server</p>
          </div>
          <Toggle :model-value="policy.verifiedOnly" :disabled="policyBusy || policy.forced" aria-label="Only allow verified plugins" @update:model-value="setPolicy" />
        </div>
        <div v-if="policy.revocations.enabled" class="flex flex-wrap items-baseline gap-x-2 gap-y-1 px-4 py-3 text-[12.5px] leading-[18px] text-ink-2">
          <span v-if="policy.revocations.checkedAt">Revocation list checked {{ lastChecked(policy.revocations.checkedAt) }}<template v-if="policy.revocations.entries">, {{ policy.revocations.entries }} {{ policy.revocations.entries === 1 ? 'entry' : 'entries' }}</template>.</span>
          <span v-else>The revocation list has not been checked yet.</span>
          <button class="font-medium text-accent hover:underline disabled:opacity-60" :disabled="checking" @click="checkNow">{{ checking ? 'Checking' : 'Check now' }}</button>
          <span v-if="policy.revocations.error" class="flex basis-full items-start gap-1.5"><Ico name="warning" class="mt-[2px] shrink-0 text-[13px] text-warn" />{{ policy.revocations.error }}</span>
        </div>
      </div>
    </Panel>

    <Dialog v-if="confirmStrict" title="Only allow verified plugins?" :body="`This turns off ${wouldStop.length === 1 ? 'the one below, because it is' : `the ${wouldStop.length} below, because they are`} not verified. You can turn them back on if you change this again.`" @close="confirmStrict = false">
      <ul class="grid gap-1.5 text-[13px]">
        <li v-for="p in wouldStop" :key="p.id" class="flex items-center gap-2"><Ico :name="p.kind === 'theme' ? 'palette' : 'pause'" class="shrink-0 text-[13px] text-ink-3" />{{ p.name }}<span v-if="p.kind === 'theme'" class="text-ink-3">theme</span></li>
      </ul>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="confirmStrict = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" :disabled="policyBusy" @click="setPolicy(true)">Turn off and allow verified only</button>
      </template>
    </Dialog>

    <InstallDialog v-if="installing" :update="installing.update" :approve="installing.approve" @close="installing = null" />
    <SettingsDialog v-if="editing" :plugin="editing" @close="editing = null" />
    <ConfirmSelf
      v-if="trusting"
      :title="`Trust ${trusting.name}?`"
      body="Confirm that it is you before this plugin gets more access."
      action="Trust plugin"
      at="/admin/plugins/confirm"
      :run="(proof) => pluginActions.trust(trusting!.id, trusting!.name, proof)"
      @close="trusting = null"
    >
      <ul class="grid gap-2 text-[13px] leading-[19px] text-ink-2">
        <li class="flex gap-2"><Ico name="warning" class="mt-[2px] shrink-0 text-[14px] text-warn" />It leaves its sandbox and runs inside the panel, with the same access as the page itself.</li>
        <li class="flex gap-2"><Ico name="warning" class="mt-[2px] shrink-0 text-[14px] text-warn" />It can read everything on screen and act as whoever is signed in, admins included.</li>
        <li class="flex gap-2"><Ico name="info" class="mt-[2px] shrink-0 text-[14px] text-ink-3" />Its API calls still need the permissions you approved. Only trust code you have read or a publisher you know.</li>
      </ul>
    </ConfirmSelf>
    <TypeConfirm v-if="removing" :title="`Uninstall ${removing.name}?`" body="Its pages go away for everyone, and its settings and stored data are deleted." :word="removing.id" action="Uninstall" @close="removing = null" @confirm="remove(removing!)" />
    <Dialog v-if="logs" :title="`Logs of ${logs.name}`" body="The last lines its server side wrote." :width="680" @close="reading = ''">
      <pre v-if="logs.runtime.logs.length" class="inset scroll-thin max-h-[52vh] overflow-auto px-3.5 py-3 font-mono text-[12px] leading-[18px]">{{ logs.runtime.logs.join('\n') }}</pre>
      <p v-else class="text-[13px] text-ink-2">It has not written anything since it started.</p>
      <template #foot><button class="btn btn-quiet h-8" @click="reload()"><Ico name="restart" class="text-[13px]" />Refresh</button><button class="btn btn-primary ml-auto h-8" @click="reading = ''">Done</button></template>
    </Dialog>
  </div>
</template>

<style scoped>
.prow {
  grid-template-columns: minmax(0, 1fr) auto auto;
}
@media (min-width: 768px) {
  .prow {
    grid-template-columns: var(--cols);
  }
}
</style>
