import { reactive } from 'vue'
import { properties } from './data'

export type Tok = { c: string; v: string }
export type Lang = 'properties' | 'yaml' | 'json' | 'shell' | 'log' | 'text'

export const langNames: Record<Lang, string> = { properties: 'Properties', yaml: 'YAML', json: 'JSON', shell: 'Shell', log: 'Log', text: 'Plain text' }

export function langOf(name: string): Lang {
  if (/\.(properties|txt)$/.test(name) && name !== 'notes.txt') return 'properties'
  if (/\.ya?ml$/.test(name)) return 'yaml'
  if (/\.json$/.test(name)) return 'json'
  if (/\.sh$/.test(name)) return 'shell'
  if (/\.log$/.test(name)) return 'log'
  return 'text'
}

function scalar(v: string): string {
  const s = v.trim()
  if (!s) return 'plain'
  if (/^(true|false|on|off|yes|no|null|~)$/i.test(s)) return 'bool'
  if (/^-?\d[\d_.]*[a-z%]*$/i.test(s)) return 'num'
  if (/^["'].*["']$/.test(s)) return 'str'
  return 'str'
}

function lineTokens(line: string, lang: Lang): Tok[] {
  if (lang === 'properties') {
    if (/^\s*#/.test(line)) return [{ c: 'com', v: line }]
    const m = line.match(/^(\s*)([^=:\s]+)(\s*[=:]\s*)(.*)$/)
    if (!m) return [{ c: 'plain', v: line }]
    return [
      { c: 'plain', v: m[1] },
      { c: 'key', v: m[2] },
      { c: 'pun', v: m[3] },
      { c: scalar(m[4]), v: m[4] },
    ]
  }
  if (lang === 'yaml') {
    const out: Tok[] = []
    let rest = line
    let comment = ''
    const ci = rest.search(/(^|\s)#/)
    if (ci >= 0) {
      comment = rest.slice(ci)
      rest = rest.slice(0, ci)
    }
    const m = rest.match(/^(\s*)(- )?([^:#]+?)(:)(\s.*|$)/)
    if (m) {
      out.push({ c: 'plain', v: m[1] })
      if (m[2]) out.push({ c: 'pun', v: m[2] })
      out.push({ c: 'key', v: m[3] }, { c: 'pun', v: m[4] })
      if (m[5]) out.push({ c: scalar(m[5]), v: m[5] })
    } else {
      const d = rest.match(/^(\s*)(- )(.*)$/)
      if (d) out.push({ c: 'plain', v: d[1] }, { c: 'pun', v: d[2] }, { c: scalar(d[3]), v: d[3] })
      else out.push({ c: 'plain', v: rest })
    }
    if (comment) out.push({ c: 'com', v: comment })
    return out
  }
  if (lang === 'json') {
    const out: Tok[] = []
    const re = /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d+(?:\.\d+)?)|(true|false|null)|([{}[\],])|(\s+)|(.)/g
    let m: RegExpExecArray | null
    while ((m = re.exec(line))) {
      if (m[1]) {
        out.push({ c: m[2] ? 'key' : 'str', v: m[1] })
        if (m[2]) out.push({ c: 'pun', v: m[2] })
      } else if (m[3]) out.push({ c: 'num', v: m[3] })
      else if (m[4]) out.push({ c: 'bool', v: m[4] })
      else if (m[5]) out.push({ c: 'pun', v: m[5] })
      else out.push({ c: 'plain', v: m[0] })
    }
    return out
  }
  if (lang === 'shell') {
    if (/^\s*#/.test(line)) return [{ c: 'com', v: line }]
    const out: Tok[] = []
    line.split(/(\s+)/).forEach((w, i) => {
      if (!w) return
      if (/^\s+$/.test(w)) out.push({ c: 'plain', v: w })
      else if (i === 0) out.push({ c: 'kw', v: w })
      else if (/^--?[A-Za-z]/.test(w)) out.push({ c: 'key', v: w })
      else if (/\.jar$/.test(w)) out.push({ c: 'str', v: w })
      else out.push({ c: 'plain', v: w })
    })
    return out
  }
  if (lang === 'log') {
    const m = line.match(/^(\[[\d:]+ )(INFO|WARN|ERROR)(\]:? ?)(.*)$/)
    if (!m) return [{ c: 'plain', v: line }]
    return [
      { c: 'com', v: m[1] },
      { c: m[2] === 'WARN' ? 'warn' : m[2] === 'ERROR' ? 'err' : 'com', v: m[2] },
      { c: 'com', v: m[3] },
      { c: m[2] === 'ERROR' ? 'err' : 'plain', v: m[4] },
    ]
  }
  return [{ c: 'plain', v: line }]
}

export function highlight(text: string, lang: Lang): Tok[][] {
  return text.split('\n').map((l) => lineTokens(l, lang).filter((t) => t.v))
}

export type DiffRow = { kind: 'same' | 'add' | 'del'; text: string; a?: number; b?: number }

export function diff(before: string, after: string): DiffRow[] {
  const A = before.split('\n')
  const B = after.split('\n')
  const n = A.length
  const m = B.length
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const rows: DiffRow[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (A[i] === B[j]) rows.push({ kind: 'same', text: A[i], a: ++i, b: ++j })
    else if (L[i + 1][j] >= L[i][j + 1]) rows.push({ kind: 'del', text: A[i], a: ++i })
    else rows.push({ kind: 'add', text: B[j], b: ++j })
  }
  while (i < n) rows.push({ kind: 'del', text: A[i], a: ++i })
  while (j < m) rows.push({ kind: 'add', text: B[j], b: ++j })
  return rows
}

function propsText() {
  return ['#Minecraft server properties', '#Thu Dec 18 21:04:12 UTC 2026', ...properties.map((p) => `${p.key}=${p.value}`), 'enable-command-block=false', 'enforce-secure-profile=true', 'max-tick-time=60000', 'network-compression-threshold=256', 'rate-limit=0', 'server-port=25565', 'sync-chunk-writes=true'].join('\n')
}

const samples: Record<string, () => string> = {
  'server.properties': propsText,
  'eula.txt': () => '#By changing the setting below to TRUE you are indicating your agreement to our EULA (https://aka.ms/MinecraftEULA).\n#Thu Dec 04 18:11:20 UTC 2026\neula=true',
  'start.sh': () => '#!/bin/sh\n# Aikar flags, tuned for 4 GiB\njava -Xms4G -Xmx4G -XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=200 -XX:+UnlockExperimentalVMOptions -XX:+DisableExplicitGC -jar paper-1.21.4-232.jar --nogui',
  'bukkit.yml': () =>
    'settings:\n  allow-end: true\n  warn-on-overload: true\n  permissions-file: permissions.yml\n  update-folder: update\n  plugin-profiling: false\n  connection-throttle: 4000\n  query-plugins: true\n  deprecated-verbose: default\n  shutdown-message: Server closed\n  minimum-api: none\nspawn-limits:\n  monsters: 70\n  animals: 10\n  water-animals: 5\n  water-ambient: 20\n  ambient: 15\nchunk-gc:\n  period-in-ticks: 600\nticks-per:\n  animal-spawns: 400\n  monster-spawns: 1\n  autosave: 6000\naliases: now-in-commands.yml',
  'spigot.yml': () =>
    '# This is the main configuration file for Spigot.\nsettings:\n  debug: false\n  bungeecord: false\n  restart-on-crash: true\n  restart-script: ./start.sh\n  netty-threads: 4\n  timeout-time: 60\n  moved-wrongly-threshold: 0.0625\n  player-shuffle: 0\nmessages:\n  whitelist: You are not whitelisted on this server!\n  unknown-command: Unknown command. Type "/help" for help.\n  server-full: The server is full!\nworld-settings:\n  default:\n    view-distance: default\n    mob-spawn-range: 6\n    item-despawn-rate: 6000\n    merge-radius:\n      item: 2.5\n      exp: 3.0\n    entity-activation-range:\n      animals: 32\n      monsters: 32\n      raiders: 48\n      misc: 16',
  'paper-global.yml': () =>
    "# This is the global configuration file for Paper.\n_version: 29\nasync-chunks:\n  threads: -1\nchunk-loading-basic:\n  autoconfig-send-distance: true\n  player-max-chunk-load-rate: 100.0\nchunk-system:\n  gen-parallelism: default\n  io-threads: -1\n  worker-threads: -1\nmessages:\n  no-permission: '<red>I''m sorry, but you do not have permission.'\nproxies:\n  velocity:\n    enabled: false\n    online-mode: true\n    secret: ''\nwatchdog:\n  early-warning-delay: 10000\n  early-warning-every: 5000",
  'paper-world-defaults.yml': () =>
    '_version: 31\nanticheat:\n  anti-xray:\n    enabled: true\n    engine-mode: 2\n    max-block-height: 64\n    update-radius: 2\n    lava-obscures: false\nchunks:\n  auto-save-interval: default\n  delay-chunk-unloads-by: 10s\n  entity-per-chunk-save-limit:\n    arrow: 16\n    experience_orb: 16\n    snowball: 8\n  max-auto-save-chunks-per-tick: 24\nentities:\n  armor-stands:\n    do-collision-entity-lookups: true\n    tick: true\n  spawning:\n    despawn-ranges:\n      ambient:\n        hard: 128\n        soft: 32',
  'config.yml': () =>
    '# CoreProtect Config\nlanguage: en\ncheck-updates: true\nbstats: true\napi-enabled: true\nverbose: true\ndefault-radius: 10\nmax-radius: 100\nrollback-items: true\nrollback-entities: true\nskip-generic-data: true\nblock-place: true\nblock-break: true\nnatural-break: true\nblock-movement: true\npistons: true\nentity-kills: true\nsign-text: true\nbuckets: true\nchat: true\ncommands: true',
  'ops.json': () => '[\n  {\n    "uuid": "5f0c2b1e-8a4e-4c7e-b1c9-0d1a9e5c0a11",\n    "name": "Juniper",\n    "level": 4,\n    "bypassesPlayerLimit": false\n  },\n  {\n    "uuid": "a91e33d0-7c1b-4f2b-9a6e-3b54d2e1f7c8",\n    "name": "ellie.mc",\n    "level": 3,\n    "bypassesPlayerLimit": false\n  }\n]',
  'whitelist.json': () => '[\n  { "uuid": "5f0c2b1e-8a4e-4c7e-b1c9-0d1a9e5c0a11", "name": "Juniper" },\n  { "uuid": "0c7d1f9a-2b3e-4d5f-8a6b-7c8d9e0f1a2b", "name": "mossy_kat" },\n  { "uuid": "1d2e3f4a-5b6c-4d7e-8f9a-0b1c2d3e4f5a", "name": "Teo_builds" },\n  { "uuid": "2e3f4a5b-6c7d-4e8f-9a0b-1c2d3e4f5a6b", "name": "quartzling" },\n  { "uuid": "3f4a5b6c-7d8e-4f9a-0b1c-2d3e4f5a6b7c", "name": "Bramblefox" }\n]',
  'banned-players.json': () => '[\n  {\n    "uuid": "9a8b7c6d-5e4f-4a3b-2c1d-0e9f8a7b6c5d",\n    "name": "Corvid_",\n    "created": "2026-12-07 19:42:11 +0000",\n    "source": "Juniper",\n    "expires": "forever",\n    "reason": "X-ray client"\n  }\n]',
  'latest.log': () =>
    '[20:11:02 INFO]: Starting minecraft server version 1.21.4\n[20:11:02 INFO]: Loading properties\n[20:11:02 INFO]: This server is running Paper version 1.21.4-232\n[20:11:03 INFO]: Server Ping Player Sample Count: 12\n[20:11:03 INFO]: Using 4 threads for Netty based IO\n[20:11:05 INFO]: [LuckPerms] Loading server plugin LuckPerms v5.4.145\n[20:11:05 INFO]: [CoreProtect] Loading server plugin CoreProtect v22.4\n[20:11:06 WARN]: [EssentialsX] Version 2.21.0 is available, you are on 2.20.1\n[20:11:08 INFO]: Preparing level "world"\n[20:11:11 INFO]: Done (8.412s)! For help, type "help"\n[20:24:40 INFO]: Juniper joined the game\n[20:31:17 INFO]: mossy_kat joined the game\n[21:02:55 WARN]: Can\'t keep up! Is the server overloaded? Running 2140ms or 42 ticks behind\n[21:40:03 INFO]: Teo_builds joined the game\n[22:15:47 ERROR]: Could not pass event PlayerInteractEvent to squaremap v1.3.4\n[22:15:47 INFO]: quartzling joined the game',
}

export type Doc = { path: string; name: string; original: string; text: string; readonly: boolean }

export const docs = reactive<Record<string, Doc>>({})

export function openDoc(path: string, name: string): Doc {
  if (!docs[path]) {
    const t = (samples[name] ?? (() => `# ${name}\n`))()
    docs[path] = { path, name, original: t, text: t, readonly: name.endsWith('.log') }
  }
  return docs[path]
}

export function getProp(text: string, key: string) {
  const m = text.match(new RegExp(`^${key.replace(/[-]/g, '\\-')}=(.*)$`, 'm'))
  return m ? m[1] : ''
}

export function setProp(text: string, key: string, value: string) {
  const re = new RegExp(`^${key.replace(/[-]/g, '\\-')}=.*$`, 'm')
  return re.test(text) ? text.replace(re, `${key}=${value}`) : `${text}\n${key}=${value}`
}

export function commitProps(text: string) {
  for (const p of properties) p.value = getProp(text, p.key) || p.value
}
