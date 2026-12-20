<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../Ico.vue'
import Modal from '../ui/Modal.vue'
import Select from '../ui/Select.vue'
import Check from '../../shell/ui/Check.vue'
import { durations, type ActionDef, type AdminState, type GPlayer, type McWorld } from '../../lib/gameadmin'
import { live } from '../../lib/api/client'
import { run, targetsFor } from '../../lib/api/players'

const props = defineProps<{ state: AdminState; player: GPlayer; action: ActionDef; point?: { u: number; v: number } | null; world?: McWorld }>()
const emit = defineEmits<{ close: []; done: [] }>()

const reason = ref('')
const text = ref('')
const duration = ref<number>(props.action.id === 'mute' ? 60 : 0)
const chat = ref(true)
const voice = ref(props.state.game !== 'rust')
const targets = computed(() => [...(props.point ? [{ value: 'point', label: 'The spot you picked', group: 'Map' }] : []), ...targetsFor(props.state, props.player, props.world)])
const target = ref<string | undefined>(props.point ? 'point' : targets.value[0]?.value)
const busy = ref(false)

const has = (f: string) => props.action.fields.includes(f as never)

const titles: Record<string, string> = {
  message: `Message ${props.player.name}`,
  warn: `Warn ${props.player.name}`,
  mute: `Mute ${props.player.name}`,
  kick: `Kick ${props.player.name}?`,
  ban: `Ban ${props.player.name}?`,
  teleport: `Teleport ${props.player.name}`,
  kill: `Kill ${props.player.name}?`,
  slay: `Slay ${props.player.name}?`,
  strip: `Clear ${props.player.name}'s inventory?`,
}

const bodies = computed(() => {
  const online = props.player.online
  const b: Record<string, string> = {
    message: 'Only they see it, in their chat.',
    warn: 'They see the reason in chat. Warnings add up on their record.',
    mute: 'They can still play and read chat.',
    kick: 'They are dropped from the server and can join again straight away.',
    ban: online ? 'They are online now and get kicked straight away.' : 'They are blocked the next time they try to join.',
    teleport: 'They are moved at once, wherever they are.',
    kill: 'They drop everything they carry where they stand.',
    slay: 'They respawn at the spawn point.',
    strip: 'Everything they carry is gone for good. This can not be undone.',
  }
  return b[props.action.id] ?? ''
})

const placeholder: Record<string, string> = {
  ban: 'They see this when they try to join',
  kick: 'They see this as they leave',
  warn: 'Shown to them in chat',
  mute: 'Kept in the history, they do not see it',
}

const ready = computed(() => {
  if (has('text') && !text.value.trim()) return false
  if (props.action.id === 'warn' && !reason.value.trim()) return false
  if (has('target') && !target.value) return false
  if (has('channels') && !chat.value && !voice.value) return false
  return true
})

const values = () => ({
  reason: reason.value,
  text: text.value.trim(),
  duration: duration.value,
  target: target.value,
  chat: chat.value,
  voice: voice.value,
  u: props.point?.u,
  v: props.point?.v,
})

async function go() {
  if (!ready.value || busy.value) return
  busy.value = true
  if (live) {
    const ok = await run(props.state, props.action.id, props.player, values())
    busy.value = false
    if (!ok) return
    emit('done')
    emit('close')
    return
  }
  setTimeout(() => {
    run(props.state, props.action.id, props.player, {
      reason: reason.value,
      text: text.value.trim(),
      duration: duration.value,
      target: target.value,
      chat: chat.value,
      voice: voice.value,
      u: props.point?.u,
      v: props.point?.v,
    })
    busy.value = false
    emit('done')
    emit('close')
  }, 450)
}
</script>

<template>
  <Modal :title="titles[action.id] ?? `${action.label} ${player.name}`" :body="bodies" :width="440" @close="emit('close')">
    <div v-if="action.fields.length" class="grid gap-4">
      <div v-if="has('text')">
        <label class="mb-1.5 block text-[12.5px] font-medium">Message</label>
        <textarea v-model="text" rows="3" class="field w-full resize-none py-2 leading-[19px]" placeholder="Say hi, or tell them what to fix" @keydown.enter.exact.prevent="go" />
      </div>
      <div v-if="has('target')">
        <label class="mb-1.5 block text-[12.5px] font-medium">Send them to</label>
        <Select v-model="target" class="w-full" :options="targets" searchable />
      </div>
      <div v-if="has('channels')">
        <div class="mb-2 text-[12.5px] font-medium">Mute</div>
        <div class="flex flex-wrap gap-5">
          <Check v-model="chat">Text chat</Check>
          <Check v-model="voice">Voice</Check>
        </div>
      </div>
      <div v-if="has('reason')">
        <label class="mb-1.5 block text-[12.5px] font-medium">Reason</label>
        <input v-model="reason" class="field w-full" :placeholder="placeholder[action.id] ?? 'Why'" @keydown.enter="go" />
      </div>
      <div v-if="has('duration')">
        <label class="mb-1.5 block text-[12.5px] font-medium">How long</label>
        <Select v-model="duration" class="w-full" :options="durations.map((d) => ({ value: d.value, label: d.label }))" />
      </div>
    </div>
    <template #foot>
      <button class="btn btn-quiet h-8" @click="emit('close')">Cancel</button>
      <button
        class="btn ml-auto h-8"
        :class="action.danger ? 'danger' : 'btn-primary'"
        :disabled="!ready || busy"
        @click="go"
      >
        <span v-if="busy" class="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
        <Ico v-else :name="action.icon" class="text-[14px]" />{{ action.verb }}
      </button>
    </template>
  </Modal>
</template>

<style scoped>
.danger {
  color: #fff;
  background: var(--color-bad);
}
.danger:hover:not(:disabled) {
  background: color-mix(in srgb, var(--color-bad) 86%, #000);
}
</style>
