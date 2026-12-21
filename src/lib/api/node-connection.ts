import { api } from './client'

const at = (id: string, rest: string) => `/admin/nodes/${encodeURIComponent(id)}${rest}`

export const connectionApi = {
  changeKey: (id: string) => api.post<unknown>(at(id, '/key')),
  allowPasswords: (id: string, unencrypted: boolean) => api.put<unknown>(at(id, '/sftp-passwords'), { unencrypted }),
}
