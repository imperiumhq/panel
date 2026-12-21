export type ConnectionState = 'encrypted' | 'certificate' | 'local' | 'open'
export type ConnectionWhy = 'old_daemon' | 'soon' | 'no_answer' | 'changed_answer' | 'blocked' | 'certificate'
export type NodeConnection = { state: ConnectionState; why: ConnectionWhy | null; fingerprint: string | null; since: string | null; keyChangedAt: string | null }
export type SftpPasswords = 'safe' | 'allowed' | 'refused'

export type Words = { tone: 'good' | 'warn' | 'bad'; title: string; body: string }

const open: Partial<Record<ConnectionWhy, string>> = {
  old_daemon: 'Its daemon is too old to encrypt. Update it, and the connection encrypts itself within a few minutes.',
  soon: 'Its daemon can encrypt. The panel moves it over by itself, at most 20 minutes after the panel started.',
  no_answer: 'The panel could not ask it for its certificate. It tries again every few minutes.',
  blocked: 'Something between the panel and the node only lets http through, like a proxy. Let the panel reach the port of the daemon directly.',
}

export function connectionWords(c: NodeConnection): Words {
  if (c.why === 'changed_answer') return { tone: 'bad', title: 'Someone may be in between', body: 'The node could not prove who it is, so the panel sends it nothing. Look at the network between them. If you set the node up again, connect it again under Maintenance.' }
  if (c.state === 'encrypted') {
    if (c.why === 'certificate') return { tone: 'bad', title: 'Something else answers at its address', body: 'It does not have the certificate of this node, so the panel sends it nothing. If you installed the node again, connect it again under Maintenance.' }
    return { tone: 'good', title: 'Encrypted', body: 'The panel only talks to the certificate of this node, also when its address changes.' }
  }
  if (c.state === 'certificate') return { tone: 'good', title: 'Encrypted', body: 'Its address has a public certificate, which the panel checks each time.' }
  if (c.state === 'local') return { tone: 'good', title: 'On this machine', body: 'It runs next to the panel, so nothing goes over the network.' }
  return { tone: 'warn', title: 'Not encrypted', body: `Others on the way can read its key, console and files. ${open[c.why ?? 'soon'] ?? open.soon}` }
}

export const passwordWords: Record<Exclude<SftpPasswords, 'safe'>, Words> = {
  refused: { tone: 'warn', title: 'SFTP takes no passwords on it', body: 'The node checks them with the panel, which only has http, so others could read them. SSH keys work. Give the panel https to allow passwords.' },
  allowed: { tone: 'warn', title: 'SFTP passwords travel readable', body: 'You allowed the node to send them to the panel over http. Give the panel https, then nobody can read them.' },
}

export const printed = (fingerprint: string) => fingerprint.match(/.{1,4}/g)?.join(' ') ?? ''

export const commandWarning = { title: 'This page is open over http', body: 'Someone on the way could change the command before you copy it, and it runs as root. Give the panel https first, or open it through an SSH tunnel.' }
