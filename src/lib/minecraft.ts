import { reactive } from 'vue'

export const mcColors: { code: string; name: string; hex: string }[] = [
  { code: '0', name: 'Black', hex: '#000000' },
  { code: '1', name: 'Dark blue', hex: '#0000aa' },
  { code: '2', name: 'Dark green', hex: '#00aa00' },
  { code: '3', name: 'Dark aqua', hex: '#00aaaa' },
  { code: '4', name: 'Dark red', hex: '#aa0000' },
  { code: '5', name: 'Dark purple', hex: '#aa00aa' },
  { code: '6', name: 'Gold', hex: '#ffaa00' },
  { code: '7', name: 'Gray', hex: '#aaaaaa' },
  { code: '8', name: 'Dark gray', hex: '#555555' },
  { code: '9', name: 'Blue', hex: '#5555ff' },
  { code: 'a', name: 'Green', hex: '#55ff55' },
  { code: 'b', name: 'Aqua', hex: '#55ffff' },
  { code: 'c', name: 'Red', hex: '#ff5555' },
  { code: 'd', name: 'Light purple', hex: '#ff55ff' },
  { code: 'e', name: 'Yellow', hex: '#ffff55' },
  { code: 'f', name: 'White', hex: '#ffffff' },
]

export const mcFormats: { code: string; name: string; label: string }[] = [
  { code: 'l', name: 'Bold', label: 'B' },
  { code: 'o', name: 'Italic', label: 'I' },
  { code: 'n', name: 'Underline', label: 'U' },
  { code: 'm', name: 'Strikethrough', label: 'S' },
  { code: 'r', name: 'Reset', label: 'R' },
]

export type Run = { text: string; color: string; bold: boolean; italic: boolean; under: boolean; strike: boolean }

export function parseMotd(src: string, base = '#aaaaaa'): Run[][] {
  const hex = Object.fromEntries(mcColors.map((c) => [c.code, c.hex]))
  return src.split('\n').slice(0, 2).map((line) => {
    const runs: Run[] = []
    let s: Omit<Run, 'text'> = { color: base, bold: false, italic: false, under: false, strike: false }
    let buf = ''
    const flush = () => {
      if (buf) runs.push({ text: buf, ...s })
      buf = ''
    }
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!
      const code = line[i + 1]?.toLowerCase()
      if ((ch === '§' || ch === '&') && code && (hex[code] || 'lonmkr'.includes(code))) {
        flush()
        if (hex[code]) s = { color: hex[code]!, bold: false, italic: false, under: false, strike: false }
        else if (code === 'r') s = { color: base, bold: false, italic: false, under: false, strike: false }
        else if (code === 'l') s = { ...s, bold: true }
        else if (code === 'o') s = { ...s, italic: true }
        else if (code === 'n') s = { ...s, under: true }
        else if (code === 'm') s = { ...s, strike: true }
        i++
        continue
      }
      buf += ch
    }
    flush()
    return runs
  })
}

export const visibleLength = (line: string) => line.replace(/[§&][0-9a-fk-or]/gi, '').length

export const toProperty = (motd: string) => motd.replace(/\n/g, '\\n')
export const fromProperty = (value: string) => value.replace(/\\n/g, '\n')

export const logFiles = reactive([
  { name: 'latest.log', size: 184_320, ago: 1 },
  { name: '2026-12-19-3.log.gz', size: 41_200, ago: 600 },
  { name: '2026-12-19-2.log.gz', size: 38_900, ago: 1300 },
  { name: '2026-12-19-1.log.gz', size: 52_400, ago: 2100 },
  { name: '2026-12-18-1.log.gz', size: 61_800, ago: 3600 },
])

export type Problem = { message: string; solutions: string[] }

export const mclogsProblems: Record<string, Problem[]> = {
  'latest.log': [
    { message: 'The plugin "Essentials" could not be loaded because Vault is missing.', solutions: ['Install Vault from Plugins.', 'Or remove Essentials if you no longer use it.'] },
    { message: 'The server is running behind: up to 27 ticks skipped.', solutions: ['Lower the view distance in server.properties.', 'Pre-generate the world with Chunky.'] },
  ],
}
