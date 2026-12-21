import { adminPermGroups } from '../admin/rights'
import { permissions } from '../api/contract'
import { scopeWords } from './scope-words'

export { addressLines } from './scope-words'
export const { serverScopes, adminScopes, permsOf, scopeText } = scopeWords(permissions, adminPermGroups)
