import { reactive } from 'vue'

export type Doc = { server: string; path: string; name: string; original: string; text: string; readonly: boolean; binary: boolean; crlf: boolean; theirs: string | null }
export type Desk = { tabs: string[]; active: string; path: string[] }

const docs = reactive<Record<string, Doc>>({})
const desks = reactive<Record<string, Desk>>({})

const keyOf = (server: string, path: string) => JSON.stringify([server, path])
const under = (path: string, root: string) => path === root || path.startsWith(`${root}/`)
const nameOf = (path: string) => path.split('/').at(-1)!

export const docOf = (server: string, path: string): Doc | undefined => docs[keyOf(server, path)]

export function deskOf(server: string): Desk {
  desks[server] ??= { tabs: [], active: '', path: [] }
  return desks[server]!
}

export function openLater(server: string, path: string) {
  const desk = deskOf(server)
  if (!desk.tabs.includes(path)) desk.tabs.push(path)
  desk.active = path
  desk.path = path.split('/').slice(0, -1)
}

export const isDirty = (d: Doc | undefined) => !!d && d.text !== d.original

export const isPlainText = (content: string) => !content.includes('\0') && !content.includes('\uFFFD')

const onlyCrlf = (content: string) => content.includes('\r\n') && !/(^|[^\r])\n/.test(content)
const toLf = (content: string) => content.replace(/\r\n/g, '\n')

export const sameText = (a: string, b: string) => toLf(a) === toLf(b)
export const forNode = (d: Doc, text: string) => (d.crlf ? toLf(text).replace(/\n/g, '\r\n') : text)

export function putDoc(server: string, path: string, raw: string): Doc {
  const binary = !isPlainText(raw)
  const content = binary ? raw : toLf(raw)
  const was = docOf(server, path)
  if (was && isDirty(was)) {
    if (content === was.text) {
      was.original = content
      was.theirs = null
    } else was.theirs = content === was.original ? null : content
    return was
  }
  docs[keyOf(server, path)] = { server, path, name: nameOf(path), original: content, text: content, readonly: binary || path.endsWith('.log'), binary, crlf: onlyCrlf(raw), theirs: null }
  return docOf(server, path)!
}

export function wroteDoc(d: Doc, content: string) {
  d.original = content
  d.theirs = null
}

export function takeTheirs(d: Doc) {
  if (d.theirs === null) return
  d.text = d.original = d.theirs
  d.theirs = null
}

export function keepMine(d: Doc) {
  if (d.theirs === null) return
  d.original = d.theirs
  d.theirs = null
}

export function closeDoc(server: string, path: string) {
  const desk = deskOf(server)
  const i = desk.tabs.indexOf(path)
  if (i >= 0) desk.tabs.splice(i, 1)
  if (desk.active === path) desk.active = desk.tabs[Math.max(0, i - 1)] ?? ''
  delete docs[keyOf(server, path)]
}

export function forgetPath(server: string, root: string) {
  const known = [...deskOf(server).tabs, ...Object.values(docs).filter((d) => d.server === server).map((d) => d.path)]
  for (const p of new Set(known)) if (under(p, root)) closeDoc(server, p)
}

export function movePath(server: string, from: string, to: string) {
  if (from === to) return
  const next = (p: string) => (under(p, from) ? to + p.slice(from.length) : p)
  const moving = Object.values(docs).filter((d) => d.server === server && under(d.path, from))
  for (const d of moving) delete docs[keyOf(server, d.path)]
  for (const d of moving) {
    const path = next(d.path)
    docs[keyOf(server, path)] = { ...d, path, name: nameOf(path) }
  }
  const desk = deskOf(server)
  desk.tabs = [...new Set(desk.tabs.map(next))]
  desk.active = next(desk.active)
}

export const unsavedOn = (server: string) => Object.values(docs).filter((d) => d.server === server && isDirty(d))

export const unsavedUnder = (server: string, root: string) => unsavedOn(server).filter((d) => under(d.path, root))

export const anyUnsaved = () => Object.values(docs).some(isDirty)

export function forgetAll() {
  for (const k of Object.keys(docs)) delete docs[k]
  for (const k of Object.keys(desks)) delete desks[k]
}

export function forgetServer(server: string) {
  for (const [k, d] of Object.entries(docs)) if (d.server === server) delete docs[k]
  delete desks[server]
}
