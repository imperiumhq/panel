<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Empty from '../../../components/ui/Empty.vue'
import Menu, { type MenuItem } from '../../../components/ui/Menu.vue'
import Panel from '../../../components/ui/Panel.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Bone from '../../../components/skel/Bone.vue'
import InstallDialog from '../../../components/plugins/InstallDialog.vue'
import ThemeSwatch from '../../../components/plugins/ThemeSwatch.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import TypeConfirm from '../../../shell/admin/ui/TypeConfirm.vue'
import RadioDot from '../../../shell/ui/RadioDot.vue'
import { ext } from '../../../lib/plugins/host'
import { blockedBy, installedThemes, pluginActions, verificationText, type AdminTheme } from '../../../lib/plugins/admin'
import { themeState } from '../../../lib/plugins/theme'
import { tweaks } from '../../../lib/tweaks'
import { demo } from '../../../lib/api/demo'

const installing = ref<{ update?: string } | null>(null)
const removing = ref<AdminTheme | null>(null)
const busy = ref(false)

const themes = computed(() => [...installedThemes.value].sort((a, b) => a.name.localeCompare(b.name)))
const current = computed(() => {
  if (demo.on && tweaks.themePackage) return tweaks.themePackage === 'none' ? null : (themes.value.find((t) => t.id === tweaks.themePackage) ?? null)
  return themes.value.find((t) => t.defaultTheme) ?? null
})
const blocked = (t: AdminTheme) => !t.enabled && blockedBy(t, !!ext.data?.policy?.verifiedOnly)

function note(t: AdminTheme): { text: string; icon: 'warning' | 'shield' | 'ban'; tone: string } {
  const v = verificationText(t.verification)
  if (v.revoked) return { text: `Revoked by Imperium. ${v.revoked}`, icon: 'ban', tone: 'text-bad' }
  if (!t.enabled && t.disabledReason) return { text: t.disabledReason, icon: 'warning', tone: 'text-warn' }
  return { text: v.detail ? `${v.text}. ${v.detail}` : v.text, icon: v.icon as 'warning' | 'shield', tone: v.tone }
}

async function run(work: () => Promise<unknown>) {
  if (busy.value) return
  busy.value = true
  await work()
  busy.value = false
}

const makeDefault = (t: AdminTheme | null) =>
  run(async () => {
    if (demo.on) return void (tweaks.themePackage = t ? t.id : 'none')
    const was = current.value
    if ((was?.id ?? null) === (t?.id ?? null)) return
    if (!t) return void (was && (await pluginActions.setDefault(was.id, was.name, false)))
    if (!t.enabled) await pluginActions.enable(t.id, t.name, [])
    await pluginActions.setDefault(t.id, t.name, true)
  })

const toggle = (t: AdminTheme, on: boolean) => run(async () => (demo.on ? undefined : on ? pluginActions.enable(t.id, t.name, []) : pluginActions.disable(t.id, t.name)))

function menu(t: AdminTheme): MenuItem[] {
  return [
    { label: 'Update', icon: 'update', run: () => (installing.value = { update: t.id }) },
    { sep: true, label: '' },
    { label: 'Uninstall', icon: 'trash', danger: true, run: () => (removing.value = t) },
  ]
}

async function remove(t: AdminTheme) {
  removing.value = null
  await pluginActions.remove(t.id, t.name)
}
</script>

<template>
  <div>
    <PageHead title="Themes" body="Change how the panel looks. Themes only set colours, fonts, corners and the logo, so they never run code.">
      <button class="btn btn-primary" @click="installing = {}"><Ico name="plus" class="text-[15px]" />Install theme</button>
    </PageHead>

    <div v-if="!ext.loaded" class="sheet p-5"><div class="grid gap-4"><Bone v-for="i in 3" :key="i" class="h-12 w-full" /></div></div>
    <p v-if="demo.on" class="mb-3 text-[13px] text-ink-2">In the demo, the default theme you pick here only changes this browser. Other visitors keep their own.</p>
    <Panel v-else flush>
      <template #head>
        <h2 class="text-[13.5px] font-semibold tracking-[-0.01em]">Default theme</h2>
      </template>
      <div class="divide-y divide-line" role="radiogroup" aria-label="Default theme">
        <div class="flex items-center gap-3 px-4 py-3">
          <button role="radio" :aria-checked="!current" class="flex min-w-0 flex-1 items-center gap-3 text-left" :disabled="busy" @click="makeDefault(null)">
            <RadioDot :on="!current" class="shrink-0" />
            <ThemeSwatch :theme="null" />
            <span class="min-w-0">
              <span class="block truncate text-[13.5px] font-medium">Imperium</span>
              <span class="block truncate text-[12.5px] text-ink-2">The built-in look</span>
            </span>
          </button>
        </div>
        <div v-for="t in themes" :key="t.id" class="flex items-center gap-3 px-4 py-3">
          <button role="radio" :aria-checked="current?.id === t.id" class="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default" :disabled="busy || blocked(t)" @click="makeDefault(t)">
            <RadioDot :on="current?.id === t.id" class="shrink-0" />
            <ThemeSwatch :theme="t" />
            <span class="min-w-0">
              <span class="flex min-w-0 items-baseline gap-2">
                <span class="truncate text-[13.5px] font-medium">{{ t.name }}</span>
                <span class="num shrink-0 font-mono text-[11.5px] text-ink-2">{{ t.version }}</span>
              </span>
              <span class="block truncate text-[12.5px] text-ink-2">{{ t.description || `By ${t.author?.name ?? 'an unknown author'}` }}</span>
              <span class="mt-0.5 flex min-w-0 items-start gap-1.5 text-[12px] leading-[17px] text-ink-2">
                <Ico :name="note(t).icon" class="mt-[2px] shrink-0 text-[12px]" :class="note(t).tone" />
                <span class="line-clamp-2 min-w-0">{{ note(t).text }}</span>
              </span>
            </span>
          </button>
          <Toggle :model-value="t.enabled" :disabled="busy || blocked(t) || demo.on" :aria-label="`Let people pick ${t.name}`" @update:model-value="toggle(t, $event)" />
          <Menu :items="menu(t)" />
        </div>
      </div>
      <Empty v-if="!themes.length" title="No themes yet" body="Install one from a .imp file or a link, then make it the default here." />
      <p v-else class="flex items-start gap-2 border-t border-line px-4 py-3 text-[12.5px] leading-[18px] text-ink-2">
        <Ico name="info" class="mt-px shrink-0 text-[14px] text-ink-3" />Everyone sees the default. Themes that are on can also be picked by anyone in Account, Appearance.
      </p>
    </Panel>

    <p v-if="themeState.error" class="mt-4 flex items-start gap-2 text-[12.5px] leading-[18px] text-ink-2"><Ico name="warning" class="mt-px shrink-0 text-[14px] text-warn" />{{ themeState.error }}</p>

    <InstallDialog v-if="installing" kind="theme" :update="installing.update" @close="installing = null" />
    <TypeConfirm v-if="removing" :title="`Uninstall ${removing.name}?`" body="Anyone using it goes back to the default theme." :word="removing.id" action="Uninstall" @close="removing = null" @confirm="remove(removing!)" />
  </div>
</template>
