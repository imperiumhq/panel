import { reactive } from 'vue'
import { size } from '../data'
import { sendParts, waitMs, type Step } from '../parts'
import { batches, bundleName, joined, nameOf, partsOf, type Sending } from '../paths'
import { saveLink } from '../save'
import { toast } from '../toast'
import { api, ApiError, message, nodeDown, titleFor } from './client'
import type { FileTask } from './contract'
import { dirPath, loadFolder } from './files'
import { samePanel } from './relay'
import { filesApi } from './server'

const s = (id: string) => `/servers/${encodeURIComponent(id)}/files`

export type Found = { path: string; directory: boolean; bytes: number; matches: number }
export type Trashed = { id: string; path: string; bytes: number; directory: boolean; deletedAt: string | null }

type Started<T> = T | { task: string; state: 'running' }

export const toolsApi = {
  copy: (id: string, location: string) => api.post<Started<{ path: string | null }>>(`${s(id)}/copy`, { location }),
  chmod: (id: string, root: string, files: { file: string; mode: string }[]) => api.post<{ ok: boolean }>(`${s(id)}/chmod`, { root, files }),
  search: (id: string, root: string, query: string, content: boolean) => api.get<Found[]>(`${s(id)}/search`, { root, query, content: content ? 1 : 0, limit: 200 }),
  sizes: (id: string, root: string) => api.get<{ path: string; bytes: number }[]>(`${s(id)}/sizes`, { root }),
  trash: (id: string) => api.get<Trashed[]>(`${s(id)}/trash`),
  restore: (id: string, item: string) => api.post<{ path: string | null }>(`${s(id)}/trash/${encodeURIComponent(item)}/restore`),
  empty: (id: string) => api.del<{ removed: number }>(`${s(id)}/trash`),
  forget: (id: string, item: string) => api.del<void>(`${s(id)}/trash/${encodeURIComponent(item)}`),
  partsStart: (id: string, path: string, size: number) => api.post<{ id: string; offset: number; part: number; done: boolean }>(`${s(id)}/uploads`, { path, size }),
  partsLook: (id: string, upload: string) => api.get<{ offset: number; size: number; part: number }>(`${s(id)}/uploads/${upload}`),
  partsPut: (id: string, upload: string, offset: number, piece: Blob) => api.put<Step>(`${s(id)}/uploads/${upload}`, piece, { query: { offset } }),
  partsStop: (id: string, upload: string) => api.del<void>(`${s(id)}/uploads/${upload}`),
  erase: (id: string, root: string, files: string[]) => api.post<{ ok: boolean }>(`${s(id)}/delete`, { root, files, trash: false }),
  compress: (id: string, root: string, files: string[], format: string, name?: string) => api.post<Started<{ path: string | null }>>(`${s(id)}/compress`, { root, files, format, name }),
  unpack: (id: string, root: string, file: string) => api.post<Started<{ entries: number | null }>>(`${s(id)}/decompress`, { root, file }),
  pull: (id: string, root: string, url: string, fileName?: string) => api.post<Started<{ path: string | null; bytes: number | null }>>(`${s(id)}/pull`, { root, url, fileName }),
  task: (id: string, task: string) => api.get<FileTask>(`${s(id)}/tasks/${task}`, { wait: 15 }),
}

export type JobKind = 'upload' | 'copy' | 'archive' | 'unpack' | 'pull' | 'bundle'
export type Job = { id: number; server: string; kind: JobKind; name: string; at: string[]; done: number; total: number; state: 'running' | 'failed'; error: string; to?: string[]; stop?: () => void }

const jobs = reactive<Job[]>([])
export const jobsOn = (server: string) => jobs.filter((j) => j.server === server)

let n = 0
function begin(server: string, kind: JobKind, name: string, at: string[], to?: string[]): Job {
  jobs.push({ id: ++n, server, kind, name, at, to, done: 0, total: 0, state: 'running', error: '' })
  return jobs.at(-1)!
}

export function dropJob(j: Job) {
  const i = jobs.findIndex((x) => x.id === j.id)
  if (i >= 0) jobs.splice(i, 1)
}

function failed(j: Job, e: unknown) {
  j.state = 'failed'
  j.error = message(e)
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
const says = (e: unknown, what: string) => toast({ title: titleFor(e, what), body: message(e), tone: 'bad' }, 5200)

type Kept = { server: string; task: string; kind: JobKind; name: string; at: string[]; to?: string[] }
type Sweep = { server: string; at: string[]; name: string; after: number }

const KEPT = 'panel-concept:file-jobs'
const SWEEP = 'panel-concept:file-sweep'

function read<T>(key: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
const write = (key: string, list: unknown[]) => (list.length ? localStorage.setItem(key, JSON.stringify(list.slice(-50))) : localStorage.removeItem(key))
const forget = (task: string) => write(KEPT, read<Kept>(KEPT).filter((k) => k.task !== task))

async function follow(server: string, task: string): Promise<FileTask['result']> {
  for (;;) {
    let t: FileTask
    try {
      t = await toolsApi.task(server, task)
    } catch (e) {
      if (e instanceof ApiError && !nodeDown(e) && e.status !== 0 && e.status < 500) {
        forget(task)
        throw e.status === 404 ? new ApiError(404, 'job_lost', 'The node lost track of this. It may have restarted, so check the files before you try again.') : e
      }
      await wait(4000)
      continue
    }
    if (t.state === 'running') {
      await wait(500)
      continue
    }
    forget(task)
    if (t.state === 'failed') throw new ApiError(502, 'daemon_error', t.error ?? 'The node could not finish that.')
    return t.result
  }
}

async function finish(j: Job, start: Promise<Started<NonNullable<FileTask['result']>>> | string) {
  try {
    let r: FileTask['result']
    if (typeof start === 'string') r = await follow(j.server, start)
    else {
      const first = await start
      if ('task' in first) {
        write(KEPT, [...read<Kept>(KEPT), { server: j.server, task: first.task, kind: j.kind, name: j.name, at: j.at, to: j.to }])
        r = await follow(j.server, first.task)
      } else r = first
    }
    if (j.kind === 'bundle') await hand(j)
    else if (j.kind === 'copy') {
      await putCopy(j.server, r?.path ?? null, j.name, j.at, j.to ?? j.at)
      toast({ title: `Copied ${j.name}`, body: `To ${dirPath(j.to ?? j.at)}` })
    }
    else {
      await loadFolder(j.server, j.at)
      if (j.kind === 'archive') toast({ title: `Made ${nameOf(r?.path ?? j.name)}` })
      if (j.kind === 'unpack') toast({ title: `Unpacked ${j.name}`, body: r?.entries ? `${r.entries} ${r.entries === 1 ? 'item' : 'items'} into ${dirPath(j.at)}` : undefined })
      if (j.kind === 'pull') toast({ title: `Downloaded ${nameOf(r?.path ?? j.name)}`, body: r?.bytes ? `${size(r.bytes)} into ${dirPath(j.at)}` : undefined })
    }
    dropJob(j)
  } catch (e) {
    failed(j, e)
  }
}

async function putCopy(server: string, made: string | null, name: string, from: string[], to: string[]) {
  const same = from.join('/') === to.join('/')
  try {
    if (same) return
    if (!made) throw new ApiError(502, 'daemon_error', 'The node did not say where the copy is.')
    await filesApi.rename(server, '/', [{ from: joined(made), to: joined(...to, name) }])
  } finally {
    await Promise.all([loadFolder(server, from), ...(same ? [] : [loadFolder(server, to)])])
  }
}

async function hand(j: Job) {
  const { url } = await filesApi.downloadUrl(j.server, `/${joined(...j.at, j.name)}`)
  saveLink(samePanel(url))
  write(SWEEP, [...read<Sweep>(SWEEP), { server: j.server, at: j.at, name: j.name, after: Date.now() + 90_000 }])
  setTimeout(sweep, 91_000)
}

async function sweep() {
  for (const x of read<Sweep>(SWEEP).filter((k) => k.after <= Date.now())) {
    const gone = await toolsApi.erase(x.server, dirPath(x.at), [x.name]).then(
      () => true,
      (e) => e instanceof ApiError && !nodeDown(e) && ![0, 401, 409].includes(e.status),
    )
    if (gone) write(SWEEP, read<Sweep>(SWEEP).filter((k) => k.name !== x.name || k.server !== x.server))
  }
}

export const isBundle = (server: string, at: string[], name: string) => read<Sweep>(SWEEP).some((x) => x.server === server && x.name === name && x.at.join('/') === at.join('/'))

export const makeArchive = (server: string, at: string[], names: string[], format: string, name: string) => finish(begin(server, 'archive', name || (names.length === 1 ? names[0]! : `${names.length} items`), at), toolsApi.compress(server, dirPath(at), names, format, name || undefined))

export const unpack = (server: string, at: string[], name: string) => finish(begin(server, 'unpack', name, at), toolsApi.unpack(server, dirPath(at), name))

export const pullLink = (server: string, at: string[], url: string, name: string) => finish(begin(server, 'pull', name || nameOf(new URL(url).pathname) || new URL(url).host, at), toolsApi.pull(server, dirPath(at), url, name || undefined))

export function downloadMany(server: string, at: string[], names: string[]) {
  const name = bundleName(names)
  return finish(begin(server, 'bundle', name, at), toolsApi.compress(server, dirPath(at), names, 'zip', name))
}

function post(url: URL, form: FormData, onBytes: (n: number) => void, hook: (stop: () => void) => void) {
  return new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest()
    x.open('POST', url)
    x.upload.onprogress = (e) => onBytes(e.loaded)
    x.onload = () => {
      if (x.status >= 200 && x.status < 300) return resolve()
      let said = ''
      try {
        said = (JSON.parse(x.responseText) as { error?: { message?: string } }).error?.message ?? ''
      } catch {}
      reject(new ApiError(x.status, 'upload', said || (x.status === 413 ? 'The panel is set up to refuse files this big. Upload this one over SFTP.' : 'The node did not take the upload.')))
    }
    x.onerror = () => reject(new ApiError(0, 'network', 'The connection dropped during the upload. Try again.'))
    x.onabort = () => reject(new DOMException('stopped', 'AbortError'))
    hook(() => x.abort())
    x.send(form)
  })
}

const BIG = 32 * 1024 * 1024
const HALF = 'panel-concept:file-parts'
type Half = { server: string; path: string; size: number; modified: number; id: string }

const passing = (e: unknown) => e instanceof ApiError && (e.status === 0 || nodeDown(e) || ([502, 503, 504].includes(e.status) && e.code !== 'daemon_error' && e.code !== 'not_supported') || (e.status === 409 && /still being saved/.test(e.message)))

async function inParts(server: string, path: string, file: File, onBytes: (n: number) => void, stopped: () => boolean): Promise<'done' | 'stopped' | 'whole'> {
  const mine = (h: Half) => h.server === server && h.path === path && h.size === file.size && h.modified === file.lastModified
  const drop = () => write(HALF, read<Half>(HALF).filter((h) => !mine(h)))
  const look = async (id: string) => {
    try {
      return await toolsApi.partsLook(server, id)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'upload_gone') return null
      throw e
    }
  }
  const half = read<Half>(HALF).find(mine)
  const before = half ? await look(half.id) : null
  let at = half && before ? { id: half.id, offset: before.offset, part: before.part } : null
  if (!at) {
    drop()
    try {
      at = await toolsApi.partsStart(server, `/${path}`, file.size)
    } catch (e) {
      if (e instanceof ApiError && (e.code === 'not_supported' || (e.status === 404 && e.code === 'not_found'))) return 'whole'
      throw e
    }
    write(HALF, [...read<Half>(HALF), { server, path, size: file.size, modified: file.lastModified, id: at.id }])
  }
  const { id, offset, part } = at
  const end = await sendParts({
    size: file.size,
    part,
    offset,
    put: (from, to) => toolsApi.partsPut(server, id, from, file.slice(from, to)),
    look: async () => (await look(id))?.offset ?? null,
    passing,
    pause: (misses) => wait(waitMs(misses)),
    stopped,
    onBytes,
  })
  drop()
  if (end === 'stopped') {
    await toolsApi.partsStop(server, id).catch(() => {})
    return 'stopped'
  }
  if (end === 'unsure') {
    const { items } = await filesApi.list(server, dirPath(partsOf(path).slice(0, -1)))
    if (!items.some((x) => x.name === file.name && x.size === file.size)) throw new ApiError(502, 'upload_gone', `The node lost track of ${file.name} at the very end. Send it again.`)
  }
  return 'done'
}

export async function upload(server: string, at: string[], list: Sending[]) {
  if (!list.length) return
  const j = begin(server, 'upload', list.length === 1 ? list[0]!.file.name : `${list.length} files`, at)
  j.total = list.reduce((a, x) => a + x.file.size, 0)
  let stopped = false
  let halt = () => {}
  j.stop = () => {
    stopped = true
    halt()
  }
  let sent = 0
  try {
    const small: Sending[] = []
    let parts = true
    for (const x of list) {
      if (stopped) break
      const started = x.file.size > BIG && parts ? await inParts(server, joined(...at, x.dir, x.file.name), x.file, (n) => (j.done = sent + n), () => stopped) : 'whole'
      if (started === 'done') j.done = sent += x.file.size
      if (started === 'whole') {
        if (x.file.size > BIG) parts = false
        small.push(x)
      }
    }
    for (const b of batches(small)) {
      if (stopped) break
      const { url } = await filesApi.uploadUrl(server, `/${joined(...at, b.dir)}`)
      if (stopped) break
      const form = new FormData()
      for (const f of b.files) form.append('files', f, f.name)
      await post(samePanel(url), form, (got) => (j.done = Math.min(j.total, sent + Math.min(got, b.bytes))), (stop) => (halt = stop))
      sent += b.bytes
      j.done = sent
    }
    dropJob(j)
    toast(stopped ? { title: 'Upload stopped', body: 'Files that were already sent stay on the server.', tone: 'info' } : { title: `Uploaded ${j.name}`, body: `To ${dirPath(at)}` })
  } catch (e) {
    if ((e as Error).name === 'AbortError') {
      dropJob(j)
      toast({ title: 'Upload stopped', body: 'Files that were already sent stay on the server.', tone: 'info' })
    } else failed(j, e)
  } finally {
    j.stop = undefined
    await loadFolder(server, at)
  }
}

type FsEntry = { isFile: boolean; isDirectory: boolean; name: string; file(ok: (f: File) => void, no: (e: unknown) => void): void; createReader(): { readEntries(ok: (l: FsEntry[]) => void, no: (e: unknown) => void): void } }

export async function dropped(data: DataTransfer): Promise<Sending[]> {
  const roots = [...data.items].map((i) => (i.kind === 'file' ? (i.webkitGetAsEntry?.() as FsEntry | null) : null)).filter((x): x is FsEntry => !!x)
  if (!roots.length) return [...data.files].map((file) => ({ file, dir: '' }))
  const out: Sending[] = []
  const walk = async (e: FsEntry, dir: string) => {
    if (e.isFile) return void out.push({ file: await new Promise<File>((ok, no) => e.file(ok, no)), dir })
    const reader = e.createReader()
    for (;;) {
      const some = await new Promise<FsEntry[]>((ok, no) => reader.readEntries(ok, no))
      if (!some.length) return
      for (const x of some) await walk(x, joined(dir, e.name))
    }
  }
  for (const r of roots) await walk(r, '')
  return out
}

export const picked = (list: FileList): Sending[] => [...list].map((file) => ({ file, dir: partsOf(file.webkitRelativePath).slice(0, -1).join('/') }))

export async function moveTo(server: string, from: string[], names: string[], to: string[]) {
  try {
    await filesApi.rename(
      server,
      '/',
      names.map((x) => ({ from: joined(...from, x), to: joined(...to, x) })),
    )
    return true
  } catch (e) {
    says(e, names.length === 1 ? `Could not move ${names[0]}` : 'Could not move everything')
    return false
  } finally {
    await Promise.all([loadFolder(server, from), loadFolder(server, to)])
  }
}

export async function copyTo(server: string, from: string[], names: string[], to: string[]): Promise<boolean | 'later'> {
  let done = 0
  let later = false
  try {
    for (const x of names) {
      const r = await toolsApi.copy(server, `/${joined(...from, x)}`)
      if ('task' in r) {
        later = true
        void finish(begin(server, 'copy', x, from, to), Promise.resolve(r))
      } else await putCopy(server, r.path, x, from, to)
      done++
    }
    return later ? 'later' : true
  } catch (e) {
    says(e, `Could not copy ${names[done]}`)
    return false
  }
}

export async function setMode(server: string, at: string[], names: string[], mode: string) {
  try {
    await toolsApi.chmod(
      server,
      dirPath(at),
      names.map((file) => ({ file, mode })),
    )
    await loadFolder(server, at)
    return true
  } catch (e) {
    says(e, 'Could not change the permissions')
    return false
  }
}

export async function putBack(server: string, paths: string[]) {
  try {
    const all = await toolsApi.trash(server)
    for (const p of paths) {
      const t = all.find((x) => x.path === `/${p}`)
      if (!t) throw new ApiError(404, 'not_found', `${nameOf(p)} is not in the trash any more.`)
      await toolsApi.restore(server, t.id)
    }
    return true
  } catch (e) {
    says(e, 'Could not put it back')
    return false
  } finally {
    await Promise.all([...new Set(paths.map((p) => partsOf(p).slice(0, -1).join('/')))].map((d) => loadFolder(server, partsOf(d))))
  }
}

for (const k of read<Kept>(KEPT)) void finish(begin(k.server, k.kind, k.name, k.at, k.to), k.task)
void sweep()
