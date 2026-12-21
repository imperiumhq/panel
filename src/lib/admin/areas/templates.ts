import { templateOf } from '../data'
import type { AdminPage, Loader } from './types'

const list: Loader = () => import('../../../views/admin/templates/TemplatesPage.vue')
const add: Loader = () => import('../../../views/admin/templates/ImportPage.vue')
const one: Loader = () => import('../../../views/admin/templates/TemplatePage.vue')
const store: Loader = () => import('../../../views/admin/store/StorePage.vue')
const egg: Loader = () => import('../../../views/admin/store/EggPage.vue')

export const templatePages: AdminPage[] = [
  {
    id: 'templates',
    n: 'Templates',
    i: 'tools',
    group: 'servers',
    perm: 'admin.templates.read',
    needs: (id) => (id === 'import' || id === 'new' ? 'admin.templates.edit' : undefined),
    page: list,
    open: (id) => (id === 'import' ? add : one),
    title: (id) => (id === 'import' ? 'Import eggs' : id === 'new' ? 'New template' : templateOf(id)?.name),
  },
  { id: 'store', n: 'Template store', i: 'store', group: 'servers', perm: 'admin.templates.read', page: store, open: () => egg, title: () => 'Template' },
]
