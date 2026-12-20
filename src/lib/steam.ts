import { reactive } from 'vue'

export type FieldType = 'string' | 'password' | 'int' | 'float' | 'bool' | 'select'
export type ConfigField = { key: string; label: string; type: FieldType; value: string | number | boolean; help?: string; min?: number; max?: number; options?: { value: string; label: string }[] }
export type ConfigGroup = { name: string; fields: ConfigField[] }

export const gmodConfig = reactive({
  file: 'garrysmod/cfg/server.cfg',
  groups: [
    {
      name: 'Server',
      fields: [
        { key: 'hostname', label: 'Server name', type: 'string', value: '', help: 'Shown in the server browser' },
        { key: 'sv_password', label: 'Join password', type: 'password', value: '', help: 'Leave empty for a public server' },
        { key: 'rcon_password', label: 'RCON password', type: 'password', value: '', help: 'Used by admin tools that connect over RCON' },
        { key: 'sv_loadingurl', label: 'Loading screen URL', type: 'string', value: '', help: 'A web page players see while they join' },
        { key: 'sv_region', label: 'Region', type: 'select', value: '255', options: [{ value: '0', label: 'US East' }, { value: '1', label: 'US West' }, { value: '2', label: 'South America' }, { value: '3', label: 'Europe' }, { value: '4', label: 'Asia' }, { value: '5', label: 'Australia' }, { value: '255', label: 'World' }] },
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
        { key: 'sbox_maxprops', label: 'Props per player', type: 'int', value: 150, min: 0, max: 1000 },
        { key: 'sbox_maxragdolls', label: 'Ragdolls per player', type: 'int', value: 10, min: 0, max: 100 },
        { key: 'sbox_maxvehicles', label: 'Vehicles per player', type: 'int', value: 4, min: 0, max: 50 },
        { key: 'sv_gravity', label: 'Gravity', type: 'int', value: 600, min: 0, max: 2000 },
        { key: 'phys_timescale', label: 'Physics speed', type: 'float', value: 1, min: 0.1, max: 4, help: '1 is normal speed' },
      ],
    },
    {
      name: 'Network',
      fields: [
        { key: 'sv_alltalk', label: 'Voice chat', type: 'select', value: '0', options: [{ value: '0', label: 'Team only' }, { value: '1', label: 'Everyone' }, { value: '2', label: 'Everyone, by distance' }, { value: '3', label: 'Nearby players' }] },
        { key: 'sv_minrate', label: 'Min rate', type: 'int', value: 3500, min: 0, max: 1048576, help: 'Bytes per second' },
        { key: 'sv_maxrate', label: 'Max rate', type: 'int', value: 0, min: 0, max: 1048576, help: '0 means no limit' },
        { key: 'sv_timeout', label: 'Timeout', type: 'int', value: 120, min: 10, max: 600, help: 'Seconds before a frozen player is kicked' },
        { key: 'net_maxfilesize', label: 'Max download size', type: 'int', value: 16, min: 1, max: 64, help: 'In megabytes' },
      ],
    },
  ] as ConfigGroup[],
})

export type SteamGame = { app: number; name: string; gslt: boolean; branches: { value: string; label: string; hint?: string }[] }

export const steamApps: Record<string, SteamGame> = {
  gmod: { app: 4020, name: "Garry's Mod", gslt: true, branches: [{ value: 'public', label: 'Public', hint: 'The normal release' }, { value: 'x86-64', label: 'x86-64', hint: '64-bit, with Chromium' }, { value: 'prerelease', label: 'Prerelease', hint: 'Next update, a week or two early' }, { value: 'dev', label: 'Dev', hint: 'Daily builds, often broken' }] },
  rust: { app: 258550, name: 'Rust', gslt: false, branches: [{ value: 'public', label: 'Public', hint: 'The normal release' }, { value: 'staging', label: 'Staging', hint: 'Next wipe’s build, for testing' }, { value: 'aux01', label: 'Aux 01', hint: 'Experimental features' }, { value: 'aux02', label: 'Aux 02', hint: 'Experimental features' }] },
  valheim: { app: 896660, name: 'Valheim', gslt: false, branches: [{ value: 'public', label: 'Public', hint: 'The normal release' }, { value: 'public-test', label: 'Public test', hint: 'Needs the beta password from the devs' }] },
  palworld: { app: 2394010, name: 'Palworld', gslt: false, branches: [{ value: 'public', label: 'Public', hint: 'The normal release' }] },
  terraria: { app: 1281930, name: 'tModLoader', gslt: false, branches: [{ value: 'public', label: 'Public', hint: 'The normal release' }, { value: '1.4.3-legacy', label: '1.4.3 legacy', hint: 'For old mods' }, { value: 'preview', label: 'Preview', hint: 'Next month’s build' }] },
}

export const gsltShape = /^[0-9a-f]{32}$/i
