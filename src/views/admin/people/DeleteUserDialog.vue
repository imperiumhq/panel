<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../../components/Ico.vue'
import OwnerPick from '../servers/OwnerPick.vue'
import RadioDot from '../../../shell/ui/RadioDot.vue'
import TypeConfirm from '../../../shell/admin/ui/TypeConfirm.vue'
import { removeUser, wingsOf } from '../../../lib/api/admin-people'
import type { Person } from '../../../lib/api/admin-servers'
import { user as me } from '../../../lib/api/session'
import type { AdminUser } from '../../../lib/admin/data'
import { go } from '../../../lib/app/route'
import { toast } from '../../../lib/toast'

const props = defineProps<{ user: AdminUser; servers: number }>()
const emit = defineEmits<{ close: [] }>()
const choice = ref<'move' | 'delete'>('move')
const to = ref<Person | null>(me.value ? { id: me.value.id, username: me.value.username, name: me.value.name } : null)
const count = computed(() => `${props.servers} ${props.servers === 1 ? 'server' : 'servers'}`)
const busy = ref(false)
const tried = ref(false)
const wings = ref<string[]>([])
onMounted(async () => {
  if (props.servers) wings.value = await wingsOf(props.user)
})

async function remove() {
  if (busy.value || (props.servers && choice.value === 'move' && !to.value)) return
  busy.value = true
  const ok = await removeUser(props.user, !props.servers ? null : choice.value === 'delete' ? 'delete' : { to: Number(to.value!.id) })
  busy.value = false
  if (!ok) return void (tried.value = choice.value === 'delete')
  emit('close')
  go('admin/users')
  toast({ title: `Deleted ${props.user.name}`, body: !props.servers ? undefined : choice.value === 'delete' ? wings.value.length ? `${wings.value.join(', ')} still ${wings.value.length === 1 ? 'runs' : 'run'} on Wings.` : `Their ${count.value} went with them.` : `Their ${count.value} moved to ${to.value?.username ?? 'someone else'}.` })
}
</script>

<template>
  <TypeConfirm :title="`Delete ${user.name}?`" body="Their account, keys and sign-ins are gone for good." :word="user.name" :action="busy ? 'Deleting' : 'Delete account'" @close="emit('close')" @confirm="remove">
    <div v-if="servers" class="mb-4 grid gap-2" role="radiogroup" :aria-label="`What happens to their ${count}`">
      <p class="text-[13px] font-medium">What happens to their {{ count }}?</p>
      <button type="button" role="radio" :aria-checked="choice === 'move'" class="flex items-start gap-2.5 py-1 text-left text-[13px]" @click="choice = 'move'">
        <RadioDot :on="choice === 'move'" class="mt-px" /><span>Hand them to someone</span>
      </button>
      <OwnerPick v-if="choice === 'move'" v-model="to" class="ml-7" :except="String(user.id)" />
      <button type="button" role="radio" :aria-checked="choice === 'delete'" class="flex items-start gap-2.5 py-1 text-left text-[13px]" @click="choice = 'delete'">
        <RadioDot :on="choice === 'delete'" class="mt-px" /><span>Delete them too<span class="block text-[12.5px] leading-[18px] text-ink-2">With their files, databases and backups, also the locked ones. This can not be undone.{{ wings.length ? ` ${wings.join(', ')} still ${wings.length === 1 ? 'runs' : 'run'} on Wings, so ${wings.length === 1 ? 'it is' : 'they are'} only removed from this panel and ${wings.length === 1 ? 'keeps' : 'keep'} running.` : '' }}</span></span>
      </button>
    </div>
    <p v-if="tried" class="mb-4 flex items-start gap-2 text-[13px] leading-[19px]" role="alert"><Ico name="warning" class="mt-[2px] shrink-0 text-[14px] text-bad" />The account is still here, but some of the servers may be gone already. Look at the list of servers, then try again.</p>
  </TypeConfirm>
</template>
