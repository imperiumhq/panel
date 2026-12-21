import { templateOf } from '../data'
import type { AdminPage, Loader } from './types'

const list: Loader = () => import('../../../views/admin/templates/TemplatesPage.vue')
const add: Loader = () => import('../../../views/admin/templates/ImportPage.vue')
const one: Loader = () => import('../../../views/admin/templates/TemplatePage.vue')

export const templatePages: AdminPage[] = [
  {
    id: 'templates',
    n: 'Templates',
    i: 'tools',
    group: 'servers',
    perm: 'admin.templates',
    page: list,
    open: (id) => (id === 'import' ? add : one),
    title: (id) => (id === 'import' ? 'Import an egg' : templateOf(id)?.name),
  },
  { id: 'store', n: 'Template store', i: 'store', group: 'servers', perm: 'admin.templates', soon: true, page: () => import('../../../views/admin/store/StorePage.vue') },
]
