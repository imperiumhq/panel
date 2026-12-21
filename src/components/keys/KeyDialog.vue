<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Select from '../ui/Select.vue'
import Check from '../../shell/ui/Check.vue'
import Cmd from '../../shell/ui/Cmd.vue'
import Dialog from '../../shell/ui/Dialog.vue'
import Field from '../../shell/ui/Field.vue'
import Note from '../../shell/ui/Note.vue'
import Spin from '../../shell/ui/Spin.vue'
import { attempt } from '../../lib/api/attempt'
import { holdsAdmin, type AdminPermission } from '../../lib/api/contract'
import { addressLines, adminScopes, permsOf, serverScopes } from '../../lib/app/scopes'

type Body = { name: string; scopes: string[]; expiresAt: string | null; allowedIps: string[] }
const props = defineProps<{ title: string; body: string; admin: string[]; start: string; make: (b: Body) => Promise<{ token: string }> }>()
const emit = defineEmits<{ close: []; made: [] }>()

const name = ref('')
const full = ref(false)
const picked = reactive<Record<string, boolean>>({ [props.start]: true })
const ips = ref('')
const days = ref('90')
const errors = reactive<Record<string, string>>({})
const token = ref('')
const busy = ref(false)
const may = (id: string) => holdsAdmin(props.admin, id as AdminPermission)
const areas = computed(() => adminScopes.map((s) => ({ ...s, whole: may(s.id), parts: s.parts.filter((x) => may(x.id)) })).filter((s) => s.whole || s.parts.length))
const split = reactive<Record<string, boolean>>({})
function part(id: string) {
  split[id] = !split[id]
  picked[id] = false
  for (const x of adminScopes.find((s) => s.id === id)?.parts ?? []) picked[x.id] = false
}
const scopes = computed(() => permsOf(picked, full.value))
const ready = computed(() => !!name.value.trim() && scopes.value.length > 0)

const lasts = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: '365', label: '1 year' },
  { value: 'never', label: 'Never', hint: 'Only if you will remember to revoke it' },
]

async function create() {
  if (!ready.value || busy.value) return
  busy.value = true
  const r = await attempt('Could not make the key', () => props.make({ name: name.value.trim(), scopes: scopes.value, expiresAt: days.value === 'never' ? null : new Date(Date.now() + Number(days.value) * 86_400_000).toISOString(), allowedIps: addressLines(ips.value) }), errors)
  busy.value = false
  if (!r) return
  token.value = r.token
  emit('made')
}
</script>

<template>
  <Dialog v-if="!token" :title="title" :body="body" :width="520" @close="emit('close')">
    <form class="scroll-thin -mx-1 grid max-h-[62vh] gap-5 overflow-y-auto px-1 pb-1" @submit.prevent="create">
      <Field label="Name" hint="So you remember what uses it." :error="errors.name"><input v-model="name" class="field h-9" maxlength="64" /></Field>
      <div class="grid gap-3">
        <div class="text-[12.5px] font-medium text-ink-2">What it may do</div>
        <Check v-model="full" hint="All of the below, now and later">Everything you can do</Check>
        <template v-if="!full">
          <div class="grid gap-2.5 border-t border-line pt-3">
            <div class="text-[12.5px] text-ink-2">On servers you can use</div>
            <Check v-for="s in serverScopes" :key="s.id" v-model="picked[s.id]" :hint="s.hint">{{ s.label }}</Check>
          </div>
          <div v-if="areas.length" class="grid gap-2.5 border-t border-line pt-3">
            <div class="text-[12.5px] text-ink-2">In the admin area</div>
            <div v-for="s in areas" :key="s.id" class="grid gap-2.5">
              <div v-if="s.whole && !split[s.id]" class="flex items-start gap-3">
                <Check v-model="picked[s.id]" class="min-w-0 flex-1" :hint="s.hint">{{ s.label }}</Check>
                <button v-if="s.parts.length" type="button" class="shrink-0 text-[12.5px] font-medium text-ink-2 hover:text-ink" :aria-label="`Pick parts of ${s.label.toLowerCase()}`" @click="part(s.id)">Only parts</button>
              </div>
              <template v-else>
                <div class="flex items-baseline gap-3 text-[13px]"><span class="flex-1">{{ s.label }}</span><button v-if="s.whole" type="button" class="shrink-0 text-[12.5px] font-medium text-ink-2 hover:text-ink" @click="part(s.id)">All of it</button></div>
                <Check v-for="x in s.parts" :key="x.id" v-model="picked[x.id]" class="ml-7" :hint="x.hint">{{ x.label }}</Check>
              </template>
            </div>
          </div>
        </template>
        <p v-if="errors.scopes" class="text-[12px] text-bad">{{ errors.scopes }}</p>
      </div>
      <Field label="Only from these addresses" hint="Leave empty for anywhere. One address or range per line, like 203.0.113.4 or 203.0.113.0/24." :error="errors.allowedIps">
        <textarea v-model="ips" class="field min-h-[60px] py-2 font-mono text-[12.5px]" spellcheck="false" />
      </Field>
      <Field label="Stops working after" :error="errors.expiresAt"><Select v-model="days" class="h-9 w-full" :options="lasts" /></Field>
    </form>
    <template #foot>
      <button class="btn btn-quiet" @click="emit('close')">Cancel</button>
      <button class="btn btn-primary ml-auto" :disabled="!ready || busy" @click="create"><Spin v-if="busy" />Make key</button>
    </template>
  </Dialog>
  <Dialog v-else title="Copy your key now" :width="520" @close="emit('close')">
    <Cmd :text="token" prompt="" />
    <Note class="mt-3" tone="warn" title="You can not see it again" body="Keep it somewhere safe. If you lose it, revoke it and make a new one." />
    <template #foot><button class="btn btn-primary ml-auto" @click="emit('close')">Done</button></template>
  </Dialog>
</template>
