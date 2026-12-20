import { reactive, watch } from 'vue'

const KEY = 'iq:setup'

const blank = () => ({
  step: 0,
  reached: 0,
  checks: 'idle' as 'idle' | 'running' | 'done',
  swapFixed: false,
  lang: 'en',
  tz: 'Europe/Berlin',
  admin: { name: '', user: '', email: '', pass: '' },
  domain: '',
  https: 'auto' as 'auto' | 'own' | 'proxy',
  certEmail: '',
  redirect: true,
  mail: 'resend' as 'smtp' | 'resend' | 'skip',
  smtp: { host: '', port: '587', user: '', pass: '', secure: 'starttls' },
  resendKey: '',
  from: '',
  mailTested: false,
  node: { name: 'Falkenstein 1', location: 'eu-central', connected: false },
  server: { template: 'paper', name: 'Survival SMP', memory: 6, port: '25565' },
})

export type SetupState = ReturnType<typeof blank>

const fresh = new URLSearchParams(location.search).has('fresh')
const saved = (() => {
  try {
    return fresh ? null : (JSON.parse(localStorage.getItem(KEY) ?? 'null') as SetupState | null)
  } catch {
    return null
  }
})()

export const setup = reactive<SetupState>({ ...blank(), ...(saved ?? {}) })

watch(setup, (s) => localStorage.setItem(KEY, JSON.stringify(s)), { deep: true })

export function resetSetup() {
  Object.assign(setup, blank())
}
