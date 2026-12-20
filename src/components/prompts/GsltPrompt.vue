<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../Ico.vue'
import PromptDialog from './PromptDialog.vue'
import SecretField from './SecretField.vue'
import { current } from '../../lib/app/data'
import { live, message, titleFor } from '../../lib/api/client'
import { promptsApi } from '../../lib/api/prompts'
import { power } from '../../lib/mock'
import { close, done } from '../../lib/prompts'
import { toast } from '../../lib/toast'

const shape = /^[0-9a-f]{32}$/i
const token = ref('')
const ok = computed(() => !token.value || shape.test(token.value))
const busy = ref(false)
const app = computed(() => (current().game === 'gmod' ? 4000 : 730))

async function save() {
  if (!ok.value || busy.value) return
  busy.value = true
  if (live) {
    try {
      const id = current().id
      const r = token.value ? await promptsApi.setSecret(id, 'gslt', token.value) : await promptsApi.clearSecret(id, 'gslt').catch((e) => (e?.status === 404 ? undefined : Promise.reject(e)))
      done()
      toast({ title: token.value ? 'Login token saved' : 'Login token cleared', body: token.value ? `Saved${r?.variable ? ` to ${r.variable}` : ''}. Restarting now.` : 'The server restarts without one and stays hidden from the browser.' })
      power('restart')
    } catch (e) {
      toast({ title: titleFor(e, 'Could not save the login token'), body: message(e), tone: 'bad' }, 5200)
    } finally {
      busy.value = false
    }
    return
  }
  setTimeout(() => {
    busy.value = false
    done()
    toast({ title: token.value ? 'Login token saved' : 'Login token cleared', body: token.value ? 'Saved to STEAM_ACC. Restarting now.' : 'The server restarts without one and stays hidden from the browser.' })
    power('restart')
  }, 700)
}
</script>

<template>
  <PromptDialog
    title="Your Steam login token is missing or expired"
    body="Without a Game Server Login Token, the server still runs but won’t show up in the server browser."
    icon="key"
    confirm="Save and restart"
    busy-label="Saving"
    :busy="busy"
    :disabled="!ok"
    @later="close"
    @confirm="save"
  >
    <SecretField v-model="token" label="Game Server Login Token" placeholder="32 letters and numbers" invalid="Tokens are 32 characters, only 0-9 and A-F." :valid="(v) => shape.test(v)" @enter="save">
      <template #help>
        <a class="inline-flex items-center gap-1 text-accent hover:underline" href="https://steamcommunity.com/dev/managegameservers" target="_blank" rel="noopener">Make one on Steam<Ico name="popout" class="text-[12px]" /></a>
        with app ID <span class="font-mono">{{ app }}</span>. Leave it empty to run without one.
      </template>
    </SecretField>
  </PromptDialog>
</template>
