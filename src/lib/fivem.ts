import { reactive } from 'vue'

export type CfxResource = {
  name: string
  category: string | null
  version?: string
  author?: string
  desc?: string
  manifest: boolean
  needs: string[]
  ensured: boolean
  running: boolean
}

const r = (name: string, category: string | null, o: Partial<CfxResource> = {}): CfxResource => ({ name, category, manifest: true, needs: [], ensured: true, running: true, ...o })

export const resources = reactive<CfxResource[]>([
  r('oxmysql', '[standalone]', { version: '2.11.2', author: 'Overextended', desc: 'MySQL connector for FXServer' }),
  r('ox_lib', '[standalone]', { version: '3.26.0', author: 'Overextended', desc: 'Shared UI, callbacks and helpers' }),
  r('pma-voice', '[standalone]', { version: '7.0.2', author: 'AvarianKnight', desc: 'Proximity voice over Mumble' }),
  r('screenshot-basic', '[standalone]', { version: '1.0', author: 'citizenfx', desc: 'Takes in-game screenshots', ensured: false, running: false }),
  r('qbx_core', '[qbx]', { version: '1.20.0', author: 'Qbox', desc: 'Players, jobs and money', needs: [] }),
  r('ox_inventory', '[qbx]', { version: '2.42.1', author: 'Overextended', desc: 'Slot based inventory' }),
  r('qbx_garages', '[qbx]', { version: '1.4.3', author: 'Qbox', desc: 'Parking and impound lots' }),
  r('qbx_phone', '[qbx]', { version: '0.9.0', author: 'Qbox', desc: 'Phone with apps', needs: ['npwd'], ensured: true, running: false }),
  r('ls_mechanic', '[local]', { version: '1.2.0', author: 'mara', desc: 'Repair shops and tuning menu' }),
  r('ls_dispatch', '[local]', { version: '0.4.1', author: 'mara', desc: 'Police and EMS calls', ensured: false, running: false }),
  r('old_hud', '[local]', { manifest: false, ensured: false, running: false }),
  r('mapmanager', null, { version: '1.0', author: 'citizenfx', desc: 'Map and game type switching' }),
  r('spawnmanager', null, { version: '1.0', author: 'citizenfx', desc: 'Player spawn points' }),
  r('chat', null, { version: '1.0', author: 'citizenfx', desc: 'Default chat box' }),
])

export const ensuredCategories = reactive<string[]>(['[qbx]'])

export type CatalogItem = { name: string; repo: string; desc: string; stars: number }

export const catalog: CatalogItem[] = [
  { name: 'oxmysql', repo: 'overextended/oxmysql', desc: 'MySQL connector, needed by most frameworks', stars: 412 },
  { name: 'ox_lib', repo: 'overextended/ox_lib', desc: 'UI, callbacks and helper functions', stars: 386 },
  { name: 'ox_inventory', repo: 'overextended/ox_inventory', desc: 'Slot based inventory with shops and stashes', stars: 498 },
  { name: 'ox_target', repo: 'overextended/ox_target', desc: 'Third eye targeting for entities and zones', stars: 233 },
  { name: 'pma-voice', repo: 'AvarianKnight/pma-voice', desc: 'Proximity voice chat using Mumble', stars: 341 },
  { name: 'npwd', repo: 'project-error/npwd', desc: 'Phone with apps, works with most frameworks', stars: 289 },
  { name: 'renewed-banking', repo: 'Renewed-Scripts/Renewed-Banking', desc: 'Banking with accounts and transfers', stars: 147 },
  { name: 'screenshot-basic', repo: 'citizenfx/screenshot-basic', desc: 'Lets other resources take screenshots', stars: 168 },
]

export const githubResults: CatalogItem[] = [
  { name: 'qbx_vehiclekeys', repo: 'Qbox-project/qbx_vehiclekeys', desc: 'Vehicle keys and lockpicking for Qbox', stars: 31 },
  { name: 'jim-mechanic', repo: 'jimathy/jim-mechanic', desc: 'Mechanic job with upgrades and repairs', stars: 204 },
  { name: 'cd_easytime', repo: 'dsheedes/cd_easytime', desc: 'Time and weather sync with a menu', stars: 92 },
  { name: 'rcore_radiocar', repo: 'Isigar/rcore_radiocar', desc: 'Car radio that plays YouTube links', stars: 77 },
]

export type Artifact = { build: number; channel: 'Recommended' | 'Latest' | 'Optional'; txadmin: string; ago: string }

export const artifacts: Artifact[] = [
  { build: 13068, channel: 'Latest', txadmin: '8.0.1', ago: '2 days ago' },
  { build: 12913, channel: 'Recommended', txadmin: '8.0.1', ago: '3 weeks ago' },
  { build: 12746, channel: 'Optional', txadmin: '7.3.2', ago: '6 weeks ago' },
  { build: 12588, channel: 'Optional', txadmin: '7.3.2', ago: '2 months ago' },
  { build: 12092, channel: 'Optional', txadmin: '7.2.3', ago: '4 months ago' },
]

export const gameBuilds = [
  { value: 0, label: 'Not enforced', hint: 'Players join on any build' },
  { value: 3407, label: '3407', hint: 'San Andreas Mercenaries' },
  { value: 3095, label: '3095', hint: 'The Chop Shop' },
  { value: 2944, label: '2944', hint: 'Los Santos Drug Wars' },
  { value: 2802, label: '2802', hint: 'The Criminal Enterprises' },
  { value: 2699, label: '2699', hint: 'The Contract' },
  { value: 2545, label: '2545', hint: 'Los Santos Tuners' },
  { value: 2372, label: '2372', hint: 'The Cayo Perico Heist' },
  { value: 2189, label: '2189', hint: 'Cayo Perico' },
  { value: 2060, label: '2060', hint: 'Los Santos Summer Special' },
  { value: 1604, label: '1604', hint: 'Arena War' },
]

export type Recipe = { id: 'esx' | 'qbcore' | 'qbox'; name: string; by: string; desc: string; parts: string[]; sql: string }

export const recipes: Recipe[] = [
  { id: 'qbox', name: 'Qbox', by: 'Qbox project', desc: 'A modern take on QBCore built on ox_lib and ox_inventory. Fast and well kept.', parts: ['oxmysql', 'ox_lib', 'qbx_core', 'ox_inventory'], sql: 'resources/[qbx]/qbx_core/qbx_core.sql' },
  { id: 'qbcore', name: 'QBCore', by: 'QBCore framework', desc: 'The most used roleplay framework, with a huge library of community scripts.', parts: ['oxmysql', 'qb-core'], sql: 'resources/[qb]/qb-core/qbcore.sql' },
  { id: 'esx', name: 'ESX Legacy', by: 'ESX framework', desc: 'The long running classic. Jobs, society money and many older scripts.', parts: ['oxmysql', 'ox_lib', 'es_extended', 'esx_menu_default'], sql: 'resources/[esx]/[SQL]/legacy.sql' },
]

export const fivem = reactive({
  artifact: 'recommended' as 'recommended' | 'latest' | number,
  gameBuild: 3095,
  txadmin: true,
  txPort: 40120,
  txAddress: '198.51.100.38:40120',
  licenseLast4: 'Q7xF' as string | null,
  database: 's14_lsrp' as string | null,
  installedRecipe: 'qbox' as Recipe['id'] | null,
  configFound: true,
})

export const databases = [
  { value: 's14_lsrp', label: 's14_lsrp', hint: 'u14_lsrp on db1.helsinki' },
  { value: 's14_logs', label: 's14_logs', hint: 'u14_logs on db1.helsinki' },
]

export const licenseMatches = [/no license key was specified/i, /sv_licensekey is not set/i, /could not authenticate server license key/i, /server license key authentication failed/i, /invalid license key/i, /license key is invalid/i]
export const licenseShape = /^cfxk_[A-Za-z0-9_]{10,}$/
