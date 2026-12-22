const names = {
  branch: ['STEAM_BRANCH', 'SRCDS_BETAID', 'BETA_BRANCH', 'BRANCH'],
  autoUpdate: ['AUTO_UPDATE', 'AUTOUPDATE', 'UPDATE'],
}

export type SteamNow = { branch?: string; autoUpdate?: boolean }

export function steamNow(vars: { env: string; value: string }[]): SteamNow {
  const find = (list: string[]) => list.map((n) => vars.find((v) => v.env === n)).find(Boolean)?.value
  const branch = find(names.branch)
  const auto = find(names.autoUpdate)
  return { ...(branch === undefined ? {} : { branch }), ...(auto === undefined ? {} : { autoUpdate: /^(1|true|yes|on)$/i.test(auto.trim()) }) }
}
