import type { Level } from './mock'

export type Profile = {
  boot: [Level, string][]
  names: string[]
  chat: string[]
  online: string[]
  join: (p: string) => string
  leave: (p: string) => string
  say: (p: string, m: string) => string
  lag: (r: () => number) => [Level, string]
  stop: [Level, string][]
  replies: Record<string, (args: string[], online: string[], slots: number) => [Level, string][]>
  hints: { cmd: string; hint: string }[]
  unknown: string
}

const minecraft: Profile = {
  boot: [
    ['INFO', 'Starting org.bukkit.craftbukkit.Main'],
    ['INFO', 'Loading libraries, please wait...'],
    ['INFO', 'Environment: Environment[sessionHost=https://sessionserver.mojang.com, servicesHost=https://api.minecraftservices.com, name=PROD]'],
    ['INFO', 'Loaded 1290 recipes'],
    ['INFO', 'Loaded 1399 advancements'],
    ['INFO', 'Starting minecraft server version 1.21.4'],
    ['INFO', 'Loading properties'],
    ['INFO', 'This server is running Paper version 1.21.4-232 (MC: 1.21.4)'],
    ['INFO', 'Server Ping Player Sample Count: 12'],
    ['INFO', 'Using 4 threads for Netty based IO'],
    ['INFO', 'Default game type: SURVIVAL'],
    ['INFO', 'Generating keypair'],
    ['INFO', 'Starting Minecraft server on 0.0.0.0:25565'],
    ['INFO', 'Using epoll channel type'],
    ['INFO', '[LuckPerms] Loading server plugin LuckPerms v5.4.145'],
    ['INFO', '[Chunky] Loading server plugin Chunky v1.4.28'],
    ['INFO', '[CoreProtect] Loading server plugin CoreProtect v22.4'],
    ['INFO', '[squaremap] Loading server plugin squaremap v1.3.4'],
    ['INFO', 'Preparing level "world"'],
    ['INFO', 'Preparing start region for dimension minecraft:overworld'],
    ['INFO', 'Time elapsed: 2184 ms'],
    ['INFO', 'Preparing start region for dimension minecraft:the_nether'],
    ['INFO', 'Time elapsed: 311 ms'],
    ['INFO', '[CoreProtect] CoreProtect has been successfully enabled!'],
    ['WARN', '[squaremap] Renderer for world "world_the_end" is disabled in config'],
    ['INFO', 'Running delayed init tasks'],
    ['INFO', 'Done (6.214s)! For help, type "help"'],
  ],
  names: ['Juniper', 'mossy_kat', 'Teo_builds', 'Bramblefox', 'quartzling', 'NorthPaw', 'ellie.mc', 'Saffron'],
  chat: ['anyone got spare iron?', 'the farm is finally working', 'brb dinner', 'who moved my chests lol', 'meet at spawn in 5', 'gg on the dragon', 'new base tour later?'],
  online: ['Juniper', 'mossy_kat', 'Teo_builds', 'quartzling'],
  join: (p) => `${p} joined the game`,
  leave: (p) => `${p} left the game`,
  say: (p, m) => `<${p}> ${m}`,
  lag: (r) => ['WARN', `Can't keep up! Is the server overloaded? Running ${1000 + Math.floor(r() * 1400)}ms or ${20 + Math.floor(r() * 30)} ticks behind`],
  stop: [
    ['INFO', 'Stopping the server'],
    ['INFO', 'Saving players'],
    ['INFO', 'Saving worlds'],
    ['INFO', 'All dimensions are saved'],
  ],
  replies: {
    list: (_, o, s) => [['INFO', `There are ${o.length} of a max of ${s} players online: ${o.join(', ')}`]],
    say: (a) => [['INFO', `[Server] ${a.join(' ')}`]],
    op: (a) => [['INFO', `Made ${a[0] ?? 'nobody'} a server operator`]],
    deop: (a) => [['INFO', `Made ${a[0] ?? 'nobody'} no longer a server operator`]],
    whitelist: (a) => [['INFO', a[0] === 'add' ? `Added ${a[1] ?? '?'} to the whitelist` : 'There are 14 whitelisted player(s)']],
    time: (a) => [['INFO', `Set the time to ${a[1] ?? '1000'}`]],
    weather: (a) => [['INFO', `Set the weather to ${a[0] ?? 'clear'}`]],
    'save-all': () => [['INFO', 'Saving the game (this may take a moment!)'], ['INFO', 'Saved the game']],
    tps: () => [['INFO', 'TPS from last 1m, 5m, 15m: 19.98, 19.94, 19.97']],
    help: () => [['INFO', 'Try: list, say, op, whitelist, time set, weather, save-all, tps']],
  },
  hints: [
    { cmd: 'list', hint: 'Show who is online' },
    { cmd: 'say', hint: 'Broadcast a message' },
    { cmd: 'op', hint: 'Make a player an operator' },
    { cmd: 'deop', hint: 'Remove operator' },
    { cmd: 'whitelist add', hint: 'Let a player join' },
    { cmd: 'time set day', hint: 'Skip to morning' },
    { cmd: 'weather clear', hint: 'Stop the rain' },
    { cmd: 'save-all', hint: 'Save every world now' },
    { cmd: 'tps', hint: 'Ticks per second' },
  ],
  unknown: 'Unknown or incomplete command, see below for error',
}

const fivem: Profile = {
  boot: [
    ['INFO', '[txAdmin] Starting txAdmin v8.0.1 (atlas) on Linux'],
    ['INFO', '[txAdmin] Loaded profile default, FXServer 12913'],
    ['INFO', '[ citizen-server-impl] Loading server.cfg'],
    ['INFO', '[ citizen-server-impl] Server license key authentication succeeded. Welcome!'],
    ['INFO', '[ citizen-server-impl] Enforcing game build 3095 (The Chop Shop)'],
    ['INFO', '[    resources] Scanning resources.'],
    ['INFO', '[    resources] Found 14 resources.'],
    ['INFO', '[ script:oxmysql] [8.0.40] Database server connection established!'],
    ['INFO', '[  script:ox_lib] ox_lib v3.26.0 loaded'],
    ['INFO', '[ script:qbx_core] Qbox core v1.20.0 started'],
    ['INFO', '[script:ox_inventory] Loaded 312 items'],
    ['WARN', '[script:qbx_phone] Couldn\'t start resource qbx_phone, dependency npwd is missing'],
    ['INFO', '[ script:pma-voice] Voice server running on Mumble port 30120'],
    ['INFO', '[ citizen-server-impl] Authenticating with Cfx.re'],
    ['INFO', '[ citizen-server-impl] Server is listed as cfx.re/join/q8r4kz'],
    ['INFO', '[        svadhesive] Server is ready, 14 resources started'],
  ],
  names: ['Tony_Russo', 'Mia Vance', 'Dex Cartwright', 'Lola Reyes', 'Cyrus Holt', 'Kenji Ito', 'Ruby Marsh', 'Otis Bell'],
  chat: ['anyone seen my car keys', '10-4 heading to pillbox', 'need a mechanic at legion', 'who stole the bus lmao', 'court at 8 tonight'],
  online: ['Tony_Russo', 'Mia Vance', 'Dex Cartwright', 'Lola Reyes', 'Cyrus Holt'],
  join: (p) => `[    sessionmanager] ${p} connected (license:${Math.abs(p.length * 3121).toString(16)}a9e)`,
  leave: (p) => `[    sessionmanager] ${p} dropped (Exiting)`,
  say: (p, m) => `[ script:chat] ${p}: ${m}`,
  lag: (r) => ['WARN', `[ citizen-server-impl] server thread hitch warning: timer interval of ${180 + Math.floor(r() * 260)} milliseconds`],
  stop: [
    ['INFO', '[txAdmin] Stopping server, requested by the panel'],
    ['INFO', '[ script:qbx_core] Saving all players'],
    ['INFO', '[ script:oxmysql] Closed the database pool'],
    ['INFO', '[txAdmin] Server stopped'],
  ],
  replies: {
    status: (_, o, s) => [['INFO', `${o.length} of ${s} players`], ...o.map((p, i): [Level, string] => ['INFO', `${i + 1}  ${p}  ping ${30 + i * 7}ms`])],
    ensure: (a) => [['INFO', `[    resources] Started resource ${a[0] ?? '?'}`]],
    restart: (a) => [['INFO', `[    resources] Stopping resource ${a[0] ?? '?'}`], ['INFO', `[    resources] Started resource ${a[0] ?? '?'}`]],
    stop: (a) => [['INFO', `[    resources] Stopping resource ${a[0] ?? '?'}`]],
    refresh: () => [['INFO', '[    resources] Scanning resources.'], ['INFO', '[    resources] Found 14 resources.']],
    say: (a) => [['INFO', `[ script:chat] console: ${a.join(' ')}`]],
    clientkick: (a) => [['INFO', `[    sessionmanager] Kicked player ${a[0] ?? '?'}`]],
    help: () => [['INFO', 'Try: status, ensure, restart, stop, refresh, say, clientkick']],
  },
  hints: [
    { cmd: 'status', hint: 'Show who is connected' },
    { cmd: 'ensure', hint: 'Start a resource' },
    { cmd: 'restart', hint: 'Restart a resource' },
    { cmd: 'stop', hint: 'Stop a resource' },
    { cmd: 'refresh', hint: 'Rescan the resources folder' },
    { cmd: 'say', hint: 'Message everyone in chat' },
    { cmd: 'clientkick', hint: 'Kick a player by id' },
  ],
  unknown: 'No such command',
}

const rust: Profile = {
  boot: [
    ['INFO', 'Loading Rust dedicated server, build 2591 (Dec 5 2026)'],
    ['INFO', 'Oxide.Rust 2.0.6514 loaded'],
    ['INFO', 'Loading prefabs, 4021 bundles'],
    ['INFO', 'Generating procedural map, size 4250, seed 1847382'],
    ['INFO', 'Loading save from server/rust_monthly/proceduralmap.4250.1847382.258.sav'],
    ['INFO', 'Spawned 31842 entities in 6.2s'],
    ['INFO', '[Oxide] Loaded plugin Kits v4.4.0 by k1lly0u'],
    ['INFO', '[Oxide] Loaded plugin NTeleportation v1.8.3 by nivex'],
    ['INFO', '[Oxide] Loaded plugin BetterChat v5.2.12 by LaserHydra'],
    ['WARN', '[Oxide] RemoverTool uses a deprecated hook, update it soon'],
    ['INFO', 'RCon started on port 28016'],
    ['INFO', 'Server startup complete, listening on 0.0.0.0:28015'],
  ],
  names: ['Gravel', 'nightowl', 'Bandit_Bob', 'Kestrel', 'rad_town_rat', 'Sully', 'Whisper', 'Corvo'],
  chat: ['rocket raid at E7 tonight', 'anyone trading sulfur', 'nice try on the door', 'oil rig is up', 'who has a mini?'],
  online: ['Gravel', 'nightowl', 'Bandit_Bob', 'Kestrel'],
  join: (p) => `${p}[76561198${Math.abs(p.length * 812731)}] has entered the game`,
  leave: (p) => `${p} disconnecting: closing`,
  say: (p, m) => `[CHAT] ${p} : ${m}`,
  lag: (r) => ['WARN', `Server is running slow, frame took ${90 + Math.floor(r() * 140)}ms`],
  stop: [
    ['INFO', 'Saving complete'],
    ['INFO', 'Kicking all players'],
    ['INFO', 'Server shutting down'],
  ],
  replies: {
    status: (_, o, s) => [['INFO', `players : ${o.length} (${s} max)`], ...o.map((p): [Level, string] => ['INFO', `${p}  connected 1:12:40  ping 48`])],
    say: (a) => [['INFO', `[CHAT] SERVER : ${a.join(' ')}`]],
    'server.save': () => [['INFO', 'Saving complete']],
    'oxide.reload': (a) => [['INFO', `[Oxide] Unloaded plugin ${a[0] ?? '?'}`], ['INFO', `[Oxide] Loaded plugin ${a[0] ?? '?'}`]],
    kick: (a) => [['INFO', `Kicked ${a[0] ?? '?'}`]],
    help: () => [['INFO', 'Try: status, say, server.save, oxide.reload, kick']],
  },
  hints: [
    { cmd: 'status', hint: 'Show who is online' },
    { cmd: 'say', hint: 'Message everyone' },
    { cmd: 'server.save', hint: 'Save the map now' },
    { cmd: 'oxide.reload', hint: 'Reload a plugin' },
    { cmd: 'kick', hint: 'Kick a player' },
  ],
  unknown: 'Command not found',
}

export const profiles: Record<string, Profile> = { minecraft, fivem, rust }
export const profileFor = (game: string) => profiles[game] ?? minecraft
