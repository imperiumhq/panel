<script setup lang="ts">
import Bone from '../../components/skel/Bone.vue'
</script>

<template>
  <div>
    <section class="flex flex-wrap items-end gap-x-6 gap-y-4 pb-6 pt-7 sm:pt-9">
      <div class="min-w-0">
        <h1 class="text-[26px] font-semibold leading-none tracking-[-0.03em]">Notifications</h1>
        <p class="mt-2.5 text-[13.5px] text-ink-2">Crashes, backups, invites and sign-ins, all in one place.</p>
      </div>
      <Bone class="ml-auto h-8 w-[66px]" />
    </section>
    <div class="mb-4 flex items-center gap-2">
      <Bone class="h-[27px] w-[84px]" />
      <Bone class="ml-auto h-8 w-[90px]" />
    </div>
    <div v-for="(n, g) in [4, 2]" :key="g" class="mb-6">
      <div class="mb-2.5 flex h-[18px] items-center px-0.5"><Bone class="h-2.5 w-16" /></div>
      <div class="sheet overflow-hidden">
        <div v-for="i in n" :key="i" class="flex items-start gap-3.5 border-b border-line px-4 py-3.5 last:border-b-0 sm:px-5">
          <Bone class="mt-0.5 size-4 shrink-0" />
          <div class="min-w-0 flex-1">
            <div class="flex h-[19px] items-center"><Bone class="h-3 w-56 max-w-[70%]" /></div>
            <div class="mt-0.5 flex h-[19px] items-center"><Bone class="h-2.5 w-80 max-w-[90%]" /></div>
            <div class="mt-1 flex h-[18px] items-center"><Bone class="h-2 w-14" /></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
