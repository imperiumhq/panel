export type Named = { name: string; dir: boolean; size: number; at: number }

export const nameOf = (path: string) => path.split('/').at(-1) ?? ''
export const partsOf = (path: string) => path.split('/').filter(Boolean)
export const joined = (...parts: string[]) => parts.flatMap(partsOf).join('/')
export const parentOf = (path: string) => partsOf(path).slice(0, -1).join('/')

const archives = /\.(zip|tar|tar\.gz|tgz|tar\.zst|tar\.xz|txz|tar\.bz2|tbz2|7z|gz)$/i
export const isArchive = (name: string) => archives.test(name)

const binaries = /\.(jar|db|sqlite3?|dat|dat_old|zip|gz|tgz|zst|xz|txz|bz2|tbz2|7z|rar|tar|mca|mcr|nbt|schem|schematic|litematic|class|exe|dll|so|bin|png|jpe?g|gif|webp|ico|bmp|ogg|mp3|wav|mp4|webm|pdf|ttf|otf|woff2?|pak|vpk|bsp|gma|sav|map|unity3d|ytd|yft|ydr|ymap|ytyp|ybn|rpf)$/i
export const isBinary = (name: string) => binaries.test(name)

export function nameProblem(name: string, taken: string[] = []) {
  const n = name.trim()
  if (!n) return ''
  if (n === '.' || n === '..' || /[/\\]/.test(n)) return "A name can't have slashes in it."
  if (new TextEncoder().encode(n).length > 255) return 'That name is too long.'
  if (taken.includes(n)) return `${n} is already here.`
  return ''
}

export function moveProblem(from: string[], names: string[], to: string[], there: string[]) {
  if (from.join('/') === to.join('/')) return 'They are in this folder already.'
  const target = to.join('/')
  const inside = names.find((n) => {
    const full = joined(from.join('/'), n)
    return target === full || target.startsWith(`${full}/`)
  })
  if (inside) return `${inside} can't go inside itself.`
  const clash = names.filter((n) => there.includes(n))
  if (clash.length === 1) return `${clash[0]} is already in that folder. Rename one of them first.`
  if (clash.length) return `${clash.length} of these are already in that folder. Rename them first.`
  return ''
}

export type SortKey = 'name' | 'size' | 'at'

export function sorted<T extends Named>(list: T[], key: SortKey, down: boolean, sizes: Record<string, number> = {}): T[] {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
  const size = (e: T) => (e.dir ? (sizes[e.name] ?? 0) : e.size)
  const way = down ? -1 : 1
  return [...list].sort((a, b) => {
    if (a.dir !== b.dir) return a.dir ? -1 : 1
    if (key === 'name') return byName(a, b) * way
    return ((key === 'size' ? size(a) - size(b) : a.at - b.at) || byName(a, b)) * way
  })
}

export const modeText = (mode: number) => (mode & 0o777).toString(8).padStart(3, '0')
export const modeOk = (text: string) => /^[0-7]{3}$/.test(text)

export const who = ['Owner', 'Group', 'Everyone'] as const
export const what = [
  { bit: 4, label: 'Read' },
  { bit: 2, label: 'Write' },
  { bit: 1, label: 'Run' },
] as const

export const hasBit = (text: string, at: number, bit: number) => modeOk(text) && (Number(text[at]) & bit) > 0

export function withBit(text: string, at: number, bit: number, on: boolean) {
  const digits = (modeOk(text) ? text : '000').split('').map(Number)
  digits[at] = on ? digits[at]! | bit : digits[at]! & ~bit
  return digits.join('')
}

const two = (n: number) => String(n).padStart(2, '0')

export function bundleName(names: string[], now = new Date()) {
  const stamp = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`
  const base = names.length === 1 ? names[0]!.replace(/^\.+/, '').slice(0, 100) : 'files'
  return `${base || 'files'}-${stamp}.zip`
}

export type Sending = { file: File; dir: string }
export type Batch = { dir: string; files: File[]; bytes: number }

const BATCH_FILES = 25
const BATCH_BYTES = 64 * 1024 * 1024

export function batches(list: Sending[]): Batch[] {
  const out: Batch[] = []
  const open = new Map<string, Batch>()
  for (const { file, dir } of list) {
    let b = open.get(dir)
    if (!b || b.files.length >= BATCH_FILES || b.bytes + file.size > BATCH_BYTES) {
      b = { dir, files: [], bytes: 0 }
      open.set(dir, b)
      out.push(b)
    }
    b.files.push(file)
    b.bytes += file.size
  }
  return out
}

export function topNames(list: Sending[]) {
  return [...new Set(list.map((x) => (x.dir ? partsOf(x.dir)[0]! : x.file.name)))]
}
