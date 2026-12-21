import { ref } from 'vue'
import { api } from './client'
import type { AuthMethods } from './contract'

const none: AuthMethods = { password: true, passkey: true, oauth: [], sso: [], registration: 'off', setup: false, captcha: null }

export const methods = ref<AuthMethods | null>(null)
let asking: Promise<AuthMethods> | null = null

export function loadMethods() {
  asking ??= api
    .get<AuthMethods>('/auth/methods', undefined, { quiet401: true })
    .catch(() => none)
    .then((m) => (methods.value = m))
    .finally(() => (asking = null))
  return asking
}
