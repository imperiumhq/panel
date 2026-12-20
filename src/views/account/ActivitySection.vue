<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Seg from '../../components/ui/Seg.vue'
import { events } from '../../lib/app/account'
import Loaded from '../../components/skel/Loaded.vue'
import Bone from '../../components/skel/Bone.vue'
import { live, message } from '../../lib/api/client'
import { loadActivity } from '../../lib/api/account'
import { toast } from '../../lib/toast'

onMounted(() => live && loadActivity().catch((e) => toast({ title: 'Could not load your activity', body: message(e), tone: 'bad' })))

const filter = ref<'all' | 'signin' | 'server' | 'account'>('all')
const shown = computed(() => events.filter((e) => filter.value === 'all' || e.kind === filter.value))
const days = computed(() => [...new Set(shown.value.map((e) => e.day))].map((d) => ({ d, items: shown.value.filter((e) => e.day === d) })))
const count = (k: string) => events.filter((e) => e.kind === k).length
</script>

<template>
  <div>
    <div class="mb-4 flex flex-wrap items-center gap-2">
      <div class="scroll-thin -mx-1 max-w-full overflow-x-auto px-1 py-0.5">
        <Seg v-model="filter" :options="[{ id: 'all', label: 'All', count: events.length }, { id: 'signin', label: 'Sign-ins', count: count('signin') }, { id: 'server', label: 'Servers', count: count('server') }, { id: 'account', label: 'Account', count: count('account') }]" />
      </div>
      <button v-if="!live" class="btn ml-auto h-8 px-2.5 text-[12.5px] text-ink-2 hover:text-ink"><Ico name="download" class="text-[14px]" />Export</button>
    </div>

    <Loaded id="acct-activity">
      <template #skeleton>
        <section class="sheet px-5 pb-5 pt-4">
          <div v-for="(n, gi) in [5, 4, 3]" :key="gi" :class="gi ? 'mt-5' : ''">
            <div class="mb-2 flex items-center text-[12.5px]">&#8203;<Bone class="h-2.5 w-14" /></div>
            <ol>
              <li v-for="i in n" :key="i" class="relative grid grid-cols-[20px_minmax(0,1fr)_auto] gap-x-3 pb-3.5 last:pb-0">
                <span v-if="i < n" class="absolute bottom-0 left-[9.5px] top-[18px] w-px bg-line" />
                <Bone class="mt-[5px] size-[10px] justify-self-center !rounded-full" />
                <div class="min-w-0">
                  <div class="flex h-5 items-center"><Bone class="h-3" :class="['w-48', 'w-40', 'w-56', 'w-44', 'w-36'][(i + gi) % 5]" /></div>
                  <div class="flex items-center text-[12.5px]">&#8203;<Bone class="h-2.5 w-32" /></div>
                </div>
                <span class="flex items-center pt-0.5 text-[12px]">&#8203;<Bone class="h-2.5 w-9" /></span>
              </li>
            </ol>
          </div>
        </section>
      </template>
      <section class="sheet px-5 pb-5 pt-4">
        <div v-for="(g, gi) in days" :key="g.d" :class="gi ? 'mt-5' : ''">
          <h3 class="mb-2 text-[12.5px] font-medium text-ink-2">{{ g.d }}</h3>
          <ol class="relative">
            <li v-for="(e, i) in g.items" :key="e.id" class="relative grid grid-cols-[20px_minmax(0,1fr)_auto] gap-x-3 pb-3.5 last:pb-0">
              <span v-if="i < g.items.length - 1" class="absolute bottom-0 left-[9.5px] top-[18px] w-px bg-line" />
              <span class="relative mt-[5px] grid size-[10px] place-items-center justify-self-center rounded-full bg-ground shadow-[inset_0_0_0_1.5px_var(--color-edge)]" :class="{ '!shadow-[inset_0_0_0_1.5px_var(--color-bad)]': e.tone === 'bad', '!shadow-[inset_0_0_0_1.5px_var(--color-warn)]': e.tone === 'warn', '!shadow-[inset_0_0_0_1.5px_var(--color-good)]': e.tone === 'good' }" />
              <div class="min-w-0">
                <div class="text-[13.5px] leading-[20px]" :class="e.tone === 'bad' && 'text-bad'">{{ e.text }}</div>
                <div class="truncate text-[12.5px] text-ink-3"><template v-if="e.where">{{ e.where }} · </template><span class="font-mono text-[11.5px]">{{ e.ip }}</span></div>
              </div>
              <span class="num pt-0.5 font-mono text-[12px] text-ink-3">{{ e.at }}</span>
            </li>
          </ol>
        </div>
        <p v-if="!days.length" class="py-8 text-center text-[13px] text-ink-3">Nothing here yet.</p>
      </section>
    </Loaded>
    <p class="mt-3 px-0.5 text-[12.5px] text-ink-3">We keep 90 days of activity.</p>
  </div>
</template>
