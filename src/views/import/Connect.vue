<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Panel from '../../components/ui/Panel.vue'
import Seg from '../../components/ui/Seg.vue'
import Check from '../../shell/ui/Check.vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Spin from '../../shell/ui/Spin.vue'
import { connect, im, typed, uploadDump } from './store'

const props = defineProps<{ again?: boolean }>()
const emit = defineEmits<{ done: [] }>()

type Way = 'mysql' | 'dump' | 'api'
const way = ref<Way>('mysql')
const ways: { id: Way; label: string }[] = [
  { id: 'mysql', label: 'Database' },
  { id: 'dump', label: 'SQL dump' },
  { id: 'api', label: 'Application API' },
]

const about: Record<Way, { brings: string; leaves: string }> = {
  mysql: { brings: 'Everything: passwords, two-step sign-in, SSH keys, servers, schedules, databases, mounts and backups. You can sync again at any time.', leaves: 'The database has to accept connections from this panel.' },
  dump: { brings: 'The same as the database. Nothing in the old network has to be opened.', leaves: 'To sync again you upload a new dump.' },
  api: { brings: 'Locations, nodes, ports, eggs, servers with their variables, people and subusers.', leaves: 'No passwords, two-step sign-in, SSH keys, schedules, databases, mounts, backups or activity. Everyone has to set a new password.' },
}

const secret = reactive({ password: '', key: '' })
const appKey = ref('')
const file = ref<File | null>(null)
const input = ref<HTMLInputElement>()

const ready = computed(() => (way.value === 'mysql' ? !!(typed.host.trim() && typed.database.trim() && typed.username.trim()) : way.value === 'dump' ? !!file.value : !!(typed.url.trim() && secret.key.trim())))

function pick(e: Event) {
  file.value = (e.target as HTMLInputElement).files?.[0] ?? null
}

async function go() {
  if (!ready.value || im.busy) return
  if (way.value === 'dump') await uploadDump(file.value!, appKey.value.trim())
  else if (way.value === 'mysql') await connect({ kind: 'mysql', host: typed.host.trim(), port: typed.port, database: typed.database, username: typed.username, password: secret.password, tls: typed.tls, appKey: appKey.value.trim() })
  else await connect({ kind: 'api', url: typed.url.trim(), key: secret.key.trim() })
  if (im.data?.open?.state === 'reading' || im.data?.open?.state === 'ready') emit('done')
}

const size = (n: number) => (n > 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 1024 ** 2))} MB`)
</script>

<template>
  <Panel :title="props.again ? 'Read the old panel again' : 'Connect the old panel'">
    <div class="scroll-thin -mx-1 overflow-x-auto px-1 py-0.5"><Seg v-model="way" :options="ways" size="md" /></div>
    <div class="mt-4 grid grid-cols-[minmax(0,1fr)] gap-1 text-[13px] leading-[19px]">
      <p class="flex items-start gap-2"><Ico name="check" class="mt-[2px] shrink-0 text-[14px] text-good" />{{ about[way].brings }}</p>
      <p class="flex items-start gap-2"><Ico name="info" class="mt-[2px] shrink-0 text-[14px] text-ink-2" />{{ about[way].leaves }}</p>
    </div>

    <form class="mt-5 grid grid-cols-[minmax(0,1fr)] gap-4" @submit.prevent="go">
      <template v-if="way === 'mysql'">
        <div class="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
          <Field label="Host"><input v-model="typed.host" class="field" placeholder="db.example.com" autocomplete="off" spellcheck="false" /></Field>
          <Field label="Port"><input v-model="typed.port" class="field num" inputmode="numeric" autocomplete="off" /></Field>
        </div>
        <div class="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-3">
          <Field label="Database"><input v-model="typed.database" class="field" autocomplete="off" spellcheck="false" /></Field>
          <Field label="Username"><input v-model="typed.username" class="field" placeholder="imperium_read" autocomplete="off" spellcheck="false" /></Field>
          <Field label="Password"><Password v-model="secret.password" :tall="false" placeholder="Database password" autocomplete="off" /></Field>
        </div>
        <Check v-model="typed.tls">Encrypt the connection</Check>
      </template>

      <template v-else-if="way === 'dump'">
        <div class="flex flex-wrap items-center gap-3">
          <input ref="input" type="file" accept=".sql,.gz" class="hidden" @change="pick" />
          <button type="button" class="btn btn-quiet" :disabled="!!im.busy" @click="input?.click()"><Ico name="upload" class="text-[14px]" />Choose a file</button>
          <span class="min-w-0 truncate text-[13px]">{{ file ? `${file.name}, ${size(file.size)}` : 'A .sql or .sql.gz file, up to 4 GB' }}</span>
        </div>
        <p class="text-[13px] leading-[19px] text-ink-2">The file is read as text and never run. Only the tables an import needs are kept.</p>
      </template>

      <template v-else>
        <Field label="Address of the old panel"><input v-model="typed.url" class="field" placeholder="https://panel.example.com" autocomplete="off" spellcheck="false" /></Field>
        <Field label="Application API key"><Password v-model="secret.key" :tall="false" placeholder="ptla_" autocomplete="off" /></Field>
        <p class="text-[13px] leading-[19px] text-ink-2">Make a key with read access to everything, under Application API in the old admin area.</p>
      </template>

      <template v-if="way !== 'api'">
        <Field label="APP_KEY"><Password v-model="appKey" :tall="false" placeholder="base64:" autocomplete="off" /></Field>
        <p class="text-[13px] leading-[19px] text-ink-2">It is in the .env file of the old panel. It opens two-step sign-in, database passwords and the keys of the nodes. You can add it later.</p>
      </template>

      <div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4">
        <p class="min-w-0 flex-1 basis-[260px] text-[13px] leading-[19px] text-ink-2">Imperium only reads. What you enter here is stored encrypted, and deleted when the import is finished.</p>
        <button type="submit" class="btn btn-primary" :disabled="!ready || !!im.busy">
          <Spin v-if="im.busy === 'connect'" />{{ im.upload !== null ? (im.upload < 1 ? `Uploading ${Math.floor(im.upload * 100)}%` : 'Reading') : 'Connect and check' }}
        </button>
      </div>
    </form>
  </Panel>
</template>
