export type Hint = { cmd: string; hint: string }

const hints: Record<string, Hint[]> = {
  minecraft: [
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
  fivem: [
    { cmd: 'status', hint: 'Show who is connected' },
    { cmd: 'ensure', hint: 'Start a resource' },
    { cmd: 'restart', hint: 'Restart a resource' },
    { cmd: 'stop', hint: 'Stop a resource' },
    { cmd: 'refresh', hint: 'Rescan the resources folder' },
    { cmd: 'say', hint: 'Message everyone in chat' },
    { cmd: 'clientkick', hint: 'Kick a player by id' },
  ],
  rust: [
    { cmd: 'status', hint: 'Show who is online' },
    { cmd: 'say', hint: 'Message everyone' },
    { cmd: 'server.save', hint: 'Save the map now' },
    { cmd: 'oxide.reload', hint: 'Reload a plugin' },
    { cmd: 'kick', hint: 'Kick a player' },
  ],
}

export const hintsFor = (game: string | undefined): Hint[] => (game && hints[game]) || []
