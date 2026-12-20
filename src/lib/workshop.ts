export type WorkshopRow = { id: string; row: string; title: string; updated: number; enabled: boolean; pending: boolean }

export const workshopMax = 250
export const workshopTarget = 'garrysmod/lua/autorun/server/imperium_workshop.lua'

export function parseId(raw: string) {
  const s = raw.trim()
  const m = s.match(/[?&]id=(\d{6,12})/) ?? s.match(/^(\d{6,12})$/)
  return m ? m[1]! : null
}

export const steamDate = (t: number) => new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
