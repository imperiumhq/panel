<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Modal from '../../components/ui/Modal.vue'
import Panel from '../../components/ui/Panel.vue'
import Select from '../../components/ui/Select.vue'
import Toggle from '../../components/ui/Toggle.vue'
import Bone from '../../components/skel/Bone.vue'
import Loaded from '../../components/skel/Loaded.vue'
import { nodes, settings } from '../../lib/server'
import { toast } from '../../lib/toast'
import { can, detail, errorText, fail, fieldOf, live, loadDetail, rename } from '../../lib/api/settings'

const name = ref(settings.name)
const desc = ref(settings.desc)
const dirty = computed(() => name.value.trim() !== settings.name || desc.value.trim() !== settings.desc)
const ready = ref(!live)
const saving = ref(false)
const bad = ref<{ field: string; text: string } | null>(null)
const loadError = ref('')

onMounted(async () => {
  if (!live) return
  const srv = await loadDetail(true)
  if (srv) {
    settings.name = name.value = srv.name
    settings.desc = desc.value = srv.description
  } else loadError.value = detail.error
  ready.value = true
})

async function push(next: { name: string; desc: string }, undo?: { name: string; desc: string }) {
  saving.value = true
  bad.value = null
  try {
    const r = await rename({ name: next.name, description: next.desc })
    settings.name = name.value = r.name
    settings.desc = desc.value = r.description
    if (undo) toast({ title: 'Saved', action: { label: 'Undo', run: () => push(undo) } })
  } catch (e) {
    bad.value = { field: fieldOf(e), text: errorText(e) }
    if (!fieldOf(e)) fail(e, 'Could not save')
  } finally {
    saving.value = false
  }
}

function saveGeneral() {
  if (!name.value.trim() || saving.value) return
  const before = { name: settings.name, desc: settings.desc }
  if (live) return void push({ name: name.value.trim(), desc: desc.value.trim() }, before)
  settings.name = name.value.trim()
  settings.desc = desc.value.trim()
  toast({ title: 'Saved', action: { label: 'Undo', run: () => ((settings.name = name.value = before.name), (settings.desc = desc.value = before.desc)) } })
}

const target = ref(nodes.find((n) => n.value !== settings.node)?.value ?? '')
const targetNode = computed(() => nodes.find((n) => n.value === target.value))
const moving = ref(false)
const moveStep = ref(-1)
const moveSteps = ['Making a backup', 'Copying files', 'Starting on the new node']

function move() {
  moving.value = false
  moveStep.value = 0
  const tick = () => {
    if (moveStep.value < moveSteps.length - 1) {
      moveStep.value++
      setTimeout(tick, 1300)
    } else
      setTimeout(() => {
        settings.node = target.value
        moveStep.value = -1
        toast({ title: `Moved to ${targetNode.value?.label}`, body: 'Same address, nothing for players to change.' })
        target.value = nodes.find((n) => n.value !== settings.node)?.value ?? ''
      }, 1300)
  }
  setTimeout(tick, 1300)
}

const crashLimits = [1, 2, 3, 5].map((n) => ({ value: n, label: `${n} ${n === 1 ? 'time' : 'times'}` }))
</script>

<template>
  <div>
    <Loaded id="set-general" :until="ready">
      <template #skeleton>
        <div class="flex flex-col gap-4">
          <Panel title="General" flush>
            <div class="space-y-4 p-4">
              <div>
                <label class="block text-[13px] font-medium">Server name</label>
                <div class="field mt-1.5 flex w-full items-center"><Bone class="h-2.5 w-28" /></div>
              </div>
              <div>
                <div class="flex items-baseline justify-between">
                  <label class="text-[13px] font-medium">Description</label>
                  <span class="text-[12px]">&nbsp;</span>
                </div>
                <div class="field mt-1.5 block h-auto w-full py-2 leading-[19px]"><div class="flex h-[38px] items-start pt-[5px]"><Bone class="h-2.5 w-3/5" /></div></div>
                <p class="mt-1.5 text-[12px] text-ink-3">Only people with access see this. It is not the in-game message.</p>
              </div>
            </div>
            <template #foot>
              <span class="pl-2 text-[12px] text-ink-3">Up to date</span>
              <button class="btn btn-quiet ml-auto h-8" disabled>Discard</button>
              <button class="btn btn-primary h-8" disabled>Save</button>
            </template>
          </Panel>
          <Panel v-if="!live" title="Staying online" flush>
            <div class="divide-y divide-line">
              <div class="flex items-center gap-4 px-4 py-3.5">
                <span class="min-w-0 flex-1">
                  <span class="block text-[13px] font-medium">Start when the node starts</span>
                  <span class="block text-[12px] leading-[17px] text-ink-3">After maintenance or a reboot, the server comes back on its own.</span>
                </span>
                <Bone class="h-5 w-[34px] !rounded-full" />
              </div>
              <div class="px-4 py-3.5">
                <div class="flex items-center gap-4">
                  <span class="min-w-0 flex-1">
                    <span class="block text-[13px] font-medium">Restart after a crash</span>
                    <span class="block text-[12px] leading-[17px] text-ink-3">We wait a few seconds, then start it again and tell you why it stopped.</span>
                  </span>
                  <Bone class="h-5 w-[34px] !rounded-full" />
                </div>
                <div class="mt-3 flex items-center gap-2.5 text-[13px] text-ink-2">
                  Give up after
                  <div class="field flex w-[104px] items-center"><Bone class="h-2.5 w-12" /></div>
                  in 10 minutes
                </div>
              </div>
            </div>
          </Panel>
          <Panel v-if="!live" title="Move to another node" flush>
            <div class="p-4">
              <div class="mb-3 flex items-center justify-between text-[13px]">
                <span class="text-ink-2">Running on</span>
                <span class="flex h-[1lh] items-center"><Bone class="h-2.5 w-24" /></span>
              </div>
              <div class="field flex w-full items-center"><Bone class="h-2.5 w-32" /></div>
              <p class="mt-2.5 text-[12px] leading-[17px] text-ink-3">Takes about 4 minutes for a server this size. Players can't join while it moves. The address stays the same.</p>
            </div>
            <template #foot>
              <button class="btn btn-quiet ml-auto h-8" disabled><Ico name="swap" class="text-[14px]" />Move server</button>
            </template>
          </Panel>
        </div>
      </template>
      <div class="flex flex-col gap-4">
      <p v-if="loadError" class="flex items-center gap-2 text-[12.5px] text-ink-2"><Ico name="warning" class="text-[14px] text-bad" />{{ loadError }}</p>
      <Panel title="General" flush>
        <div class="space-y-4 p-4">
          <div>
            <label class="block text-[13px] font-medium">Server name</label>
            <input v-model="name" maxlength="40" class="field mt-1.5 w-full" :disabled="!can('settings.rename')" :class="(!name.trim() || bad?.field === 'name') && '!shadow-[0_0_0_1px_var(--color-bad)]'" />
            <p v-if="bad?.field === 'name'" class="mt-1.5 text-[12px] text-bad">{{ bad.text }}</p>
          </div>
          <div>
            <div class="flex items-baseline justify-between">
              <label class="text-[13px] font-medium">Description</label>
              <span class="num text-[12px] text-ink-3">{{ desc.length }}/160</span>
            </div>
            <textarea v-model="desc" maxlength="160" rows="2" class="field mt-1.5 block h-auto w-full resize-none py-2 leading-[19px]" :disabled="!can('settings.rename')" :class="bad?.field === 'description' && '!shadow-[0_0_0_1px_var(--color-bad)]'" />
            <p v-if="bad?.field === 'description'" class="mt-1.5 text-[12px] text-bad">{{ bad.text }}</p>
            <p class="mt-1.5 text-[12px] text-ink-3">Only people with access see this. It is not the in-game message.</p>
          </div>
        </div>
        <template #foot>
          <span class="pl-2 text-[12px] text-ink-3">{{ dirty ? 'Not saved yet' : 'Up to date' }}</span>
          <button class="btn btn-quiet ml-auto h-8" :disabled="!dirty" @click="((name = settings.name), (desc = settings.desc))">Discard</button>
          <button class="btn btn-primary h-8" :disabled="!dirty || !name.trim() || saving" @click="saveGeneral">Save</button>
        </template>
      </Panel>

      <Panel v-if="!live" title="Staying online" flush>
        <div class="divide-y divide-line">
          <label class="flex cursor-pointer items-center gap-4 px-4 py-3.5">
            <span class="min-w-0 flex-1">
              <span class="block text-[13px] font-medium">Start when the node starts</span>
              <span class="block text-[12px] leading-[17px] text-ink-3">After maintenance or a reboot, the server comes back on its own.</span>
            </span>
            <Toggle v-model="settings.autostart" />
          </label>
          <div class="px-4 py-3.5">
            <label class="flex cursor-pointer items-center gap-4">
              <span class="min-w-0 flex-1">
                <span class="block text-[13px] font-medium">Restart after a crash</span>
                <span class="block text-[12px] leading-[17px] text-ink-3">We wait a few seconds, then start it again and tell you why it stopped.</span>
              </span>
              <Toggle v-model="settings.crash" />
            </label>
            <div class="mt-3 flex items-center gap-2.5 text-[13px] text-ink-2 transition-opacity" :class="!settings.crash && 'pointer-events-none opacity-45'">
              Give up after
              <Select v-model="settings.crashLimit" mono class="w-[104px]" :options="crashLimits" />
              in 10 minutes
            </div>
          </div>
        </div>
      </Panel>
      <Panel v-if="!live" title="Move to another node" flush>
        <div class="p-4">
          <div class="mb-3 flex items-center justify-between text-[13px]">
            <span class="text-ink-2">Running on</span>
            <span class="font-medium">{{ nodes.find((n) => n.value === settings.node)?.label }}</span>
          </div>
          <Select v-model="target" class="w-full" :menu-width="340" :options="nodes.filter((n) => n.value !== settings.node)" />
          <div v-if="moveStep >= 0" class="mt-3 space-y-2">
            <div v-for="(s, i) in moveSteps" :key="s" class="flex items-center gap-2.5 text-[12.5px]" :class="i > moveStep ? 'text-ink-3' : 'text-ink'">
              <span v-if="i === moveStep" class="size-3.5 animate-spin rounded-full border-2 border-accent/25 border-t-accent" />
              <Ico v-else-if="i < moveStep" name="check" class="text-[14px] text-good" />
              <span v-else class="size-3.5 rounded-full shadow-[inset_0_0_0_1.5px_var(--color-edge)]" />
              {{ s }}
            </div>
          </div>
          <p v-else class="mt-2.5 text-[12px] leading-[17px] text-ink-3">Takes about 4 minutes for a server this size. Players can't join while it moves. The address stays the same.</p>
        </div>
        <template #foot>
          <button class="btn btn-quiet ml-auto h-8" :disabled="moveStep >= 0 || !target" @click="moving = true"><Ico name="swap" class="text-[14px]" />Move server</button>
        </template>
      </Panel>
      </div>
    </Loaded>

    <Modal v-if="moving && targetNode" :title="`Move to ${targetNode.label}?`" body="We back up first, copy everything over and start it there. If anything fails, it stays where it is." @close="moving = false">
      <div class="divide-y divide-line rounded-[var(--r-inner)] text-[13px] shadow-[0_0_0_1px_var(--color-line)]">
        <div class="flex items-center justify-between px-3.5 py-2.5"><span class="text-ink-2">From</span><span>{{ nodes.find((n) => n.value === settings.node)?.label }}</span></div>
        <div class="flex items-center justify-between px-3.5 py-2.5"><span class="text-ink-2">To</span><span>{{ targetNode.label }}</span></div>
        <div class="flex items-center justify-between px-3.5 py-2.5"><span class="text-ink-2">Downtime</span><span>About 4 minutes</span></div>
      </div>
      <template #foot>
        <button class="btn btn-quiet h-8" @click="moving = false">Cancel</button>
        <button class="btn btn-primary ml-auto h-8" @click="move"><Ico name="swap" class="text-[14px]" />Move now</button>
      </template>
    </Modal>

  </div>
</template>
