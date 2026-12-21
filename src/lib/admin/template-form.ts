import type { TemplateDefaults, TemplateOrigin } from '../api/contract'
import { brokenJson, doneIn, doneOut, parsersIn, parsersOut, type Parser } from './template-config'
import { checkValue } from './template-rules'

export type ApiVariable = { env: string; name: string; description: string; defaultValue: string; rules: string; userViewable: boolean; userEditable: boolean }
export type FullTemplate = {
  id: string
  uuid: string
  game: string
  software: string
  name: string
  description: string
  author: string
  imported: boolean
  images: { label: string; image: string }[]
  startup: string
  stop: string
  configFiles: Record<string, unknown>
  configStartup: Record<string, unknown>
  configLogs: Record<string, unknown>
  installImage: string | null
  installEntrypoint: string | null
  installScript: string | null
  features: string[]
  fileDenylist: string[]
  runAs: string | null
  enabled: boolean
  defaults: TemplateDefaults
  origin: TemplateOrigin | null
  updateUrl: string | null
  variables: ApiVariable[]
  servers: number
  createdAt: string
  updatedAt: string
  use?: { servers: number; startup: number; images: Record<string, number> }
}

export type VarForm = ApiVariable & { key: number; was: string }
export type ImageForm = { key: number; label: string; image: string }
export type TemplateForm = {
  game: string
  software: string
  name: string
  description: string
  author: string
  images: ImageForm[]
  startup: string
  stop: string
  done: string
  stripAnsi: boolean
  files: Parser[]
  logs: string
  installImage: string
  installEntrypoint: string
  installScript: string
  features: string[]
  denylist: string
  runAs: string
  memory: number | ''
  cpu: number | ''
  disk: number | ''
  variables: VarForm[]
}

let keys = 0
export const newKey = () => ++keys

const pretty = (v: Record<string, unknown>) => (Object.keys(v).length ? JSON.stringify(v, null, 2) : '')

export const blankTemplate = (): FullTemplate => ({
  id: 'new',
  uuid: '',
  game: '',
  software: '',
  name: '',
  description: '',
  author: '',
  imported: false,
  images: [],
  startup: '',
  stop: '^C',
  configFiles: {},
  configStartup: {},
  configLogs: {},
  installImage: null,
  installEntrypoint: null,
  installScript: null,
  features: [],
  fileDenylist: [],
  runAs: null,
  enabled: true,
  defaults: {},
  origin: null,
  updateUrl: null,
  variables: [],
  servers: 0,
  createdAt: '',
  updatedAt: '',
})

export function toForm(t: FullTemplate): TemplateForm {
  return {
    game: t.game,
    software: t.software,
    name: t.name,
    description: t.description,
    author: t.author,
    images: (t.images.length ? t.images : [{ label: '', image: '' }]).map((i) => ({ key: newKey(), label: i.label, image: i.image })),
    startup: t.startup,
    stop: t.stop,
    done: doneIn(t.configStartup),
    stripAnsi: t.configStartup.strip_ansi === true,
    files: parsersIn(t.configFiles),
    logs: pretty(t.configLogs),
    installImage: t.installImage ?? '',
    installEntrypoint: t.installEntrypoint ?? '',
    installScript: t.installScript ?? '',
    features: [...t.features],
    denylist: t.fileDenylist.join('\n'),
    runAs: t.runAs ?? '',
    memory: t.defaults.memoryMiB ?? '',
    cpu: t.defaults.cpuPct ?? '',
    disk: t.defaults.diskMiB ?? '',
    variables: t.variables.map((v) => ({ ...v, key: newKey(), was: v.env })),
  }
}

export function parseObject(text: string): Record<string, unknown> | null {
  if (!text.trim()) return {}
  try {
    const v: unknown = JSON.parse(text)
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}

const bare = (f: TemplateForm) => ({ ...f, images: f.images.map(({ label, image }) => ({ label, image })), variables: f.variables.map(({ key: _, ...v }) => v) })
export const sameForm = (a: TemplateForm, b: TemplateForm) => JSON.stringify(bare(a)) === JSON.stringify(bare(b))

export function toBody(f: TemplateForm, t: FullTemplate) {
  const was = toForm(t)
  const same = (k: keyof TemplateForm) => JSON.stringify(bare(was)[k]) === JSON.stringify(bare(f)[k])
  const pick = <T>(k: keyof TemplateForm, stored: T, made: () => T): T => (same(k) ? stored : made())
  const startup = doneOut(f.done, t.configStartup)
  if (!same('stripAnsi')) {
    if (f.stripAnsi) startup.strip_ansi = true
    else delete startup.strip_ansi
  }
  const { memoryMiB: _m, cpuPct: _c, diskMiB: _d, ...rest } = t.defaults
  return {
    game: f.game.trim(),
    software: f.software.trim(),
    name: f.name.trim(),
    description: f.description,
    author: f.author,
    images: pick('images', t.images, () => f.images.filter((i) => i.image.trim()).map((i) => ({ label: i.label.trim() || i.image.trim(), image: i.image.trim() }))),
    startup: f.startup,
    stop: f.stop,
    configFiles: pick('files', t.configFiles, () => parsersOut(f.files)),
    configStartup: startup,
    configLogs: pick('logs', t.configLogs, () => parseObject(f.logs) ?? t.configLogs),
    installImage: pick('installImage', t.installImage, () => f.installImage.trim() || null),
    installEntrypoint: pick('installEntrypoint', t.installEntrypoint, () => f.installEntrypoint.trim() || null),
    installScript: pick('installScript', t.installScript, () => f.installScript || null),
    features: f.features,
    fileDenylist: pick('denylist', t.fileDenylist, () => f.denylist.split(/\r?\n/).filter((l) => l.trim() !== '')),
    runAs: f.runAs.trim() || null,
    defaults: { ...rest, ...(f.memory ? { memoryMiB: f.memory } : {}), ...(f.cpu ? { cpuPct: f.cpu } : {}), ...(f.disk ? { diskMiB: f.disk } : {}) },
    variables: f.variables.map(({ key: _, was: before, ...v }) => ({ ...v, name: v.name.trim() || v.env, ...(before && before !== v.env ? { was: before } : {}) })),
  }
}

export const filled = ['SERVER_MEMORY', 'SERVER_PORT', 'SERVER_IP']
const reserved = [...filled, 'ENV', 'HOME', 'USER', 'STARTUP', 'SERVER_UUID', 'UUID']

export const usedIn = (text: string) => [...text.matchAll(/\{\{\s*([^}]*?)\s*\}\}/g)].map((m) => m[1]!.replace(/^(server\.build\.)?env\./, ''))

export function envProblem(v: VarForm, all: readonly VarForm[]) {
  if (!v.env) return 'Give it a name.'
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(v.env)) return 'Use letters, numbers and _, and do not start with a number.'
  if (all.some((x) => x !== v && x.env === v.env)) return 'Another variable has this name.'
  if (v.was !== v.env && reserved.includes(v.env)) return 'The panel fills this one in by itself.'
  return ''
}

export type Problems = { general: Record<string, string>; variables: Record<number, string>; defaults: Record<number, string>; unknown: string[]; files: boolean }

export function problemsIn(f: TemplateForm): Problems {
  const general: Record<string, string> = {}
  if (!f.name.trim()) general.name = 'Give it a name.'
  if (!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(f.game.trim())) general.game = f.game.trim() ? 'Use lowercase letters, numbers and dashes.' : 'Pick a game.'
  if (!/^[a-z0-9][a-z0-9_.-]{0,39}$/.test(f.software.trim())) general.software = 'Use lowercase letters, numbers, dots and dashes.'
  if (!f.images.some((i) => i.image.trim())) general.images = 'Add at least one image.'
  const labels = f.images.filter((i) => i.image.trim()).map((i) => i.label.trim() || i.image.trim())
  if (new Set(labels).size !== labels.length) general.images = 'Two images have the same label.'
  if (!f.startup.trim()) general.startup = 'Add a start command.'
  if (f.runAs.trim() && !/^\d{1,10}(:\d{1,10})?$/.test(f.runAs.trim())) general.runAs = 'Use a number, or two with a colon, like 988:988.'
  if (parseObject(f.logs) === null) general.logs = 'This is not a complete JSON object.'
  for (const k of ['memory', 'cpu', 'disk'] as const) if (f[k] !== '' && (!Number.isInteger(f[k]) || Number(f[k]) < 1)) general[k] = 'Use a whole number above 0, or leave it empty.'
  const variables: Record<number, string> = {}
  const defaults: Record<number, string> = {}
  for (const v of f.variables) {
    const e = envProblem(v, f.variables)
    if (e) variables[v.key] = e
    const d = checkValue(v.rules, v.defaultValue)
    if (d) defaults[v.key] = d
  }
  const names = f.variables.map((v) => v.env)
  const unknown = [...new Set(usedIn(f.startup))].filter((e) => e && !filled.includes(e) && !names.includes(e))
  const twice = f.files.map((x) => x.file.trim()).filter((x, i, all) => all.indexOf(x) !== i)
  return { general, variables, defaults, unknown, files: f.files.some((p) => !p.file.trim() || p.find.some(brokenJson)) || twice.length > 0 }
}

export const blocks = (p: Problems) => Object.keys(p.general).length > 0 || Object.keys(p.variables).length > 0 || p.files

export function reach(f: TemplateForm, t: FullTemplate) {
  if (!t.use?.servers) return { all: 0, start: 0, lost: [] as string[] }
  const body = toBody(f, t)
  const before = toBody(toForm(t), t)
  const quiet = new Set(['name', 'description', 'author', 'images', 'startup', 'configLogs', 'defaults', 'game', 'software'])
  const all = (Object.keys(body) as (keyof typeof body)[]).some((k) => !quiet.has(k) && JSON.stringify(body[k]) !== JSON.stringify(before[k]))
  let start = body.startup.trim() !== before.startup.trim() ? t.use.startup : 0
  for (const i of before.images) {
    const next = body.images.find((x) => x.label === i.label)
    if (next && next.image !== i.image && !body.images.some((x) => x.image === i.image)) start = Math.max(start, t.use.images[i.image] ?? 0)
  }
  const kept = new Set(f.variables.map((v) => v.was).filter(Boolean))
  return { all: all ? t.use.servers : 0, start, lost: t.variables.filter((v) => !kept.has(v.env)).map((v) => v.name) }
}
