import { startAuthentication } from '@simplewebauthn/browser'
import { accountApi } from './account'
import { api } from './client'
import type { Me } from './contract'

export type NodeProof = { password: string } | { passkey: unknown }

const at = (id: string, rest: string) => `/admin/nodes/${encodeURIComponent(id)}${rest}`

export const connectionApi = {
  changeKey: (id: string) => api.post<unknown>(at(id, '/key')),
  acceptCertificate: (id: string, fingerprint: string, proof: NodeProof) => api.post<unknown>(at(id, '/certificate'), { fingerprint, ...proof }),
  allowHttp: (id: string, allowed: boolean) => api.put<unknown>(at(id, '/plain-http'), { allowed }),
  allowPasswords: (id: string, unencrypted: boolean) => api.put<unknown>(at(id, '/sftp-passwords'), { unencrypted }),
}

export async function proofWays() {
  const [me, keys] = await Promise.all([api.get<Me>('/me'), accountApi.passkeys()])
  return { password: me.hasPassword, passkey: keys.length > 0 }
}

export async function provePasskey(): Promise<NodeProof> {
  const optionsJSON = await api.post<Parameters<typeof startAuthentication>[0]['optionsJSON']>('/admin/nodes/confirm')
  return { passkey: await startAuthentication({ optionsJSON }) }
}
