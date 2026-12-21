<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import Panel from '../../../components/ui/Panel.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import Spin from '../../../shell/ui/Spin.vue'
import LimitField from '../people/LimitField.vue'
import { limitRows } from '../../../lib/app/limits'
import { errorFor, rawSettings, saveSetting } from '../../../lib/api/admin'
import type { LimitKey, PersonLimits } from '../../../lib/api/contract'
import { toast } from '../../../lib/toast'

const saved = computed(() => rawSettings.value?.limits)
const d = reactive({}) as Record<LimitKey, number | null>
watch(saved, (v) => v && Object.assign(d, v), { immediate: true })
const dirty = computed(() => !!saved.value && limitRows.some((r) => d[r.key] !== saved.value![r.key]))
const bad = computed(() => limitRows.some((r) => d[r.key] === null))
const busy = ref(false)

async function save() {
  busy.value = true
  const ok = await saveSetting({ limits: { ...d } as PersonLimits })
  busy.value = false
  if (ok) toast({ title: 'Saved the limits' })
}
</script>

<template>
  <Panel v-if="saved" flush>
    <template #head><h2 class="h2">What each person may make</h2></template>
    <div class="divide-y divide-line">
      <Row v-for="r in limitRows" :key="r.key" :label="r.label" :hint="r.hint">
        <LimitField v-model="d[r.key]" :name="r.key" :error="errorFor(`limits.${r.key}`)" />
      </Row>
    </div>
    <template #foot>
      <span class="min-w-0 flex-1 pl-2 text-[12px] leading-[17px] text-ink-2">Counts servers people make themselves. Servers that staff make for someone do not count. You can set other limits for one person on their page.</span>
      <button class="btn btn-quiet h-8" :disabled="!dirty" @click="Object.assign(d, saved)">Discard</button>
      <button class="btn btn-primary h-8" :disabled="!dirty || bad || busy" @click="save"><Spin v-if="busy" />Save</button>
    </template>
  </Panel>
</template>
