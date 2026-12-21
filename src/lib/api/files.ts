import { reactive } from 'vue'
import { currentId } from '../app/data'
import { docs } from '../code'
import type { Entry } from '../data'
import { toast } from '../toast'
import { message, titleFor } from './client'
import { samePanel } from './relay'
import { filesApi, type FileItem } from './server'

export const files = reactive({ root: [] as Entry[], loading: false, error: '', server: '' })

const dirPath = (p: string[]) => `/${p.join('/')}`
const ago = (ts: number) => (ts ? Math.max(0, Math.round((Date.now() - ts * 1000) / 60_000)) : 0)

const toEntry = (f: FileItem, was?: Entry): Entry =>
  f.kind === 'directory' ? { name: f.name, dir: true, ago: ago(f.modifiedTs), children: was?.children } : { name: f.name, size: f.size, ago: ago(f.modifiedTs) }

function holder(p: string[]): Entry[] | null {
  let list = files.root
  for (const n of p) {
    const e = list.find((x) => x.name === n && x.dir)
    if (!e) return null
    e.children ??= []
    list = e.children
  }
  return list
}

export async function loadDir(p: string[]) {
  const id = currentId.value
  if (files.server !== id) {
    files.root = []
    files.server = id
  }
  files.loading = true
  files.error = ''
  try {
    const r = await filesApi.list(id, dirPath(p))
    if (currentId.value !== id) return
    const at = holder(p)
    if (!at) return
    const next = r.items.map((f) => toEntry(f, at.find((e) => e.name === f.name)))
    at.splice(0, at.length, ...next)
  } catch (e) {
    files.error = message(e)
  } finally {
    files.loading = false
  }
}

export async function readFile(full: string) {
  const name = full.split('/').at(-1)!
  try {
    const r = await filesApi.read(currentId.value, `/${full}`)
    docs[full] = { path: full, name, original: r.content, text: r.content, readonly: name.endsWith('.log') }
    return true
  } catch (e) {
    toast({ title: titleFor(e, `Could not open ${name}`), body: message(e), tone: 'bad' }, 5200)
    return false
  }
}

export async function writeFile(full: string, content: string) {
  try {
    await filesApi.write(currentId.value, `/${full}`, content)
    return true
  } catch (e) {
    toast({ title: titleFor(e, `Could not save ${full.split('/').at(-1)}`), body: message(e), tone: 'bad' }, 5200)
    return false
  }
}

async function attempt(fn: () => Promise<unknown>, fail: string, p: string[]) {
  try {
    await fn()
    await loadDir(p)
    return true
  } catch (e) {
    toast({ title: titleFor(e, fail), body: message(e), tone: 'bad' }, 5200)
    return false
  }
}

export const removeFiles = (p: string[], names: string[]) => attempt(() => filesApi.remove(currentId.value, dirPath(p), names), names.length === 1 ? `Could not delete ${names[0]}` : 'Could not delete those files', p)

export const makeFolder = (p: string[], name: string) => attempt(() => filesApi.folder(currentId.value, dirPath(p), name), `Could not make ${name}`, p)

export const archive = (p: string[], names: string[]) => attempt(() => filesApi.compress(currentId.value, dirPath(p), names), 'Could not make the archive', p)

export const renameFile = (p: string[], from: string, to: string) => attempt(() => filesApi.rename(currentId.value, dirPath(p), [{ from, to }]), `Could not rename ${from}`, p)

export async function uploadFiles(p: string[], list: File[]) {
  return attempt(
    async () => {
      const { url } = await filesApi.uploadUrl(currentId.value, dirPath(p))
      const form = new FormData()
      for (const f of list) form.append('files', f, f.name)
      const res = await fetch(samePanel(url), { method: 'POST', body: form })
      if (!res.ok) throw new Error('The node did not take the upload.')
    },
    list.length === 1 ? `Could not upload ${list[0]!.name}` : 'Could not upload those files',
    p,
  )
}

export async function download(full: string) {
  try {
    const { url } = await filesApi.downloadUrl(currentId.value, `/${full}`)
    window.open(samePanel(url), '_blank', 'noopener')
  } catch (e) {
    toast({ title: titleFor(e, `Could not download ${full.split('/').at(-1)}`), body: message(e), tone: 'bad' }, 5200)
  }
}
