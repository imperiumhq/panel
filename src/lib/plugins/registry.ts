import { shallowReactive, type Component } from 'vue'
import type { IconRole } from '../../components/Ico.vue'
import type { ActionContext, Area, RenderContext, WidgetSlot } from './sdk/protocol'
import type { Off } from './sdk/types'

export const CORE = 'core'

type Base = { id: string; owner: string; seq: number; before?: string; after?: string; label?: string; visible?: () => boolean }

export type Where = { mode: 'page' | 'widget' | 'settings'; target: string; area: Area }
export type Mount =
  | { kind: 'inline' }
  | { kind: 'component'; component: Component; where?: Where }
  | { kind: 'render'; render: (el: HTMLElement, ctx: RenderContext) => void | Off | Promise<void | Off>; where: Where }
  | { kind: 'frame'; where: Where }
export type Mountable = { id: string; owner: string; mount: Mount; title?: string }

export type SidebarEntry = Base & {
  label: string
  icon: IconRole
  area: Area
  group: string
  page?: string
  href?: string
  run?: () => void
  perm?: string
  live?: () => number | undefined
  count?: () => number | undefined
  alert?: () => boolean
}

export type PageEntry = Base & { area: Area; title: string; icon?: IconRole; mount: Mount }
export type WidgetEntry = Base & { slot: WidgetSlot; title?: string; size: 'full' | 'half'; mount: Mount }
export type ActionEntry = Base & { where: 'player.menu'; label: string; icon?: IconRole; danger?: boolean; sep?: boolean; run?: (ctx: ActionContext) => void | Promise<void> }
export type PaletteItem = { id: string; group: string; label: string; hint?: string; words?: string; plain?: boolean; icon?: IconRole; game?: string; loader?: string; src?: string; dot?: string; run: () => void }
export type PaletteEntry = Base & { items: () => PaletteItem[]; area?: 'admin'; typed?: boolean }
export type SettingsEntry = Base & { area: Area; title: string; icon: IconRole; hint?: string; sep?: boolean; danger?: boolean; mount: Mount }

type In<T extends Base> = Omit<T, 'owner' | 'seq'>

const key = (s: string) => s.toLowerCase()

function matches(e: Base, anchor: string) {
  const a = key(anchor)
  return key(e.id) === a || (!!e.label && key(e.label) === a) || key(e.id.split(':').pop() ?? '') === a
}

export function order<T extends Base>(items: readonly T[]): T[] {
  const out = items.filter((i) => i.owner === CORE).sort((a, b) => a.seq - b.seq)
  const rest = items.filter((i) => i.owner !== CORE).sort((a, b) => a.seq - b.seq)
  const later: T[] = []
  const place = (it: T) => {
    const anchor = it.before ?? it.after
    if (!anchor) return out.push(it), true
    const at = out.findIndex((o) => o !== it && matches(o, anchor))
    if (at < 0) return false
    out.splice(it.before ? at : at + 1, 0, it)
    return true
  }
  for (const it of rest) if (!place(it)) later.push(it)
  for (let pass = 0; pass < 3 && later.length; pass++) {
    const again = later.splice(0)
    for (const it of again) if (!place(it)) later.push(it)
  }
  out.push(...later)
  return out
}

let seq = 0

export class Registry<T extends Base> {
  items = shallowReactive<T[]>([])

  add(item: In<T>, owner: string = CORE): Off {
    const next = { ...item, owner, seq: ++seq } as T
    const at = this.items.findIndex((i) => i.owner === owner && i.id === item.id)
    if (at >= 0) this.items.splice(at, 1, next)
    else this.items.push(next)
    return () => {
      const i = this.items.indexOf(next)
      if (i >= 0) this.items.splice(i, 1)
    }
  }

  remove(owner: string, id: string) {
    const i = this.items.findIndex((x) => x.owner === owner && x.id === id)
    if (i >= 0) this.items.splice(i, 1)
  }

  drop(owner: string) {
    for (let i = this.items.length - 1; i >= 0; i--) if (this.items[i]!.owner === owner) this.items.splice(i, 1)
  }

  find(id: string) {
    return this.items.find((i) => i.id === id)
  }

  list(filter: (t: T) => boolean = () => true): T[] {
    return order(this.items.filter((i) => filter(i) && (!i.visible || i.visible())))
  }
}

export const sidebar = new Registry<SidebarEntry>()
export const pages = new Registry<PageEntry>()
export const widgets = new Registry<WidgetEntry>()
export const actions = new Registry<ActionEntry>()
export const palette = new Registry<PaletteEntry>()
export const settings = new Registry<SettingsEntry>()

export const registries = { sidebar, page: pages, widget: widgets, action: actions, palette, settings } as const

export function dropOwner(owner: string) {
  for (const r of Object.values(registries)) (r as Registry<Base>).drop(owner)
}

export function sidebarGroups(area: Area, groups: { id: string; name: string; icon: IconRole }[], filter: (e: SidebarEntry) => boolean = () => true) {
  const all = sidebar.list((e) => e.area === area && filter(e))
  const core = new Map(all.filter((e) => e.owner === CORE).map((e) => [e.id, e.group]))
  const groupOf = (e: SidebarEntry): string => {
    if (e.owner === CORE || groups.some((g) => g.id === e.group)) return e.group
    const anchor = e.before ?? e.after
    const hit = anchor ? all.find((o) => o !== e && matches(o, anchor)) : undefined
    return hit ? (core.get(hit.id) ?? hit.group) : groups[0]!.id
  }
  return groups.map((g) => ({ ...g, items: all.filter((e) => groupOf(e) === g.id) }))
}

export const pluginKey = (plugin: string, id: string) => `p:${plugin}:${id}`
export const parseKey = (k: string) => {
  const m = /^p:([a-z0-9.-]+):([a-z0-9-]+)$/.exec(k)
  return m ? { plugin: m[1]!, id: m[2]! } : null
}
