<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Seg from '../../components/ui/Seg.vue'
import Check from '../../shell/ui/Check.vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import { adminApi } from '../../lib/api/admin'
import { message } from '../../lib/api/client'
import { endpointHint, endpointLike, keySaved, knownRegion, privateHint } from '../../lib/storage-form'
import Choice from './Choice.vue'
import { clearProblem, cloudReady, cloudSaved, draft, problem, problemIn, saveBackups } from './draft'

const b = draft.backups
const keySet = computed(() => keySaved(cloudSaved.value))
const region = computed(() => knownRegion(b.cloud.endpoint))
const test = ref<'' | 'busy' | 'ok' | 'bad'>('')
const said = ref('')
const fields = ['bucket', 'endpoint', 'region', 'keyId', 'secretKey', 'prefix']

watch(
  () => [b.where, b.cloud.kind],
  () => {
    test.value = ''
    clearProblem()
  },
)

async function run() {
  if (test.value === 'busy') return
  test.value = 'busy'
  if (!(await saveBackups())) return (test.value = '')
  try {
    const r = await adminApi.testDestination(cloudSaved.value!.id)
    said.value = r.message
    test.value = r.ok ? 'ok' : 'bad'
  } catch (e) {
    said.value = message(e)
    test.value = 'bad'
  }
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-5">
    <Choice
      v-model="b.where"
      legend="Where backups are kept"
      name="backups"
      :options="[
        { value: 'node', label: 'On the node', hint: 'Nothing to set up. If the machine is lost, its backups are lost too.' },
        { value: 'cloud', label: 'In cloud storage', hint: 'Backblaze B2, Cloudflare R2, Amazon S3 or your own MinIO. Backups outlive the machine.' },
      ]"
    />
    <template v-if="b.where === 'cloud'">
      <Field label="Storage"><Seg v-model="b.cloud.kind" size="md" :options="[{ id: 'b2', label: 'Backblaze B2' }, { id: 's3', label: 'S3 compatible' }]" /></Field>
      <Field label="Endpoint" :error="problemIn('endpoint')" :hint="endpointHint(b.cloud.kind)">
        <input v-model="b.cloud.endpoint" class="field h-9 font-mono text-[12.5px]" :placeholder="endpointLike(b.cloud.kind)" aria-label="Endpoint" spellcheck="false" autocomplete="off" />
      </Field>
      <div class="grid gap-4 sm:grid-cols-2">
        <Field label="Bucket name" :error="problemIn('bucket')"><input v-model="b.cloud.bucket" class="field h-9 min-w-0 font-mono text-[12.5px]" placeholder="my-backups" aria-label="Bucket name" spellcheck="false" autocomplete="off" /></Field>
        <Field label="Region" :error="problemIn('region')">
          <input v-if="region" :value="region" disabled class="field h-9 min-w-0 font-mono text-[12.5px]" aria-label="Region, taken from the endpoint" />
          <input v-else v-model="b.cloud.region" class="field h-9 min-w-0 font-mono text-[12.5px]" placeholder="us-east-1" aria-label="Region" spellcheck="false" autocomplete="off" />
        </Field>
        <Field :label="b.cloud.kind === 'b2' ? 'Key ID' : 'Access key ID'" :error="problemIn('keyId')"><input v-model="b.cloud.keyId" class="field h-9 min-w-0 font-mono text-[12.5px]" :aria-label="b.cloud.kind === 'b2' ? 'Key ID' : 'Access key ID'" spellcheck="false" autocomplete="off" /></Field>
        <Field :label="b.cloud.kind === 'b2' ? 'Application key' : 'Secret access key'" :error="problemIn('secretKey')">
          <Password v-model="b.cloud.secret" class="h-9" :tall="false" :placeholder="keySet ? 'Saved. Leave empty to keep it.' : ''" autocomplete="off" :aria-label="b.cloud.kind === 'b2' ? 'Application key' : 'Secret access key'" />
        </Field>
      </div>
      <Check v-if="b.cloud.kind === 's3'" class="justify-self-start" :model-value="!!b.cloud.privateNetwork" @update:model-value="(v: boolean) => (b.cloud.privateNetwork = v)" :hint="privateHint">On a private network</Check>
      <div class="border-t border-line pt-4">
        <button type="button" class="btn btn-quiet h-9" :disabled="!cloudReady || test === 'busy'" @click="run"><Spin v-if="test === 'busy'" /><Ico v-else name="cloud" class="text-[14px]" />Save and test</button>
        <p v-if="test === 'ok' || test === 'bad'" class="mt-2.5 flex items-start gap-2 text-[12.5px] leading-[18px] text-ink" role="status">
          <Ico :name="test === 'ok' ? 'check' : 'warning'" class="mt-px text-[14px]" :class="test === 'ok' ? 'text-good' : 'text-bad'" />
          <span class="min-w-0 break-words">{{ said }}</span>
        </p>
      </div>
    </template>
    <p v-if="problem.text && !fields.some((f) => problemIn(f))" class="text-[12.5px] text-bad" role="alert">{{ problem.text }}</p>
  </div>
</template>
