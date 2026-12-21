<script setup lang="ts">
import { computed, ref } from 'vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Check from '../../shell/ui/Check.vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import { choose, groupName, im, saveKey } from './store'
import type { Choice, ImportView } from './types'

const props = defineProps<{ view: ImportView }>()
const pre = computed(() => props.view.preview!)
const c = computed(() => props.view.choice)
const key = ref('')

const zones = computed(() => {
  const all = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : []
  return [...new Set(['UTC', c.value.timezone, ...all])].map((z) => ({ value: z, label: z.replace(/_/g, ' ') }))
})
const storages = computed(() => [{ value: '', label: 'Leave them where they are' }, ...(im.data?.storages ?? []).map((s) => ({ value: s.id, label: s.name }))])
const found = (id: string) => pre.value.groups.find((g) => g.id === id)?.found ?? 0
const s3 = computed(() => pre.value.problems.some((p) => p.title === 'Some backups are in S3 storage') || !!c.value.backupStorage)

type Flag = 'servers' | 'admins' | 'schedules' | 'databases' | 'mounts' | 'backups' | 'activity'
const rows = computed(() =>
  (
    [
      { id: 'servers', name: 'Servers', body: 'With their limits, variables, ports and subusers.', show: found('servers') > 0 },
      { id: 'schedules', name: 'Schedules', body: 'They start to run once a server runs on Imperium.', show: found('schedules') > 0 },
      { id: 'databases', name: 'Databases', body: 'The databases stay on their hosts. Imperium only learns about them.', show: found('databases') + found('hosts') > 0 },
      { id: 'mounts', name: 'Mounts', body: 'Shared folders, for the servers that have them now.', show: found('mounts') > 0 },
      { id: 'backups', name: 'Backups', body: 'Lists the finished ones. The files stay where they are.', show: found('backups') > 0 },
      { id: 'activity', name: 'Activity', body: 'What people did on servers in the last 90 days.', show: found('activity') > 0 },
      { id: 'admins', name: 'Admin rights', body: pre.value.admins.length ? `Makes these people full admins here: ${pre.value.admins.join(', ')}.` : 'Nobody new becomes an admin.', show: true },
    ] as { id: Flag; name: string; body: string; show: boolean }[]
  ).filter((r) => r.show),
)

function pickNode(id: string, on: boolean) {
  const now = pre.value.nodes.filter((n) => n.chosen).map((n) => n.id)
  const next = on ? [...now, id] : now.filter((x) => x !== id)
  void choose({ nodes: next.length === pre.value.nodes.length ? null : next })
}

async function addKey() {
  if (key.value.trim() && (await saveKey(key.value.trim()))) key.value = ''
}

const left = (g: { left: number; found: number }) => (g.left ? `${g.left} stay` : '')
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
    <Panel title="What is in the old panel" flush>
      <template #actions><Spin v-if="im.busy === 'choice' || im.busy === 'key'" /></template>
      <table class="w-full text-[13px]">
        <thead>
          <tr class="border-b border-line text-left">
            <th class="py-2.5 pl-4 pr-2 font-medium" scope="col">Kind</th>
            <th class="px-2 py-2.5 text-right font-medium" scope="col">Found</th>
            <th class="px-2 py-2.5 text-right font-medium" scope="col">New here</th>
            <th class="py-2.5 pl-2 pr-4 text-right font-medium" scope="col"><span class="hidden sm:inline">Already here</span><span class="sm:hidden">Here</span></th>
            <th class="hidden py-2.5 pl-2 pr-4 text-right font-medium sm:table-cell" scope="col">Left behind</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="g in pre.groups.filter((x) => x.found)" :key="g.id" class="border-b border-line last:border-b-0">
            <th class="py-2.5 pl-4 pr-2 text-left font-normal" scope="row">{{ groupName(g.id) }}<span v-if="left(g)" class="block text-[12.5px] text-ink-2 sm:hidden">{{ left(g) }}</span></th>
            <td class="num px-2 py-2.5 text-right">{{ g.found }}</td>
            <td class="num px-2 py-2.5 text-right">{{ g.fresh }}</td>
            <td class="num py-2.5 pl-2 pr-4 text-right">{{ g.matched }}</td>
            <td class="num hidden py-2.5 pl-2 pr-4 text-right sm:table-cell">{{ g.left }}</td>
          </tr>
        </tbody>
      </table>
    </Panel>

    <Panel v-if="pre.key === 'missing' || pre.key === 'wrong'" title="APP_KEY">
      <form class="grid grid-cols-[minmax(0,1fr)] items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto]" @submit.prevent="addKey">
        <Field label="The APP_KEY line from the .env file of the old panel"><Password v-model="key" :tall="false" placeholder="base64:" autocomplete="off" /></Field>
        <button class="btn btn-quiet" :disabled="!key.trim() || !!im.busy">Use this key</button>
      </form>
    </Panel>

    <Panel title="What to bring" flush>
      <div class="divide-y divide-line">
        <div v-if="pre.nodes.length > 1" class="px-4 py-3.5">
          <div class="text-[13.5px] font-medium">Machines</div>
          <p class="mt-0.5 text-[13px] leading-[19px] text-ink-2">Start with one if you like, and add the others later.</p>
          <div class="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-2">
            <Check v-for="n in pre.nodes" :key="n.id" :model-value="n.chosen" :disabled="!!im.busy" @update:model-value="pickNode(n.id, $event)">{{ n.name }}, {{ n.servers === 1 ? '1 server' : `${n.servers} servers` }}</Check>
          </div>
        </div>
        <div v-for="r in rows" :key="r.id" class="flex items-start gap-4 px-4 py-3.5">
          <div class="min-w-0 flex-1">
            <div class="text-[13.5px] font-medium">{{ r.name }}</div>
            <p class="mt-0.5 break-words text-[13px] leading-[19px] text-ink-2">{{ r.body }}</p>
          </div>
          <Toggle :model-value="c[r.id]" :disabled="!!im.busy" :aria-label="r.name" @update:model-value="choose({ [r.id]: $event } as Partial<Choice>)" />
        </div>
        <div class="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-3 px-4 py-3.5 sm:grid-cols-2">
          <Field label="People"><Select :model-value="c.users" :options="[{ value: 'all', label: 'Everyone' }, { value: 'needed', label: 'Only people with a server that comes over' }]" @update:model-value="choose({ users: $event as Choice['users'] })" /></Field>
          <Field label="Eggs"><Select :model-value="c.templates" :options="[{ value: 'used', label: 'Only the ones in use' }, { value: 'all', label: 'All of them' }]" @update:model-value="choose({ templates: $event as Choice['templates'] })" /></Field>
          <Field v-if="c.schedules && found('schedules')" label="Time zone of the old panel"><Select :model-value="c.timezone" :options="zones" @update:model-value="choose({ timezone: $event as string })" /></Field>
          <Field v-if="c.backups && s3" label="Storage that holds the S3 backups"><Select :model-value="c.backupStorage ?? ''" :options="storages" @update:model-value="choose({ backupStorage: ($event as string) || null })" /></Field>
        </div>
      </div>
    </Panel>
  </div>
</template>
