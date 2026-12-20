<script setup lang="ts">
import StateIcon from '../../../shell/admin/ui/StateIcon.vue'
import { ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Loaded from '../../../components/skel/Loaded.vue'
import Panel from '../../../components/ui/Panel.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Spin from '../../../shell/ui/Spin.vue'
import PageHead from '../../../shell/admin/ui/PageHead.vue'
import Sealed from '../../../shell/admin/ui/Sealed.vue'
import Bone from '../../../components/skel/Bone.vue'
import { toast } from '../../../lib/toast'
import { integrations } from '../../../lib/admin/data'
import { live } from '../../../lib/api/client'
import { SET, rawSettings, saveSetting } from '../../../lib/api/admin'

type K = keyof typeof integrations
const list: { id: K; name: string; i: 'plugins' | 'mods' | 'gamepad'; what: string; where: string; without: string }[] = [
  { id: 'modrinth', name: 'Modrinth', i: 'plugins', what: 'Mods, plugins, modpacks and data packs in the Mods and Plugins pages.', where: 'modrinth.com/settings/pats', without: 'Works without a key, but slower and with a lower rate limit.' },
  { id: 'curseforge', name: 'CurseForge', i: 'mods', what: 'CurseForge modpacks and mods, including ones not on Modrinth.', where: 'console.curseforge.com', without: 'CurseForge doesn’t show up for anyone until you add a key.' },
  { id: 'steam', name: 'Steam', i: 'gamepad', what: 'Workshop mods for Garry’s Mod, Rust, ARK and others, and game updates through SteamCMD.', where: 'steamcommunity.com/dev/apikey', without: 'Workshop search is off. Games still install anonymously.' },
]
const apiKey = { curseforge: 'curseforgeKey', steam: 'steamWebKey' } as const
function fill() {
  const r = rawSettings.value?.integrations
  if (!r) return
  for (const k of ['curseforge', 'steam'] as const) {
    const set = !!r[apiKey[k]].set
    Object.assign(integrations[k], { key: set ? SET : '', sealed: set, on: set, used: '' })
  }
  Object.assign(integrations.modrinth, { key: '', sealed: false, on: true, used: '' })
}
if (live) fill()
const keyed = (k: K): k is 'curseforge' | 'steam' => k !== 'modrinth'
async function saveLive(k: K, name: string, clear = false) {
  if (!keyed(k)) return
  const out = (x: 'curseforge' | 'steam') => (x === k ? (clear ? null : integrations[x].key) : integrations[x].key === SET ? { set: true } : null)
  const ok = await saveSetting({ integrations: { curseforgeKey: out('curseforge'), steamWebKey: out('steam') } })
  fill()
  if (ok) toast({ title: clear ? `Removed the ${name} key` : `${name} is set up`, tone: clear ? 'info' : undefined })
}
const testing = ref<K | null>(null)
function test(k: K, name: string) {
  testing.value = k
  setTimeout(() => {
    testing.value = null
    toast({ title: `${name} answered`, body: 'The key works.' })
  }, 1000)
}
function save(k: K, name: string) {
  integrations[k].on = true
  toast({ title: `${name} is set up`, body: 'People see it straight away.' })
}
</script>

<template>
  <div>
    <PageHead title="Integrations" body="Keys for the services that fill the mod, plugin and modpack browsers. Each one is optional." />
    <Loaded id="admin-integrations">
      <template #skeleton><div class="grid gap-4"><div v-for="i in 3" :key="i" class="sheet flex items-center gap-4 p-5"><Bone class="size-8 !rounded-full" /><div class="grid flex-1 gap-2"><Bone class="h-3 w-28" /><Bone class="h-2.5 w-2/3" /></div></div></div></template>
      <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Panel v-for="p in list" :key="p.id" flush>
          <div class="flex items-start gap-4 px-4 py-4">
            <Ico :name="p.i" class="mt-0.5 shrink-0 text-[20px] text-ink-3" />
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 text-[14px] font-semibold tracking-[-0.01em]">
                {{ p.name }}
                <span class="flex items-center gap-1.5 text-[12px] font-normal" :class="integrations[p.id].on ? 'text-ink-2' : 'text-ink-3'"><StateIcon :tone="integrations[p.id].on ? 'bg-good' : 'bg-edge'" />{{ live && p.id === 'modrinth' ? 'Works without a key' : integrations[p.id].on ? 'Set up' : 'Not set up yet' }}</span>
              </div>
              <p class="mt-1 text-[12.5px] leading-[18px] text-ink-2">{{ p.what }}</p>
              <p v-if="!integrations[p.id].on" class="mt-1 text-[12px] text-ink-2">{{ p.without }}</p>
              <p v-else-if="integrations[p.id].used" class="mt-1 text-[12px] text-ink-3">{{ integrations[p.id].used }}</p>
            </div>
            <Toggle v-if="!live && integrations[p.id].key" v-model="integrations[p.id].on" />
          </div>
          <div v-if="live && keyed(p.id)" class="grid gap-2 border-t border-line px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <Sealed v-model="integrations[p.id].key" v-model:sealed="integrations[p.id].sealed" class="h-9" :placeholder="`Paste a key from ${p.where}`" @save="saveLive(p.id, p.name)" />
            <button v-if="integrations[p.id].key" class="btn btn-quiet h-9 hover:text-bad" @click="saveLive(p.id, p.name, true)"><Ico name="trash" class="text-[14px]" />Remove</button>
          </div>
          <div v-else-if="!live" class="grid gap-2 border-t border-line px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <Sealed v-model="integrations[p.id].key" v-model:sealed="integrations[p.id].sealed" class="h-9" :placeholder="`Paste a key from ${p.where}`" @save="save(p.id, p.name)" />
            <button v-if="integrations[p.id].key" class="btn btn-quiet h-9" :disabled="testing === p.id" @click="test(p.id, p.name)"><Spin v-if="testing === p.id" /><Ico v-else name="activity" class="text-[14px]" />Test</button>
          </div>
        </Panel>
      </div>
    </Loaded>
  </div>
</template>
