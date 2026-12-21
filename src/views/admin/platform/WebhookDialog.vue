<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import Check from '../../../shell/ui/Check.vue'
import Cmd from '../../../shell/ui/Cmd.vue'
import Dialog from '../../../shell/ui/Dialog.vue'
import Field from '../../../shell/ui/Field.vue'
import Note from '../../../shell/ui/Note.vue'
import Spin from '../../../shell/ui/Spin.vue'
import { eventGroups } from '../../../lib/admin/webhooks'
import { platformApi } from '../../../lib/api/admin-platform'
import { attempt } from '../../../lib/api/attempt'
import type { Webhook, WebhookEvent } from '../../../lib/api/contract'

const props = defineProps<{ edit: Webhook | null }>()
const emit = defineEmits<{ close: []; saved: [] }>()
const name = ref(props.edit?.name ?? '')
const url = ref('')
const on = reactive<Record<string, boolean>>(Object.fromEntries((props.edit?.events ?? []).map((e) => [e, true])))
const events = computed(() => eventGroups.flatMap((g) => g.events.map((e) => e.id)).filter((e) => on[e]) as WebhookEvent[])
const ready = computed(() => !!name.value.trim() && events.value.length > 0 && (!!props.edit || !!url.value.trim()))
const all = (g: (typeof eventGroups)[number]) => g.events.every((e) => on[e.id])
function flip(g: (typeof eventGroups)[number]) {
  const v = !all(g)
  for (const e of g.events) on[e.id] = v
}

const errors = reactive<Record<string, string>>({})
const secret = ref('')
const busy = ref(false)
async function save() {
  if (!ready.value || busy.value) return
  busy.value = true
  if (props.edit) {
    const ok = await attempt('Could not save the webhook', () => platformApi.editWebhook(props.edit!.id, { name: name.value.trim(), events: events.value, ...(url.value.trim() ? { url: url.value.trim() } : {}) }), errors)
    busy.value = false
    if (ok) (emit('saved'), emit('close'))
    return
  }
  const r = await attempt('Could not add the webhook', () => platformApi.addWebhook({ name: name.value.trim(), url: url.value.trim(), events: events.value }), errors)
  busy.value = false
  if (!r) return
  secret.value = r.secret
  emit('saved')
}
</script>

<template>
  <Dialog v-if="!secret" :title="edit ? 'Edit the webhook' : 'New webhook'" :width="540" @close="emit('close')">
    <div class="scroll-thin -mx-1 grid max-h-[62vh] gap-5 overflow-y-auto px-1 pb-1">
      <Field label="Name" :error="errors.name"><input v-model="name" class="field h-9" maxlength="64" /></Field>
      <Field label="Address" :hint="edit ? `Now goes to ${edit.host}. Leave empty to keep it.` : 'Has to start with https and be reachable from the internet.'" :error="errors.url">
        <input v-model="url" class="field h-9 font-mono text-[12.5px]" placeholder="https://example.com/hooks/panel" spellcheck="false" autocomplete="off" />
      </Field>
      <fieldset v-for="g in eventGroups" :key="g.name" class="grid gap-2.5 border-t border-line pt-4">
        <div class="flex items-center"><legend class="text-[13px] font-medium">{{ g.name }}</legend><button type="button" class="ml-auto text-[12.5px] text-ink-2 hover:text-ink" @click="flip(g)">{{ all(g) ? 'None' : 'All' }}</button></div>
        <div class="grid gap-2.5 sm:grid-cols-2"><Check v-for="e in g.events" :key="e.id" v-model="on[e.id]" :label="e.label" /></div>
      </fieldset>
      <p v-if="errors.events" class="text-[12px] text-bad">{{ errors.events }}</p>
    </div>
    <template #foot>
      <button class="btn btn-quiet" @click="emit('close')">Cancel</button>
      <button class="btn btn-primary ml-auto" :disabled="!ready || busy" @click="save"><Spin v-if="busy" />{{ edit ? 'Save' : 'Add webhook' }}</button>
    </template>
  </Dialog>
  <Dialog v-else title="Copy the signing secret" body="Use it on your side to check that a message really came from this panel." :width="540" @close="emit('close')">
    <Cmd :text="secret" prompt="" />
    <Note class="mt-3" tone="warn" title="You can not see it again" body="If you lose it, make a new one from the menu of this webhook." />
    <template #foot><button class="btn btn-primary ml-auto" @click="emit('close')">Done</button></template>
  </Dialog>
</template>
