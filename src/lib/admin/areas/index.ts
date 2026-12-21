import { importPages } from './import'
import { nodePages } from './nodes'
import { peoplePages } from './people'
import { platformPages } from './platform'
import { serverPages } from './servers'
import { templatePages } from './templates'
import type { AdminPage } from './types'

export type { AdminPage, Loader } from './types'

const overview: AdminPage = { id: '', n: 'Overview', i: 'grid', group: 'overview', page: () => import('../../../views/admin/OverviewPage.vue') }

export const adminPages: AdminPage[] = [overview, ...nodePages, ...serverPages, ...templatePages, ...importPages, ...peoplePages, ...platformPages].filter((p) => !p.soon)

export const pageFor = (id: string) => adminPages.find((p) => p.id === id && (!p.visible || p.visible()))
