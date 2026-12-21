import type { Component } from 'vue'
import type { IconRole } from '../../components/Ico.vue'
import { current } from '../../lib/app/data'
import { sectionAllowed, sectionsFor } from '../../lib/features'
import { can, isOwner } from '../../lib/api/settings'
import { settingsSections, type CoreSection } from '../../lib/nav'
import { settings } from '../../lib/plugins/registry'
import DangerSection from './DangerSection.vue'
import DatabasesSection from './DatabasesSection.vue'
import FivemSection from './FivemSection.vue'
import GameSection from './GameSection.vue'
import GeneralSection from './GeneralSection.vue'
import GithubSection from './GithubSection.vue'
import ImportSection from './ImportSection.vue'
import MinecraftSection from './MinecraftSection.vue'
import NetworkSection from './NetworkSection.vue'
import PeopleSection from './PeopleSection.vue'
import SftpSection from './SftpSection.vue'
import SplitSection from './SplitSection.vue'
import StartupSection from './StartupSection.vue'
import SteamSection from './SteamSection.vue'

const core: Record<CoreSection, [IconRole, Component]> = {
  General: ['settings', GeneralSection],
  Minecraft: ['gamepad', MinecraftSection],
  FiveM: ['tools', FivemSection],
  Steam: ['update', SteamSection],
  Game: ['swap', GameSection],
  Startup: ['startup', StartupSection],
  Network: ['network', NetworkSection],
  Databases: ['databases', DatabasesSection],
  People: ['users', PeopleSection],
  SFTP: ['key', SftpSection],
  GitHub: ['code', GithubSection],
  Split: ['move', SplitSection],
  Import: ['download', ImportSection],
  'Danger zone': ['warning', DangerSection],
}

for (const id of settingsSections) {
  const [icon, component] = core[id]
  settings.add({
    id,
    area: 'server',
    title: id,
    icon,
    sep: id === 'Danger zone',
    danger: id === 'Danger zone',
    visible: () => sectionsFor(current().game, [id]).length > 0 && (id === 'Danger zone' ? isOwner() || can('settings.reinstall') : sectionAllowed(id, can)),
    mount: { kind: 'component', component },
  })
}
