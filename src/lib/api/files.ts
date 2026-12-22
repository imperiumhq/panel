import { reactive, watch } from 'vue'
import type { Doc } from '../docs'
import { anyUnsaved, forgetAll, forNode, putDoc, sameText, wroteDoc } from '../docs'
import { saveLink } from '../save'
import { toast } from '../toast'
import { ApiError, message, titleFor } from './client'
import { samePanel } from './relay'
import { filesApi, type FileItem } from './server'
import { user } from './session'

export type FileEntry = { name: string; dir: boolean; link: boolean; size: number; at: number; mode: number }
export type Folder = { items: FileEntry[]; loaded: boolean; loading: boolean; error: string; turn: number }

const folders = reactive<Record<string, Folder>>({})
const keyOf = (server: string, p: string[]) => JSON.stringify([server, ...p])

export const dirPath = (p: string[]) => `/${p.join('/')}`
export const folderAt = (server: string, p: string[]): Folder | undefined => folders[keyOf(server, p)]

const toEntry = (f: FileItem): FileEntry => ({ name: f.name, dir: f.kind === 'directory', link: f.kind === 'symlink', size: f.size, at: f.modifiedTs * 1000, mode: f.mode })

export async function loadFolder(server: string, p: string[]) {
  const key = keyOf(server, p)
  folders[key] ??= { items: [], loaded: false, loading: false, error: '', turn: 0 }
  const f = folders[key]!
  const turn = ++f.turn
  f.loading = true
  try {
    const r = await filesApi.list(server, dirPath(p))
    if (f.turn !== turn) return
    f.items = r.items.map(toEntry)
    f.loaded = true
    f.error = ''
  } catch (e) {
    if (f.turn !== turn) return
    f.error = message(e)
  } finally {
    if (f.turn === turn) f.loading = false
  }
}

const fail = (e: unknown, what: string) => toast({ title: titleFor(e, what), body: message(e), tone: 'bad' }, 5200)
const nameOf = (path: string) => path.split('/').at(-1)!

export const isMissing = (e: unknown) => e instanceof ApiError && (e.status === 404 || (e.code === 'daemon_error' && /does not exist/.test(e.message)))

export async function readFile(server: string, path: string): Promise<Doc | null> {
  try {
    return putDoc(server, path, (await filesApi.read(server, `/${path}`)).content)
  } catch (e) {
    fail(e, `Could not open ${nameOf(path)}`)
    return null
  }
}

async function onNode(d: Doc) {
  try {
    return (await filesApi.read(d.server, `/${d.path}`)).content
  } catch (e) {
    if (isMissing(e) || (e instanceof ApiError && e.status === 403)) return null
    throw e
  }
}

export async function saveDoc(d: Doc): Promise<'saved' | 'changed' | 'failed'> {
  const text = d.text
  try {
    const now = await onNode(d)
    if (now !== null && !sameText(now, d.original) && !sameText(now, text)) {
      putDoc(d.server, d.path, now)
      return 'changed'
    }
    await filesApi.write(d.server, `/${d.path}`, forNode(d, text))
    wroteDoc(d, text)
    return 'saved'
  } catch (e) {
    fail(e, `Could not save ${d.name}`)
    return 'failed'
  }
}

async function attempt(server: string, p: string[], fn: () => Promise<unknown>, what: string) {
  try {
    await fn()
    await loadFolder(server, p)
    return true
  } catch (e) {
    fail(e, what)
    return false
  }
}

export const removeFiles = (server: string, p: string[], names: string[]) => attempt(server, p, () => filesApi.remove(server, dirPath(p), names), names.length === 1 ? `Could not delete ${names[0]}` : 'Could not delete those files')

export const makeFolder = (server: string, p: string[], name: string) => attempt(server, p, () => filesApi.folder(server, dirPath(p), name), `Could not make ${name}`)

async function writeNew(server: string, p: string[], name: string) {
  const there = await filesApi.list(server, dirPath(p))
  if (there.items.some((f) => f.name === name)) throw new ApiError(409, 'exists', `There is already something called ${name} in this folder. Nothing was changed.`)
  await filesApi.write(server, `${p.length ? dirPath(p) : ''}/${name}`, '')
}

export const makeFile = (server: string, p: string[], name: string) => attempt(server, p, () => writeNew(server, p, name), `Could not make ${name}`)

export const renameFile = (server: string, p: string[], from: string, to: string) => attempt(server, p, () => filesApi.rename(server, dirPath(p), [{ from, to }]), `Could not rename ${from}`)

export async function download(server: string, path: string) {
  try {
    const { url } = await filesApi.downloadUrl(server, `/${path}`)
    saveLink(samePanel(url))
  } catch (e) {
    fail(e, `Could not download ${nameOf(path)}`)
  }
}

let owner = ''
watch(
  () => String(user.value?.id ?? ''),
  (id) => {
    if (!id) return
    if (owner && owner !== id) {
      forgetAll()
      for (const k of Object.keys(folders)) delete folders[k]
    }
    owner = id
  },
  { immediate: true },
)

window.addEventListener('beforeunload', (e) => anyUnsaved() && e.preventDefault())
