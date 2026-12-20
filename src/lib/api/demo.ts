import { reactive } from 'vue'
import { api } from './client'
import type { Signin } from './server'

type Info = { demo: boolean; username: string; password: string; nextResetAt: string; resetEveryMinutes: number }

export const demo = reactive({ on: false, username: '', password: '', nextResetAt: 0 })

export async function loadDemo() {
  try {
    const r = await api.get<Info>('/demo', undefined, { quiet401: true })
    demo.on = !!r.demo
    demo.username = r.username
    demo.password = r.password
    demo.nextResetAt = Date.parse(r.nextResetAt)
  } catch {
    demo.on = false
  }
}

export const enterDemo = () => api.post<Signin>('/demo/enter', {}, { quiet401: true })

export const readOnly = (e: unknown) => !!e && typeof e === 'object' && (e as { code?: string }).code === 'demo_read_only'
