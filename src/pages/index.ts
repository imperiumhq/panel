import type { Component } from 'vue'
import { pages as registry } from '../lib/plugins/registry'
import { pageIcons } from '../lib/plugins/core'
import type { CorePage } from '../lib/nav'
import ActivityPage from './ActivityPage.vue'
import BackupsPage from './BackupsPage.vue'
import ConsolePage from './ConsolePage.vue'
import ContentPage from './ContentPage.vue'
import FilesPage from './FilesPage.vue'
import MapPage from './MapPage.vue'
import OverviewPage from './OverviewPage.vue'
import PerformancePage from './PerformancePage.vue'
import PlayersPage from './PlayersPage.vue'
import SchedulesPage from './SchedulesPage.vue'
import SettingsPage from './SettingsPage.vue'
import ToolsPage from './ToolsPage.vue'
import UsagePage from './UsagePage.vue'

const core: Record<CorePage, Component> = {
  Overview: OverviewPage,
  Console: ConsolePage,
  Files: FilesPage,
  Content: ContentPage,
  Players: PlayersPage,
  Map: MapPage,
  Performance: PerformancePage,
  Tools: ToolsPage,
  Backups: BackupsPage,
  Automation: SchedulesPage,
  Usage: UsagePage,
  Settings: SettingsPage,
  Activity: ActivityPage,
}

for (const [id, component] of Object.entries(core) as [CorePage, Component][]) registry.add({ id, area: 'server', title: id, icon: pageIcons[id], mount: { kind: 'component', component } })
