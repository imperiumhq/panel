export type Run = { url: string | null; source: string | null; status: string; bytesDone: number; bytesTotal: number | null; filesDone: number | null; filesSkipped: number | null; targetDir: string }

const read = (r: Pick<Run, 'url' | 'source'>) => {
  try {
    return new URL(r.url ?? r.source ?? '')
  } catch {
    return null
  }
}

const plain = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

export const hostOf = (r: Pick<Run, 'url' | 'source'>) => read(r)?.host ?? ''

export function fileOf(r: Pick<Run, 'url' | 'source'>) {
  const u = read(r)
  if (!u) return 'Files'
  const last = plain(u.pathname.replace(/\/+$/, '').split('/').at(-1) ?? '')
  if (r.url) return last || u.host
  return last ? `${last} from ${u.host}` : `Everything on ${u.host}`
}

const files = (n: number) => `${n} ${n === 1 ? 'file' : 'files'}`

export function goingText(r: Run, size: (bytes: number) => string) {
  if (r.source) {
    if (!r.bytesTotal) return 'The node is looking at what is there.'
    if (!r.bytesDone) return `The node is counting the files, ${size(r.bytesTotal)} so far.`
    return `${size(r.bytesDone)} of ${size(r.bytesTotal)}, ${files(r.filesDone ?? 0)} copied.`
  }
  if (r.bytesTotal !== null && r.bytesDone < r.bytesTotal) return `${size(r.bytesDone)} of ${size(r.bytesTotal)}.`
  if (r.bytesDone) return `${size(r.bytesDone)} downloaded. Unpacking it now.`
  return 'The node is downloading it. Big files take a few minutes.'
}

export const pctOf = (r: Run) => (r.source && r.bytesTotal && r.bytesDone ? Math.min(100, Math.floor((r.bytesDone / r.bytesTotal) * 100)) : null)

export const keptText = (r: Run) => (r.filesSkipped ? `${files(r.filesSkipped)} ${r.filesSkipped === 1 ? 'was' : 'were'} there already and stayed as ${r.filesSkipped === 1 ? 'it was' : 'they were'}.` : '')

export function startOver(source: string | null) {
  const u = read({ url: null, source })
  const protocol = u?.protocol.replace(':', '')
  if (!u || (protocol !== 'sftp' && protocol !== 'ftp' && protocol !== 'ftps')) return null
  return { protocol: protocol as 'sftp' | 'ftp' | 'ftps', host: u.hostname.replace(/^\[|\]$/g, ''), path: plain(u.pathname) || '/' }
}

export const inside = (path: string, name: string) => `${path.replace(/\/+$/, '')}/${name}`
export const above = (path: string) => path.replace(/\/+$/, '').replace(/\/[^/]*$/, '') || '/'
