import { nodeOf, nodes } from '../data'
import type { AdminPage, Loader } from './types'

const list: Loader = () => import('../../../views/admin/nodes/NodesPage.vue')
const add: Loader = () => import('../../../views/admin/nodes/NodeAddPage.vue')
const one: Loader = () => import('../../../views/admin/nodes/NodePage.vue')

export const nodePages: AdminPage[] = [
  {
    id: 'nodes',
    n: 'Nodes',
    i: 'server',
    group: 'infra',
    perm: 'admin.nodes.read',
    needs: (id) => (id === 'new' ? 'admin.nodes.edit' : undefined),
    count: () => nodes.length,
    alert: () => nodes.some((x) => x.status === 'offline'),
    page: list,
    open: (id) => (id === 'new' ? add : one),
    title: (id) => (id === 'new' ? 'Add a node' : nodeOf(id)?.name),
  },
  { id: 'locations', n: 'Locations', i: 'location', group: 'infra', perm: 'admin.nodes.read', page: () => import('../../../views/admin/infra/LocationsPage.vue') },
  { id: 'databases', n: 'Database hosts', i: 'databases', group: 'infra', perm: 'admin.resources.read', page: () => import('../../../views/admin/infra/DbHostsPage.vue') },
  { id: 'mounts', n: 'Mounts', i: 'move', group: 'infra', perm: 'admin.resources.read', page: () => import('../../../views/admin/infra/MountsPage.vue') },
  { id: 'storage', n: 'Backup storage', i: 'cloud', group: 'infra', perm: 'admin.resources.read', page: () => import('../../../views/admin/infra/StoragePage.vue') },
]
