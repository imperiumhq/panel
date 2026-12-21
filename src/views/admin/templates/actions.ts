import type { FullTemplate } from '../../../lib/admin/template-form'
import { download } from '../../../lib/admin/ui'
import { attempt, refreshShelf, templatesApi } from '../../../lib/api/admin-templates'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'
import { idFrom } from './words'

export async function exportEgg(t: FullTemplate) {
  const egg = await attempt(`Could not export ${t.name}`, () => templatesApi.egg(t.id))
  if (egg) download(`egg-${idFrom(t.name) || t.id}.json`, JSON.stringify(egg, null, 4))
}

export async function copyTemplate(t: FullTemplate) {
  const r = await attempt(`Could not duplicate ${t.name}`, () => templatesApi.copy(t.id))
  if (!r) return
  await refreshShelf()
  toast({ title: `Made ${r.name}`, tone: 'good', action: { label: 'Open', run: () => go(`admin/templates/${r.id}`) } })
}

export async function turnTemplate(t: FullTemplate) {
  const r = await attempt(`Could not change ${t.name}`, () => templatesApi.turn(t.id, !t.enabled))
  if (!r) return false
  await refreshShelf()
  toast({ title: r.enabled ? `${t.name} is on` : `${t.name} is off`, body: r.enabled ? 'People can pick it for new servers.' : 'Servers that use it keep running.', tone: 'info' })
  return true
}

export async function removeTemplate(t: FullTemplate) {
  const ok = await attempt(`Could not delete ${t.name}`, () => templatesApi.remove(t.id).then(() => true))
  if (!ok) return false
  await refreshShelf()
  toast({ title: `Deleted ${t.name}`, tone: 'info' })
  return true
}
