export type Find = [key: string, text: string, json?: true]
export type Parser = { file: string; parser: string; find: Find[]; rest?: Record<string, unknown> }

type Bag = Record<string, unknown>
const isBag = (v: unknown): v is Bag => !!v && typeof v === 'object' && !Array.isArray(v)

export const parserNames = ['properties', 'yaml', 'json', 'ini', 'toml', 'xml', 'file']

export function parsersIn(files: unknown): Parser[] {
  if (!isBag(files)) return []
  return Object.entries(files).map(([file, v]) => {
    const { parser, find, ...rest } = isBag(v) ? v : {}
    const odd = find !== undefined && !isBag(find)
    return {
      file,
      parser: typeof parser === 'string' && parser ? parser : 'file',
      find: isBag(find) ? Object.entries(find).map(([k, x]): Find => (typeof x === 'string' ? [k, x] : [k, JSON.stringify(x), true])) : [],
      ...(odd || Object.keys(rest).length ? { rest: odd ? { ...rest, find } : rest } : {}),
    }
  })
}

function valueOf([, text, json]: Find): unknown {
  if (!json) return text
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

export function parsersOut(list: readonly Parser[]) {
  return Object.fromEntries(list.filter((p) => p.file.trim()).map((p) => [p.file, { parser: p.parser, find: Object.fromEntries(p.find.filter(([k]) => k.trim()).map((f) => [f[0], valueOf(f)])), ...p.rest }]))
}

export const brokenJson = (f: Find) => {
  if (!f[2]) return false
  try {
    JSON.parse(f[1])
    return false
  } catch {
    return true
  }
}

const texts = (done: unknown) => (typeof done === 'string' ? [done] : Array.isArray(done) ? done.filter((x): x is string => typeof x === 'string') : [])

export const doneIn = (startup: unknown) => texts(isBag(startup) ? startup.done : undefined).join('\n')

export function doneOut(text: string, before: unknown): Bag {
  const was = isBag(before) ? before : {}
  if (text === doneIn(was)) return { ...was }
  const lines = text.split(/\r?\n/).filter((l) => l !== '')
  return { ...was, done: lines.length === 1 ? lines[0]! : lines }
}
