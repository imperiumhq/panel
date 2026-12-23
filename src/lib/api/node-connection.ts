import { api } from './client'
import type { Proof } from './proof'

const at = (id: string, rest: string) => `/admin/nodes/${encodeURIComponent(id)}${rest}`

export const connectionApi = {
  changeKey: (id: string) => api.post<unknown>(at(id, '/key')),
  acceptCertificate: (id: string, fingerprint: string, proof: Proof) => api.post<unknown>(at(id, '/certificate'), { fingerprint, ...proof }),
  allowHttp: (id: string, allowed: boolean) => api.put<unknown>(at(id, '/plain-http'), { allowed }),
  allowPasswords: (id: string, unencrypted: boolean) => api.put<unknown>(at(id, '/sftp-passwords'), { unencrypted }),
}
