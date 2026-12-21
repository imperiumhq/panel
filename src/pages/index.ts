import { defineAsyncComponent, type Component } from 'vue'
import { pages as registry } from '../lib/plugins/registry'
import { pageIcons } from '../lib/plugins/core'
import { page, type CorePage } from '../lib/nav'
import { warm, whenQuiet } from '../shell/views'
import ConsolePage from './ConsolePage.vue'
import OverviewPage from './OverviewPage.vue'

const core: Record<CorePage, Component> = {
  Overview: OverviewPage,
  Console: ConsolePage,
  Files: defineAsyncComponent(() => import('./FilesPage.vue')),
  Content: defineAsyncComponent(() => import('./ContentPage.vue')),
  Players: defineAsyncComponent(() => import('./PlayersPage.vue')),
  Map: defineAsyncComponent(() => import('./MapPage.vue')),
  Performance: defineAsyncComponent(() => import('./PerformancePage.vue')),
  Tools: defineAsyncComponent(() => import('./ToolsPage.vue')),
  Backups: defineAsyncComponent(() => import('./BackupsPage.vue')),
  Automation: defineAsyncComponent(() => import('./SchedulesPage.vue')),
  Usage: defineAsyncComponent(() => import('./UsagePage.vue')),
  Settings: defineAsyncComponent(() => import('./SettingsPage.vue')),
  Activity: defineAsyncComponent(() => import('./ActivityPage.vue')),
}

for (const [id, component] of Object.entries(core) as [CorePage, Component][]) registry.add({ id, area: 'server', title: id, icon: pageIcons[id], mount: { kind: 'component', component } })

if (page.value in core) warm(core[page.value as CorePage])
whenQuiet(() => Object.values(core).forEach(warm))
