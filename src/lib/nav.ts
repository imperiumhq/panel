import { ref, watch } from 'vue'

export const pages = ['Overview', 'Console', 'Files', 'Content', 'Players', 'Map', 'Performance', 'Tools', 'Backups', 'Automation', 'Usage', 'Settings', 'Activity'] as const
export type Page = (typeof pages)[number]

export const contentTabs = ['Plugins', 'Mods', 'Modpacks', 'Versions', 'Worlds', 'Datapacks', 'Workshop', 'Resources', 'Recipes', 'Server build', 'Wipes', 'Framework'] as const
export type ContentTab = (typeof contentTabs)[number]

export const settingsSections = ['General', 'Minecraft', 'FiveM', 'Steam', 'Game', 'Startup', 'Network', 'Databases', 'People', 'SFTP', 'GitHub', 'Split', 'Import', 'Danger zone'] as const
export type SettingsSection = (typeof settingsSections)[number]

const slug = (s: string) => s.toLowerCase().replace(/\s+/g, '-')

const legacy: Record<string, [Page, string?]> = {
  plugins: ['Content', 'Plugins'],
  mods: ['Content', 'Mods'],
  versions: ['Content', 'Versions'],
  worlds: ['Content', 'Worlds'],
  schedules: ['Automation'],
  databases: ['Settings', 'Databases'],
  users: ['Settings', 'People'],
  people: ['Settings', 'People'],
  access: ['Settings', 'People'],
  network: ['Settings', 'Network'],
  startup: ['Settings', 'Startup'],
  sftp: ['Settings', 'SFTP'],
}

export const page = ref<Page>('Overview')
export const content = ref<ContentTab>('Plugins')
export const section = ref<SettingsSection>('General')

function parse(): { page: Page; content: ContentTab; settings: SettingsSection } {
  const [a = '', b = ''] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).toLowerCase().split('/')
  const out = { page: 'Overview' as Page, content: content.value, settings: section.value }
  const old = legacy[a]
  const p = old ? old[0] : pages.find((x) => slug(x) === a)
  if (!p) return out
  out.page = p
  const sub = old?.[1] ? slug(old[1]) : b
  if (p === 'Content') out.content = contentTabs.find((x) => slug(x) === sub) ?? out.content
  if (p === 'Settings') out.settings = settingsSections.find((x) => slug(x) === sub) ?? 'General'
  return out
}

const first = parse()
page.value = first.page
content.value = first.content
section.value = first.settings

function hashFor() {
  if (page.value === 'Overview') return ''
  if (page.value === 'Content') return `#/content/${slug(content.value)}`
  if (page.value === 'Settings') return section.value === 'General' ? '#/settings' : `#/settings/${slug(section.value)}`
  return `#/${slug(page.value)}`
}

function foreign() {
  const a = decodeURIComponent(location.hash.replace(/^#\/?/, '')).toLowerCase().split('/')[0]
  return !!a && !legacy[a] && !pages.some((x) => slug(x) === a)
}

function sync() {
  if (foreign()) return
  const next = hashFor()
  if (location.hash !== next) history.replaceState(null, '', next ? next : location.pathname + location.search)
}

watch(page, sync)
watch([content, section], sync)

sync()

window.addEventListener('hashchange', () => {
  const r = parse()
  content.value = r.content
  section.value = r.settings
  page.value = r.page
})

export function go(p: Page, sub?: string) {
  if (p === 'Content' && sub) content.value = sub as ContentTab
  if (p === 'Settings' && sub) section.value = sub as SettingsSection
  page.value = p
}
