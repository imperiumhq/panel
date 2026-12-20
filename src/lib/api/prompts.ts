import { api } from './client'
import { filesApi } from './server'

const s = (id: string) => `/servers/${encodeURIComponent(id)}`

export type PromptRule = { id: string; games: string[] | 'any'; patterns: string[]; flags: string; whileRunning: boolean }
export type SecretKey = 'gslt' | 'cfx_license' | 'rcon_password' | 'rustmaps_key' | 'companion_token' | 'steam_web_key' | 'curseforge_key'
export type StartupImage = { label: string; image: string }

export const promptsApi = {
  list: (id: string) => api.get<PromptRule[]>(`${s(id)}/prompts`, undefined, { quiet401: true }),
  dismiss: (id: string, prompt: string, hours?: number) => api.post<{ prompt: string; until: string | null }>(`${s(id)}/prompts/${prompt}/dismiss`, hours ? { hours } : {}),
  setSecret: (id: string, key: SecretKey, value: string) => api.put<{ key: string; label: string; set: boolean; variable: string | null }>(`${s(id)}/secrets/${key}`, { value }),
  clearSecret: (id: string, key: SecretKey) => api.del<void>(`${s(id)}/secrets/${key}`),
  acceptEula: (id: string) => filesApi.write(id, 'eula.txt', 'eula=true\n'),
  images: (id: string) => api.get<{ image: string; images: StartupImage[] }>(`${s(id)}/startup`),
  setImage: (id: string, image: string) => api.put<StartupImage>(`${s(id)}/startup/image`, { image }),
}

export function javaImage(list: StartupImage[], version: number) {
  const re = new RegExp(`(java|jdk|jre|temurin|openjdk)[^0-9]*[_:\\- ]?${version}(?!\\d)`, 'i')
  return list.find((x) => re.test(x.label) || re.test(x.image)) ?? list.find((x) => new RegExp(`[:_\\-]${version}(?!\\d)`).test(x.image))
}
