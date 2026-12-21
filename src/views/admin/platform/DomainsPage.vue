<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Bone from '../../../components/skel/Bone.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Seg from '../../../components/ui/Seg.vue'
import More from '../../../shell/admin/ui/More.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { platformApi } from '../../../lib/api/admin-platform'
import { attempt } from '../../../lib/api/attempt'
import { message } from '../../../lib/api/client'
import type { AdminCustomDomain, AdminDomains, AdminSubdomain } from '../../../lib/api/contract'
import { canAdmin } from '../../../lib/api/admin'
import { demo } from '../../../lib/api/demo'
import { usePaged } from '../../../lib/api/paged'
import { toast } from '../../../lib/toast'

const may = computed(() => !demo.on && canAdmin('admin.settings.edit'))
const d = ref<AdminDomains | null>(null)
const problem = ref('')
async function load() {
  problem.value = ''
  try {
    d.value = await platformApi.domains()
  } catch (e) {
    problem.value = message(e)
  }
}
onMounted(load)

const errors = reactive<Record<string, string>>({})
const busy = ref('')
const token = ref('')
const replacing = ref(false)
async function saveToken(v: string | null) {
  busy.value = 'token'
  const r = await attempt('Could not save the token', () => platformApi.saveDomains({ token: v }), errors)
  busy.value = ''
  if (!r) return
  d.value = r
  token.value = ''
  replacing.value = false
  toast({ title: v ? 'Token saved' : 'Token removed', body: v ? 'Check a domain below to see if it works.' : 'Subdomains are not offered until you add one again.' })
}

const zone = ref('')
const zoneOk = computed(() => /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/i.test(zone.value.trim()))
const results = reactive<Record<string, { ok: boolean; error: string | null }>>({})
async function saveZones(zones: string[]) {
  const r = await attempt('Could not save the domains', () => platformApi.saveDomains({ zones }), errors)
  if (r) d.value = r
  return !!r
}
async function check(z: string) {
  busy.value = `check:${z}`
  const r = await attempt(`Could not check ${z}`, () => platformApi.checkZone(z))
  busy.value = ''
  if (r) results[z] = r
}
async function addZone() {
  const z = zone.value.trim().toLowerCase()
  if (!zoneOk.value || !d.value || busy.value) return
  if (d.value.zones.some((x) => x.zone === z)) return void (zone.value = '')
  busy.value = 'zone'
  const ok = await saveZones([...d.value.zones.map((x) => x.zone), z])
  busy.value = ''
  if (!ok) return
  zone.value = ''
  if (d.value.token) check(z)
}
const removing = ref<{ zone: string; subdomains: number } | null>(null)
async function removeZone() {
  const z = removing.value
  if (!z || !d.value) return
  busy.value = 'remove'
  const ok = await saveZones(d.value.zones.map((x) => x.zone).filter((x) => x !== z.zone))
  busy.value = ''
  if (ok) removing.value = null
}

const tab = ref<'sub' | 'custom'>('sub')
const only = ref(false)
const q = ref('')
const subs = usePaged<AdminSubdomain>((cursor) => platformApi.subdomains({ q: q.value.trim() || undefined, state: only.value ? 'failed' : undefined, cursor }), () => [q.value.trim(), only.value])
const customs = usePaged<AdminCustomDomain>((cursor) => platformApi.customDomains({ q: q.value.trim() || undefined, cursor }), () => q.value.trim())
const now = computed(() => (tab.value === 'sub' ? subs : customs))

async function retry(s: AdminSubdomain) {
  const r = await attempt('Could not try again', () => platformApi.retrySubdomain(s.id))
  if (!r) return
  toast(r.state === 'live' ? { title: `${s.address} is live` } : { title: 'It still does not work', body: r.error ?? undefined, tone: 'bad' }, 6000)
  subs.again()
  load()
}
const dropping = ref<{ kind: 'sub' | 'custom'; id: string; name: string } | null>(null)
async function drop() {
  const x = dropping.value
  if (!x) return
  busy.value = 'drop'
  const ok = await attempt(`Could not remove ${x.name}`, () => (x.kind === 'sub' ? platformApi.dropSubdomain(x.id) : platformApi.dropCustomDomain(x.id)).then(() => true))
  busy.value = ''
  if (!ok) return
  dropping.value = null
  ;(x.kind === 'sub' ? subs : customs).again()
  load()
}
const icon = { live: ['check', 'text-good', 'Live'], waiting: ['clock', 'text-warn', 'Waiting'], failed: ['warning', 'text-bad', 'Failed'] } as const
const menu = (s: AdminSubdomain): MenuItem[] => [{ label: 'Try again', icon: 'restart', run: () => retry(s) }, { sep: true, label: '' }, { label: 'Remove', icon: 'trash', danger: true, run: () => (dropping.value = { kind: 'sub', id: s.id, name: s.address }) }]
</script>

<template>
  <div>
    <PageHead title="Domains" body="Give people an address like smp.example.com for their server. The panel writes the records to Cloudflare for you." />
    <div v-if="problem" class="sheet"><Empty title="Could not load the domains" :body="problem"><button class="btn btn-quiet" @click="load">Try again</button></Empty></div>
    <Loaded v-else :until="!!d">
      <template #skeleton><div class="sheet grid gap-5 p-5"><Bone v-for="i in 4" :key="i" class="h-9 w-full" /></div></template>
      <div v-if="d" class="grid gap-4">
        <Panel flush>
          <div class="divide-y divide-line">
            <Row label="Cloudflare token" hint="From dash.cloudflare.com, then My Profile, API Tokens. It needs Zone read and DNS edit for your domains.">
              <div v-if="d.token && !replacing" class="flex flex-wrap items-center gap-2 text-[13px]">
                <Ico name="lock" class="text-[13px] text-ink-3" /><span class="min-w-0 flex-1 text-ink-2">{{ d.token === 'saved' ? 'Saved. Nobody can read it back.' : 'Set by CLOUDFLARE_TOKEN on the server.' }}</span>
                <template v-if="may"><button class="btn btn-quiet h-8" @click="replacing = true">{{ d.token === 'saved' ? 'Replace' : 'Use another' }}</button><button v-if="d.token === 'saved'" class="btn h-8 text-ink-2 hover:text-ink" :disabled="!!busy" @click="saveToken(null)">Remove</button></template>
              </div>
              <form v-else class="flex flex-wrap gap-2" @submit.prevent="token.trim() && saveToken(token.trim())">
                <input v-model="token" type="password" class="field h-9 min-w-0 flex-1 font-mono text-[12.5px]" autocomplete="off" spellcheck="false" aria-label="Cloudflare token" />
                <button class="btn btn-primary h-9" :disabled="!token.trim() || !!busy"><Spin v-if="busy === 'token'" />Save</button>
                <button v-if="replacing" type="button" class="btn btn-quiet h-9" @click="replacing = false">Cancel</button>
              </form>
            </Row>
            <Row label="Domains" :hint="d.fromServer ? 'These come from DOMAIN_ZONES on the server. Adding one here replaces that list.' : 'People pick one of these when they choose a subdomain.'">
              <ul v-if="d.zones.length" class="mb-3 divide-y divide-line">
                <li v-for="z in d.zones" :key="z.zone" class="py-2 text-[13px] first:pt-0">
                  <div class="flex items-center gap-2">
                    <span class="min-w-0 flex-1 truncate"><span class="font-medium">{{ z.zone }}</span><span class="num ml-2 text-[12.5px] text-ink-2">{{ z.subdomains }} {{ z.subdomains === 1 ? 'subdomain' : 'subdomains' }}</span></span>
                    <template v-if="may"><button class="btn h-7 px-2 text-[12.5px] text-ink-2 hover:text-ink" :disabled="!d.token || !!busy" @click="check(z.zone)"><Spin v-if="busy === `check:${z.zone}`" />Check</button><button class="icon-btn size-7" :title="`Remove ${z.zone}`" @click="removing = z"><Ico name="trash" class="text-[13px]" /></button></template>
                  </div>
                  <p v-if="results[z.zone]" class="mt-0.5 flex items-start gap-1.5 text-[12.5px] leading-[18px] text-ink-2"><Ico :name="results[z.zone].ok ? 'check' : 'warning'" class="mt-0.5 shrink-0 text-[13px]" :class="results[z.zone].ok ? 'text-good' : 'text-bad'" />{{ results[z.zone].ok ? 'Works. A test record was written and removed again.' : results[z.zone].error }}</p>
                </li>
              </ul>
              <form v-if="may" class="flex gap-2" @submit.prevent="addZone"><input v-model="zone" class="field h-9 min-w-0 flex-1" placeholder="play.example.com" spellcheck="false" aria-label="Domain to add" /><button class="btn btn-quiet h-9" :disabled="!zoneOk || !!busy"><Spin v-if="busy === 'zone'" />Add</button></form>
              <p v-if="errors['domains.zones']" class="mt-1.5 text-[12px] text-bad">{{ errors['domains.zones'] }}</p>
              <p v-if="d.zones.length && !d.token" class="mt-3 flex items-start gap-1.5 text-[12.5px] leading-[18px] text-ink-2"><Ico name="warning" class="mt-0.5 shrink-0 text-[13px] text-warn" />Subdomains are not offered to people until there is a token.</p>
            </Row>
          </div>
        </Panel>

        <Panel flush>
          <template #head>
            <div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <label class="field field-wrap w-full sm:w-60"><Ico name="search" class="text-[14px] text-ink-3" /><input v-model="q" placeholder="Address, server or owner" /></label>
              <Seg v-model="tab" :options="[{ id: 'sub', label: 'Subdomains' }, { id: 'custom', label: 'Their own domains' }]" />
              <button v-if="tab === 'sub' && (d.failing || only)" class="btn h-8 text-[12.5px]" :class="only ? 'btn-quiet' : 'text-ink-2 hover:text-ink'" :aria-pressed="only" @click="only = !only"><Ico name="warning" class="text-[13px] text-bad" />{{ only ? 'Show all' : `${d.failing} failed` }}</button>
            </div>
          </template>
          <Empty v-if="now.loaded.value && !now.items.value.length && !now.error.value" :title="q || only ? 'Nothing matches' : tab === 'sub' ? 'No subdomains yet' : 'No own domains yet'" :body="q || only ? 'Try a shorter search.' : 'People add them under Settings, Network of their server.'" />
          <template v-if="tab === 'sub'">
            <div v-for="s in subs.items.value" :key="s.id" class="flex items-center gap-4 border-b border-line px-4 py-3 text-[12.5px] last:border-b-0">
              <span class="min-w-0 flex-1"><span class="block truncate text-[13px] font-medium">{{ s.address }}</span><span class="block truncate text-ink-2">{{ s.server.name }} · {{ s.owner }}</span><span v-if="s.error" class="block leading-[17px] text-ink-2">{{ s.error }}</span></span>
              <span class="flex items-center gap-1.5 text-ink-2"><Ico :name="icon[s.state][0]" class="text-[13px]" :class="icon[s.state][1]" />{{ icon[s.state][2] }}</span>
              <Menu v-if="may" :items="menu(s)" />
            </div>
          </template>
          <template v-else>
            <div v-for="c in customs.items.value" :key="c.id" class="flex items-center gap-4 border-b border-line px-4 py-3 text-[12.5px] last:border-b-0">
              <span class="min-w-0 flex-1"><span class="block truncate text-[13px] font-medium">{{ c.domain }}</span><span class="block truncate text-ink-2">{{ c.server.name }} · {{ c.owner }}</span><span v-if="c.error" class="block leading-[17px] text-ink-2">{{ c.error }}</span></span>
              <span class="text-ink-2">{{ c.status === 'active' ? 'Points here' : c.status === 'failed' ? 'Does not point here' : 'Not checked yet' }}</span>
              <button v-if="may" class="icon-btn size-7" :title="`Remove ${c.domain}`" @click="dropping = { kind: 'custom', id: c.id, name: c.domain }"><Ico name="trash" class="text-[13px]" /></button>
            </div>
          </template>
          <template #foot><More :shown="now.items.value.length" :what="tab === 'sub' ? 'subdomains' : 'domains'" :next="now.next.value" :loading="now.loading.value" :error="now.error.value" @more="now.more" @again="now.again" /></template>
        </Panel>
      </div>
    </Loaded>

    <Dialog v-if="removing" :title="`Remove ${removing.zone}?`" :body="removing.subdomains ? `Nobody can pick it any more. The ${removing.subdomains} ${removing.subdomains === 1 ? 'subdomain' : 'subdomains'} on it keep working until you remove them below.` : 'Nobody can pick it any more.'" @close="removing = null">
      <template #foot><button class="btn btn-quiet h-8" @click="removing = null">Cancel</button><button class="btn btn-primary ml-auto h-8" :disabled="!!busy" @click="removeZone"><Spin v-if="busy === 'remove'" />Remove</button></template>
    </Dialog>
    <Dialog v-if="dropping" :title="`Remove ${dropping.name}?`" :body="dropping.kind === 'sub' ? 'Players can not join with this address any more. Its records in Cloudflare are deleted.' : 'The panel forgets it. Its records stay with whoever owns the domain.'" @close="dropping = null">
      <template #foot><button class="btn btn-quiet h-8" @click="dropping = null">Cancel</button><button class="btn btn-primary ml-auto h-8" :disabled="!!busy" @click="drop"><Spin v-if="busy === 'drop'" />Remove</button></template>
    </Dialog>
  </div>
</template>
