export type SteamNow = { branch?: string; autoUpdate?: boolean }

export const isOn = (v: string) => /^(1|true|yes|on)$/i.test(v.trim())

export function steamNow(current: Record<string, string> | undefined): SteamNow {
  const { branch, autoUpdate } = current ?? {}
  return { ...(branch === undefined ? {} : { branch: branch || 'public' }), ...(autoUpdate === undefined ? {} : { autoUpdate: isOn(autoUpdate) }) }
}
