import { startAuthentication } from '@simplewebauthn/browser'
import { accountApi } from './account'
import { api } from './client'
import type { Me } from './contract'

export type Proof = { password: string } | { passkey: unknown } | { code: string }

export async function proofWays() {
  const [me, keys] = await Promise.all([api.get<Me>('/me'), accountApi.passkeys()])
  return { password: me.hasPassword, passkey: keys.length > 0, code: me.twoFactor }
}

export async function provePasskey(at: string): Promise<Proof> {
  const optionsJSON = await api.post<Parameters<typeof startAuthentication>[0]['optionsJSON']>(at)
  return { passkey: await startAuthentication({ optionsJSON }) }
}
