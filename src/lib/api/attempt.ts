import { toast } from '../toast'
import { ApiError, message, titleFor } from './client'

export async function attempt<T>(title: string, work: () => Promise<T>, fields?: Record<string, string>): Promise<T | null> {
  if (fields) for (const k of Object.keys(fields)) delete fields[k]
  try {
    return await work()
  } catch (e) {
    if (fields && e instanceof ApiError && e.field) fields[e.field] = e.message
    toast({ title: titleFor(e, title), body: message(e), tone: 'bad' }, 6000)
    return null
  }
}
