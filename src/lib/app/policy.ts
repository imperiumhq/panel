import { computed, reactive, watch } from 'vue'

export type Creation = 'anyone' | 'limited' | 'admins' | 'billing'

type Policy = { creation: Creation; perUser: number; billingUrl: string; admin: boolean; staff?: boolean }

const saved = JSON.parse(localStorage.getItem('iq:policy') ?? '{}') as Partial<Policy>

export const policy = reactive<Policy>({
  creation: saved.creation ?? 'anyone',
  perUser: saved.perUser ?? 3,
  billingUrl: saved.billingUrl ?? '',
  admin: saved.admin ?? true,
})

watch(policy, (p) => localStorage.setItem('iq:policy', JSON.stringify(p)), { deep: true })

export const creationModes: { value: Creation; label: string; hint: string }[] = [
  { value: 'anyone', label: 'Anyone can create', hint: 'Good for a private or internal panel' },
  { value: 'limited', label: 'Anyone, up to a limit', hint: 'Each person gets a set number of free servers' },
  { value: 'admins', label: 'Only admins', hint: 'People get servers when an admin makes them one' },
  { value: 'billing', label: 'Through billing only', hint: 'For paid hosting. New server is hidden from people' },
]

export const canCreate = computed(() => {
  if (policy.creation === 'billing') return false
  if (policy.creation === 'admins') return policy.admin
  return true
})

export const canImport = computed(() => policy.admin)
