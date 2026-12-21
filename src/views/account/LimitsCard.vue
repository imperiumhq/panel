<script setup lang="ts">
import { computed, onMounted } from 'vue'
import Card from '../../shell/ui/Card.vue'
import { loadMyLimits, myLimits } from '../../lib/api/limits'
import { amount, limitRows } from '../../lib/app/limits'

onMounted(loadMyLimits)
const rows = computed(() => {
  const m = myLimits.value
  return m ? limitRows.map((r) => ({ ...r, used: amount(r.key, m.used[r.key]), cap: m.limits[r.key] < 0 ? 'no limit' : `of ${amount(r.key, m.limits[r.key])}`, full: m.limits[r.key] >= 0 && m.used[r.key] >= m.limits[r.key] })) : []
})
</script>

<template>
  <Card v-if="myLimits?.canCreate && !myLimits.staff" title="What you can make" body="Counts the servers you made yourself. Servers someone gave you do not count." flush>
    <dl class="grid grid-cols-2 gap-x-6 gap-y-4 px-5 py-4 text-[13px] sm:grid-cols-4">
      <div v-for="r in rows" :key="r.key"><dt class="text-[12.5px] text-ink-2">{{ r.label }}</dt><dd class="num mt-0.5"><span class="font-medium">{{ r.used }}</span> <span class="text-ink-2">{{ r.cap }}</span></dd></div>
    </dl>
  </Card>
</template>
