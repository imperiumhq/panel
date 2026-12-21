import type { AdminActivity, AdminAnnouncement, AdminApiKey, AdminBackup, AdminBackupTotals, AdminCustomDomain, AdminDomains, AdminSubdomain, AnnouncementAudience, AnnouncementTone, MailLogEntry, Page, Webhook, WebhookDelivery, WebhookEvent } from './contract'
import { api } from './client'

export type AnnouncementBody = { title: string; body: string; tone: AnnouncementTone; audience: AnnouncementAudience; nodes: string[]; games: string[]; link: { label: string; url: string } | null; dismissible: boolean; startsAt: string | null; endsAt: string | null; showAgain?: boolean }
export type ActivityQuery = { kind?: string; q?: string; failed?: '1'; since?: string; limit?: number }

export const platformApi = {
  mails: (q: { q?: string; state?: string; cursor?: string }) => api.get<Page<MailLogEntry> & { keptDays?: number }>('/admin/mail', q),
  resendMail: (id: string) => api.post<{ sent: true } | { sent: false; reason: string }>(`/admin/mail/${id}/resend`),

  keys: (q: { kind?: string; q?: string; cursor?: string }) => api.get<Page<AdminApiKey>>('/admin/api-keys', q),
  makeKey: (b: { name: string; scopes: string[]; expiresAt: string | null; allowedIps: string[] }) => api.post<{ key: AdminApiKey; token: string }>('/admin/api-keys', b),
  editKey: (id: string, b: { name?: string; allowedIps?: string[] }) => api.patch<AdminApiKey>(`/admin/api-keys/${id}`, b),
  revokeKey: (id: string) => api.del<void>(`/admin/api-keys/${id}`),

  announcements: () => api.get<AdminAnnouncement[]>('/admin/announcements'),
  announce: (b: AnnouncementBody) => api.post<AdminAnnouncement>('/admin/announcements', b),
  editAnnouncement: (id: string, b: AnnouncementBody) => api.put<AdminAnnouncement>(`/admin/announcements/${id}`, b),
  dropAnnouncement: (id: string) => api.del<void>(`/admin/announcements/${id}`),

  webhooks: () => api.get<Webhook[]>('/admin/webhooks'),
  addWebhook: (b: { name: string; url: string; events: WebhookEvent[] }) => api.post<{ webhook: Webhook; secret: string }>('/admin/webhooks', b),
  editWebhook: (id: string, b: { name?: string; url?: string; events?: WebhookEvent[]; enabled?: boolean }) => api.patch<Webhook>(`/admin/webhooks/${id}`, b),
  dropWebhook: (id: string) => api.del<void>(`/admin/webhooks/${id}`),
  newSecret: (id: string) => api.post<{ secret: string }>(`/admin/webhooks/${id}/secret`),
  testWebhook: (id: string) => api.post<WebhookDelivery>(`/admin/webhooks/${id}/test`),
  deliveries: (id: string, q: { state?: string; cursor?: string }) => api.get<Page<WebhookDelivery>>(`/admin/webhooks/${id}/deliveries`, q),
  retryDelivery: (id: string, delivery: string) => api.post<{ queued: boolean }>(`/admin/webhooks/${id}/deliveries/${delivery}/retry`),

  domains: () => api.get<AdminDomains>('/admin/domains'),
  saveDomains: (b: { zones?: string[]; token?: string | null }) => api.put<AdminDomains>('/admin/domains', b),
  checkZone: (zone: string) => api.post<{ ok: boolean; zone: string | null; error: string | null }>('/admin/domains/check', { zone }),
  subdomains: (q: { q?: string; state?: string; cursor?: string }) => api.get<Page<AdminSubdomain>>('/admin/domains/subdomains', q),
  retrySubdomain: (id: string) => api.post<{ state: string; error: string | null }>(`/admin/domains/subdomains/${id}/retry`),
  dropSubdomain: (id: string) => api.del<void>(`/admin/domains/subdomains/${id}`),
  customDomains: (q: { q?: string; cursor?: string }) => api.get<Page<AdminCustomDomain>>('/admin/domains/custom', q),
  dropCustomDomain: (id: string) => api.del<void>(`/admin/domains/custom/${id}`),

  testCurseforge: (key?: string) => api.post<{ ok: boolean; error: string | null }>('/admin/integrations/curseforge/test', key ? { key } : {}),

  activity: (q: ActivityQuery & { cursor?: string }) => api.get<Page<AdminActivity>>('/admin/activity', q),

  backups: (q: { state?: string; q?: string; cursor?: string }) => api.get<Page<AdminBackup> & { totals?: AdminBackupTotals }>('/admin/backups', q),
  retryBackup: (id: string) => api.post<{ queued: boolean }>(`/admin/backups/${id}/retry`),
  dropBackup: (id: string) => api.del<void>(`/admin/backups/${id}`),
}
