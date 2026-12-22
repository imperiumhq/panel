<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../Ico.vue'
import PromptDialog from './PromptDialog.vue'
import SecretField from './SecretField.vue'
import { licenseShape } from '../../lib/fivem'
import { power } from '../../lib/runtime'
import { close, done } from '../../lib/prompts'
import { toast } from '../../lib/toast'
import { currentId } from '../../lib/app/data'
import { message, titleFor } from '../../lib/api/client'
import { promptsApi } from '../../lib/api/prompts'

const key = ref('')
const ok = computed(() => licenseShape.test(key.value))
const busy = ref(false)

async function save() {
  if (!ok.value || busy.value) return
  busy.value = true
  const id = currentId.value
  try {
    const r = await promptsApi.setSecret(id, 'cfx_license', key.value)
    done(id)
    toast({ title: 'License key saved', body: `Saved${r.variable ? ` to ${r.variable} in startup` : ''}. Restarting now.` })
    power('restart', id)
  } catch (e) {
    toast({ title: titleFor(e, 'Could not save the license key'), body: message(e), tone: 'bad' }, 5200)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <PromptDialog
    title="Your server needs a license key"
    body="FiveM won’t start without a valid key. Keys are free and take a minute to make."
    icon="key"
    confirm="Save and restart"
    busy-label="Saving"
    :busy="busy"
    :disabled="!ok"
    @later="close"
    @confirm="save"
  >
    <SecretField v-model="key" label="License key" placeholder="cfxk_..." invalid="Keys start with cfxk_ and are at least 15 characters." :valid="(v) => licenseShape.test(v)" @enter="save">
      <template #help>
        <a class="inline-flex items-center gap-1 text-accent hover:underline" href="https://portal.cfx.re/servers/registration-keys" target="_blank" rel="noopener">Get a key on portal.cfx.re<Ico name="popout" class="text-[12px]" /></a>
        It’s kept in your startup settings, not in server.cfg.
      </template>
    </SecretField>
  </PromptDialog>
</template>
