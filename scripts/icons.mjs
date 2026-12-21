import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { getIcons } from '@iconify/utils'

const roles = {
  console: ['square-terminal', 'terminal-2', 'terminal-window', 'command-line', 'terminal', 'code-square', 'programming'],
  files: ['folder', 'folder-2', 'folder-01'],
  databases: ['database', 'server-square', 'database-01', 'data', 'circle-stack'],
  backups: ['history', 'clock-counter-clockwise', 'archive-box', 'archive', 'restart', 'history-2', 'backup'],
  schedules: ['calendar-clock', 'calendar-time', 'calendar', 'calendar-03', 'calendar-mark', 'calendar-2'],
  users: ['users', 'users-group-rounded', 'user-group', 'group', 'user-multiple', 'users-group-two-rounded', 'group-2'],
  network: ['globe', 'world', 'global', 'globe-02', 'earth', 'internet'],
  startup: ['zap', 'bolt', 'lightning', 'flash', 'flash-circle', 'electricity'],
  settings: ['settings', 'gear-six', 'cog-6-tooth', 'settings-02', 'settings-3', 'tuning-2'],
  activity: ['activity', 'pulse', 'chart-line', 'presentation-chart-line', 'graph', 'activity-01', 'pulse-2', 'pulse-line'],
  tools: ['box', 'cube', 'cube-transparent', 'package', 'box-minimalistic', 'cube-01', 'box-3'],
  search: ['search', 'magnifying-glass', 'magnifer', 'search-01', 'search-2', 'search-line'],
  bell: ['bell', 'bell-02', 'bell-bing', 'notification', 'notification-03', 'notification-2'],
  collapse: ['panel-left-close', 'layout-sidebar-left-collapse', 'sidebar-simple', 'sidebar-left', 'sidebar-left-01', 'sidebar', 'sidebar-minimalistic', 'layout-left', 'chevron-double-left'],
  expand: ['panel-left-open', 'layout-sidebar-left-expand', 'sidebar-simple', 'sidebar-left', 'sidebar-left-01', 'sidebar', 'sidebar-minimalistic', 'layout-left', 'chevron-double-right'],
  restart: ['rotate-cw', 'rotate-clockwise', 'arrow-clockwise', 'arrow-path', 'refresh', 'refresh-circle', 'restart', 'refresh-2'],
  stop: ['square', 'player-stop', 'stop', 'stop-circle', 'stop-sign'],
  play: ['play', 'player-play', 'play-circle'],
  copy: ['copy', 'copy-01', 'document-duplicate', 'copy-2'],
  check: ['check', 'check-circle', 'tick-02', 'check-line', 'check-read'],
  download: ['download', 'download-simple', 'arrow-down-tray', 'download-01', 'download-minimalistic', 'download-2'],
  popout: ['open-new-window', 'external-link', 'arrow-square-out', 'arrow-top-right-on-square', 'link-square-02', 'square-top-down', 'share', 'arrow-right-up'],
  updown: ['sort', 'chevrons-up-down', 'selector', 'caret-up-down', 'chevron-up-down', 'unfold-more', 'sort-vertical', 'transfer-vertical', 'unfold'],
  down: ['chevron-down', 'caret-down', 'nav-arrow-down', 'arrow-down-01', 'alt-arrow-down', 'down'],
  right: ['chevron-right', 'caret-right', 'nav-arrow-right', 'arrow-right-01', 'alt-arrow-right', 'right'],
  arrowdown: ['arrow-down', 'arrow-down-02', 'arrow-down-line'],
  mods: ['package', 'box', 'cube', 'package-01', 'box-minimalistic', 'cube-3d'],
  plugins: ['plug', 'plug-zap', 'puzzle', 'plug-connected', 'plug-01', 'plug-circle', 'puzzle-2', 'plugin', 'puzzle-piece'],
  versions: ['git-branch', 'git-fork', 'arrows-split', 'git-branch-01', 'branching-paths-up', 'git-merge', 'git-pull-request', 'version', 'arrows-right-left'],
  players: ['user-round', 'user', 'user-circle', 'user-01', 'user-rounded', 'user-3'],
  worlds: ['earth', 'globe-hemisphere-west', 'planet', 'world', 'globe-02', 'globus', 'earth-2', 'globe-europe-africa'],
  docs: ['book-open', 'book', 'book-open-01', 'notebook', 'book-2', 'book-bookmark'],
  file: ['file', 'document', 'file-01', 'page', 'file-text', 'document-text'],
  filecode: ['file-code', 'code-bracket-square', 'code-file', 'file-code-01', 'document-code', 'file-code-2', 'code'],
  archive: ['file-archive', 'archive', 'file-zip', 'archive-box', 'zip', 'archive-minimalistic', 'file-zipper'],
  upload: ['upload', 'upload-simple', 'arrow-up-tray', 'upload-01', 'upload-minimalistic', 'upload-2'],
  plus: ['plus', 'add', 'add-circle', 'plus-circle'],
  more: ['ellipsis', 'dots', 'dots-three', 'more-horiz', 'more-horizontal', 'menu-dots', 'more-1', 'ellipsis-horizontal'],
  trash: ['trash-2', 'trash', 'delete', 'trash-bin-minimalistic', 'delete-02', 'delete-2', 'bin'],
  lock: ['lock', 'lock-keyhole', 'lock-closed', 'lock-password', 'lock-2'],
  cloud: ['cloud', 'cloud-upload', 'cloud-01', 'cloud-storage', 'cloud-2'],
  server: ['server', 'hard-drive', 'database', 'server-2', 'server-stack'],
  filter: ['funnel', 'filter', 'list-filter', 'filter-2', 'filter-horizontal', 'tuning'],
  grid: ['layout-grid', 'grid-four', 'squares-2x2', 'grid', 'widget', 'grid-view', 'dashboard'],
  list: ['list', 'list-bullets', 'list-01', 'list-ul', 'menu', 'list-check'],
  crown: ['crown', 'crown-minimalistic', 'crown-simple', 'star'],
  ban: ['ban', 'prohibit', 'no-symbol', 'forbidden', 'block', 'forbidden-circle', 'unavailable'],
  logout: ['log-out', 'logout', 'sign-out', 'arrow-right-on-rectangle', 'logout-2', 'exit'],
  edit: ['pencil', 'edit', 'pencil-simple', 'pencil-square', 'pen', 'pen-2', 'edit-02'],
  close: ['x', 'close', 'xmark', 'x-mark', 'cancel', 'close-circle', 'cancel-01'],
  warning: ['triangle-alert', 'alert-triangle', 'warning', 'exclamation-triangle', 'danger-triangle', 'alert-02', 'warning-triangle'],
  sparkle: ['sparkles', 'sparkle', 'magic-wand', 'stars', 'star-shine'],
  swap: ['arrow-left-right', 'arrows-left-right', 'arrows-exchange', 'arrows-right-left', 'transfer-horizontal', 'data-transfer-horizontal', 'arrow-swap-horizontal'],
  folderopen: ['folder-open', 'folder-open-01', 'folder-2', 'folder'],
  newfolder: ['folder-plus', 'folder-add', 'folder-add-01', 'folder-plus-2', 'folder'],
  newfile: ['file-plus', 'document-plus', 'file-add', 'add-file', 'file-add-01', 'file-plus-2', 'file'],
  undo: ['undo-2', 'arrow-back-up', 'arrow-u-up-left', 'arrow-uturn-left', 'undo', 'undo-02', 'undo-left', 'arrow-go-back', 'back-2-line', 'back-line', 'arrow-left-up-line'],
  diff: ['file-diff', 'git-compare', 'git-diff', 'arrows-left-right', 'git-compare-arrows', 'arrows-right-left'],
  wrap: ['wrap-text', 'text-wrap', 'arrow-u-down-left', 'text-wrap-disabled', 'paragraph', 'text', 'bars-3-bottom-left', 'arrow-uturn-down'],
  move: ['folder-input', 'folder-symlink', 'arrow-square-in', 'folder-move', 'folder-export', 'folder'],
  key: ['key-round', 'key', 'key-01', 'key-minimalistic', 'key-2'],
  sliders: ['sliders-horizontal', 'adjustments-horizontal', 'sliders-horizontal', 'tuning', 'settings-01', 'settings-3', 'equalizer', 'filter-list', 'settings'],
  code: ['code', 'code-xml', 'brackets-curly', 'code-bracket', 'source-code', 'code-circle', 'code-2'],
  eye: ['eye', 'eye-01', 'eye-open', 'eye-2'],
  eyeoff: ['eye-off', 'eye-slash', 'eye-closed', 'eye-off-01', 'eye-close', 'eye-2'],
  sun: ['sun', 'sun-medium', 'sun-01', 'sun-2', 'sun-line'],
  moon: ['moon', 'moon-02', 'moon-stars', 'moon-line', 'moon-star'],
  monitor: ['monitor', 'desktop', 'computer-desktop', 'computer', 'monitor-01', 'display'],
  clock: ['clock', 'clock-01', 'clock-circle', 'clock-2', 'time'],
  message: ['message-square', 'message', 'chat-circle', 'chat-bubble-left', 'message-01', 'chat-round', 'chat-1', 'chat-lines'],
  mail: ['mail', 'envelope', 'envelope-simple', 'mail-01', 'letter', 'mail-line', 'mail-2'],
  shield: ['shield', 'shield-check', 'shield-01', 'shield-2', 'shield-minimalistic'],
  link: ['link', 'link-2', 'link-simple', 'link-01', 'link-minimalistic', 'link-circle'],
  hourglass: ['hourglass', 'hourglass-high', 'hourglass-01', 'hourglass-line', 'clock'],
  map: ['map', 'map-2', 'map-trifold', 'map-01', 'map-point', 'map-line'],
  dice: ['dices', 'dice-5', 'dice-five', 'dice-01', 'dice', 'dice-6', 'cube', 'sparkles'],
  cpu: ['cpu', 'cpu-chip', 'chip', 'cpu-2', 'cpu-line', 'cpu-bolt'],
  invite: ['user-plus', 'user-add', 'user-plus-01', 'user-plus-2', 'add-user'],
  star: ['star', 'star-01', 'star-line', 'star-2'],
  login: ['log-in', 'login', 'sign-in', 'arrow-left-on-rectangle', 'login-2', 'enter'],
  info: ['info', 'info-circle', 'information-circle', 'info-square', 'information'],
  gamepad: ['gamepad-2', 'puzzle-piece', 'device-gamepad-2', 'game-controller', 'gamepad', 'game', 'gamepad-old'],
  memory: ['memory-stick', 'cpu-chip', 'device-sd-card', 'memory', 'ram', 'sd-card', 'cpu'],
  pin: ['pin', 'pinned', 'push-pin', 'map-pin', 'pin-2'],
  home: ['house', 'home', 'home-2', 'home-01', 'home-simple', 'home-smile'],
  fingerprint: ['fingerprint', 'fingerprint-simple', 'finger-print', 'finger-print-01', 'fingerprint-circle'],
  arrowleft: ['arrow-left', 'arrow-left-01', 'arrow-left-line', 'arrow-left-02'],
  arrowright: ['arrow-right', 'arrow-right-01', 'arrow-right-line', 'arrow-right-02'],
  tag: ['tag', 'tag-simple', 'tag-01', 'tag-line', 'tag-2'],
  command: ['command', 'command-line', 'key-command'],
  phone: ['smartphone', 'device-mobile', 'device-phone-mobile', 'smart-phone-01', 'smartphone-2', 'cellphone', 'phone'],
  laptop: ['laptop', 'device-laptop', 'computer-desktop', 'laptop-01', 'laptop-minimalistic', 'computer'],
  palette: ['palette', 'paint-brush', 'swatch', 'paint-board', 'pallete-2', 'palette-2', 'color-palette'],
  send: ['send', 'paper-plane-tilt', 'paper-airplane', 'sent', 'plain', 'send-plane', 'send-2'],
  wrench: ['wrench', 'tool', 'wrench-screwdriver', 'wrench-01', 'tuning-square', 'settings'],
  disk: ['hard-drive', 'device-floppy', 'circle-stack', 'hard-drive-01', 'ssd', 'database', 'server'],
  inbox: ['inbox', 'tray', 'inbox-stack', 'inbox-01', 'inbox-line', 'mailbox', 'mail-in'],
  megaphone: ['megaphone', 'speakerphone', 'megaphone-simple', 'megaphone', 'megaphone-01', 'speaker', 'announcement-01', 'volume-2'],
  store: ['store', 'building-store', 'storefront', 'building-storefront', 'shop', 'store-01', 'shop-2', 'shopping-bag'],
  pause: ['pause', 'player-pause', 'pause-circle', 'pause-02', 'pause-line'],
  scroll: ['scroll-text', 'file-text', 'scroll', 'clipboard-document-list', 'clipboard-list', 'clipboard-text', 'document-text', 'file-list'],
  location: ['map-pin', 'map-pin', 'map-pin', 'map-pin', 'location-01', 'map-point', 'location', 'pin'],
  update: ['circle-arrow-up', 'circle-arrow-up', 'arrow-circle-up', 'arrow-up-circle', 'circle-arrow-up-01', 'round-arrow-up', 'arrow-up-circle-line', 'arrow-up'],
  terminal: ['terminal', 'terminal-2', 'terminal-window', 'command-line', 'square-terminal'],
}

const fa = {
  console: 'terminal', files: 'folder', databases: 'database', backups: 'clock-rotate-left', schedules: 'calendar-days', users: 'users',
  network: 'globe', startup: 'bolt', settings: 'gear', activity: 'chart-line', tools: 'cube', search: 'magnifying-glass', bell: 'bell',
  collapse: 'angles-left', expand: 'angles-right', restart: 'rotate-right', stop: 'stop', play: 'play', copy: 'copy', check: 'check',
  download: 'download', popout: 'arrow-up-right-from-square', updown: 'sort', down: 'chevron-down', right: 'chevron-right', arrowdown: 'arrow-down',
  mods: 'box', plugins: 'plug', versions: 'code-branch', players: 'user', worlds: 'earth-americas', docs: 'book-open', file: 'file',
  filecode: 'file-code', archive: 'file-zipper', upload: 'upload', plus: 'plus', more: 'ellipsis', trash: 'trash-can', lock: 'lock',
  cloud: 'cloud', server: 'server', filter: 'filter', grid: 'table-cells-large', list: 'list', crown: 'crown', ban: 'ban',
  logout: 'right-from-bracket', edit: 'pen', close: 'xmark', warning: 'triangle-exclamation', sparkle: 'wand-magic-sparkles', swap: 'right-left',
  folderopen: 'folder-open', newfolder: 'folder-plus', newfile: 'file-circle-plus', undo: 'rotate-left', diff: 'code-compare', wrap: 'paragraph',
  move: 'file-export', key: 'key', sliders: 'sliders', code: 'code', eye: 'eye', eyeoff: 'eye-slash', sun: 'sun', moon: 'moon', monitor: 'desktop',
  clock: 'clock', message: 'message', mail: 'envelope', shield: 'shield-halved', link: 'link', hourglass: 'hourglass-half', map: 'map',
  dice: 'dice', cpu: 'microchip', invite: 'user-plus', star: 'star', login: 'right-to-bracket', info: 'circle-info', gamepad: 'gamepad',
  memory: 'memory', pin: 'thumbtack', home: 'house', fingerprint: 'fingerprint', arrowleft: 'arrow-left', arrowright: 'arrow-right', tag: 'tag',
  command: 'terminal', phone: 'mobile-screen', laptop: 'laptop', palette: 'palette', send: 'paper-plane', wrench: 'wrench', disk: 'hard-drive',
  inbox: 'inbox', megaphone: 'bullhorn', store: 'store', pause: 'pause', scroll: 'scroll', location: 'location-dot', update: 'circle-arrow-up',
  terminal: 'terminal',
}

const re = {
  more: 'more-h',
  versions: 'branch-up',
  console: 'terminal-square',
  popout: 'square-share',
  updown: 'sort-v',
  diff: 'arrow-swap-horizontal',
  dice: 'puzzle',
  scroll: 'scroll',
}

const libs = {
  lucide: { prefix: 'lucide', suffix: '' },
  tabler: { prefix: 'tabler', suffix: '' },
  phosphor: { prefix: 'ph', suffix: '' },
  'phosphor-duotone': { prefix: 'ph', suffix: '-duotone' },
  'phosphor-fill': { prefix: 'ph', suffix: '-fill' },
  'solar-linear': { prefix: 'solar', suffix: '-linear' },
  'solar-duotone': { prefix: 'solar', suffix: '-bold-duotone' },
  heroicons: { prefix: 'heroicons', suffix: '' },
  iconoir: { prefix: 'iconoir', suffix: '' },
  mingcute: { prefix: 'mingcute', suffix: '-line' },
  hugeicons: { prefix: 'hugeicons', suffix: '' },
  fontawesome: { prefix: 'fa6-solid', suffix: '', fa: true },
  'fontawesome-regular': { prefix: 'fa6-regular', suffix: '', fa: true, fallback: 'fa6-solid' },
  reicon: { prefix: 'reicon', suffix: '' },
}

function reicon() {
  const dir = new URL('../node_modules/reicon/icons/', import.meta.url)
  const pick = (src, k) => src.match(new RegExp('\\b' + k + ': `([\\s\\S]*?)`'))?.[1]
  const icons = {}
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.js')) continue
    const src = readFileSync(new URL(f, dir), 'utf8')
    const body = pick(src, 'F') ?? pick(src, 'O')
    if (!body) continue
    const name = f.slice(0, -3).replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Za-z])([0-9])/g, '$1-$2').toLowerCase()
    icons[name] = { body: body.replace(/\s*\n\s*/g, '') }
  }
  return { prefix: 'reicon', icons, width: 24, height: 24 }
}

const sets = {}
const load = (p) => (sets[p] ??= p === 'reicon' ? reicon() : JSON.parse(readFileSync(new URL(`../node_modules/@iconify-json/${p}/icons.json`, import.meta.url))))
const has = (set, n) => !!(set.icons[n] || set.aliases?.[n])

const map = {}
const missing = []
for (const [lib, { prefix, suffix, fa: isFa, fallback }] of Object.entries(libs)) {
  const set = load(prefix)
  map[lib] = {}
  for (const [role, cands] of Object.entries(roles)) {
    if (isFa) {
      const n = fa[role] ?? cands[0]
      const p = has(set, n) ? prefix : fallback && has(load(fallback), n) ? fallback : null
      if (!p) { missing.push(`${lib}:${role}`); continue }
      map[lib][role] = `${p}:${n}`
      continue
    }
    let hit = lib === 'reicon' && re[role] && has(set, re[role]) ? re[role] : cands.map((c) => c + suffix).find((n) => has(set, n))
    if (!hit && suffix) hit = cands.find((n) => has(set, n))
    if (!hit) {
      const kw = cands[0].split('-')[0]
      hit = Object.keys(set.icons).find((n) => n.includes(kw) && n.endsWith(suffix))
    }
    if (!hit) { missing.push(`${lib}:${role}`); continue }
    map[lib][role] = `${prefix}:${hit}`
  }
}

const dir = new URL('../src/lib/icons/', import.meta.url)
mkdirSync(dir, { recursive: true })
for (const [lib, roleMap] of Object.entries(map)) {
  const names = {}
  for (const id of Object.values(roleMap)) {
    const [p, n] = id.split(':')
    ;(names[p] ??= new Set()).add(n)
  }
  const collections = Object.entries(names).map(([p, n]) => getIcons(load(p), [...n]))
  writeFileSync(
    new URL(`${lib}.ts`, dir),
    `import type { IconifyJSON } from '@iconify/vue'\n\nexport const map = ${JSON.stringify(roleMap)} as const\n\nexport const collections = ${JSON.stringify(collections)} as unknown as IconifyJSON[]\n`,
  )
}
console.log('missing', missing)
for (const l of Object.keys(map)) console.log(l, Object.values(map[l]).map((v) => v.split(':')[1]).join(' '))
