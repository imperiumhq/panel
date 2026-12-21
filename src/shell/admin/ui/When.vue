<script setup lang="ts">
import { computed } from 'vue'
import Select from '../../../components/ui/Select.vue'
import TimePicker from '../../../components/ui/TimePicker.vue'
import { dayChoices, dayOf, join, timeOf } from '../../../lib/admin/when'

const props = defineProps<{ none: string }>()
const model = defineModel<Date | null>({ required: true })

const day = computed<string>({
  get: () => (model.value ? dayOf(model.value) : ''),
  set: (v) => {
    if (!v) return void (model.value = null)
    const soon = new Date(Date.now() + 3_600_000)
    model.value = join(v, model.value ? timeOf(model.value) : `${String(soon.getHours()).padStart(2, '0')}:00`)
  },
})
const time = computed<string>({ get: () => (model.value ? timeOf(model.value) : '00:00'), set: (v) => model.value && (model.value = join(dayOf(model.value), v)) })
const options = computed(() => [{ value: '', label: props.none }, ...dayChoices(new Date(), day.value || null)])
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <Select v-model="day" class="h-9 w-[170px]" :options="options" :searchable="false" />
    <TimePicker v-if="model" v-model="time" />
  </div>
</template>
