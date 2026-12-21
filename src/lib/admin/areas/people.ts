import { roles, userOf, users } from '../data'
import type { AdminPage, Loader } from './types'

const list: Loader = () => import('../../../views/admin/people/UsersPage.vue')
const one: Loader = () => import('../../../views/admin/people/UserPage.vue')

export const peoplePages: AdminPage[] = [
  {
    id: 'users',
    n: 'Users',
    i: 'users',
    group: 'people',
    perm: 'admin.users.read',
    count: () => users.length,
    page: list,
    open: () => one,
    title: (id) => userOf(Number(id))?.name,
  },
  { id: 'roles', n: 'Roles', i: 'shield', group: 'people', perm: 'admin', page: () => import('../../../views/admin/people/RolesPage.vue'), title: (id) => roles.find((r) => r.id === id)?.name },
]
