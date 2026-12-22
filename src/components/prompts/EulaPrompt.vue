<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../Ico.vue'
import PromptDialog from './PromptDialog.vue'
import { power, state } from '../../lib/runtime'
import { close, done } from '../../lib/prompts'
import { toast } from '../../lib/toast'
import { currentId } from '../../lib/app/data'
import { message, titleFor } from '../../lib/api/client'
import { promptsApi } from '../../lib/api/prompts'

const busy = ref(false)
async function agree() {
  if (busy.value) return
  busy.value = true
  const id = currentId.value
  const before = state.power
  try {
    await promptsApi.acceptEula(id)
    done(id)
    const start = (currentId.value === id ? state.power : before) === 'offline'
    toast({ title: 'EULA accepted', body: start ? 'Wrote eula=true to eula.txt. Starting the server.' : 'Wrote eula=true to eula.txt.' })
    if (start) power('start', id)
  } catch (e) {
    toast({ title: titleFor(e, 'Could not write eula.txt'), body: message(e), tone: 'bad' }, 5200)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <PromptDialog
    title="Accept the Minecraft EULA"
    body="Mojang asks every server owner to agree to their end user license before the server can start."
    icon="docs"
    tone="accent"
    confirm="Accept and start"
    busy-label="Starting"
    :busy="busy"
    @later="close"
    @confirm="agree"
  >
    <a class="inline-flex items-center gap-1 text-[13px] text-accent hover:underline" href="https://aka.ms/MinecraftEULA" target="_blank" rel="noopener">Read the EULA<Ico name="popout" class="text-[13px]" /></a>
  </PromptDialog>
</template>
