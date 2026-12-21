import type { Component } from 'vue'
import type { IconRole } from '../../../components/Ico.vue'

export type Loader = () => Promise<{ default: Component }>

export type AdminPage = {
  id: string
  n: string
  i: IconRole
  group: 'overview' | 'infra' | 'servers' | 'people' | 'platform'
  perm?: string
  needs?: (id: string) => string | undefined
  to?: string
  soon?: boolean
  count?: () => number | undefined
  alert?: () => boolean
  visible?: () => boolean
  page?: Loader
  open?: (id: string) => Loader
  title?: (id: string) => string | undefined
}
