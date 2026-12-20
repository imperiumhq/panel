import { reactive } from 'vue'

export type WorkshopItem = {
  id: string
  title: string
  author: string
  preview: string
  size: number
  updated: number
  subs: number
  tags: string[]
}

export type InstalledItem = WorkshopItem & { enabled: boolean; pending: boolean; outdated: boolean }

const ugc = (a: string, b: string) => `https://images.steamusercontent.com/ugc/${a}/${b}/`

export const catalog: WorkshopItem[] = [
  { id: '110286060', title: 'rp_downtown_v4c_v2', author: 'Elevated', preview: ugc('921246653257570402', 'B7C5A44A9BA7E2E982C64E42C865E17944CF1E4E'), size: 8_954_011, updated: 1377895551, subs: 331_688, tags: ['map', 'roleplay'] },
  { id: '160250458', title: 'Wiremod', author: 'Wireteam', preview: ugc('597008945885476119', 'E423D31E5CCCED317150311A778F55782537DAFE'), size: 20_683_534, updated: 1797040467, subs: 2_289_979, tags: ['tool', 'building'] },
  { id: '104691717', title: 'PAC3', author: 'CapsAdmin', preview: ugc('1978797599015418743', 'F7DA93DC7E9CA8C20195E5E681AB40CB06D98050'), size: 8_708_763, updated: 1793500566, subs: 916_966, tags: ['tool', 'fun'] },
  { id: '773402917', title: 'Advanced Duplicator 2', author: 'Wireteam', preview: ugc('263849025222348131', '70C67C0A3A93B7806FE76E4E528F2DAB3E67485D'), size: 242_372, updated: 1794182839, subs: 527_023, tags: ['tool', 'building'] },
  { id: '104603291', title: 'Extended Spawnmenu', author: 'Rubat', preview: ugc('702859018846106764', '9E7E1946296240314751192DA0AD15B6567FF92D'), size: 42_347, updated: 1785371010, subs: 1_265_579, tags: ['tool'] },
  { id: '128093075', title: 'M9K Small Arms pack', author: 'Bob', preview: ugc('900988960351397735', 'F4548B444C8EB8A5F20F8725A00DB6F570D31455'), size: 48_838_731, updated: 1447092161, subs: 3_295_879, tags: ['weapon'] },
  { id: '128089118', title: 'M9K Assault Rifles', author: 'Bob', preview: ugc('900988960351069228', '0027FFB68EF2E5CCF8E808033E4067F6BEE77CA3'), size: 44_283_596, updated: 1447089325, subs: 3_449_477, tags: ['weapon'] },
  { id: '128091208', title: 'M9K Heavy Weapons', author: 'Bob', preview: ugc('900988960351239884', 'DBB46ECBBC8A56E748832BA8144ACE14DB51BCAD'), size: 55_675_351, updated: 1447090137, subs: 3_396_589, tags: ['weapon'] },
  { id: '2131057232', title: "[ArcCW] Arctic's Customizable Weapons (Base)", author: 'Arctic', preview: ugc('1188335431790784210', '612E4E63E2CE3E07173D5838064E52F2F5D671EB'), size: 60_502_966, updated: 1777463764, subs: 1_004_172, tags: ['weapon', 'roleplay'] },
  { id: '108024198', title: 'Food and Household items', author: 'Doc', preview: ugc('542943965383997527', '60B62339322C25076EEAED4B3F4201556843F7EF'), size: 16_568_225, updated: 1475344433, subs: 1_909_304, tags: ['model', 'roleplay'] },
  { id: '106516163', title: 'PlayX', author: 'sk89q', preview: ugc('2297466272763432001', '35B7EBE130E60AE94A7AD94F18C0BE68090BC576'), size: 736_432, updated: 1787747772, subs: 448_373, tags: ['fun'] },
  { id: '104548572', title: 'Playable Piano', author: 'MacDGuy', preview: ugc('938133153078527741', 'ED91839B72E18A2A2031FE741859777864575EDD'), size: 14_159_588, updated: 1351142102, subs: 1_209_014, tags: ['fun'] },
  { id: '112806637', title: 'Gmod Legs 3', author: 'Valkyrie', preview: ugc('1875202855979959454', 'C752C11300863D1EB61EA601AA67F195AA00D18B'), size: 20_806, updated: 1778124119, subs: 1_294_154, tags: ['fun'] },
  { id: '2155366756', title: 'VManip (Base)', author: 'Ninja', preview: ugc('1303179329597494715', 'B65F9E1827F3F7278FAA9DD61FFCF89637DCB3B5'), size: 1_223_047, updated: 1618769501, subs: 1_237_117, tags: ['fun'] },
  { id: '150455514', title: 'Hoverboards', author: 'Jinto', preview: ugc('920138415883539370', '2E46D9F0DB2902090CA2B9ADC2AAC8DB02E30336'), size: 18_354_319, updated: 1694046304, subs: 1_079_688, tags: ['vehicle', 'fun'] },
  { id: '104815552', title: 'SmartSnap', author: 'Kevlar', preview: ugc('154640637416023412', '6EDCE9E15D15FF786AAD142CA888496F0382EEA5'), size: 6_079, updated: 1502532505, subs: 1_085_230, tags: ['tool', 'building'] },
  { id: '284266415', title: 'Sci-fi Props Megapack', author: 'SPS', preview: ugc('81379587751543828', '909906685DE54B72A6AF31384CC895DA32F8DA05'), size: 59_620_820, updated: 1405039950, subs: 239_227, tags: ['model'] },
]

export const collections: Record<string, { title: string; items: string[] }> = {
  '2899017744': { title: 'Downtown RP content', items: ['110286060', '108024198', '128093075', '128089118', '128091208', '150455514', '112806637'] },
  '2911840025': { title: 'Builder pack', items: ['160250458', '773402917', '104815552', '104603291', '284266415'] },
}

const own = (id: string, extra: Partial<InstalledItem> = {}): InstalledItem => ({ ...catalog.find((c) => c.id === id)!, enabled: true, pending: false, outdated: false, ...extra })

export const workshop = reactive({
  max: 250,
  collection: '2899017744',
  target: 'garrysmod/lua/autorun/server/imperium_workshop.lua',
  appliedAt: Date.now() - 1000 * 60 * 60 * 26,
  items: [
    own('110286060'),
    own('108024198'),
    own('128093075'),
    own('128089118'),
    own('2131057232', { outdated: true }),
    own('106516163', { enabled: false }),
    own('104548572'),
  ] as InstalledItem[],
})

export function parseId(raw: string) {
  const s = raw.trim()
  const m = s.match(/[?&]id=(\d{6,12})/) ?? s.match(/^(\d{6,12})$/)
  return m ? m[1]! : null
}

export function lookup(id: string): WorkshopItem {
  const hit = catalog.find((c) => c.id === id)
  if (hit) return hit
  const n = Number(id.slice(-6))
  return { id, title: `Workshop item ${id}`, author: 'Unknown', preview: '', size: 200_000 + (n % 40) * 310_000, updated: 1790000000 - (n % 900) * 86400, subs: n % 9000, tags: [] }
}

export const steamDate = (t: number) => new Date(t * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export const fastdl = reactive({
  enabled: true,
  token: 'k3v9q2m8x4w7r1p6',
  host: 'fastdl.helsinki2.imperiumpanel.com',
  config: 'garrysmod/cfg/server.cfg',
  folders: ['maps', 'materials', 'models', 'sound', 'resource', 'particles'],
  extensions: ['.bsp', '.vmt', '.vtf', '.mdl', '.vvd', '.vtx', '.phy', '.wav', '.mp3', '.ogg', '.ttf', '.pcf'],
  served: 1_642_000_000,
})

export const fastdlUrl = () => `https://${fastdl.host}/${fastdl.token}/`

export type FieldType = 'string' | 'password' | 'int' | 'float' | 'bool' | 'select'
export type ConfigField = { key: string; label: string; type: FieldType; value: string | number | boolean; help?: string; min?: number; max?: number; options?: { value: string; label: string }[] }
export type ConfigGroup = { name: string; fields: ConfigField[] }

export const gmodConfig = reactive({
  file: 'garrysmod/cfg/server.cfg',
  groups: [
    {
      name: 'Server',
      fields: [
        { key: 'hostname', label: 'Server name', type: 'string', value: 'Downtown RP | Serious | Custom jobs', help: 'Shown in the server browser' },
        { key: 'sv_password', label: 'Join password', type: 'password', value: '', help: 'Leave empty for a public server' },
        { key: 'rcon_password', label: 'RCON password', type: 'password', value: 'set', help: 'Used by admin tools that connect over RCON' },
        { key: 'sv_loadingurl', label: 'Loading screen URL', type: 'string', value: 'https://downtownrp.net/loading', help: 'A web page players see while they join' },
        { key: 'sv_region', label: 'Region', type: 'select', value: '3', options: [{ value: '0', label: 'US East' }, { value: '1', label: 'US West' }, { value: '2', label: 'South America' }, { value: '3', label: 'Europe' }, { value: '4', label: 'Asia' }, { value: '5', label: 'Australia' }, { value: '255', label: 'World' }] },
        { key: 'sv_lan', label: 'LAN only', type: 'bool', value: false, help: 'Hides the server from the internet' },
      ],
    },
    {
      name: 'Gameplay',
      fields: [
        { key: 'sbox_noclip', label: 'Noclip for everyone', type: 'bool', value: false },
        { key: 'sbox_godmode', label: 'God mode for everyone', type: 'bool', value: false },
        { key: 'sbox_playershurtplayers', label: 'Players can hurt each other', type: 'bool', value: true },
        { key: 'sv_allowcslua', label: 'Allow client Lua', type: 'bool', value: false, help: 'Lets players run their own scripts. Keep it off on public servers' },
        { key: 'sbox_maxprops', label: 'Props per player', type: 'int', value: 40, min: 0, max: 1000 },
        { key: 'sbox_maxragdolls', label: 'Ragdolls per player', type: 'int', value: 2, min: 0, max: 100 },
        { key: 'sbox_maxvehicles', label: 'Vehicles per player', type: 'int', value: 1, min: 0, max: 50 },
        { key: 'sv_gravity', label: 'Gravity', type: 'int', value: 600, min: 0, max: 2000 },
        { key: 'phys_timescale', label: 'Physics speed', type: 'float', value: 1, min: 0.1, max: 4, help: '1 is normal speed' },
      ],
    },
    {
      name: 'Network',
      fields: [
        { key: 'sv_alltalk', label: 'Voice chat', type: 'select', value: '0', options: [{ value: '0', label: 'Team only' }, { value: '1', label: 'Everyone' }, { value: '2', label: 'Everyone, by distance' }, { value: '3', label: 'Nearby players' }] },
        { key: 'sv_minrate', label: 'Min rate', type: 'int', value: 30000, min: 0, max: 1048576, help: 'Bytes per second' },
        { key: 'sv_maxrate', label: 'Max rate', type: 'int', value: 0, min: 0, max: 1048576, help: '0 means no limit' },
        { key: 'sv_timeout', label: 'Timeout', type: 'int', value: 120, min: 10, max: 600, help: 'Seconds before a frozen player is kicked' },
        { key: 'net_maxfilesize', label: 'Max download size', type: 'int', value: 64, min: 1, max: 64, help: 'In megabytes' },
      ],
    },
  ] as ConfigGroup[],
})

export type GmodAddon = { id: string; name: string; desc: string; author: string; version: string; kind: 'Admin' | 'DarkRP' | 'Building' | 'Tools' | 'Logs'; size: number; stars: number; needs?: string[]; folder: string }

export const gmodAddons: GmodAddon[] = [
  { id: 'ulx', name: 'ULX', desc: 'The classic admin mod: kick, ban, teleport, ranks and a menu', author: 'Team Ulysses', version: '3.73', kind: 'Admin', size: 412_000, stars: 1200, needs: ['ulib'], folder: 'ulx' },
  { id: 'ulib', name: 'ULib', desc: 'The library ULX is built on', author: 'Team Ulysses', version: '2.71', kind: 'Admin', size: 268_000, stars: 410, folder: 'ulib' },
  { id: 'sam', name: 'SAM', desc: 'A newer admin mod with a clean menu and fast commands', author: 'Srlion', version: '161', kind: 'Admin', size: 980_000, stars: 640, folder: 'sam' },
  { id: 'darkrpmodification', name: 'DarkRP Modification', desc: 'Where your custom jobs, shipments and entities live', author: 'FPtje', version: '2.7.0', kind: 'DarkRP', size: 96_000, stars: 820, folder: 'darkrpmodification' },
  { id: 'darkrp-hud', name: 'Simple HUD', desc: 'A clean health, armour and money HUD for DarkRP', author: 'Kyle', version: '1.4.2', kind: 'DarkRP', size: 54_000, stars: 220, needs: ['darkrpmodification'], folder: 'simple_hud' },
  { id: 'itemstore', name: 'ItemStore', desc: 'Inventory, banks and trading for DarkRP', author: 'Spencer', version: '4.1.0', kind: 'DarkRP', size: 1_840_000, stars: 310, needs: ['darkrpmodification'], folder: 'itemstore' },
  { id: 'wiremod', name: 'Wiremod', desc: 'Wires, gates and E2 chips for building machines', author: 'Wireteam', version: '2025.11', kind: 'Building', size: 20_683_534, stars: 3100, folder: 'wire' },
  { id: 'advdupe2', name: 'Advanced Duplicator 2', desc: 'Save and paste whole builds', author: 'Wireteam', version: '1.1.0', kind: 'Building', size: 242_372, stars: 540, folder: 'advdupe2' },
  { id: 'pac3', name: 'PAC3', desc: 'Players dress up their models with parts and effects', author: 'CapsAdmin', version: '2025.10', kind: 'Tools', size: 8_708_763, stars: 1500, folder: 'pac3' },
  { id: 'blogs', name: 'bLogs', desc: 'Logs every kill, purchase and command with a search menu', author: 'Billy', version: '2.6.1', kind: 'Logs', size: 720_000, stars: 290, folder: 'blogs' },
  { id: 'cami', name: 'CAMI', desc: 'Lets admin mods and addons agree on permissions', author: 'glua', version: '20211019', kind: 'Admin', size: 12_000, stars: 150, folder: 'cami' },
]

export const installedAddons = reactive([
  { id: 'ulx', version: '3.73', enabled: true, managed: true },
  { id: 'ulib', version: '2.71', enabled: true, managed: true },
  { id: 'darkrpmodification', version: '2.6.4', enabled: true, managed: true },
  { id: 'advdupe2', version: '1.1.0', enabled: false, managed: true },
  { id: 'loading_custom', version: '', enabled: true, managed: false },
])

export type SteamGame = { app: number; name: string; gslt: boolean; branches: { value: string; label: string; hint?: string }[] }

export const steamApps: Record<string, SteamGame> = {
  gmod: { app: 4020, name: "Garry's Mod", gslt: true, branches: [{ value: 'public', label: 'Public', hint: 'The normal release' }, { value: 'x86-64', label: 'x86-64', hint: '64-bit, with Chromium' }, { value: 'prerelease', label: 'Prerelease', hint: 'Next update, a week or two early' }, { value: 'dev', label: 'Dev', hint: 'Daily builds, often broken' }] },
  rust: { app: 258550, name: 'Rust', gslt: false, branches: [{ value: 'public', label: 'Public', hint: 'The normal release' }, { value: 'staging', label: 'Staging', hint: 'Next wipe’s build, for testing' }, { value: 'aux01', label: 'Aux 01', hint: 'Experimental features' }, { value: 'aux02', label: 'Aux 02', hint: 'Experimental features' }] },
  valheim: { app: 896660, name: 'Valheim', gslt: false, branches: [{ value: 'public', label: 'Public', hint: 'The normal release' }, { value: 'public-test', label: 'Public test', hint: 'Needs the beta password from the devs' }] },
  palworld: { app: 2394010, name: 'Palworld', gslt: false, branches: [{ value: 'public', label: 'Public', hint: 'The normal release' }] },
  terraria: { app: 1281930, name: 'tModLoader', gslt: false, branches: [{ value: 'public', label: 'Public', hint: 'The normal release' }, { value: '1.4.3-legacy', label: '1.4.3 legacy', hint: 'For old mods' }, { value: 'preview', label: 'Preview', hint: 'Next month’s build' }] },
}

export const steamState = reactive<Record<string, { token: string; autoUpdate: boolean; branch: string; build: number; latest: number; checked: number }>>({
  gmod: { token: '9f3c2a7d41b8e06c5a19d2f7b3e84c60', autoUpdate: true, branch: 'x86-64', build: 20581233, latest: 20646912, checked: 12 },
  rust: { token: '', autoUpdate: false, branch: 'public', build: 20664017, latest: 20664017, checked: 8 },
  valheim: { token: '', autoUpdate: true, branch: 'public', build: 20411589, latest: 20411589, checked: 31 },
  palworld: { token: '', autoUpdate: true, branch: 'public', build: 20312247, latest: 20598120, checked: 4 },
  terraria: { token: '', autoUpdate: true, branch: 'public', build: 20288810, latest: 20288810, checked: 55 },
})

export const gsltShape = /^[0-9a-f]{32}$/i
