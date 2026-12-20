<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import CodeEditor from '../../../components/code/CodeEditor.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import { toast } from '../../../lib/toast'
import { locations, settings, storages, type AdminNode } from '../../../lib/admin/data'
import { download } from '../../../lib/admin/ui'
import { live } from '../../../lib/api/client'
import { errorFor, locationIdOf, updateNode } from '../../../lib/api/admin'
import Spin from '../../../shell/ui/Spin.vue'

const props = defineProps<{ node: AdminNode }>()
const keys = ['name', 'location', 'fqdn', 'public', 'proxied', 'daemonPort', 'sftpPort', 'overMem', 'overDisk', 'upload', 'storage'] as const
type Draft = Pick<AdminNode, (typeof keys)[number]>
const pick = (): Draft => Object.fromEntries(keys.map((k) => [k, props.node[k]])) as Draft
const d = reactive<Draft>(pick())
const cap = reactive({ memory: props.node.memory, disk: props.node.disk, apiUrl: props.node.apiUrl ?? '' })
const capDirty = computed(() => (live ? Number(cap.memory !== props.node.memory) + Number(cap.disk !== props.node.disk) + Number(cap.apiUrl !== (props.node.apiUrl ?? '')) : 0))
const dirty = computed(() => keys.filter((k) => d[k] !== props.node[k]).length + capDirty.value)
const saving = ref(false)

function discard() {
  Object.assign(d, pick())
  Object.assign(cap, { memory: props.node.memory, disk: props.node.disk, apiUrl: props.node.apiUrl ?? '' })
}

async function save() {
  if (live) {
    saving.value = true
    const ok = await updateNode(props.node, {
      name: d.name.trim(),
      fqdn: d.fqdn.trim(),
      locationId: locationIdOf(d.location),
      public: d.public,
      memoryOver: d.overMem,
      diskOver: d.overDisk,
      memoryMiB: Math.round(cap.memory * 1024),
      diskMiB: Math.round(cap.disk * 1024),
      apiUrl: cap.apiUrl.trim() || null,
    })
    saving.value = false
    if (ok) {
      discard()
      toast({ title: 'Saved', body: 'The panel uses the new values straight away.' })
    }
    return
  }
  const before = pick()
  Object.assign(props.node, d)
  toast({ title: 'Saved', body: 'The daemon picks up the new config in a few seconds.', action: { label: 'Undo', run: () => (Object.assign(props.node, before), Object.assign(d, before)) } })
}

const yaml = computed(
  () => `debug: false
uuid: 8f3a21c4-${props.node.id}-4e7b-9a52-1f0c6d2e7b31
token_id: ${props.node.id}_Kq7xR2
token: ••••••••••••••••
api:
  host: 0.0.0.0
  port: ${d.daemonPort}
  ssl:
    enabled: ${!d.proxied}
    cert: /etc/letsencrypt/live/${d.fqdn}/fullchain.pem
    key: /etc/letsencrypt/live/${d.fqdn}/privkey.pem
  upload_limit: ${d.upload}
system:
  data: /var/lib/imperium/volumes
  sftp:
    bind_port: ${d.sftpPort}
  backups:
    driver: ${storages.find((s) => s.id === d.storage)?.kind ?? 'local'}
allowed_mounts: []
remote: ${settings.url}
`,
)
const preview = computed({ get: () => yaml.value, set: () => {} })
</script>

<template>
  <div class="grid gap-4" :class="!live && 'xl:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]'">
    <Panel flush class="h-max">
      <template #head><h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Settings</h2></template>
      <div class="divide-y divide-line">
        <Row label="Name"><input v-model="d.name" class="field h-9 w-full" /><p v-if="errorFor('name')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('name') }}</p></Row>
        <Row label="Location"><Select v-model="d.location" class="h-9 w-full" :options="locations.map((l) => ({ value: l.id, label: l.name, hint: l.country }))" /></Row>
        <Row label="Address" hint="The domain the panel and players use to reach it."><input v-model="d.fqdn" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" /><p v-if="errorFor('fqdn')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('fqdn') }}</p></Row>
        <template v-if="live">
          <Row label="Room for servers" hint="How much memory and disk the panel can hand out on this node.">
            <div class="grid grid-cols-2 gap-2">
              <label class="field field-wrap h-9"><span class="text-[12px] text-ink-2">Memory</span><input v-model.number="cap.memory" type="number" min="0" class="num text-right" /><span class="text-[12px] text-ink-2">GB</span></label>
              <label class="field field-wrap h-9"><span class="text-[12px] text-ink-2">Disk</span><input v-model.number="cap.disk" type="number" min="0" class="num text-right" /><span class="text-[12px] text-ink-2">GB</span></label>
            </div>
          </Row>
          <Row label="Daemon address" hint="Where the panel reaches the daemon's API. The daemon fills this in when it connects.">
            <input v-model="cap.apiUrl" class="field h-9 w-full font-mono text-[12.5px]" spellcheck="false" placeholder="https://node1.example.com:8080" />
            <p v-if="errorFor('apiUrl')" class="mt-1.5 text-[12px] text-bad">{{ errorFor('apiUrl') }}</p>
          </Row>
        </template>
        <Row label="Takes new servers" hint="Off hides it from the create flow. Running servers are not touched.">
          <Toggle v-model="d.public" />
        </Row>
        <template v-if="!live">
        <Row label="Behind a proxy" hint="Turn on if Cloudflare or another proxy handles HTTPS for it.">
          <Toggle v-model="d.proxied" />
        </Row>
        <Row label="Daemon and SFTP ports">
          <div class="grid grid-cols-2 gap-2">
            <label class="field field-wrap h-9"><span class="text-[12px] text-ink-3">API</span><input v-model.number="d.daemonPort" type="number" class="num font-mono" /></label>
            <label class="field field-wrap h-9"><span class="text-[12px] text-ink-3">SFTP</span><input v-model.number="d.sftpPort" type="number" class="num font-mono" /></label>
          </div>
        </Row>
        </template>
        <Row label="Overallocation" hint="Let servers ask for more than the machine has, as a percentage. 0 is safest.">
          <div class="grid grid-cols-2 gap-2">
            <label class="field field-wrap h-9"><span class="text-[12px] text-ink-3">Memory</span><input v-model.number="d.overMem" type="number" min="0" max="100" class="num text-right" /><span class="text-[12px] text-ink-3">%</span></label>
            <label class="field field-wrap h-9"><span class="text-[12px] text-ink-3">Disk</span><input v-model.number="d.overDisk" type="number" min="0" max="100" class="num text-right" /><span class="text-[12px] text-ink-3">%</span></label>
          </div>
        </Row>
        <template v-if="!live">
        <Row label="Upload limit" hint="Largest file someone can upload through the panel.">
          <label class="field field-wrap h-9 w-40"><input v-model.number="d.upload" type="number" class="num" /><span class="text-[12px] text-ink-3">MB</span></label>
        </Row>
        <Row label="Backups go to"><Select v-model="d.storage" class="h-9 w-full" :options="storages.map((s) => ({ value: s.id, label: s.name, hint: s.kind === 'local' ? 'The node’s disk' : s.bucket }))" /></Row>
        </template>
      </div>
      <template #foot>
        <span class="num pl-2 text-[12px] text-ink-3">{{ dirty ? `${dirty} ${dirty === 1 ? 'change' : 'changes'} not saved` : 'Up to date' }}</span>
        <button class="btn btn-quiet ml-auto h-8" :disabled="!dirty" @click="discard">Discard</button>
        <button class="btn btn-primary h-8" :disabled="!dirty || saving" @click="save"><Spin v-if="saving" />Save</button>
      </template>
    </Panel>

    <Panel v-if="!live" flush class="h-max xl:sticky xl:top-[76px]">
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">config.yml</h2>
        <span class="text-[12.5px] text-ink-3">Updates as you edit</span>
      </template>
      <template #actions>
        <button class="icon-btn size-8" title="Copy" @click="toast({ title: 'Config copied', body: 'The token is left out on purpose.' })"><Ico name="copy" class="text-[15px]" /></button>
        <button class="icon-btn size-8" title="Download" @click="download('config.yml', yaml, 'text/yaml')"><Ico name="download" class="text-[15px]" /></button>
      </template>
      <div class="h-[460px] overflow-hidden rounded-[inherit] bg-ground">
        <CodeEditor v-model="preview" lang="yaml" readonly />
      </div>
      <template #foot>
        <span class="pl-2 text-[12px] text-ink-3">Lives at <span class="font-mono text-ink-2">/etc/imperium/config.yml</span>. The installer writes it for you.</span>
      </template>
    </Panel>
  </div>
</template>
