import { computed, ref } from 'vue'
import { leftOf } from '../app/limits'
import { api } from './client'
import type { LimitKey, MyLimits } from './contract'

export const myLimits = ref<MyLimits | null>(null)

export async function loadMyLimits() {
  try {
    myLimits.value = await api.get<MyLimits>('/me/limits')
  } catch {
    myLimits.value = null
  }
}

export const left = (k: LimitKey) => (!myLimits.value || myLimits.value.staff ? Infinity : leftOf(k, myLimits.value.limits, myLimits.value.used))

export const backupsHere = computed(() => !myLimits.value || myLimits.value.staff || myLimits.value.limits.backups !== 0)
