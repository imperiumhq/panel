export type Ability = { id: string; name: string; on: string; off: string }

export const abilities: Ability[] = [
  { id: 'limits', name: 'Every limit', on: 'Swap, IO weight, CPU threads and process limits are applied.', off: 'Only memory, CPU and disk are sent. The other limits do nothing here.' },
  { id: 'suspend', name: 'Suspensions', on: 'Suspended servers can not be started by anything.', off: 'Suspended servers are stopped, but a schedule on the node could start them.' },
  { id: 'mounts', name: 'Mounts', on: 'Servers can use shared folders of this machine.', off: 'Servers on it do not get mounts.' },
  { id: 'server-status', name: 'Reasons', on: 'It says why an install or a start failed.', off: 'You only see that an install or a start failed.' },
  { id: 'reports', name: 'Live reports', on: 'It sends use, crashes and activity on its own.', off: 'The panel asks it once a minute instead.' },
  { id: 'sftp-panel', name: 'SFTP with panel accounts', on: 'People sign in to SFTP with their panel account.', off: 'People can not use SFTP on it.' },
  { id: 'logs', name: 'Its own log', on: 'You can read its log here.', off: 'You have to read its log on the machine.' },
  { id: 'schedule-timezone', name: 'Schedules in local time', on: 'Schedules follow their own time zone, also when the clocks change.', off: 'The panel turns schedule times into UTC and sends them again when the clocks change.' },
  { id: 'remote-import', name: 'Import over SFTP and FTP', on: 'Files can be copied over from another host.', off: 'Files can not be copied from another host.' },
  { id: 'backup-upload', name: 'Backup storage', on: 'It sends backups to backup storage.', off: 'Backups stay on this machine.' },
  { id: 'tls', name: 'Encryption', on: 'It has a certificate of its own, so the panel can encrypt what it sends.', off: 'It can not encrypt its connection to the panel by itself.' },
  { id: 'self-update', name: 'Updates from the panel', on: 'You can update it under Updates.', off: 'You have to update it on the machine.' },
]
