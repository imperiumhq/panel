import type { IconRole } from '../../components/Ico.vue'
import { settings } from '../plugins/registry'

export type SettingsId = 'general' | 'personalization' | 'sign-in' | 'sign-ups' | 'servers' | 'email' | 'captcha'

const sections: { id: SettingsId; label: string; i: IconRole; hint: string }[] = [
  { id: 'general', label: 'General', i: 'settings', hint: 'Name, address, logo and defaults' },
  { id: 'personalization', label: 'Personalization', i: 'palette', hint: 'How much people can change the look of the panel' },
  { id: 'sign-in', label: 'Sign-in', i: 'key', hint: 'Passwords, two-factor and single sign-on' },
  { id: 'sign-ups', label: 'Sign-ups', i: 'invite', hint: 'Who can make an account' },
  { id: 'servers', label: 'Creating servers', i: 'server', hint: 'Who can make new servers' },
  { id: 'email', label: 'Email', i: 'mail', hint: 'How the panel sends mail' },
  { id: 'captcha', label: 'Captcha', i: 'shield', hint: 'Stop bots at sign-in and sign-up' },
]

for (const x of sections) settings.add({ id: x.id, area: 'admin', title: x.label, icon: x.i, hint: x.hint, mount: { kind: 'inline' } })
