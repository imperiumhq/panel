<script setup lang="ts">
import { useGlide } from '../../lib/side-glide'
import StateIcon from './ui/StateIcon.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import Logo from '../../components/ui/Logo.vue'
import Lockup from '../ui/Lockup.vue'
import { me } from '../../lib/app/data'
import { go } from '../../lib/app/route'
import { signOut, user } from '../../lib/api/session'
import { canAdmin } from '../../lib/api/admin'
import { openCustomize } from '../../lib/app/ui'
import { canCustomize } from '../../lib/customize'
import Attribution from '../ui/Attribution.vue'
import UserBar from '../ui/UserBar.vue'
import { tweaks } from '../../lib/tweaks'
import { adminGroups, currentGroup, section, type NavGroup } from '../../lib/admin/nav'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const lg = ref(window.matchMedia('(min-width: 1024px)').matches)
const mq = window.matchMedia('(min-width: 1024px)')
const onMq = () => (lg.value = mq.matches)
onMounted(() => mq.addEventListener('change', onMq))
onBeforeUnmount(() => mq.removeEventListener('change', onMq))

const style = computed(() => (lg.value ? tweaks.sidebar : 'classic'))
const right = computed(() => lg.value && tweaks.sidePos === 'right')
const rail = computed(() => style.value === 'rail')
const dual = computed(() => style.value === 'dual')
const minimal = computed(() => style.value === 'minimal')
const pane = ref<string>(currentGroup.value.id)
watch(currentGroup, (g) => (pane.value = g.id))
const paneGroup = computed(() => adminGroups.value.find((g) => g.id === pane.value) ?? adminGroups.value[0]!)

const width = computed(() => (rail.value ? '64px' : dual.value ? 'calc(var(--side-w) + 4px)' : 'var(--side-w)'))

const shell = computed(() => {
  const s = style.value
  const edge = right.value ? 'border-l' : 'border-r'
  if (s === 'floating') return 'sheet lg:m-2.5 lg:h-[calc(100dvh-20px)] lg:top-2.5'
  if (s === 'inset' || s === 'minimal') return 'lg:bg-transparent chrome lg:h-dvh lg:top-0'
  if (s === 'dark') return 'side-dark lg:h-dvh lg:top-0'
  if (s === 'glass') return `side-glass lg:h-dvh lg:top-0 ${edge} border-line`
  return `chrome lg:h-dvh lg:top-0 ${edge} border-line`
})

function itemCls(on: boolean) {
  const base = rail.value ? 'justify-center' : 'px-2'
  if (minimal.value) return on ? `${base} text-ink font-semibold` : `${base} text-ink-3 hover:text-ink`
  if (!on) return `${base} text-ink-2 hover:text-ink`
  const a = tweaks.active
  if (a === 'bar') return `${base} text-ink bg-[var(--side-hover)] before:absolute before:-left-3 before:top-1.5 before:bottom-1.5 before:w-[3px] before:rounded-r-full before:bg-accent`
  if (a === 'tint') return `${base} bg-accent-tint text-accent-deep`
  if (a === 'solid') return `${base} bg-accent text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(22_71_214/0.3)]`
  if (a === 'text') return `${base} text-ink font-semibold`
  return `${base} bg-[var(--side-on)] text-ink shadow-[inset_0_0_0_1px_var(--color-line)]`
}

function iconCls(on: boolean) {
  if (!on) return 'text-ink-3'
  if (tweaks.active === 'solid') return 'text-white'
  if (tweaks.active === 'tint') return 'text-accent-deep'
  return 'text-accent'
}

function visit(id: string) {
  const it = adminGroups.value.flatMap((g) => g.items).find((i) => i.id === id)
  if (it?.run) it.run()
  else go(it?.to ?? (id ? `admin/${id}` : 'admin'))
  emit('close')
}

function groupItems(g: NavGroup) {
  return g.id === 'overview' ? [] : g.items.filter((i) => !i.perm || canAdmin(i.perm as never))
}
const shownGroups = computed(() => adminGroups.value.filter((g) => g.id === 'overview' || groupItems(g).length))

const userMenu = computed(() => [
  { label: 'Your account', icon: 'players' as const, run: () => go('account/profile') },
  ...(canCustomize.value ? [{ label: 'Customize', icon: 'palette' as const, kbd: '.', run: openCustomize }] : []),
  { sep: true, label: '' },
  { label: 'Sign out', icon: 'logout' as const, run: () => signOut() },
])

watch(
  () => props.open,
  (o) => o && (pane.value = currentGroup.value.id),
)
const glide = useGlide()
const adminSub = computed(() => (user.value && !user.value.admin && user.value.adminRole ? `${user.value.adminRole.name} · staff` : 'Owner · signed in as admin'))
</script>

<template>
  <aside
    class="fixed inset-y-0 z-50 flex shrink-0 overflow-hidden transition-[transform,width] duration-300 ease-[var(--ease-out-soft)] lg:sticky lg:translate-x-0"
    :class="[shell, right ? 'right-0 lg:order-last' : 'left-0', open ? 'translate-x-0' : right ? 'translate-x-full' : '-translate-x-full', !lg && 'h-dvh w-[280px] border-line ' + (right ? 'border-l' : 'border-r')]"
    :style="lg ? { width } : undefined"
  >
    <div v-if="dual" class="flex w-[60px] shrink-0 flex-col items-center gap-1 border-r border-line py-3">
      <button class="mb-3 grid size-9 place-items-center" title="Admin overview" @click="visit('')"><Logo :size="26" /></button>
      <button
        v-for="g in shownGroups"
        :key="g.id"
        class="grid size-9 place-items-center rounded-[var(--r-ctl)] transition-colors"
        :class="pane === g.id ? 'bg-[var(--side-on)] text-ink shadow-[inset_0_0_0_1px_var(--color-line)]' : 'text-ink-3 hover:bg-[var(--side-hover)] hover:text-ink'"
        :title="g.name"
        @click="g.id === 'overview' ? visit('') : (pane = g.id)"
      >
        <Ico :name="g.i" class="text-[17px]" :class="pane === g.id && 'text-accent'" />
      </button>
      <button class="mt-auto grid size-9 place-items-center rounded-[var(--r-ctl)] text-ink-3 hover:bg-[var(--side-hover)] hover:text-ink" title="Back to my servers" @click="go('home')"><Ico name="arrowleft" class="text-[17px]" /></button>
    </div>

    <div class="flex min-w-0 flex-1 flex-col">
      <div class="flex h-14 shrink-0 items-center gap-2 px-4" :class="rail && 'justify-center px-0'">
        <template v-if="dual">
          <span class="text-[14px] font-semibold tracking-[-0.015em]">{{ paneGroup.name }}</span>
        </template>
        <button v-else-if="rail" title="Admin overview" @click="visit('')"><Logo :size="26" /></button>
        <template v-else>
          <button @click="visit('')"><Lockup /></button>
          <span class="text-[15px] font-semibold tracking-[-0.02em] text-ink-3">Admin</span>
        </template>
        <button v-if="!lg" class="icon-btn ml-auto" title="Close menu" @click="emit('close')"><Ico name="close" class="text-[17px]" /></button>
      </div>

      <nav class="scroll-thin relative min-h-0 flex-1 overflow-y-auto pb-3" :class="rail ? 'px-2' : 'px-3'" @mouseover="glide.over" @mouseleave="glide.leave">
        <span aria-hidden="true" class="side-glide" :style="glide.style()" />
        <template v-if="dual">
          <div class="mt-1">
            <button
              v-for="it in groupItems(paneGroup).length ? groupItems(paneGroup) : paneGroup.items"
              :key="it.id"
              class="relative mb-[var(--nav-gap)] flex w-full items-center gap-2.5 rounded-[var(--r-ctl)] text-[13px] font-medium transition-colors"
              :style="{ height: 'var(--nav-h)' }"
              :class="itemCls(section === it.id)"
              :data-glide="section === it.id ? 'on' : ''"
              @click="visit(it.id)"
            >
              {{ it.n }}
              <StateIcon v-if="it.alert?.()" tone="bg-bad" class="ml-auto" />
              <span v-else-if="it.count && tweaks.sidebarCounts" class="num ml-auto text-[11.5px] font-normal" :class="section === it.id && tweaks.active === 'solid' ? 'text-white/70' : 'text-ink-3'">{{ it.count() }}</span>
            </button>
          </div>
        </template>
        <template v-else>
          <button
            class="relative mb-[var(--nav-gap)] mt-1 flex w-full items-center gap-2.5 rounded-[var(--r-ctl)] text-[13px] font-medium transition-colors"
            :style="{ height: 'var(--nav-h)' }"
            :class="itemCls(section === '')"
              :data-glide="section === '' ? 'on' : ''"
            :title="rail ? 'Overview' : undefined"
            @click="visit('')"
          >
            <Ico v-if="!minimal" name="grid" class="text-[16px]" :class="iconCls(section === '')" />
            <template v-if="!rail">Overview</template>
          </button>
          <div v-for="g in shownGroups.filter((x) => x.id !== 'overview')" :key="g.id" class="mt-[var(--group-gap)]">
            <div v-if="!rail && tweaks.sidebarLabels" class="px-2 pb-1 text-[12px] text-ink-3">{{ g.name }}</div>
            <div v-else class="mx-2 mb-2 h-px bg-line" />
            <button
              v-for="it in groupItems(g)"
              :key="it.id"
              class="relative mb-[var(--nav-gap)] flex w-full items-center gap-2.5 rounded-[var(--r-ctl)] text-[13px] font-medium transition-colors"
              :style="{ height: 'var(--nav-h)' }"
              :class="itemCls(section === it.id)"
              :data-glide="section === it.id ? 'on' : ''"
              :title="rail ? it.n : undefined"
              @click="visit(it.id)"
            >
              <span v-if="!minimal" class="relative">
                <Ico :name="it.i" class="text-[16px]" :class="iconCls(section === it.id)" />
                <StateIcon v-if="rail && it.alert?.()" tone="bg-bad" class="absolute -right-1.5 -top-1.5 text-[11px]" />
              </span>
              <template v-if="!rail">
                <span class="truncate">{{ it.n }}</span>
                <StateIcon v-if="it.alert?.()" tone="bg-bad" class="ml-auto" title="Needs attention" />
                <span v-else-if="it.count && tweaks.sidebarCounts" class="num ml-auto text-[11.5px] font-normal" :class="section === it.id && tweaks.active === 'solid' ? 'text-white/70' : 'text-ink-3'">{{ it.count() }}</span>
              </template>
            </button>
          </div>
        </template>
      </nav>

      <div class="border-t border-line p-2">
        <button
          v-if="!dual"
          class="mb-1 flex w-full items-center gap-2.5 rounded-[var(--r-ctl)] text-[13px] font-medium text-ink-2 transition-colors hover:bg-[var(--side-hover)] hover:text-ink"
          :class="rail ? 'justify-center' : 'px-2'"
          :style="{ height: 'var(--nav-h)' }"
          title="Back to my servers"
          @click="go('home')"
        >
          <Ico name="arrowleft" class="text-[16px] text-ink-3" />
          <template v-if="!rail">Back to my servers</template>
        </button>
        <UserBar :initials="me.initials" :name="me.name" :sub="adminSub" :items="userMenu" :compact="rail" />
        <div v-if="!rail" class="px-2 pb-0.5 pt-1.5"><Attribution /></div>
      </div>
    </div>
  </aside>
</template>

<style scoped>
aside {
  --side-hover: color-mix(in srgb, var(--color-ink) 5%, transparent);
  --side-on: var(--color-surface);
}
.side-glass {
  background: color-mix(in srgb, var(--color-ground) 62%, transparent);
  backdrop-filter: blur(var(--glass-blur)) saturate(1.6);
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(1.6);
}
.side-dark {
  --color-ink: #f2f3f5;
  --color-ink-2: #aab0bb;
  --color-ink-3: #6b717d;
  --color-line: rgb(255 255 255 / 0.08);
  --color-edge: rgb(255 255 255 / 0.16);
  --color-surface: rgb(255 255 255 / 0.07);
  --color-ground: #1b1e24;
  --color-well: rgb(255 255 255 / 0.08);
  --color-accent-tint: rgb(37 99 255 / 0.22);
  --color-accent-deep: #9db8ff;
  --side-hover: rgb(255 255 255 / 0.05);
  background: #111318;
  color: var(--color-ink);
  color-scheme: dark;
}
</style>
