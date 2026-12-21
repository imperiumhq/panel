<script setup lang="ts">
import { computed } from 'vue'
import Ico from '../../components/Ico.vue'
import Panel from '../../components/ui/Panel.vue'
import Problems from './Problems.vue'
import { groupName } from './store'
import type { GroupId, ImportView, Tally } from './types'

const props = defineProps<{ view: ImportView }>()
const r = computed(() => props.view.report)
const order: GroupId[] = ['locations', 'nodes', 'allocations', 'templates', 'users', 'keys', 'servers', 'people', 'schedules', 'hosts', 'databases', 'mounts', 'backups', 'activity']
const rows = computed(() => order.filter((id) => r.value?.groups[id]).map((id) => ({ id, ...(r.value!.groups[id] as Tally) })))
const skipped = computed(() => rows.value.reduce((a, x) => a + x.skipped, 0))
const when = (t: string | null) => (t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '')
</script>

<template>
  <Panel title="Report" flush>
    <p class="flex items-start gap-2 border-b border-line px-4 py-3.5 text-[13px] leading-[19px]">
      <Ico :name="skipped ? 'warning' : 'check'" class="mt-[2px] shrink-0 text-[15px]" :class="skipped ? 'text-warn' : 'text-good'" />
      <span>The panel data was imported on {{ when(view.importedAt) }}{{ skipped ? `, but ${skipped === 1 ? 'one thing was' : `${skipped} things were`} not saved` : '' }}. The servers still run where they did until you move their machines.</span>
    </p>
    <table class="w-full text-[13px]">
      <thead>
        <tr class="border-b border-line text-left">
          <th class="py-2.5 pl-4 pr-2 font-medium" scope="col">Kind</th>
          <th class="px-2 py-2.5 text-right font-medium" scope="col">New</th>
          <th class="px-2 py-2.5 text-right font-medium" scope="col">Updated</th>
          <th class="px-2 py-2.5 text-right font-medium" scope="col">Same</th>
          <th class="py-2.5 pl-2 pr-4 text-right font-medium" scope="col">Skipped</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="x in rows" :key="x.id" class="border-b border-line last:border-b-0">
          <th class="py-2.5 pl-4 pr-2 text-left font-normal" scope="row">{{ groupName(x.id) }}</th>
          <td class="num px-2 py-2.5 text-right">{{ x.created }}</td>
          <td class="num px-2 py-2.5 text-right">{{ x.updated }}</td>
          <td class="num px-2 py-2.5 text-right">{{ x.same }}</td>
          <td class="num py-2.5 pl-2 pr-4 text-right">{{ x.skipped }}</td>
        </tr>
      </tbody>
    </table>
    <div v-if="r?.gone.length" class="border-t border-line px-4 py-3.5 text-[13px] leading-[19px]">
      <p class="font-medium">Deleted in the old panel since the last sync</p>
      <p class="break-words text-ink-2">{{ r.gone.join(', ') }}. They are still in Imperium, so delete them here too if they are not needed.</p>
    </div>
    <Problems v-if="r?.problems.length" class="border-t border-line" :list="r.problems" />
  </Panel>
</template>
