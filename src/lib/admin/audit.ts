export type AuditKind = 'nodes' | 'servers' | 'users' | 'templates' | 'plugins' | 'settings' | 'updates'
export type AuditEntry = { id: string; actor: { id: string; username: string | null } | null; action: string; target: string; label?: string | null; link?: string | null; before: unknown; after: unknown; ip: string | null; at: string }
export type Change = { name: string; from: string | null; to: string | null }
export type Audit = { id: string; at: Date; who: string; system: boolean; kind: AuditKind; text: string; target: string; link: string | null; ip: string | null; changes: Change[]; danger: boolean }

export const auditAreas: Record<AuditKind, string[]> = {
  nodes: ['nodes', 'locations', 'database_hosts', 'mounts', 'backup_destinations'],
  servers: ['servers', 'import', 'backups'],
  users: ['users', 'roles', 'scim'],
  templates: ['templates', 'games', 'store'],
  plugins: ['plugins'],
  settings: ['settings', 'setup', 'license', 'audit', 'api_keys', 'domains', 'announcements', 'webhooks', 'mail'],
  updates: ['updates'],
}

const areaOf = (action: string) => action.split('.')[0]!
export const kindOf = (action: string): AuditKind => (Object.keys(auditAreas) as AuditKind[]).find((k) => auditAreas[k].includes(areaOf(action))) ?? 'settings'

const risky = /(delete|uninstall|suspend|deactivate|maintenance_on|transfer|reset_2fa|sessions_revoke|revoke|undone|refused|failed|trust|role)/

export const words: Record<string, string> = {
  'settings.update': 'changed settings:',
  'settings.branding': 'changed branding',
  'settings.login': 'changed the sign-in page',
  'settings.customize': 'changed what people can customize',
  'settings.customize_reset': 'reset everyone’s look choices',
  'settings.sso': 'changed single sign-on',
  'settings.mail_test': 'sent a test mail to',
  'setup.step': 'went through setup steps:',
  'setup.later': 'left the setup for later',
  'setup.finish': 'finished the setup',
  'users.create': 'made the user',
  'users.update': 'edited the user',
  'users.suspend': 'suspended the user',
  'users.unsuspend': 'unsuspended the user',
  'users.delete': 'deleted the user',
  'users.first_admin': 'became the first admin as',
  'users.invite': 'sent an invite again to',
  'users.reset_link': 'sent a password reset to',
  'users.session_revoke': 'ended a session of',
  'users.passkey_remove': 'removed a passkey of',
  'users.api_key_remove': 'revoked an API key of',
  'users.ssh_key_remove': 'removed an SSH key of',
  'users.limits': 'changed the limits of',
  'users.sign_in_as': 'signed in as',
  'users.sign_in_as_end': 'stopped being signed in as',
  'mail.resend': 'sent an email again to',
  'api_keys.create': 'made the API key',
  'api_keys.update': 'edited the API key',
  'api_keys.delete': 'revoked the API key',
  'announcements.create': 'made the announcement',
  'announcements.update': 'edited the announcement',
  'announcements.delete': 'deleted the announcement',
  'webhooks.create': 'made the webhook',
  'webhooks.update': 'edited the webhook',
  'webhooks.secret': 'made a new secret for the webhook',
  'webhooks.delete': 'deleted the webhook',
  'domains.update': 'changed the domains',
  'domains.subdomain_remove': 'removed the subdomain',
  'domains.custom_remove': 'removed the domain',
  'backups.retry': 'sent a backup to storage again:',
  'backups.delete': 'deleted the backup',
  'users.role': 'changed the admin role of',
  'users.reset_2fa': 'turned off two-factor for',
  'users.sessions_revoke': 'signed out',
  'roles.create': 'made the role',
  'roles.update': 'edited the role',
  'roles.delete': 'deleted the role',
  'scim.token_create': 'made a SCIM token',
  'scim.token_rotate': 'replaced the SCIM token',
  'scim.token_revoke': 'turned off SCIM',
  'scim.user_create': 'made a user over SCIM:',
  'scim.user_update': 'edited a user over SCIM:',
  'scim.user_deactivate': 'suspended a user over SCIM:',
  'scim.user_delete': 'removed a user over SCIM:',
  'scim.group_create': 'made a role over SCIM:',
  'scim.group_update': 'edited a role over SCIM:',
  'scim.group_delete': 'deleted a role over SCIM:',
  'servers.create': 'made the server',
  'servers.update': 'edited the server',
  'servers.variables': 'changed the variables of',
  'servers.suspend': 'suspended the server',
  'servers.unsuspend': 'unsuspended the server',
  'servers.transfer': 'started moving the server',
  'servers.delete': 'deleted the server',
  'servers.reinstall': 'reinstalled the server',
  'servers.mark_installed': 'marked as installed the server',
  'servers.sync': 'sent waiting changes to the server',
  'servers.power.start': 'started the server',
  'servers.power.stop': 'stopped the server',
  'servers.power.restart': 'restarted the server',
  'servers.power.kill': 'force stopped the server',
  'servers.port_add': 'gave a port to the server',
  'servers.port_update': 'changed a port of the server',
  'servers.port_remove': 'took a port from the server',
  'servers.mounts': 'changed the mounts of the server',
  'servers.database_create': 'made a database for the server',
  'servers.database_update': 'changed a database of the server',
  'servers.database_rotate': 'changed a database password of the server',
  'servers.database_delete': 'deleted a database of the server',
  'nodes.create': 'added the node',
  'nodes.update': 'edited the node',
  'nodes.delete': 'removed the node',
  'nodes.enrol': 'connected the node',
  'nodes.enrol_token': 'made a token for the node',
  'nodes.encrypted': 'encrypted the connection to',
  'nodes.certificate_changed': 'took a new certificate from',
  'nodes.certificate_offered': 'noticed another certificate on',
  'nodes.certificate_accepted': 'accepted a new certificate from',
  'nodes.plain_http_allowed': 'allowed http for the node',
  'nodes.plain_http_refused': 'stopped http for the node',
  'nodes.key_changed': 'changed the key of the node',
  'nodes.sftp_passwords_allowed': 'allowed SFTP passwords over http on',
  'nodes.sftp_passwords_refused': 'stopped SFTP passwords over http on',
  'nodes.maintenance_on': 'started maintenance on the node',
  'nodes.maintenance_off': 'ended maintenance on the node',
  'nodes.allocations_add': 'added ports to',
  'nodes.allocations_update': 'edited ports of',
  'nodes.allocations_delete': 'removed ports from',
  'nodes.sync': 'sent every server again to the node',
  'locations.create': 'added the location',
  'locations.update': 'edited the location',
  'locations.delete': 'removed the location',
  'database_hosts.create': 'added the database host',
  'database_hosts.update': 'edited the database host',
  'database_hosts.delete': 'removed the database host',
  'database_hosts.test': 'tested the database host',
  'mounts.create': 'added the mount',
  'mounts.update': 'edited the mount',
  'mounts.delete': 'removed the mount',
  'backup_destinations.delete': 'removed the backup storage',
  'locations.replace': 'changed locations',
  'database_hosts.replace': 'changed database hosts',
  'mounts.replace': 'changed mounts',
  'backup_destinations.replace': 'changed backup storage',
  'backup_destinations.test': 'tested the backup storage',
  'templates.create': 'made the template',
  'templates.import': 'imported the template',
  'templates.update': 'edited the template',
  'templates.delete': 'deleted the template',
  'templates.copy': 'duplicated a template as',
  'templates.move': 'moved servers away from the template',
  'templates.order': 'changed the order of',
  'templates.on': 'turned on the template',
  'templates.off': 'turned off the template',
  'templates.restore': 'went back to an earlier version of',
  'templates.install': 'added from the store:',
  'templates.update_store': 'updated from the store:',
  'games.update': 'edited the game',
  'games.order': 'changed the order of',
  'store.repo_add': 'added to the template store:',
  'store.repo_on': 'turned on the repository',
  'store.repo_off': 'turned off the repository',
  'store.repo_remove': 'took out of the template store:',
  'store.token_set': 'saved a store token for',
  'store.token_remove': 'removed the store token for',
  'plugins.install': 'installed the plugin',
  'plugins.update': 'updated the plugin',
  'plugins.uninstall': 'removed the plugin',
  'plugins.enable': 'turned on the plugin',
  'plugins.disable': 'turned off the plugin',
  'plugins.grant': 'allowed more for the plugin',
  'plugins.trust': 'changed the trust of the plugin',
  'plugins.settings': 'changed the settings of the plugin',
  'plugins.default_theme': 'changed the default theme:',
  'plugins.policy': 'changed which plugins may run',
  'plugins.revocations_checked': 'checked for withdrawn plugins',
  'plugins.install_refused': 'was refused when installing the plugin',
  'plugins.enable_refused': 'was refused when turning on the plugin',
  'plugins.auto_disable': 'turned off the crashing plugin',
  'plugins.revoked': 'turned off the withdrawn plugin',
  'plugins.integrity_failed': 'turned off the changed plugin',
  'plugins.signature_failed': 'turned off the badly signed plugin',
  'plugins.unverified_blocked': 'turned off the unverified plugin',
  'import.done': 'finished importing from',
  'import.undone': 'undid the import from',
  'license.set': 'added a license for',
  'license.remove': 'removed the license for',
  'updates.settings': 'changed how updates are checked',
  'updates.panel': 'started updating the panel to',
  'updates.nodes': 'started updating the nodes',
  'updates.finish': 'finished an update to',
  'audit.export': 'exported the audit log as',
  'audit.retention': 'changed how long the audit log is kept',
}

const spaced = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[._-]+/g, ' ').toLowerCase().trim()

export function textOf(action: string) {
  const known = words[action]
  if (known) return known
  const [area, ...rest] = action.split('.')
  return `${spaced(rest.join(' ')) || 'changed'} (${spaced(area!)})`
}

const names: Record<string, string> = {
  memory_mib: 'Memory (MB)',
  memoryMiB: 'Memory (MB)',
  swap_mib: 'Swap (MB)',
  disk_mib: 'Disk (MB)',
  diskMiB: 'Disk (MB)',
  cpu_pct: 'CPU (%)',
  memoryOver: 'Extra memory (%)',
  diskOver: 'Extra disk (%)',
  owner_id: 'Owner ID',
  template_id: 'Template ID',
  database_limit: 'Databases',
  backup_limit: 'Backups',
  port_limit: 'Extra ports',
  io_weight: 'Disk priority',
  oom_killer: 'Stop when out of memory',
  listed_public: 'Shown on the sign-in page',
  apiUrl: 'Daemon address',
  fqdn: 'Address',
  ip: 'IP',
}
const nameOf = (key: string) => names[key] ?? spaced(key).replace(/^./, (c) => c.toUpperCase())

type Bag = Record<string, unknown>
const isBag = (v: unknown): v is Bag => !!v && typeof v === 'object' && !Array.isArray(v)
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const blank = (v: unknown) => v === null || v === undefined || v === ''

export function show(v: unknown): string | null {
  if (blank(v)) return null
  if (v === '[redacted]') return 'hidden'
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (Array.isArray(v)) return v.length ? v.map((x) => (isBag(x) ? titleOf(x) : (show(x) ?? 'empty'))).join(', ') : 'none'
  if (isBag(v)) return JSON.stringify(v)
  return String(v)
}

const titleOf = (x: Bag) => String(x.name || x.label || x.short || x.id || 'entry')

function listChanges(before: unknown[], after: unknown[]): Change[] {
  const rows = (l: unknown[]) => l.filter(isBag)
  const idOf = (x: Bag) => String(x.id ?? titleOf(x))
  const was = new Map(rows(before).map((x) => [idOf(x), x]))
  const out: Change[] = []
  for (const x of rows(after)) {
    const old = was.get(idOf(x))
    was.delete(idOf(x))
    if (!old) out.push({ name: titleOf(x), from: null, to: 'added' })
    else for (const c of bagChanges(old, { ...old, ...x })) out.push({ ...c, name: `${titleOf(x)}: ${c.name}` })
  }
  for (const x of was.values()) out.push({ name: titleOf(x), from: null, to: 'removed' })
  return out
}

function bagChanges(before: Bag, after: Bag, prefix = ''): Change[] {
  const out: Change[] = []
  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const [a, b] = [before[k], after[k]]
    if (same(a, b) || (blank(a) && blank(b)) || b === 'unchanged') continue
    const name = prefix ? `${prefix}, ${spaced(k)}` : nameOf(k)
    if (isBag(a) && isBag(b)) out.push(...bagChanges(a, b, name))
    else if (Array.isArray(a) && Array.isArray(b) && [...a, ...b].some(isBag)) out.push(...listChanges(a, b))
    else out.push({ name, from: show(a), to: show(b) ?? 'empty' })
  }
  return out
}

export function changesOf(before: unknown, after: unknown): Change[] {
  if (Array.isArray(before) || Array.isArray(after)) return listChanges(Array.isArray(before) ? before : [], Array.isArray(after) ? after : [])
  if (isBag(before) && isBag(after)) {
    const partial = Object.keys(after).every((k) => !(k in before))
    return partial ? changesOf(null, after) : bagChanges(before, { ...before, ...after })
  }
  const one = isBag(after) ? after : isBag(before) ? before : null
  if (!one) return []
  return Object.entries(one).flatMap(([k, v]) => {
    const text = show(v)
    return text === null ? [] : [{ name: nameOf(k), from: null, to: text }]
  })
}

export function toAudit(a: AuditEntry): Audit {
  return {
    id: a.id,
    at: new Date(a.at),
    who: a.actor ? (a.actor.username ?? 'Deleted user') : 'Imperium',
    system: !a.actor,
    kind: kindOf(a.action),
    text: textOf(a.action),
    target: a.label || a.target,
    link: a.link ?? null,
    ip: a.ip,
    changes: changesOf(a.before, a.after),
    danger: risky.test(a.action),
  }
}
