import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef } from 'vue'
import { blankTemplate, blocks, problemsIn, reach, sameForm, toBody, toForm, type FullTemplate, type TemplateForm } from '../../../lib/admin/template-form'
import { canAdmin } from '../../../lib/api/admin'
import { attempt, reached, refreshShelf, templatesApi } from '../../../lib/api/admin-templates'
import { ApiError, message } from '../../../lib/api/client'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'

type Draft = { form: TemplateForm; stored: FullTemplate }
const drafts = new Map<string, Draft>()

export function useTemplate(id: string) {
  const isNew = id === 'new'
  const stored = shallowRef<FullTemplate | null>(null)
  const form = ref<TemplateForm>(toForm(blankTemplate()))
  const s = reactive({ gone: false, error: '', saving: false, asking: false })
  const editable = computed(() => canAdmin('admin.templates.edit'))

  function show(t: FullTemplate) {
    stored.value = t
    form.value = toForm(t)
  }

  async function load() {
    Object.assign(s, { gone: false, error: '' })
    const kept = drafts.get(id)
    if (isNew) {
      if (!kept) return show(blankTemplate())
      stored.value = kept.stored
      form.value = kept.form
      return
    }
    try {
      const t = await templatesApi.one(id)
      show(t)
      if (kept) {
        form.value = kept.form
        if (kept.stored.updatedAt !== t.updatedAt) {
          stored.value = kept.stored
          toast({ title: `${t.name} was changed by someone else`, body: 'Your own changes are still here. Discard them to see the new version.', tone: 'info' }, 7000)
        }
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) s.gone = true
      else s.error = message(e)
    }
  }

  const problems = computed(() => problemsIn(form.value))
  const blocked = computed(() => blocks(problems.value))
  const dirty = computed(() => !!stored.value && !sameForm(form.value, toForm(stored.value)))
  const reaches = computed(() => (stored.value ? reach(form.value, stored.value) : { all: 0, start: 0, lost: [] }))

  async function take() {
    drafts.delete(id)
    void refreshShelf()
    await load()
  }

  async function save(apply = false) {
    const t = stored.value
    if (!t || blocked.value || s.saving) return
    s.saving = true
    const body = toBody(form.value, t)
    if (isNew) {
      const r = await attempt('Could not make the template', () => templatesApi.create(body))
      s.saving = false
      if (!r) return
      drafts.delete(id)
      stored.value = null
      void refreshShelf()
      toast({ title: `Made ${r.name}`, tone: 'good' })
      return go(`admin/templates/${r.id}`)
    }
    const r = await attempt(`Could not save ${t.name}`, () => templatesApi.save(id, { ...body, updatedAt: t.updatedAt, apply }))
    if (r) {
      s.asking = false
      show(r)
      await take()
    }
    s.saving = false
    if (!r) return
    toast({ title: `Saved ${r.name}`, body: reached(r), tone: 'good' }, 5200)
  }

  function ask() {
    const r = reaches.value
    if (!isNew && (r.all || r.start || (r.lost.length && stored.value?.servers))) s.asking = true
    else void save()
  }

  async function discard() {
    drafts.delete(id)
    if (stored.value) form.value = toForm(stored.value)
    if (!isNew) await load()
  }

  const leaving = (e: BeforeUnloadEvent) => dirty.value && e.preventDefault()
  onMounted(() => {
    void load()
    window.addEventListener('beforeunload', leaving)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('beforeunload', leaving)
    if (!dirty.value || !stored.value) return void drafts.delete(id)
    drafts.set(id, { form: form.value, stored: stored.value })
    toast({ title: `${form.value.name || 'The new template'} is not saved`, body: 'Your changes stay here until you close or reload the panel.', tone: 'info', action: { label: 'Go back', run: () => go(`admin/templates/${id}`) } }, 9000)
  })

  return { isNew, stored, form, s, editable, problems, blocked, dirty, reaches, load, save, ask, discard, take }
}
