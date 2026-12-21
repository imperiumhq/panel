import type { AdminActivity } from '../api/contract'

const words: Record<string, string> = {
  'auth.login': 'signed in',
  'auth.login_started': 'entered the right password and was asked for a code',
  'auth.login_failed': 'could not sign in, wrong password',
  'auth.two_factor_failed': 'entered a wrong two-step code',
  'auth.logout': 'signed out',
  'auth.reset_requested': 'asked for a password reset',
  'auth.password_reset': 'reset their password',
  'auth.staff_login': 'was opened by an admin',
  'account.registered': 'made their account',
  'account.joined': 'accepted their invite',
  'account.password': 'changed their password',
  'account.updated': 'changed their profile',
  'account.email_requested': 'asked to change their email address',
  'account.email_changed': 'changed their email address',
  'account.email_verified': 'confirmed their email address',
  'account.two_factor_enabled': 'turned on two-factor',
  'account.two_factor_disabled': 'turned off two-factor',
  'account.recovery_codes_regenerated': 'made new recovery codes',
  'account.passkey_added': 'added a passkey',
  'account.passkey_removed': 'removed a passkey',
  'account.session_revoked': 'signed out one of their devices',
  'account.api_key_created': 'made an API key',
  'account.api_key_deleted': 'deleted an API key',
  'account.ssh_key_added': 'added an SSH key',
  'account.ssh_key_removed': 'removed an SSH key',
  'account.connection_added': 'connected a sign-in account',
  'account.connection_removed': 'disconnected a sign-in account',
  'account.discord_added': 'saved a Discord webhook',
  'account.discord_removed': 'removed their Discord webhook',
  'server.create': 'made the server',
  'server.power.start': 'started',
  'server.power.stop': 'stopped',
  'server.power.restart': 'restarted',
  'server.power.kill': 'force stopped',
  'server.console.command': 'ran a console command on',
  'server.settings': 'changed the settings of',
  'server.reinstall': 'reinstalled',
  'server.installed': 'finished installing',
  'server.install_failed': 'could not install',
  'server.crashed': 'saw a crash of',
  'server.suspended': 'suspended',
  'server.unsuspended': 'unsuspended',
  'backup.create': 'made a backup of',
  'backup.completed': 'finished a backup of',
  'backup.failed': 'could not back up',
  'backup.restore': 'restored a backup of',
  'backup.delete': 'deleted a backup of',
  'people.add': 'gave someone access to',
  'people.invite': 'invited someone to',
  'people.joined': 'joined',
  'people.edit': 'changed access on',
  'people.remove': 'took away access to',
  'people.leave': 'left',
}

const plain = (event: string) => event.split('.').reverse().join(' ').replace(/[_-]/g, ' ')
const kinds: Record<string, string> = { system: 'The panel', daemon: 'The node', schedule: 'A schedule', webhook: 'A webhook', plugin: 'A plugin' }

export function sentence(a: Pick<AdminActivity, 'event' | 'actor' | 'server' | 'properties'>) {
  const by = typeof a.properties.by === 'string' ? a.properties.by : ''
  const who = a.actor.name || kinds[a.actor.kind] || 'Someone who is gone'
  const known = words[a.event]
  return { who: by && a.event !== 'auth.staff_login' ? `${by}, as ${who},` : who, text: known ?? `${plain(a.event)}${a.server ? ' on' : ''}`, note: a.event === 'auth.staff_login' && by ? `By ${by}` : '' }
}

export const known = (event: string) => event in words
