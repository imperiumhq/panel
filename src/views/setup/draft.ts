import { computed, reactive } from 'vue'
import { applyBrand, brand } from '../../lib/brand'
import { ApiError, message } from '../../lib/api/client'
import { adminApi, type ApiDestination, type ApiLocation, type ApiNode, type ApiSettings, type ApiTemplate } from '../../lib/api/admin'
import type { BrandingSettings, LoginStyle, SetupStepId } from '../../lib/api/contract'
import { loadSetup } from '../../lib/api/setup'
import { cloudConfig, cloudOf, keySaved } from '../../lib/storage-form'

type Mail = { provider: 'resend' | 'smtp'; from: string; replyTo: string; host: string; port: number; secure: 'tls' | 'starttls' | 'none'; user: string; password: string; key: string }

export const have = reactive({ ready: false, error: '', branding: null as BrandingSettings | null, settings: null as ApiSettings | null, nodes: [] as ApiNode[], templates: [] as ApiTemplate[], locations: [] as ApiLocation[], storages: [] as ApiDestination[] })

export const draft = reactive({
  panel: { name: '', logo: '', accent: '', style: 'centered' as LoginStyle },
  access: { signups: 'invite' as ApiSettings['registration'], creation: 'admins' as ApiSettings['creation'] },
  mail: { provider: 'resend', from: '', replyTo: '', host: '', port: 587, secure: 'starttls', user: '', password: '', key: '' } as Mail,
  backups: { where: 'node' as 'node' | 'cloud', cloud: cloudOf() },
  ports: { ip: '', from: 25565, to: 25600, location: '', memory: 0, disk: 0 },
})

export const problem = reactive({ field: '', text: '' })

export function clearProblem() {
  problem.field = ''
  problem.text = ''
}

export const problemIn = (name: string) => (problem.field.startsWith('destinations.') && problem.field.endsWith(`.${name}`) ? problem.text : '')
export const problemAt = (...fields: string[]) => (fields.includes(problem.field) ? problem.text : '')

export async function attempt<T>(f: () => Promise<T>): Promise<T | null> {
  clearProblem()
  try {
    return await f()
  } catch (e) {
    problem.field = (e instanceof ApiError && e.field) || ''
    problem.text = message(e)
    return null
  }
}

const isIp = (s: string) => /^(\d{1,3}\.){3}\d{1,3}$/.test(s) || (s.includes(':') && /^[0-9a-f:]+$/i.test(s))
export const ipOk = computed(() => isIp(draft.ports.ip.trim()))

export function nodeIp(n: ApiNode) {
  let host = ''
  try {
    host = new URL(n.apiUrl ?? '').hostname.replace(/^\[|\]$/g, '')
  } catch {}
  return [n.fqdn, host].find((a) => isIp(a) && a !== '::1' && !a.startsWith('127.')) ?? ''
}

export const linked = computed(() => have.nodes.filter((n) => n.linked))
export const target = computed(() => linked.value.find((n) => !n.allocations.total) ?? linked.value[0] ?? null)

export async function loadNodes() {
  have.nodes = await adminApi.nodes()
}

export function takeBranding(b: BrandingSettings) {
  have.branding = b
  applyBrand({ name: b.name || 'Imperium', logoUrl: b.logoUrl || null, accent: b.accent || null, hideAttribution: brand.hideAttribution, login: b.login })
}

function fillMail(s: ApiSettings) {
  const m = s.mail
  const fresh = !m.host && !m.password.set
  Object.assign(draft.mail, { provider: m.provider, from: m.from, replyTo: m.replyTo, host: m.host, port: m.port, secure: fresh ? 'starttls' : m.secure, user: m.user, password: '', key: '' })
}

export async function loadAll() {
  have.ready = false
  have.error = ''
  clearProblem()
  try {
    const [, b, s, nodes, templates, locations, storages] = await Promise.all([loadSetup(), adminApi.branding(), adminApi.settings(), adminApi.nodes(), adminApi.templates(), adminApi.locations(), adminApi.destinations()])
    takeBranding(b)
    Object.assign(have, { settings: s, nodes, templates, locations, storages })
    draft.panel = { name: b.name, logo: b.logoUrl, accent: b.accent, style: b.login.style }
    draft.access = { signups: s.registration, creation: s.creation }
    fillMail(s)
    Object.assign(draft.backups.cloud, cloudOf(cloudSaved.value))
    draft.backups.where = cloudSaved.value?.isDefault ? 'cloud' : 'node'
    Object.assign(draft.ports, { ip: '', from: 25565, to: 25600, location: locations[0]?.id ?? '', memory: 0, disk: 0 })
    have.ready = true
  } catch (e) {
    have.error = message(e)
  }
}

export async function saveMail() {
  const m = draft.mail
  const own = m.provider === 'smtp' ? { host: m.host.trim(), port: m.port, secure: m.secure, user: m.user.trim(), ...(m.password ? { password: m.password } : {}) } : m.key.trim() ? { key: m.key.trim() } : {}
  const s = await attempt(() => adminApi.saveSettings({ mail: { provider: m.provider, from: m.from.trim(), replyTo: m.replyTo.trim(), ...own } }))
  if (!s) return false
  have.settings = s
  m.password = ''
  m.key = ''
  return true
}

export const mailReady = computed(() => {
  const m = draft.mail
  if (!m.from.trim()) return false
  return m.provider === 'smtp' ? !!m.host.trim() && m.port > 0 : !!m.key.trim() || !!have.settings?.mail.key.set
})

export const cloudSaved = computed(() => have.storages.find((d) => d.isDefault && d.kind !== 'local') ?? have.storages.find((d) => d.kind !== 'local') ?? null)
export const cloudReady = computed(() => {
  const c = draft.backups.cloud
  return !!c.bucket.trim() && !!c.keyId.trim() && (!!c.secret.trim() || keySaved(cloudSaved.value)) && (c.kind === 's3' || !!c.endpoint.trim())
})

export async function saveBackups() {
  const { where, cloud } = draft.backups
  const keep = (d: ApiDestination) => ({ id: d.id, name: d.name, kind: d.kind, isDefault: false })
  const old = where === 'cloud' ? cloudSaved.value : (have.storages.find((d) => d.kind === 'local') ?? null)
  if (where === 'node' && !have.storages.some((d) => d.isDefault && d.kind !== 'local')) return true
  const chosen =
    where === 'node'
      ? { id: old?.id ?? null, name: old?.name ?? 'Node disk', kind: 'local', isDefault: true }
      : { id: old?.id ?? null, name: old?.name ?? (cloud.kind === 'b2' ? 'Backblaze B2' : 'Backup storage'), kind: cloud.kind, isDefault: true, config: { ...(old ? old.config : { keepDaily: 7, keepWeekly: 4, keepMonthly: 0, maxPerServer: 0 }), ...cloudConfig(cloud) } }
  const list = [...have.storages.map((d) => (d.id === old?.id ? chosen : keep(d))), ...(old ? [] : [chosen])]
  const saved = await attempt(() => adminApi.saveDestinations(list))
  if (!saved) return false
  have.storages = saved
  cloud.secret = ''
  return true
}

export const accentOk = computed(() => !draft.panel.accent.trim() || /^#[0-9a-f]{6}$/i.test(draft.panel.accent.trim()))
export const logoOk = computed(() => !draft.panel.logo.trim() || /^https?:\/\/[^\s/]+/i.test(draft.panel.logo.trim()))
export const portsOk = computed(() => draft.ports.from >= 1024 && draft.ports.to <= 65535 && draft.ports.to >= draft.ports.from && draft.ports.to - draft.ports.from < 2000)

async function savePanel() {
  const p = draft.panel
  const b = await attempt(() => adminApi.saveBranding({ name: p.name.trim(), logoUrl: p.logo.trim(), accent: p.accent.trim() }))
  if (!b) return false
  const l = b.login.style === p.style ? b : await attempt(() => adminApi.saveLogin({ style: p.style }))
  if (!l) return false
  takeBranding(l)
  return true
}

async function saveAccess() {
  const s = await attempt(() => adminApi.saveSettings({ registration: draft.access.signups, creation: draft.access.creation }))
  if (s) have.settings = s
  return !!s
}

async function saveNode() {
  const n = target.value
  if (!n) return false
  const p = draft.ports
  const done = await attempt(async () => {
    const more = {
      ...(!n.location && p.location ? { locationId: p.location } : {}),
      ...(!n.memoryMiB && p.memory > 0 ? { memoryMiB: Math.round(p.memory * 1024) } : {}),
      ...(!n.diskMiB && p.disk > 0 ? { diskMiB: Math.round(p.disk * 1024) } : {}),
    }
    if (Object.keys(more).length) await adminApi.updateNode(n.id, more)
    if (!n.allocations.total) await adminApi.addAllocations(n.id, { ip: p.ip.trim(), ports: `${p.from}-${p.to}` })
    await loadNodes()
    return true
  })
  return !!done
}

export const saveStep: Record<SetupStepId, () => Promise<boolean>> = {
  panel: savePanel,
  access: saveAccess,
  email: saveMail,
  node: saveNode,
  backups: saveBackups,
  games: async () => true,
}

export const stepReady: Record<SetupStepId, () => boolean> = {
  panel: () => !!draft.panel.name.trim() && accentOk.value && logoOk.value,
  access: () => true,
  email: () => mailReady.value,
  node: () => {
    const n = target.value
    if (!n) return false
    if ((!n.memoryMiB && !(draft.ports.memory > 0)) || (!n.diskMiB && !(draft.ports.disk > 0))) return false
    return n.allocations.total > 0 || (ipOk.value && portsOk.value)
  },
  backups: () => draft.backups.where === 'node' || cloudReady.value,
  games: () => have.templates.length > 0,
}
