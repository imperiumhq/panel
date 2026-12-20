export const minPort = 1024

export type ExtraPort = { name: string; desc: string; variable: string; port: number | null }

const extraSets: Record<string, ExtraPort[]> = {
  minecraft: [
    { name: 'RCON', desc: 'Remote console for bots and admin tools', variable: 'RCON_PORT', port: null },
    { name: 'Query', desc: 'Lets server lists read the player count', variable: 'QUERY_PORT', port: null },
    { name: 'Bedrock players', desc: 'For Geyser, so phones and consoles can join', variable: 'GEYSER_PORT', port: null },
  ],
  rust: [
    { name: 'Rust+ app', desc: 'Lets players pair the Rust+ phone app', variable: 'APP_PORT', port: null },
    { name: 'Query', desc: 'Shows the server in the in-game browser', variable: 'QUERY_PORT', port: null },
  ],
  fivem: [{ name: 'Voice', desc: 'A separate port for an external voice server', variable: 'VOICE_PORT', port: null }],
  gmod: [
    { name: 'Client port', desc: 'Used by the game client to talk back', variable: 'CLIENT_PORT', port: null },
    { name: 'SourceTV', desc: 'Lets people spectate matches', variable: 'TV_PORT', port: null },
  ],
  valheim: [{ name: 'Crossplay', desc: 'For Xbox and Game Pass players', variable: 'CROSSPLAY_PORT', port: null }],
  palworld: [{ name: 'RCON', desc: 'Remote console for admin tools', variable: 'RCON_PORT', port: null }],
  terraria: [{ name: 'REST API', desc: 'For TShock web tools', variable: 'REST_PORT', port: null }],
}

export const extraPortsFor = (game: string): ExtraPort[] => (extraSets[game] ?? []).map((e) => ({ ...e }))

export type CustomDomain = { id: number; domain: string; type: 'game' | 'web'; port: number; status: 'pending' | 'checking' | 'active' | 'failed'; error?: string; cert?: number }
