<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import Sealed from '../../../shell/admin/ui/Sealed.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { cloudflare, serverOf } from '../../../lib/admin/data'
import { days } from '../../../lib/admin/ui'
import { live } from '../../../lib/api/client'
import { SET, errorFor, rawSettings, saveSetting } from '../../../lib/api/admin'

const lzone = ref(rawSettings.value?.domains.zone ?? '')
const ltoken = ref(rawSettings.value?.domains.cloudflareToken.set ? SET : '')
const lsealed = ref(!!rawSettings.value?.domains.cloudflareToken.set)
const lsaving = ref(false)
const zoneOk = computed(() => !lzone.value.trim() || /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(lzone.value.trim()))
const ldirty = computed(() => lzone.value.trim() !== (rawSettings.value?.domains.zone ?? '') || ltoken.value !== (rawSettings.value?.domains.cloudflareToken.set ? SET : ''))
async function saveLive() {
  if (!zoneOk.value || lsaving.value) return
  lsaving.value = true
  const ok = await saveSetting({ domains: { zone: lzone.value.trim().toLowerCase(), cloudflareToken: ltoken.value === SET ? { set: true } : ltoken.value || null } })
  lsaving.value = false
  if (!ok) return
  lzone.value = rawSettings.value?.domains.zone ?? ''
  ltoken.value = rawSettings.value?.domains.cloudflareToken.set ? SET : ''
  lsealed.value = !!rawSettings.value?.domains.cloudflareToken.set
  toast({ title: 'Domains saved' })
}

const checking = ref(false)
function verify() {
  checking.value = true
  setTimeout(() => {
    checking.value = false
    toast({ title: 'Token works', body: `It can edit DNS on ${cloudflare.zones.length} zones.` })
  }, 1100)
}

const zone = computed({ get: () => cloudflare.zone, set: (v: string) => {
  const before = cloudflare.zone
  cloudflare.zone = v
  toast({ title: `Using ${v}`, body: 'New names go there. Existing ones stay where they are.', action: { label: 'Undo', run: () => (cloudflare.zone = before) } })
} })
const example = computed(() => `survival.${cloudflare.base ? `${cloudflare.base}.` : ''}${cloudflare.zone}`)

const reservedText = ref(cloudflare.reserved.join(', '))
function saveReserved() {
  const before = [...cloudflare.reserved]
  cloudflare.reserved = [...new Set(reservedText.value.split(/[\s,]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))]
  reservedText.value = cloudflare.reserved.join(', ')
  toast({ title: 'Reserved names saved', body: `${cloudflare.reserved.length} names nobody can take.`, action: { label: 'Undo', run: () => ((cloudflare.reserved = before), (reservedText.value = before.join(', '))) } })
}
const reservedDirty = computed(() => reservedText.value !== cloudflare.reserved.join(', '))

const q = ref('')
const shown = computed(() => cloudflare.records.filter((r) => !q.value || `${r.name} ${r.target} ${serverOf(r.server)?.name}`.toLowerCase().includes(q.value.toLowerCase())))
function remove(r: (typeof cloudflare.records)[number]) {
  const i = cloudflare.records.indexOf(r)
  cloudflare.records.splice(i, 1)
  toast({ title: `Removed ${r.name}`, body: 'Deleted from Cloudflare. It stops working within a few minutes.', tone: 'info', action: { label: 'Undo', run: () => cloudflare.records.splice(i, 0, r) } })
}
</script>

<template>
  <div>
    <PageHead title="Domains" body="Give servers a free name like survival.play.example.com. The panel makes the DNS records in Cloudflare for you, and removes them when the server goes." />

    <Loaded id="admin-domains">
      <template #skeleton>
        <div class="grid gap-4"><div class="sheet h-[300px]" /><SkelTable cols="minmax(0,1fr) 60px minmax(0,1.4fr) minmax(0,1fr) 32px" :n="5" :rows="6" /></div>
      </template>
      <div v-if="live" class="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Panel flush>
          <template #head><h2 class="h2">Cloudflare</h2></template>
          <div class="divide-y divide-line">
            <Row label="API token" hint="Needs Zone, DNS, Edit. Make one at dash.cloudflare.com/profile/api-tokens."><Sealed v-model="ltoken" v-model:sealed="lsealed" class="h-9" /></Row>
            <Row label="Zone" hint="The domain names are made under, like play.example.com.">
              <input v-model="lzone" class="field h-9 w-full font-mono text-[12.5px]" placeholder="play.example.com" spellcheck="false" />
              <p v-if="!zoneOk || errorFor('domains.zone', 'domains')" class="mt-1.5 text-[12px] text-bad">{{ !zoneOk ? 'Use a domain name like play.example.com.' : errorFor('domains.zone', 'domains') }}</p>
            </Row>
          </div>
          <template #foot>
            <span class="pl-2 text-[12px] text-ink-2">Picking names, reserved names and the list of names in use aren’t on this panel yet.</span>
            <button class="btn btn-primary ml-auto h-8" :disabled="!ldirty || !zoneOk || lsaving" @click="saveLive"><Spin v-if="lsaving" />Save</button>
          </template>
        </Panel>
      </div>
      <div v-else class="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Panel flush>
          <template #head><h2 class="h2">Cloudflare</h2></template>
          <template #actions><button class="btn btn-quiet" :disabled="checking" @click="verify"><Spin v-if="checking" /><Ico v-else name="activity" class="text-[14px]" />Check token</button></template>
          <div class="divide-y divide-line">
            <Row label="API token" hint="Needs Zone, DNS, Edit. Make one at dash.cloudflare.com/profile/api-tokens."><Sealed v-model="cloudflare.token" v-model:sealed="cloudflare.sealed" class="h-9" @save="toast({ title: 'Token sealed' })" /></Row>
            <Row label="Zone" hint="The domain names are made under.">
              <Select v-model="zone" class="h-9 w-full" :options="cloudflare.zones.map((z) => ({ value: z.name, label: z.name, hint: `${z.plan} plan` }))" />
            </Row>
            <Row label="Put names under" :hint="`People get names like ${example}`">
              <label class="field field-wrap h-9 w-full"><input v-model="cloudflare.base" class="font-mono text-[12.5px]" placeholder="Leave empty for the zone itself" spellcheck="false" /><span class="shrink-0 font-mono text-[12px] text-ink-3">.{{ cloudflare.zone }}</span></label>
            </Row>
            <Row label="Hide the port" hint="Makes an SRV record so Minecraft players don’t type :25566. Other games get an A record."><Toggle v-model="cloudflare.srv" /></Row>
            <Row label="Names per person"><input v-model.number="cloudflare.limit" type="number" min="0" class="field num h-9 w-24" /></Row>
            <Row label="Reserved names" hint="Nobody can take these. Split with commas.">
              <textarea v-model="reservedText" rows="2" class="field w-full resize-none py-2 font-mono text-[12px] leading-[19px]" spellcheck="false" />
              <div v-if="reservedDirty" class="mt-2 flex justify-end gap-2"><button class="btn btn-quiet h-7" @click="reservedText = cloudflare.reserved.join(', ')">Discard</button><button class="btn btn-primary h-7" @click="saveReserved">Save</button></div>
            </Row>
          </div>
        </Panel>

        <Panel flush>
          <template #head><h2 class="h2">Names in use</h2><span class="num text-[12.5px] text-ink-3">{{ cloudflare.records.length }}</span></template>
          <template #actions>
            <label class="field field-wrap h-8 w-full sm:w-52"><Ico name="search" class="text-[14px] text-ink-3" /><input v-model="q" placeholder="Find a name" /></label>
          </template>
          <div class="ahead h-9 items-center gap-4 border-b border-line px-4 text-[12px] text-ink-3" style="--cols: minmax(0, 1.3fr) 56px minmax(0, 1.4fr) minmax(0, 1fr) 80px 32px">
            <span>Name</span><span>Type</span><span>Points to</span><span>Server</span><span>Made</span><span />
          </div>
          <TransitionGroup name="arow" tag="div">
            <div v-for="r in shown" :key="r.id" class="arow items-center gap-4 border-b border-line px-4 py-2.5 last:border-b-0" style="--cols: minmax(0, 1.3fr) 56px minmax(0, 1.4fr) minmax(0, 1fr) 80px 32px">
              <span class="min-w-0 truncate font-mono text-[12.5px]"><span class="text-ink">{{ r.name }}</span><span class="text-ink-3">.{{ cloudflare.base ? cloudflare.base + '.' : '' }}{{ cloudflare.zone }}</span></span>
              <span class="font-mono text-[11.5px] text-ink-2 max-md:hidden">{{ r.type }}</span>
              <span class="min-w-0 truncate font-mono text-[12px] text-ink-3 max-md:hidden">{{ r.target }}</span>
              <button class="min-w-0 truncate text-left text-[12.5px] text-ink-2 hover:text-ink max-md:hidden" @click="go(`admin/servers/${r.server}`)">{{ serverOf(r.server)?.name ?? r.server }}</button>
              <span class="text-[12px] text-ink-3 max-md:hidden">{{ days(r.created) }}</span>
              <span class="flex justify-end"><button class="icon-btn size-7 text-ink-3 hover:text-bad" title="Remove" @click="remove(r)"><Ico name="trash" class="text-[14px]" /></button></span>
            </div>
          </TransitionGroup>
          <div v-if="!shown.length" class="px-4 py-8 text-center text-[12.5px] text-ink-3">{{ q ? 'No names match.' : 'Nobody has picked a name yet.' }}</div>
        </Panel>
      </div>
    </Loaded>
  </div>
</template>
