export type ConnectionState = 'encrypted' | 'certificate' | 'local' | 'open'
export type ConnectionWhy = 'old_daemon' | 'soon' | 'no_answer' | 'changed_answer' | 'blocked' | 'hidden' | 'certificate' | 'offered'
export type NodeConnection = { state: ConnectionState; why: ConnectionWhy | null; fingerprint: string | null; since: string | null; keyChangedAt: string | null; offered?: { fingerprint: string; at: string | null } | null; proven?: boolean; plainAllowed?: boolean; keyFixed?: boolean }
export type SftpPasswords = 'safe' | 'allowed' | 'refused'

export type Words = { tone: 'good' | 'warn' | 'bad'; title: string; body: string }

const open: Partial<Record<ConnectionWhy, string>> = {
  old_daemon: 'Its daemon is too old to encrypt. Update it, and the connection encrypts itself within a few minutes.',
  soon: 'Its daemon can encrypt. The panel moves it over by itself, at most 20 minutes after the panel started.',
  no_answer: 'The panel could not ask it for its certificate. It tries again every few minutes.',
  hidden: 'The node says that it can encrypt, but the panel does not get its certificate. That is normal for a while after an update. If it stays like this, something between them holds it back.',
  blocked: 'You allowed http, because something between the panel and the node blocks the encrypted connection. The panel keeps trying to encrypt.',
}

export function connectionWords(c: NodeConnection): Words {
  if (c.why === 'changed_answer') return { tone: 'bad', title: 'Someone may be in between', body: 'The node could not prove who it is, so the panel sends it nothing. Look at the network between them. If you set the node up again, connect it again under Maintenance.' }
  if (c.why === 'offered') return { tone: 'bad', title: 'Certificate changed', body: 'What answers at its address has the key of this node, but not the certificate that the panel knows. The panel sends it nothing until a full admin accepts it. Servers on it keep running.' }
  if (c.state === 'open' && c.proven && !c.plainAllowed) {
    if (c.why === 'no_answer') return { tone: 'bad', title: 'The node does not answer', body: 'The panel sends it nothing over http, because this node can encrypt. It tries again every minute. Servers on it may still be running.' }
    return { tone: 'bad', title: 'The encrypted connection is blocked', body: 'This node has shown that it can encrypt, but something between it and the panel stops that, like a proxy, a firewall or someone who wants to read along. The panel sends it nothing until it gets through. Servers on it keep running.' }
  }
  if (c.state === 'encrypted') {
    if (c.why === 'certificate') return { tone: 'bad', title: 'Something else answers at its address', body: 'It does not have the certificate of this node, so the panel sends it nothing. If you installed the node again, connect it again under Maintenance.' }
    return { tone: 'good', title: 'Encrypted', body: 'The panel only talks to the certificate of this node, also when its address changes.' }
  }
  if (c.state === 'certificate') return { tone: 'good', title: 'Encrypted', body: 'Its address has a public certificate, which the panel checks each time.' }
  if (c.state === 'local') return { tone: 'good', title: 'On this machine', body: 'It runs next to the panel, so nothing goes over the network.' }
  return { tone: 'warn', title: 'Not encrypted', body: `Others on the way can read its key, console and files. ${open[c.why ?? 'soon'] ?? open.soon}` }
}

export const certificateWords = {
  why: 'This is normal when the machine was installed again or lost its certificate files.',
  danger: 'It is dangerous when nobody did that. Someone with a stolen key may sit in between, and would read the consoles and files and get the next key as well.',
}

export const plainWords = 'The panel then sends the key of this node readable. Anyone between the panel and the node can take it and control the machine. It is safer to let the panel reach the port of the daemon directly.'

export const keyFixedWords: Words = { tone: 'warn', title: 'The panel can not change its key', body: 'This node gets its key from its environment. If the key ever went over http, others may still have it. On the machine, write the key it uses now to /etc/imperium/games.token, set token_file to that path in /etc/imperium/games.toml and restart imperiumd. The panel then changes it by itself.' }

export const passwordWords: Record<Exclude<SftpPasswords, 'safe'>, Words> = {
  refused: { tone: 'warn', title: 'SFTP takes no passwords on it', body: 'The node checks them with the panel, which only has http, so others could read them. SSH keys work. Give the panel https to allow passwords.' },
  allowed: { tone: 'warn', title: 'SFTP passwords travel readable', body: 'You allowed the node to send them to the panel over http. Give the panel https, then nobody can read them.' },
}

export const printed = (fingerprint: string) => fingerprint.match(/.{1,4}/g)?.join(' ') ?? ''

export const commandWarning = { title: 'This page is open over http', body: 'Someone on the way could change the command before you copy it, and it runs as root. Give the panel https first, or open it through an SSH tunnel.' }
