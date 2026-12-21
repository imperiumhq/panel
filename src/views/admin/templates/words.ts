import type { SelectOption } from '../../../components/ui/Select.vue'
import type { TemplatePart, TemplateVersion } from '../../../lib/api/contract'

export const partText: Record<TemplatePart, string> = {
  description: 'Description',
  author: 'Author',
  images: 'Images',
  startup: 'Start command',
  stop: 'Stop command',
  ready: 'When it counts as started',
  files: 'Config files',
  logs: 'Log settings',
  install: 'Install script',
  features: 'Features',
  denylist: 'Protected files',
  variables: 'Variables',
}

export const reasonText: Record<TemplateVersion['reason'], string> = { edit: 'Before an edit', import: 'Before an egg was imported over it', store: 'Before an update from the store', restore: 'Before going back to an earlier version' }

export const parserOptions: SelectOption<string>[] = [
  { value: 'properties', label: 'Properties', hint: 'key=value files like server.properties' },
  { value: 'yaml', label: 'YAML', hint: 'config.yml, paper-global.yml' },
  { value: 'json', label: 'JSON' },
  { value: 'ini', label: 'INI' },
  { value: 'toml', label: 'TOML' },
  { value: 'xml', label: 'XML' },
  { value: 'file', label: 'Plain text', hint: 'Replaces whole lines that start with the text' },
]

export const when = (t: string | null) => (t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '')
export const idFrom = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
