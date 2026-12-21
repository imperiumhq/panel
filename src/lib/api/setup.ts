import { ref } from 'vue'
import { api } from './client'
import type { SetupState, SetupStepId, SetupStepState } from './contract'
import { demo } from './demo'

export const setup = ref<SetupState | null>(null)

export async function loadSetup() {
  setup.value = await api.get<SetupState>('/admin/setup')
  return setup.value
}

export async function saveSetup(b: { steps?: Partial<Record<SetupStepId, SetupStepState>>; state?: 'later' | 'finished' }) {
  setup.value = await api.put<SetupState>('/admin/setup', b)
  return setup.value
}

export async function setupWaiting() {
  if (demo.on) return false
  try {
    return (await loadSetup()).start
  } catch {
    return false
  }
}
