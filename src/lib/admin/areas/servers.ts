import { serverOf, servers } from '../data'
import type { AdminPage, Loader } from './types'

const list: Loader = () => import('../../../views/admin/servers/ServersPage.vue')
const add: Loader = () => import('../../../views/admin/servers/CreateServerPage.vue')
const one: Loader = () => import('../../../views/admin/servers/ServerPage.vue')

export const serverPages: AdminPage[] = [
  {
    id: 'servers',
    n: 'Servers',
    i: 'gamepad',
    group: 'servers',
    perm: 'admin.servers.read',
    needs: (id) => (id === 'new' ? 'admin.servers.create' : undefined),
    count: () => servers.length,
    page: list,
    open: (id) => (id === 'new' ? add : one),
    title: (id) => (id === 'new' ? 'Create a server' : serverOf(id)?.name),
  },
]
