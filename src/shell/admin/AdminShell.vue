<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import Ico from '../../components/Ico.vue'
import ThemeSwitch from '../../components/ui/ThemeSwitch.vue'
import Bell from '../ui/Bell.vue'
import AdminSidebar from './AdminSidebar.vue'
import { go, path } from '../../lib/app/route'
import { startAdminLive } from '../../lib/admin/data'
import { live } from '../../lib/api/client'
import { booted, user } from '../../lib/api/session'
import { toast } from '../../lib/toast'
import './admin.css'

defineProps<{ crumbs: { n: string; to?: string }[] }>()

const drawer = ref(false)
watch(path, () => (drawer.value = false))
const allowed = ref(!live)
watch(
  [booted, user],
  ([b, u]) => {
    if (!live || !b) return
    if (u?.admin || u?.adminRole?.permissions.length) {
      if (!allowed.value) {
        allowed.value = true
        startAdminLive()
      }
      return
    }
    if (u) toast({ title: 'Admins only', body: 'Your account can’t open the admin area.', tone: 'bad' })
    go(u ? 'home' : 'login')
  },
  { immediate: true },
)
onMounted(() => !live && startAdminLive())
</script>

<template>
  <div v-if="allowed" class="page flex min-h-dvh text-ink">
    <Transition name="fade"><div v-if="drawer" class="fixed inset-0 z-40 bg-[rgb(23_23_23/0.28)] backdrop-blur-[2px] lg:hidden" @click="drawer = false" /></Transition>

    <AdminSidebar :open="drawer" @close="drawer = false" />

    <div class="min-w-0 flex-1 pb-24">
      <header class="chrome-bar sticky top-0 z-30 border-b border-line">
        <div class="mx-auto flex h-14 max-w-[1240px] items-center gap-2 px-4 text-[13px] sm:px-8">
          <button class="icon-btn -ml-1 size-8 lg:hidden" title="Menu" @click="drawer = true"><Ico name="list" class="text-[17px]" /></button>
          <nav class="flex min-w-0 items-center gap-2">
            <template v-for="(c, i) in crumbs" :key="c.n + i">
              <Ico v-if="i" name="right" class="shrink-0 text-[14px] text-ink-3/60" />
              <button v-if="c.to && i < crumbs.length - 1" class="truncate text-ink-3 transition-colors hover:text-ink" :class="i < crumbs.length - 2 && 'max-sm:hidden'" @click="go(c.to)">{{ c.n }}</button>
              <span v-else class="truncate" :class="i === crumbs.length - 1 ? 'font-medium text-ink' : 'text-ink-3'">{{ c.n }}</span>
            </template>
          </nav>
          <div class="ml-auto flex shrink-0 items-center gap-1">
            <ThemeSwitch class="mr-1.5 hidden sm:flex" />
            <button class="btn hidden h-8 px-2.5 text-ink-2 hover:text-ink md:inline-flex" @click="go('home')"><Ico name="home" class="text-[15px]" />My servers</button>
            <Bell />
          </div>
        </div>
      </header>
      <main class="mx-auto max-w-[1240px] px-4 sm:px-8">
        <slot />
      </main>
    </div>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
