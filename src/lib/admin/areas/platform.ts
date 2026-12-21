import { rawSettings } from '../../api/admin'
import { updates } from '../updates'
import type { AdminPage } from './types'

export const platformPages: AdminPage[] = [
  { id: 'settings', n: 'Settings', i: 'settings', group: 'platform', perm: 'admin.settings.read', page: () => import('../../../views/admin/platform/SettingsPage.vue') },
  { id: 'domains', n: 'Domains', i: 'network', group: 'platform', perm: 'admin.settings.read', page: () => import('../../../views/admin/platform/DomainsPage.vue') },
  { id: 'integrations', n: 'Integrations', i: 'plugins', group: 'platform', perm: 'admin.settings.read', visible: () => !!rawSettings.value?.integrations.curseforgeKey.set, page: () => import('../../../views/admin/platform/IntegrationsPage.vue') },
  { id: 'api', n: 'API keys', i: 'key', group: 'platform', perm: 'admin', page: () => import('../../../views/admin/platform/ApiKeysPage.vue') },
  { id: 'announcements', n: 'Announcements', i: 'megaphone', group: 'platform', perm: 'admin', page: () => import('../../../views/admin/platform/AnnouncementsPage.vue') },
  { id: 'webhooks', n: 'Webhooks', i: 'link', group: 'platform', perm: 'admin', page: () => import('../../../views/admin/platform/WebhooksPage.vue'), open: () => () => import('../../../views/admin/platform/WebhookPage.vue') },
  { id: 'updates', n: 'Updates', i: 'update', group: 'platform', perm: 'admin', visible: () => !updates.hidden, page: () => import('../../../views/admin/platform/UpdatesPage.vue') },
  { id: 'plugins', n: 'Plugins', i: 'plugins', group: 'platform', perm: 'admin', page: () => import('../../../views/admin/platform/PluginsPage.vue') },
  { id: 'themes', n: 'Themes', i: 'palette', group: 'platform', perm: 'admin', page: () => import('../../../views/admin/platform/ThemesPage.vue') },
  { id: 'activity', n: 'Activity', i: 'activity', group: 'platform', perm: 'admin.audit', page: () => import('../../../views/admin/platform/ActivityPage.vue') },
  { id: 'backups', n: 'Backups', i: 'backups', group: 'platform', perm: 'admin.servers.read', page: () => import('../../../views/admin/platform/BackupsPage.vue') },
  { id: 'mail', n: 'Mail log', i: 'mail', group: 'platform', perm: 'admin', page: () => import('../../../views/admin/platform/MailPage.vue') },
  { id: 'audit', n: 'Audit log', i: 'scroll', group: 'platform', perm: 'admin.audit', page: () => import('../../../views/admin/platform/AuditPage.vue') },
  { id: 'license', n: 'License', i: 'tag', group: 'platform', perm: 'admin', page: () => import('../../../views/admin/platform/LicensePage.vue') },
]
