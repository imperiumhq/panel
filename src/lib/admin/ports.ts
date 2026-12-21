export type Port = { id: string; ip: string; alias: string | null; port: number; note: string; dedicated?: boolean; reserved?: boolean; server: { id: string; name: string; main?: boolean; variable?: string | null } | null }
export type PortGroup = { key: string; ip: string; from: number; to: number; alias: string; dedicated: boolean; used: number; ports: Port[] }
export type Range = { from: number; to: number }

const byIp = new Intl.Collator('en', { numeric: true }).compare

export function groupPorts(list: readonly Port[]): PortGroup[] {
  const out: PortGroup[] = []
  for (const p of [...list].sort((a, b) => byIp(a.ip, b.ip) || a.port - b.port)) {
    const alias = p.alias ?? ''
    const dedicated = !!p.dedicated
    const last = out.at(-1)
    const taken = p.server || p.reserved ? 1 : 0
    if (last && last.ip === p.ip && last.alias === alias && last.dedicated === dedicated && last.to === p.port - 1) {
      last.to = p.port
      last.used += taken
      last.ports.push(p)
    } else out.push({ key: `${p.ip}:${p.port}`, ip: p.ip, from: p.port, to: p.port, alias, dedicated, used: taken, ports: [p] })
  }
  return out
}

export const rangeText = (r: Range) => (r.from === r.to ? String(r.from) : `${r.from}-${r.to}`)

export const MOST_PORTS = 2000

export function readPorts(text: string): { ranges: Range[]; bad: string[]; total: number } {
  const ranges: Range[] = []
  const bad: string[] = []
  for (const part of text.replace(/\s*[-\u2013]\s*/g, '-').split(/[\s,]+/).filter(Boolean)) {
    const m = /^(\d{2,5})(?:-(\d{2,5}))?$/.exec(part)
    const from = m ? Number(m[1]) : 0
    const to = m?.[2] ? Number(m[2]) : from
    if (!m || from < 1024 || to > 65535 || to < from) bad.push(part)
    else ranges.push({ from, to })
  }
  return { ranges, bad, total: ranges.reduce((a, r) => a + r.to - r.from + 1, 0) }
}

export const isIp = (v: string) => /^(\d{1,3}\.){3}\d{1,3}$/.test(v) || (v.includes(':') && /^[0-9a-f:.]+$/i.test(v))
