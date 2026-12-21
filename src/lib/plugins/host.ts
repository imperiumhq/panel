import * as Vue from 'vue'
import { markRaw, nextTick, reactive, watch } from 'vue'
import type { IconRole } from '../../components/Ico.vue'
import { iconMap } from '../icon-data'
import { current, currentId } from '../app/data'
import { go as appGo, root } from '../app/route'
import { user } from '../api/session'
import { message } from '../api/client'
import { go as navGo, page, pages as corePages } from '../nav'
import { logs, state as live } from '../runtime'
import { toast } from '../toast'
import { tweaks } from '../tweaks'
import { brand } from '../brand'
import { Bridge, type Channel } from './frame'
import { absolute, pluginsApi, routeFetch, verified } from './http'
import { actions, dropOwner, pages, palette, pluginKey, registries, settings, sidebar, widgets, type ActionEntry, type Mount, type Where } from './registry'
import { readTokens } from './tokens'
import { applyThemes } from './theme'
import { build } from './sdk/api'
import {
  actionSlots,
  areaPermission,
  areas,
  clientCapabilities,
  isFn,
  isPending,
  limits,
  localMethods,
  panelEvents,
  eventPermission,
  routes,
  rpcMethods,
  rpcPermission,
  isAdminItem,
  slotArea,
  validLocalId,
  widgetSlots,
  workMethods,
  type ActionContext,
  type Area,
  type ConfirmInput,
  promptProblem,
  readLink,
  readPrompt,
  type PromptInput,
  type Fn,
  type Kind,
  type Method,
  type PanelEvent,
  type Permission,
  type PluginInfo,
  type PluginsResponse,
  type RenderContext,
  type RpcMethod,
  type ServerInfo,
  type ServerRef,
  type FileTask,
  type Tokens,
} from './sdk/protocol'
import type { Imperium, Off, Render } from './sdk/types'

export type Status = 'loading' | 'ready' | 'failed' | 'stopped'

export type Runtime = {
  info: PluginInfo
  status: Status
  error: string | null
  bg: Bridge | null
  code: Promise<string> | null
  fns: Map<string, (arg: never) => unknown>
  channel: Channel | null
  api: Imperium | null
}

export const ext = reactive({
  loaded: false,
  failedToLoad: false,
  data: null as PluginsResponse | null,
  runtimes: {} as Record<string, Runtime>,
})

class PluginError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

const subs = new Map<Channel, { plugin: string; events: Set<string>; server: string | null }>()

const aliases: Record<string, IconRole> = { note: 'edit', notes: 'edit', pencil: 'edit', user: 'players', person: 'players', chart: 'activity', gear: 'settings', cog: 'settings', bolt: 'sparkle', globe: 'network', book: 'docs', trash: 'trash', heart: 'star' }
export function icon(name: unknown): IconRole {
  if (typeof name !== 'string') return 'plugins'
  if (name in iconMap.lucide) return name as IconRole
  return aliases[name] ?? 'plugins'
}

const has = (rt: Runtime, p: Permission) => rt.info.permissions.includes(p)
const need = (rt: Runtime, p: Permission) => {
  if (!has(rt, p)) throw new PluginError('permission', `${rt.info.name} needs the ${p} permission for that.`)
}
const text = (v: unknown, max: number, field: string) => {
  if (typeof v !== 'string' || !v.trim()) throw new PluginError('invalid', `${field} must be text.`)
  return v.trim().slice(0, max)
}
const opt = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined)
const localId = (v: unknown, field = 'id') => {
  if (!validLocalId(v)) throw new PluginError('invalid', `${field} must be lowercase letters, numbers and dashes.`)
  return v
}
const area = (v: unknown): Area => {
  if (!areas.includes(v as Area)) throw new PluginError('invalid', 'area must be server, admin or account.')
  return v as Area
}
const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

export const scope = reactive({ server: null as string | null, game: null as string | null, plugins: null as string[] | null })

const scopedInfo = (id: string) => {
  const info = ext.runtimes[id]?.info
  return !!info && (!!info.games?.length || !!info.match)
}

export function inServerScope(id: string) {
  if (!scopedInfo(id)) return true
  return scope.server === currentId.value && !!scope.plugins?.includes(id)
}

let scopeSeq = 0

async function loadScope(server: string) {
  const seq = ++scopeSeq
  try {
    const r = await pluginsApi.serverPlugins(server)
    if (seq !== scopeSeq) return
    Object.assign(scope, { server, game: r.game, plugins: r.plugins })
  } catch {
    if (seq === scopeSeq) Object.assign(scope, { server, game: null, plugins: [] })
  }
}

const serverRef = (): ServerRef | null => {
  if (root.value !== null) return null
  const s = current()
  return s ? { id: s.id, name: s.name, game: s.game } : null
}

export const pageParams = reactive<Record<string, Record<string, string>>>({})

export function contextFor(plugin: string, where: Where): RenderContext {
  return { plugin, area: where.area, server: where.area === 'server' ? serverRef() : null, target: where.target, params: { ...(pageParams[pluginKey(plugin, where.target)] ?? {}) } }
}

const scopedTo = (owner: string, a: Area) => (a === 'server' ? () => inServerScope(owner) : undefined)

type Handler = (fn: Fn) => (arg: unknown) => Promise<void>
type Mounter = (where: Where) => Mount | null

function registerDef(rt: Runtime, method: Method, raw: unknown, mount: Mounter, handler: Handler): Off {
  const d = obj(raw)
  const owner = rt.info.id
  const before = opt(d.before, 64)
  const after = before ? undefined : opt(d.after, 64)
  if (method === 'sidebar.add') {
    const a = area(d.area)
    need(rt, areaPermission[a])
    const id = localId(d.id)
    const target = d.page === undefined ? undefined : localId(d.page, 'page')
    const href = opt(d.href, 400)
    if (!target && !href) throw new PluginError('invalid', 'A sidebar item needs a page or an https link.')
    if (href && !/^https:\/\//.test(href)) throw new PluginError('invalid', 'Sidebar links must use https.')
    return sidebar.add({ id: pluginKey(owner, id), label: text(d.label, 40, 'label'), icon: icon(d.icon), area: a, group: opt(d.group, 32) ?? '', before, after, page: target ? pluginKey(owner, target) : undefined, href: target ? undefined : href, visible: scopedTo(owner, a) }, owner)
  }
  if (method === 'pages.add') {
    const a = area(d.area)
    need(rt, areaPermission[a])
    const id = localId(d.id)
    const m = mount({ mode: 'page', target: id, area: a })
    if (!m) throw new PluginError('invalid', 'A page needs a render function.')
    return pages.add({ id: pluginKey(owner, id), area: a, title: text(d.title, 60, 'title'), icon: icon(d.icon), mount: m, visible: scopedTo(owner, a) }, owner)
  }
  if (method === 'widgets.add') {
    if (!widgetSlots.includes(d.slot as never)) throw new PluginError('invalid', `slot must be one of ${widgetSlots.join(', ')}.`)
    const slot = d.slot as (typeof widgetSlots)[number]
    const a = slotArea[slot]
    need(rt, areaPermission[a])
    const id = localId(d.id)
    const m = mount({ mode: 'widget', target: id, area: a })
    if (!m) throw new PluginError('invalid', 'A widget needs a render function.')
    return widgets.add({ id: pluginKey(owner, id), slot, title: opt(d.title, 60), size: d.size === 'half' ? 'half' : 'full', before, after, label: opt(d.title, 60), mount: m, visible: scopedTo(owner, a) }, owner)
  }
  if (method === 'actions.add') {
    if (!actionSlots.includes(d.where as never)) throw new PluginError('invalid', `where must be one of ${actionSlots.join(', ')}.`)
    need(rt, areaPermission[slotArea[d.where as 'player.menu']])
    if (!isFn(d.run)) throw new PluginError('invalid', 'An action needs a run function.')
    const run = handler(d.run)
    return actions.add(
      { id: pluginKey(owner, localId(d.id)), where: 'player.menu', label: text(d.label, 40, 'label'), icon: icon(d.icon), danger: d.danger === true, before: before ?? (after ? undefined : 'ban'), after, run: (ctx: ActionContext) => run(ctx), visible: scopedTo(owner, 'server') },
      owner,
    )
  }
  if (method === 'palette.add') {
    if (!areas.some((x) => has(rt, areaPermission[x]))) throw new PluginError('permission', `${rt.info.name} needs a ui permission to add palette entries.`)
    if (!isFn(d.run)) throw new PluginError('invalid', 'A palette entry needs a run function.')
    const id = pluginKey(owner, localId(d.id))
    const run = handler(d.run)
    const label = text(d.label, 60, 'label')
    const hint = opt(d.hint, 60)
    const ic = icon(d.icon)
    return palette.add({ id, items: () => [{ id, group: rt.info.name, label, hint, icon: ic, run: () => void run(undefined).catch((e) => failToast(rt, e)) }] }, owner)
  }
  if (method === 'settings.section') {
    const a = area(d.area)
    need(rt, areaPermission[a])
    const id = localId(d.id)
    const m = mount({ mode: 'settings', target: id, area: a }) ?? { kind: 'inline' }
    return settings.add({ id: pluginKey(owner, id), area: a, title: text(d.title, 40, 'title'), icon: icon(d.icon), before, after, label: opt(d.title, 40), mount: m, visible: scopedTo(owner, a) }, owner)
  }
  throw new PluginError('invalid', 'Unknown registration.')
}

function failToast(rt: Runtime, e: unknown) {
  toast({ title: `${rt.info.name} could not do that`, body: e instanceof Error ? e.message : message(e), tone: 'bad' }, 5200)
}

export async function runAction(entry: ActionEntry, ctx: Omit<ActionContext, 'plugin' | 'server'>) {
  const rt = ext.runtimes[entry.owner]
  if (!entry.run || !rt) return
  try {
    await entry.run({ plugin: entry.owner, server: serverRef(), player: ctx.player ?? null })
  } catch (e) {
    failToast(rt, e)
  }
}

export type DialogEntry =
  | { id: number; plugin: string; kind: 'confirm'; o: ConfirmInput; done: (v: boolean) => void }
  | { id: number; plugin: string; kind: 'prompt'; o: PromptInput; done: (v: string | null) => void }
  | { id: number; plugin: string; kind: 'link'; o: { title: string; body: string; host: string; url: string }; done: (v: boolean) => void }
export const confirms = reactive<DialogEntry[]>([])
let confirmSeq = 0

function openDialog<T>(rt: Runtime, make: (id: number, done: (v: T) => void) => DialogEntry) {
  if (confirms.some((c) => c.plugin === rt.info.name)) throw new PluginError('busy', 'A dialog from this plugin is already open.')
  return new Promise<T>((resolve) => {
    const id = ++confirmSeq
    confirms.push(
      make(id, (v) => {
        const i = confirms.findIndex((c) => c.id === id)
        if (i >= 0) confirms.splice(i, 1)
        resolve(v)
      }),
    )
  })
}

function confirmFor(rt: Runtime, raw: unknown) {
  const d = obj(raw)
  const o: ConfirmInput = { title: text(d.title, 80, 'title'), body: opt(d.body, 400), confirm: opt(d.confirm, 24), danger: d.danger === true }
  return openDialog<boolean>(rt, (id, done) => ({ id, plugin: rt.info.name, kind: 'confirm', o, done }))
}

export const promptError = promptProblem

function promptFor(rt: Runtime, raw: unknown) {
  const o = readPrompt(raw)
  if (typeof o === 'string') throw new PluginError('invalid', o)
  return openDialog<string | null>(rt, (id, done) => ({ id, plugin: rt.info.name, kind: 'prompt', o, done }))
}

const hostIn = (list: readonly string[], host: string) => list.some((d) => (d.startsWith('*.') ? host.endsWith(d.slice(1)) && host.length > d.length - 1 : host === d))

function newTab(url: string) {
  const a = document.createElement('a')
  a.href = url
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  a.click()
}

async function openLink(rt: Runtime, raw: unknown, from: Channel) {
  const u = readLink(obj(raw).url)
  if (!u) throw new PluginError('invalid', 'url must be a full http or https address up to 2000 characters, without a user name or password.')
  if (!navigator.userActivation?.isActive) throw new PluginError('no_click', 'Links open only right after a click.')
  const clickedHere = from instanceof Bridge ? from.mode !== 'background' && document.activeElement === from.frame : rt.info.trusted
  if (clickedHere && u.protocol === 'https:' && !u.port && hostIn(rt.info.hosts ?? [], u.hostname.toLowerCase())) {
    newTab(u.href)
    return { opened: true }
  }
  const opened = await openDialog<boolean>(rt, (id, done) => ({ id, plugin: rt.info.name, kind: 'link', o: { title: `Open ${u.host}?`, body: u.protocol === 'https:' ? 'This opens a new tab outside the panel.' : 'This opens a new tab outside the panel. The address is not encrypted.', host: u.host, url: u.href }, done }))
  return { opened }
}

const FILE_RPC_TIMEOUT = 40_000

async function rpcOnce(rt: Runtime, m: RpcMethod, params: unknown, ms: number) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  try {
    return await pluginsApi.rpc(rt.info.id, m, params as never, ctrl.signal)
  } finally {
    clearTimeout(timer)
  }
}

async function finishWork(rt: Runtime, server: unknown, task: { id: string; extra: Record<string, unknown> }) {
  const end = Date.now() + limits.workTimeout
  let misses = 0
  while (Date.now() < end) {
    if (rt.status === 'stopped') throw new PluginError('stopped', 'The plugin is turned off.')
    let t: FileTask
    try {
      t = (await rpcOnce(rt, 'files.task.get', { server, task: task.id, wait: 8 }, FILE_RPC_TIMEOUT)) as FileTask
      misses = 0
    } catch (e) {
      if (++misses > 5) throw e
      await new Promise((r) => setTimeout(r, 2000))
      continue
    }
    if (t.state === 'done') return { ...t.result, ...task.extra }
    if (t.state === 'failed') throw new PluginError('daemon_error', t.error ?? 'The node could not finish that.')
    await new Promise((r) => setTimeout(r, 1000))
  }
  throw new PluginError('too_slow', 'The node is still working on that after an hour.')
}

function goTo(rt: Runtime, raw: unknown) {
  const d = obj(raw)
  const target = text(d.page, 64, 'page')
  const params = Object.fromEntries(Object.entries(obj(d.params)).filter(([, v]) => typeof v === 'string').slice(0, 20)) as Record<string, string>
  const key = validLocalId(target) ? pluginKey(rt.info.id, target) : ''
  const entry = key ? pages.find(key) : undefined
  if (entry) {
    pageParams[key] = params
    if (entry.area === 'admin') return appGo(`admin/${key}`)
    if (entry.area === 'account') return appGo(`account/${key}`)
    if (root.value !== null) appGo('')
    return void navGo(key as never)
  }
  const core = corePages.find((p) => p.toLowerCase() === target.toLowerCase())
  if (core) {
    if (root.value !== null) appGo('')
    return void navGo(core)
  }
  throw new PluginError('not_found', `There is no page called ${target}.`)
}

async function serverInfo(rt: Runtime): Promise<ServerInfo | null> {
  const ref = serverRef()
  if (!ref) return null
  need(rt, 'servers.read')
  return pluginsApi.rpc(rt.info.id, 'servers.get', { server: ref.id })
}

async function dispatch(rt: Runtime, method: Method, params: unknown, from: Channel, register: (method: Method, params: unknown) => Off | null): Promise<unknown> {
  if (rt.status === 'stopped') throw new PluginError('stopped', 'The plugin is turned off.')
  if (method === 'plugin.capabilities') return clientCapabilities(rt.info)
  if ((rpcMethods as readonly string[]).includes(method)) {
    const m = method as RpcMethod
    const p = rpcPermission[m]
    if (p) need(rt, p)
    const r = await rpcOnce(rt, m, params, workMethods.includes(m) || m === 'servers.backups.create' ? FILE_RPC_TIMEOUT : limits.callTimeout)
    if (m === 'images.sign') return { urls: (r as { urls: (string | null)[] }).urls.map((u) => (u ? new URL(absolute(u), location.href).href : null)) }
    return isPending(r) ? finishWork(rt, obj(params).server, r.$task) : r
  }
  if (!(localMethods as readonly string[]).includes(method)) throw new PluginError('invalid', 'Unknown method.')
  switch (method) {
    case 'sidebar.add':
    case 'pages.add':
    case 'widgets.add':
    case 'actions.add':
    case 'palette.add':
    case 'settings.section':
      register(method, params)
      return null
    case 'ui.remove': {
      const d = obj(params)
      const kind = d.kind as Kind
      if (!(kind in registries)) throw new PluginError('invalid', 'Unknown kind.')
      registries[kind].remove(rt.info.id, pluginKey(rt.info.id, localId(d.id)))
      return null
    }
    case 'nav.go':
      goTo(rt, params)
      return null
    case 'nav.current':
      return { area: root.value === null ? 'server' : root.value === 'admin' ? 'admin' : root.value === 'account' ? 'account' : 'home', page: root.value === null ? page.value : root.value, server: serverRef() }
    case 'server.current':
      return serverInfo(rt)
    case 'toast': {
      const d = obj(params)
      const tone = d.tone === 'good' || d.tone === 'bad' || d.tone === 'info' ? d.tone : undefined
      toast({ title: text(d.text, 120, 'text'), body: opt(d.body, 300), tone })
      return null
    }
    case 'dialog.confirm':
      return confirmFor(rt, params)
    case 'dialog.prompt':
      return promptFor(rt, params)
    case 'link.open':
      return openLink(rt, params, from)
    case 'theme.tokens':
      return readTokens()
    case 'console.subscribe': {
      need(rt, 'console.read')
      const server = text(obj(params).server, 64, 'server')
      if (server !== currentId.value) throw new PluginError('invalid', 'Only the open server can be followed.')
      subscribe(from, rt, ['console.line'], server)
      return null
    }
    case 'events.subscribe': {
      const names = (Array.isArray(obj(params).names) ? (obj(params).names as unknown[]) : []).filter((n): n is PanelEvent => panelEvents.includes(n as PanelEvent))
      for (const n of names) {
        const p = eventPermission[n]
        if (p) need(rt, p)
      }
      subscribe(from, rt, names, null)
      return null
    }
    case 'fetch': {
      need(rt, 'routes')
      const d = obj(params)
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), limits.callTimeout)
      try {
        return await routeFetch(rt.info.id, text(d.path, 400, 'path'), { method: opt(d.method, 8), body: d.body, query: obj(d.query) as Record<string, string> }, ctrl.signal)
      } finally {
        clearTimeout(timer)
      }
    }
  }
  throw new PluginError('invalid', 'Unknown method.')
}

function subscribe(ch: Channel, rt: Runtime, names: string[], server: string | null) {
  const s = subs.get(ch) ?? { plugin: rt.info.id, events: new Set<string>(), server }
  names.forEach((n) => s.events.add(n))
  if (server) s.server = server
  subs.set(ch, s)
}

export function unsubscribe(ch: Channel) {
  subs.delete(ch)
}

const SERVER_EVENTS = new Set(['console.line', 'server.started', 'server.stopped', 'player.joined', 'player.left'])

function emit(name: string, data: unknown, server?: string) {
  for (const [ch, s] of subs) {
    if (!s.events.has(name)) continue
    if (SERVER_EVENTS.has(name) && !inServerScope(s.plugin)) continue
    if (name === 'console.line' && server && s.server && s.server !== server) continue
    try {
      ch.emit(name, data)
    } catch {}
  }
}

export function sandboxHooks(rt: Runtime, bridge: Bridge) {
  const register = (method: Method, params: unknown) => {
    if (bridge.mode !== 'background') return null
    return registerDef(
      rt,
      method,
      params,
      (where) => ({ kind: 'frame', where }),
      (fn) => (arg) => (rt.bg ? rt.bg.invoke(fn.$fn, arg) : Promise.reject(new Error('The plugin is not running.'))),
    )
  }
  return (method: Method, params: unknown) => dispatch(rt, method, params, bridge, register)
}

export function frameFor(rt: Runtime, frame: HTMLIFrameElement, where: Where | null, hooks: { onReady?: () => void; onFail?: (m: string) => void; onSize?: (h: number) => void; onVisible?: (v: boolean) => void } = {}) {
  let bridge!: Bridge
  bridge = new Bridge(frame, {
    plugin: { id: rt.info.id, name: rt.info.name, version: rt.info.version, permissions: rt.info.permissions },
    code: () => codeFor(rt),
    assetBase: new URL(absolute(routes.asset(rt.info.id, '')), location.href).href,
    imageBase: new URL(absolute(routes.image(rt.info.id)), location.href).href,
    mode: where?.mode ?? 'background',
    target: where?.target ?? null,
    context: where ? contextFor(rt.info.id, where) : null,
    tokens: readTokens,
    dispatch: (method, params) => sandboxHooks(rt, bridge)(method, params),
    ...hooks,
  })
  return markRaw(bridge)
}

function codeFor(rt: Runtime) {
  if (!rt.info.client) return Promise.reject(new Error('This plugin has no panel code.'))
  return (rt.code ??= verified(rt.info.client.url, rt.info.client.integrity))
}

function holder() {
  let el = document.getElementById('imp-plugins')
  if (!el) {
    el = document.createElement('div')
    el.id = 'imp-plugins'
    el.setAttribute('aria-hidden', 'true')
    el.style.cssText = 'position:fixed;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none'
    document.body.append(el)
  }
  return el
}

function startSandboxed(rt: Runtime) {
  const frame = document.createElement('iframe')
  frame.title = `${rt.info.name} background`
  holder().append(frame)
  const bridge = frameFor(rt, frame, null, {
    onReady: () => (rt.status = 'ready'),
    onFail: (m) => {
      rt.status = 'failed'
      rt.error = m
      dropOwner(rt.info.id)
      frame.remove()
    },
  })
  rt.bg = bridge
  rt.channel = bridge
  void bridge.start()
}

type TrustedHost = { boot: (id: string) => Imperium | null; loading: string | null }
const g = globalThis as unknown as { __imperiumTrusted?: TrustedHost }
const trustedApis = new Map<string, Imperium>()
g.__imperiumTrusted ??= { boot: (id) => trustedApis.get(id) ?? null, loading: null }
let trustedQueue: Promise<void> = Promise.resolve()

function trustedApi(rt: Runtime): Imperium {
  const listeners = new Map<string, Set<(d: unknown) => void>>()
  const tokenFns = new Set<(t: Tokens) => void>()
  const channel: Channel = {
    emit: (name, data) => listeners.get(name)?.forEach((f) => f(data)),
    tokens: (t) => tokenFns.forEach((f) => f(t)),
  }
  rt.channel = channel
  let fnSeq = 0
  const handler: Handler = (fn) => async (arg) => {
    const f = rt.fns.get(fn.$fn)
    if (!f) throw new Error('That handler is gone.')
    await f(arg as never)
  }
  const reg = (method: Method, params: unknown, render?: Render, component?: unknown) =>
    registerDef(rt, method, params, (where) => (component ? { kind: 'component', component: markRaw(component as object), where } : render ? { kind: 'render', render, where } : null), handler)
  const api = build({
    plugin: () => ({ id: rt.info.id, name: rt.info.name, version: rt.info.version, trusted: true }),
    call: (method, params) => dispatch(rt, method, params, channel, (m, p) => reg(m, p)) as never,
    register: (_kind, method, def, render) => {
      try {
        return reg(method, def, render)
      } catch (e) {
        console.error(`[${rt.info.id}]`, e)
        return () => {}
      }
    },
    fn: (f) => {
      const id = `f${++fnSeq}`
      rt.fns.set(id, f)
      return { $fn: id }
    },
    on: (name, f, sub) => {
      let set = listeners.get(name)
      if (!set) listeners.set(name, (set = new Set()))
      set.add(f)
      sub().catch((e) => console.error(`[${rt.info.id}]`, e))
      return () => set!.delete(f)
    },
    tokens: () => readTokens(),
    onTokens: (f) => {
      tokenFns.add(f)
      return () => tokenFns.delete(f)
    },
    server: () => serverRef()?.id ?? null,
  })
  api.vue = {
    lib: Vue,
    widget: (o) => reg('widgets.add', o, undefined, o.component),
    page: (o) => reg('pages.add', o, undefined, o.component),
    settings: (o) => reg('settings.section', o, undefined, o.component),
  }
  return api
}

function withTimeout<T>(p: Promise<T>, ms: number, msg: string) {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(msg)), ms)
    p.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    )
  })
}

function startTrusted(rt: Runtime) {
  const api = trustedApi(rt)
  rt.api = markRaw(api)
  trustedApis.set(rt.info.id, api)
  trustedQueue = trustedQueue.then(async () => {
    let url = ''
    try {
      const code = await codeFor(rt)
      if (rt.status === 'stopped') return
      url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
      g.__imperiumTrusted!.loading = rt.info.id
      const mod = (await withTimeout(import(url), limits.readyTimeout, 'It did not start in time.')) as { default?: unknown }
      g.__imperiumTrusted!.loading = null
      if (typeof mod.default === 'function') await withTimeout(Promise.resolve((mod.default as (i: Imperium) => unknown)(api)), limits.readyTimeout, 'It did not start in time.')
      if (rt.status === 'loading') rt.status = 'ready'
    } catch (e) {
      rt.status = 'failed'
      rt.error = e instanceof Error ? e.message : String(e)
      dropOwner(rt.info.id)
    } finally {
      g.__imperiumTrusted!.loading = null
      if (url) URL.revokeObjectURL(url)
    }
  })
}

function stop(id: string) {
  const rt = ext.runtimes[id]
  if (!rt) return
  rt.status = 'stopped'
  rt.bg?.stop()
  rt.bg?.frame.remove()
  if (rt.channel) unsubscribe(rt.channel)
  for (const [ch, s] of subs) if (s.plugin === id) subs.delete(ch)
  dropOwner(id)
  trustedApis.delete(id)
  delete ext.runtimes[id]
}

function start(info: PluginInfo) {
  const rt: Runtime = reactive({ info, status: 'loading', error: null, bg: null, code: null, fns: markRaw(new Map()), channel: null, api: null }) as Runtime
  ext.runtimes[info.id] = rt
  if (!info.client) {
    rt.status = 'ready'
    return
  }
  if (info.trusted) startTrusted(ext.runtimes[info.id]!)
  else startSandboxed(ext.runtimes[info.id]!)
}

const fingerprint = (p: PluginInfo) => `${p.version}|${p.trusted}|${p.client?.integrity ?? ''}|${p.permissions.join(',')}`

export function restartPlugin(id: string) {
  const info = ext.runtimes[id]?.info
  if (!info) return
  stop(id)
  start(info)
}

export async function reload() {
  try {
    const data = await pluginsApi.list()
    ext.data = data
    ext.failedToLoad = false
    applyThemes(data)
    const want = data.items.filter((p): p is PluginInfo => p.kind === 'plugin' && (!isAdminItem(p) || p.enabled))
    for (const id of Object.keys(ext.runtimes)) {
      const next = want.find((p) => p.id === id)
      if (!next || fingerprint(next) !== fingerprint(ext.runtimes[id]!.info)) stop(id)
    }
    for (const p of want) if (!ext.runtimes[p.id]) start(p)
  } catch {
    ext.failedToLoad = true
  } finally {
    ext.loaded = true
  }
}

export function startPlugins() {
  watch(
    () => user.value?.id,
    (id, was) => {
      if (id === was) return
      for (const k of Object.keys(ext.runtimes)) stop(k)
      if (id) void reload()
    },
    { immediate: true },
  )

  watch(
    [() => currentId.value, () => root.value === null, () => Object.values(ext.runtimes).some((rt) => scopedInfo(rt.info.id))],
    ([id, onServer, any]) => {
      if (id && onServer && any && scope.server !== id) void loadScope(id)
    },
    { immediate: true },
  )

  let lastLine = -1
  watch(
    () => logs.value.at(-1)?.id,
    () => {
      if (!subs.size) return void (lastLine = logs.value.at(-1)?.id ?? -1)
      for (const l of logs.value) if (l.id > lastLine) emit('console.line', { t: l.t, text: l.text, level: l.level }, currentId.value)
      lastLine = logs.value.at(-1)?.id ?? -1
    },
  )
  watch(
    () => live.power,
    (now, was) => {
      const server = serverRef()
      if (now === 'running' && was !== 'running') emit('server.started', { server })
      if (now === 'offline' && was && was !== 'offline') emit('server.stopped', { server })
    },
  )
  watch(
    () => [...live.online],
    (now, was) => {
      const server = serverRef()
      now.filter((n) => !was.includes(n)).forEach((name) => emit('player.joined', { server, name }))
      was.filter((n) => !now.includes(n)).forEach((name) => emit('player.left', { server, name }))
    },
  )
  watch([page, root], () => emit('nav.changed', { area: root.value ?? 'server', page: root.value === null ? page.value : root.value }))

  watch(
    () => tweaks.themePackage,
    () => applyThemes(),
  )

  let lastTokens = ''
  watch(
    [tweaks, () => brand.accent, () => ext.data?.theme],
    () =>
      nextTick(() => {
        const t = readTokens()
        const key = JSON.stringify(t)
        if (key === lastTokens) return
        lastTokens = key
        const channels = new Set<Channel>()
        for (const rt of Object.values(ext.runtimes)) if (rt.channel) channels.add(rt.channel)
        for (const ch of frames) channels.add(ch)
        channels.forEach((c) => c.tokens(t))
        emit('theme.changed', t)
      }),
    { deep: true },
  )
}

export const frames = new Set<Channel>()

