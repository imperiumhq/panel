import { computed, reactive } from 'vue'

export type Creation = 'anyone' | 'admins'

type Policy = { creation: Creation; admin: boolean; staff: boolean; create: boolean }

localStorage.removeItem('iq:policy')

export const policy = reactive<Policy>({ creation: 'admins', admin: false, staff: false, create: false })

export const creationModes: { value: Creation; label: string; hint: string }[] = [
  { value: 'anyone', label: 'Anyone can create', hint: 'Up to the limits below, which you can change per person' },
  { value: 'admins', label: 'Only admins', hint: 'People get servers when staff make them one' },
]

export const canCreate = computed(() => policy.create)
