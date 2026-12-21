<script setup lang="ts">
import { computed, ref } from 'vue'
import Panel from '../../../components/ui/Panel.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import { canAdmin, rawSettings, saveSetting } from '../../../lib/api/admin'
import { readPeople } from '../../../lib/api/admin-people'
import { toast } from '../../../lib/toast'

const on = computed(() => !!rawSettings.value?.security?.staffTwoFactor)
const without = ref<number | null>(null)
if (canAdmin('admin.users.read')) readPeople({ limit: 1 }).then((r) => (without.value = r.counts?.staffWithoutTwoFactor ?? null)).catch(() => {})
const busy = ref(false)

async function set(v: boolean) {
  busy.value = true
  if (await saveSetting({ security: { staffTwoFactor: v } })) toast({ title: v ? 'Staff need two-factor now' : 'Two-factor is up to staff again' })
  busy.value = false
}
</script>

<template>
  <Panel flush>
    <label class="flex cursor-pointer items-center gap-4 px-5 py-4">
      <span class="min-w-0 flex-1">
        <span class="block text-[13px] font-medium">Staff need two-factor</span>
        <span class="block text-[12.5px] leading-[18px] text-ink-2">Without it, the admin area stays closed for them. {{ without ? `${without} ${without === 1 ? 'person has' : 'people have'} not turned it on yet.` : without === 0 ? 'Everyone on staff has it on.' : '' }}</span>
      </span>
      <Toggle :model-value="on" :disabled="busy" @update:model-value="set" />
    </label>
  </Panel>
</template>
