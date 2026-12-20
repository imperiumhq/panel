<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Select from '../../../components/ui/Select.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Field from '../../../shell/ui/Field.vue'
import Meter from '../../../shell/ui/Meter.vue'
import Password from '../../../shell/ui/Password.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import SkelTable from '../../../shell/admin/ui/SkelTable.vue'
import { toast } from '../../../lib/toast'
import { dbHosts, nodeOf, nodes, type DbHost } from '../../../lib/admin/data'
import { live } from '../../../lib/api/client'

const cols = 'minmax(0,1.5fr) minmax(0,1.2fr) minmax(0,0.9fr) minmax(0,1fr) 100px 32px'
const testing = ref<number | null>(null)

function test(h: DbHost) {
  if (live) return toast({ title: 'Testing is not available yet', body: `The panel checks ${h.name} when someone makes a database on it.`, tone: 'info' })
  testing.value = h.id
  setTimeout(() => {
    testing.value = null
    if (h.id === 4) toast({ title: `Can’t reach ${h.name}`, body: `Connection refused on ${h.host}:${h.port}. Check the firewall allows the panel.`, tone: 'bad' })
    else toast({ title: `${h.name} answered`, body: `${h.engine}, 12 ms from the panel.` })
  }, 1100)
}

const open = ref(false)
const edit = ref<DbHost | null>(null)
const d = ref({ name: '', host: '', port: 3306, user: '', password: '', node: '' as string, max: 50 })
const busy = ref<'idle' | 'test' | 'ok'>('idle')
const valid = computed(() => d.value.name.trim() && d.value.host.trim() && d.value.user.trim() && d.value.port > 0)

function start(h?: DbHost) {
  edit.value = h ?? null
  d.value = h ? { name: h.name, host: h.host, port: h.port, user: h.user, password: '', node: h.node ?? '', max: h.max } : { name: '', host: '', port: 3306, user: 'imperium', password: '', node: '', max: 50 }
  busy.value = 'idle'
  open.value = true
}

function tryIt() {
  busy.value = 'test'
  setTimeout(() => (busy.value = 'ok'), 900)
}

function save() {
  if (!valid.value) return
  if (live && !edit.value && !d.value.password) return toast({ title: 'Add the password', body: 'New database hosts need one.', tone: 'bad' })
  const v = { name: d.value.name.trim(), host: d.value.host.trim(), port: d.value.port, user: d.value.user.trim(), node: d.value.node || null, max: d.value.max, ...(live && d.value.password ? { password: d.value.password } : {}) }
  if (edit.value) Object.assign(edit.value, v)
  else {
    const h = { id: Date.now(), databases: 0, engine: live ? 'MySQL' : 'MariaDB 11.4', ok: true, ...v }
    dbHosts.push(h)
    toast({ title: `Added ${h.name}`, body: 'Servers can now make databases on it.', action: { label: 'Undo', run: () => dbHosts.splice(dbHosts.indexOf(h), 1) } })
  }
  open.value = false
}

function remove(h: DbHost) {
  if (h.databases) return toast({ title: 'It still has databases', body: `${h.databases} databases live there. Delete or move them first.`, tone: 'bad' })
  const i = dbHosts.indexOf(h)
  dbHosts.splice(i, 1)
  toast({ title: `Removed ${h.name}`, tone: 'info', action: { label: 'Undo', run: () => dbHosts.splice(i, 0, h) } })
}
</script>

<template>
  <div>
    <PageHead title="Database hosts" body="MySQL, MariaDB or Postgres servers where people can make databases for plugins like LuckPerms and CoreProtect.">
      <button class="btn btn-primary" @click="start()"><Ico name="plus" class="text-[15px]" />Add host</button>
    </PageHead>
    <Loaded id="admin-dbhosts">
      <template #skeleton><SkelTable :cols="cols" :n="6" :rows="4" :toolbar="false" /></template>
      <Panel flush>
        <template #head><h2 class="h2">Hosts</h2><span class="num text-[12.5px] text-ink-3">{{ dbHosts.reduce((a, h) => a + h.databases, 0) }} databases in total</span></template>
        <Empty v-if="!dbHosts.length" title="No database hosts" body="Add one so people can make databases from their server settings." />
        <template v-else>
          <div class="ahead items-center gap-5 border-b border-line px-4 py-2 text-[12px] text-ink-3" :style="{ '--cols': cols }">
            <span>Host</span><span>Address</span><span>Linked node</span><span>Databases</span><span>Status</span><span />
          </div>
          <TransitionGroup name="arow" tag="div">
            <div v-for="h in dbHosts" :key="h.id" class="arow items-center gap-5 border-b border-line px-4 py-3 last:border-b-0" :style="{ '--cols': cols }">
              <div class="flex min-w-0 items-center gap-3">
                <Ico name="databases" class="shrink-0 text-[16px] text-ink-3" />
                <div class="min-w-0">
                  <div class="truncate text-[13px] font-medium">{{ h.name }}</div>
                  <div class="truncate text-[12px] text-ink-3">{{ h.engine }}</div>
                </div>
              </div>
              <span class="truncate font-mono text-[12px] text-ink-2 max-md:hidden">{{ h.host }}:{{ h.port }}</span>
              <span class="truncate text-[12.5px] text-ink-2 max-md:hidden">{{ nodeOf(h.node ?? '')?.name ?? 'Any node' }}</span>
              <div class="max-md:hidden">
                <div class="num mb-1.5 text-[11.5px] text-ink-2">{{ h.databases }} of {{ h.max }}</div>
                <Meter :value="(h.databases / h.max) * 100" />
              </div>
              <span class="flex items-center gap-2 text-[12.5px] max-md:hidden" :class="h.ok ? 'text-ink-2' : 'text-bad'">
                <Spin v-if="testing === h.id" :size="12" class="text-accent" />
                <StateIcon v-else :tone="h.ok ? 'bg-good' : 'bg-bad'" />
                {{ testing === h.id ? 'Testing' : h.ok ? 'Reachable' : 'Unreachable' }}
              </span>
              <div class="flex justify-end">
                <Menu :items="[{ label: 'Test connection', icon: 'activity', run: () => test(h) }, { label: 'Edit', icon: 'edit', run: () => start(h) }, { sep: true, label: '' }, { label: 'Remove', icon: 'trash', danger: true, run: () => remove(h) }]" />
              </div>
            </div>
          </TransitionGroup>
        </template>
        <template #foot><span class="pl-2 text-[12px] text-ink-3">The panel needs a user that can create databases and users. It never stores people’s database passwords.</span></template>
      </Panel>
    </Loaded>

    <Dialog v-if="open" :title="edit ? `Edit ${edit.name}` : 'Add a database host'" body="The panel connects with this user to make databases for people." :width="500" @close="open = false">
      <div class="grid gap-4">
        <Field label="Name"><input v-model="d.name" class="field h-9" placeholder="Falkenstein MariaDB" /></Field>
        <div class="grid grid-cols-[minmax(0,1fr)_100px] gap-3">
          <Field label="Host"><input v-model="d.host" class="field h-9 font-mono text-[12.5px]" placeholder="db.internal.example.com" spellcheck="false" /></Field>
          <Field label="Port"><input v-model.number="d.port" type="number" class="field num h-9 font-mono" /></Field>
        </div>
        <div class="grid gap-3 sm:grid-cols-2">
          <Field label="User"><input v-model="d.user" class="field h-9 font-mono text-[12.5px]" spellcheck="false" /></Field>
          <Field label="Password"><Password v-model="d.password" :tall="false" class="h-9" :placeholder="edit ? 'Unchanged' : 'Password'" autocomplete="new-password" /></Field>
        </div>
        <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
          <Field label="Linked node" hint="Servers on it use this host first.">
            <Select v-model="d.node" class="h-9" :options="[{ value: '', label: 'Any node' }, ...nodes.map((n) => ({ value: n.id, label: n.name }))]" />
          </Field>
          <Field label="Max databases"><input v-model.number="d.max" type="number" class="field num h-9" /></Field>
        </div>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="open = false">Cancel</button>
        <span v-if="busy === 'ok'" class="ml-auto flex items-center gap-1.5 text-[12.5px] text-good"><Ico name="check" class="text-[14px]" />Connected</span>
        <button v-if="!live" class="btn btn-quiet h-8" :class="busy !== 'ok' && 'ml-auto'" :disabled="!valid || busy === 'test'" @click="tryIt"><Spin v-if="busy === 'test'" />Test</button>
        <button class="btn btn-primary h-8" :class="live && 'ml-auto'" :disabled="!valid" @click="save">{{ edit ? 'Save' : 'Add host' }}</button>
      </template>
    </Dialog>
  </div>
</template>
