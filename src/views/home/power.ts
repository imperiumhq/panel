import type { MenuItem } from '../../components/ui/Menu.vue'
import type { AppServer } from '../../lib/app/data'
import { setPower } from '../../lib/api/sync'
import { openServer } from '../../lib/app/route'
import { toast } from '../../lib/toast'

export const powerText: Record<AppServer['power'], string> = { running: 'Running', starting: 'Starting', stopping: 'Stopping', offline: 'Offline', installing: 'Installing', unknown: 'Not reachable' }
export const powerDot: Record<AppServer['power'], string> = { running: 'bg-good', starting: 'bg-warn', stopping: 'bg-warn', offline: 'bg-ink-3', installing: 'bg-accent', unknown: 'bg-warn' }

export function powerMenu(s: AppServer): MenuItem[] {
  const say = (a: string) => toast({ title: `${a} ${s.name}`, tone: 'info' })
  const items: MenuItem[] =
    s.power === 'unknown' || s.power === 'installing'
      ? []
      : s.power === 'offline'
      ? [{ label: 'Start', icon: 'play', run: () => (setPower(s, 'start'), say('Starting')) }]
      : [
          { label: 'Restart', icon: 'restart', run: () => (setPower(s, 'restart'), say('Restarting')) },
          { label: 'Stop', icon: 'stop', run: () => (setPower(s, 'stop'), say('Stopping')) },
        ]
  return [
    ...items,
    ...(items.length ? [{ sep: true, label: '' }] : []),
    { label: 'Open console', icon: 'console', run: () => openServer('console', s.id) },
    { label: 'Copy address', icon: 'copy', run: () => (navigator.clipboard?.writeText(s.address).catch(() => {}), toast({ title: 'Address copied', body: s.address })) },
    ...(items.length && s.power !== 'offline' ? [{ sep: true, label: '' }, { label: 'Force stop', icon: 'close' as const, danger: true, run: () => (setPower(s, 'kill'), say('Force stopped')) }] : []),
  ]
}
