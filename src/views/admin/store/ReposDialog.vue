<script setup lang="ts">
import { ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import Modal from '../../../components/ui/Modal.vue'
import Toggle from '../../../components/ui/Toggle.vue'
import Field from '../../../shell/ui/Field.vue'
import Password from '../../../shell/ui/Password.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { attempt, count, storeApi } from '../../../lib/api/admin-templates'
import { ApiError, message } from '../../../lib/api/client'
import type { StoreRepo, StoreView } from '../../../lib/api/contract'

const props = defineProps<{ view: StoreView }>()
const emit = defineEmits<{ close: []; changed: [v: StoreView] }>()

const repo = ref('')
const branch = ref('')
const token = ref('')
const wrong = ref<{ field: string; text: string }>({ field: '', text: '' })
const busy = ref('')

async function run(what: string, f: () => Promise<StoreView>, field = '') {
  if (busy.value) return false
  busy.value = what
  wrong.value = { field: '', text: '' }
  try {
    emit('changed', await f())
    return true
  } catch (e) {
    if (field) wrong.value = { field: (e instanceof ApiError && e.field) || field, text: message(e) }
    else await attempt('Could not change the repository', () => Promise.reject(e))
    return false
  } finally {
    busy.value = ''
  }
}
async function add() {
  if (repo.value.trim() && (await run('add', () => storeApi.addRepo(repo.value.trim(), branch.value.trim()), 'repo'))) repo.value = branch.value = ''
}
async function saveToken(v: string | null) {
  if (await run('token', () => storeApi.token(v), 'token')) token.value = ''
}
const line = (r: StoreRepo) => (!r.enabled ? 'Off' : r.syncing ? 'Reading now' : r.error ? r.error : r.commit ? `${count(r.eggs, 'template')}, ${r.license ? `${r.license} licence` : 'no licence given'}` : 'Not read yet')
</script>

<template>
  <Modal title="Repositories" body="The store reads these public GitHub repositories. Only add ones you trust, because install scripts from them run on your machines." :width="540" @close="emit('close')">
    <div class="grid grid-cols-[minmax(0,1fr)] gap-5">
      <ul v-if="props.view.repos.length" class="divide-y divide-line rounded-[var(--r-inner)] shadow-[inset_0_0_0_1px_var(--color-line)]">
        <li v-for="r in props.view.repos" :key="r.id" class="flex items-center gap-3 px-3.5 py-2.5">
          <span class="min-w-0 flex-1 text-[13px] leading-[18px]">
            <span class="block truncate font-medium">{{ r.repo }}{{ r.branch ? `, ${r.branch}` : '' }}</span>
            <span class="flex items-start gap-1.5 break-words text-[12.5px] text-ink-2"><Ico v-if="r.error && r.enabled" name="warning" class="mt-[2px] shrink-0 text-[13px] text-warn" />{{ line(r) }}</span>
          </span>
          <Toggle :model-value="r.enabled" :disabled="!!busy" :aria-label="`Read ${r.repo}`" @update:model-value="run(r.id, () => storeApi.turnRepo(r.id, $event))" />
          <button type="button" class="icon-btn size-7 hover:text-bad" :title="`Take ${r.repo} off the list`" :disabled="!!busy" @click="run(r.id, () => storeApi.removeRepo(r.id))"><Ico name="trash" class="text-[14px]" /></button>
        </li>
      </ul>
      <form class="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_120px_auto]" @submit.prevent="add">
        <Field label="Add a repository" :error="wrong.field === 'repo' ? wrong.text : ''"><input v-model="repo" class="field h-9" placeholder="owner/name" spellcheck="false" autocomplete="off" /></Field>
        <Field label="Branch" :error="wrong.field === 'branch' ? wrong.text : ''"><input v-model="branch" class="field h-9" placeholder="Main one" spellcheck="false" autocomplete="off" /></Field>
        <button class="btn btn-quiet h-9 sm:mt-[25px]" :disabled="!!busy || !repo.trim()"><Spin v-if="busy === 'add'" />Add</button>
      </form>
      <form class="grid items-start gap-3 border-t border-line pt-4 sm:grid-cols-[minmax(0,1fr)_auto]" @submit.prevent="saveToken(token.trim())">
        <Field label="GitHub token" :error="wrong.field === 'token' ? wrong.text : ''" :hint="view.token ? 'A token is saved. It is stored sealed and never shown again.' : 'Optional. GitHub answers more often with one. It needs no permissions at all.'"><Password v-model="token" :tall="false" :placeholder="view.token ? 'Replace the token' : 'github_pat_...'" autocomplete="off" /></Field>
        <span class="flex gap-2 sm:mt-[25px]">
          <button v-if="view.token" type="button" class="btn btn-quiet h-9" :disabled="!!busy" @click="saveToken(null)">Remove</button>
          <button class="btn btn-quiet h-9" :disabled="!!busy || !token.trim()"><Spin v-if="busy === 'token'" />Save</button>
        </span>
      </form>
    </div>
    <template #foot><button type="button" class="btn btn-primary ml-auto h-8" @click="emit('close')">Done</button></template>
  </Modal>
</template>
