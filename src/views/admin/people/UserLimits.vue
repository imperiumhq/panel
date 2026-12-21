<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import Bone from '../../../components/skel/Bone.vue'
import Panel from '../../../components/ui/Panel.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import Spin from '../../../shell/ui/Spin.vue'
import LimitField from './LimitField.vue'
import { saveUserLimits, userLimits } from '../../../lib/api/admin-people'
import { message } from '../../../lib/api/client'
import type { LimitKey, UserLimits } from '../../../lib/api/contract'
import { canAdmin } from '../../../lib/api/admin'
import { amount, changes, limitRows } from '../../../lib/app/limits'
import { toast } from '../../../lib/toast'

const props = defineProps<{ id: number; name: string; self: boolean }>()
const got = ref<UserLimits | null>(null)
const d = reactive({}) as Record<LimitKey, number | null>
const errors = reactive<Record<string, string>>({})
const problem = ref('')
const busy = ref(false)

function take(r: UserLimits) {
  got.value = r
  Object.assign(d, r.own)
}
async function load() {
  problem.value = ''
  try {
    take(await userLimits(props.id))
  } catch (e) {
    problem.value = message(e)
  }
}
onMounted(load)

const changed = computed(() => (got.value ? changes(got.value.own, d) : {}))
const dirty = computed(() => Object.keys(changed.value).length > 0)

async function save() {
  busy.value = true
  const r = await saveUserLimits(props.id, changed.value, errors)
  busy.value = false
  if (!r) return
  take(r)
  toast({ title: `Saved the limits of ${props.name}` })
}
</script>

<template>
  <Panel flush :lock="!!got && !canAdmin('admin.users.edit')">
    <template #head><h2 class="h2">What they may make</h2></template>
    <p v-if="problem" class="px-5 py-4 text-[12.5px] text-ink-2">{{ problem }} <button class="font-medium text-ink hover:text-accent" @click="load">Try again</button></p>
    <div v-else-if="!got" class="grid gap-4 px-5 py-5"><Bone v-for="i in 4" :key="i" class="h-8 w-full" /></div>
    <p v-else-if="got.staff" class="px-5 py-4 text-[13px] leading-[19px] text-ink-2">Limits do not count for staff who create servers.</p>
    <div v-else class="divide-y divide-line">
      <Row v-for="r in limitRows" :key="r.key" :label="r.label" :hint="`${amount(r.key, got.used[r.key])} in use`">
        <LimitField v-model="d[r.key]" :name="r.key" :fallback="got.defaults[r.key]" :error="errors[r.key]" />
      </Row>
    </div>
    <template v-if="got && !got.staff" #foot>
      <span class="min-w-0 flex-1 pl-2 text-[12px] leading-[17px] text-ink-2">Only servers they made themselves count.</span>
      <button class="btn btn-quiet h-8" :disabled="!dirty" @click="Object.assign(d, got.own)">Discard</button>
      <button class="btn btn-primary h-8" :disabled="!dirty || busy" @click="save"><Spin v-if="busy" />Save</button>
    </template>
  </Panel>
</template>
