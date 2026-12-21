<script setup lang="ts">
import { computed, ref } from 'vue'
import RadioDot from '../../../shell/ui/RadioDot.vue'
import Select from '../../../components/ui/Select.vue'
import TypeConfirm from '../../../shell/admin/ui/TypeConfirm.vue'
import { removeUser } from '../../../lib/api/admin-people'
import { user as me } from '../../../lib/api/session'
import { users, type AdminUser } from '../../../lib/admin/data'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'

const props = defineProps<{ user: AdminUser; servers: number }>()
const emit = defineEmits<{ close: [] }>()
const choice = ref<'move' | 'delete'>('move')
const to = ref(Number(me.value?.id ?? 0))
const people = computed(() => users.filter((u) => u.id !== props.user.id && u.status === 'active').map((u) => ({ value: u.id, label: u.name, hint: u.id === Number(me.value?.id) ? 'You' : u.email })))
const count = computed(() => `${props.servers} ${props.servers === 1 ? 'server' : 'servers'}`)
const busy = ref(false)

async function remove() {
  if (busy.value) return
  busy.value = true
  const ok = await removeUser(props.user, !props.servers ? null : choice.value === 'delete' ? 'delete' : { to: to.value })
  busy.value = false
  if (!ok) return
  emit('close')
  go('admin/users')
  toast({ title: `Deleted ${props.user.name}`, body: !props.servers ? undefined : choice.value === 'delete' ? `Their ${count.value} went with them.` : `Their ${count.value} moved to ${users.find((u) => u.id === to.value)?.name ?? 'someone else'}.` })
}
</script>

<template>
  <TypeConfirm :title="`Delete ${user.name}?`" body="Their account, keys and sign-ins are gone for good." :word="user.name" :action="busy ? 'Deleting' : 'Delete account'" @close="emit('close')" @confirm="remove">
    <div v-if="servers" class="mb-4 grid gap-2" role="radiogroup" :aria-label="`What happens to their ${count}`">
      <p class="text-[13px] font-medium">What happens to their {{ count }}?</p>
      <button type="button" role="radio" :aria-checked="choice === 'move'" class="flex items-start gap-2.5 py-1 text-left text-[13px]" @click="choice = 'move'">
        <RadioDot :on="choice === 'move'" class="mt-px" /><span>Hand them to someone</span>
      </button>
      <Select v-if="choice === 'move'" v-model="to" class="ml-7 h-9 w-[calc(100%-28px)]" :options="people" searchable />
      <button type="button" role="radio" :aria-checked="choice === 'delete'" class="flex items-start gap-2.5 py-1 text-left text-[13px]" @click="choice = 'delete'">
        <RadioDot :on="choice === 'delete'" class="mt-px" /><span>Delete them too<span class="block text-[12.5px] leading-[18px] text-ink-2">With their files, databases and backups, also the locked ones. This can not be undone.</span></span>
      </button>
    </div>
  </TypeConfirm>
</template>
