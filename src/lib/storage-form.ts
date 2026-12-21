import type { ApiDestination } from './api/admin'

export type CloudKind = 's3' | 'b2'
export type Cloud = { kind: CloudKind; bucket: string; region: string; endpoint: string; prefix: string; keyId: string; secret: string; pathStyle?: boolean; privateNetwork?: boolean }

export const kindName = { local: 'Node disk', s3: 'S3 compatible', b2: 'Backblaze B2' } as const

export const endpointHint = (kind: CloudKind) => (kind === 'b2' ? 'Shown on the bucket page in Backblaze.' : 'Leave it empty for Amazon S3. Cloudflare R2, MinIO and others need one.')
export const endpointLike = (kind: CloudKind) => (kind === 'b2' ? 's3.eu-central-003.backblazeb2.com' : 's3.amazonaws.com')

export const privateHint = 'Only for storage you run yourself, such as MinIO on a local address.'

const host = (endpoint: string) => endpoint.trim().replace(/^https?:\/\//i, '').split('/')[0] ?? ''

export const knownRegion = (endpoint: string) => (/\.r2\.cloudflarestorage\.com$/i.test(host(endpoint)) ? 'auto' : (/^s3[.-]([a-z0-9-]+)\.(?:backblazeb2|amazonaws|wasabisys)\.com$/i.exec(host(endpoint))?.[1] ?? ''))
export const usualPathStyle = (endpoint: string) => !!host(endpoint) && !/\.amazonaws\.com$/i.test(host(endpoint))

const text = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')
const isSet = (v: unknown) => !!(v && typeof v === 'object' && (v as { set?: boolean }).set)

export const keySaved = (d?: ApiDestination | null) => !!d && ['secretKey', 'secretAccessKey', 'applicationKey', 'key'].some((k) => isSet(d.config[k]))

export const cloudOf = (d?: ApiDestination | null): Cloud => ({
  kind: d?.kind === 's3' ? 's3' : 'b2',
  bucket: text(d?.config.bucket),
  region: text(d?.config.region),
  endpoint: text(d?.config.endpoint),
  prefix: text(d?.config.prefix),
  keyId: text(d?.config.keyId) || text(d?.config.accessKeyId),
  secret: '',
  pathStyle: typeof d?.config.pathStyle === 'boolean' ? d.config.pathStyle : undefined,
  privateNetwork: d?.config.privateNetwork === true,
})

export const cloudConfig = (c: Cloud) => ({
  bucket: c.bucket.trim(),
  region: knownRegion(c.endpoint) || c.region.trim(),
  endpoint: c.endpoint.trim(),
  prefix: c.prefix.trim(),
  keyId: c.keyId.trim(),
  secretKey: c.secret.trim() || { set: true },
  ...(c.pathStyle === undefined ? {} : { pathStyle: c.pathStyle }),
  privateNetwork: c.privateNetwork === true,
})
