<script setup lang="ts">
import Bone from '../../components/skel/Bone.vue'
import { view } from '../../lib/app/ui'
</script>

<template>
  <div>
    <section class="flex flex-wrap items-end gap-x-6 gap-y-4 pb-6 pt-7 sm:pt-9">
      <div class="min-w-0">
        <div class="flex h-[26px] items-center"><Bone class="h-[20px] w-[260px] max-w-[60vw]" /></div>
        <div class="mt-2.5 flex h-[20px] items-center"><Bone class="h-3 w-[230px] max-w-[52vw]" /></div>
      </div>
      <div class="ml-auto flex items-center gap-2">
        <Bone class="h-8 w-[38px] sm:w-[92px]" />
        <Bone class="h-8 w-[116px]" />
      </div>
    </section>

    <section class="frame mb-4 p-1">
      <header class="flex h-[29.5px] items-center gap-2 px-3 pb-2 pt-1.5"><Bone class="h-2.5 w-36" /></header>
      <div class="raised grid grid-cols-2 lg:grid-cols-4">
        <div v-for="i in 4" :key="i" class="border-line px-4 pb-3.5 pt-3.5" :class="[i < 3 && 'border-b lg:border-b-0', i % 2 && 'border-r', i === 2 && 'lg:border-r']">
          <div class="flex h-[19px] items-center"><Bone class="h-2.5 w-20" /></div>
          <div class="mt-1 flex h-9 items-center"><Bone class="h-5 w-14" /></div>
          <div class="mt-2 h-4"><Bone class="mt-2 h-1 w-full" /></div>
        </div>
      </div>
      <div class="mt-1 grid gap-px">
        <div v-for="i in 2" :key="i" class="flex h-[35px] items-center gap-3 px-3"><Bone class="size-3.5" /><Bone class="h-2.5" :class="i === 1 ? 'w-72 max-w-[60%]' : 'w-56 max-w-[50%]'" /></div>
      </div>
    </section>

    <div class="mb-5 mt-7 flex flex-wrap items-center gap-2">
      <Bone class="h-8 w-full sm:w-[260px]" />
      <Bone class="h-8 w-[300px] max-w-full" />
      <Bone class="ml-auto h-7 w-[62px]" />
    </div>

    <div class="mb-7">
      <div class="mb-2.5 flex h-[18px] items-center px-0.5"><Bone class="h-2.5 w-24" /></div>
      <div v-if="view === 'grid'" class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <article v-for="i in 6" :key="i" class="sheet p-1.5">
          <div class="flex items-start gap-3 px-2.5 pb-3 pt-2.5">
            <Bone class="size-[34px] shrink-0" />
            <div class="min-w-0 flex-1">
              <div class="flex h-[21px] items-center"><Bone class="h-3 w-28" /></div>
              <div class="flex h-[18px] items-center"><Bone class="h-2.5 w-36" /></div>
            </div>
          </div>
          <div class="inset grid gap-3 px-3.5 py-3">
            <div class="flex h-[19px] items-center justify-between"><Bone class="h-2.5 w-16" /><Bone class="h-2.5 w-20" /></div>
            <Bone class="h-10 w-full opacity-60" />
            <div class="grid grid-cols-2 gap-4">
              <div><div class="mb-1.5 flex h-[18px] items-center"><Bone class="h-2.5 w-full" /></div><Bone class="h-1 w-full" /></div>
              <div><div class="mb-1.5 flex h-[18px] items-center"><Bone class="h-2.5 w-full" /></div><Bone class="h-1 w-full" /></div>
            </div>
          </div>
          <div class="flex h-[29.5px] items-center px-2.5 pb-1 pt-2.5"><Bone class="h-2.5 w-40" /></div>
        </article>
      </div>
      <div v-else class="sheet overflow-hidden">
        <div class="hidden h-[34px] items-center border-b border-line px-4 md:flex"><Bone class="h-2.5 w-full max-w-[420px]" /></div>
        <div v-for="i in 6" :key="i" class="flex h-[61px] items-center gap-3 border-b border-line px-4 last:border-b-0">
          <Bone class="size-[22px]" />
          <div class="grid flex-1 gap-1.5"><Bone class="h-3 w-36" /><Bone class="h-2.5 w-48" /></div>
        </div>
      </div>
    </div>
  </div>
</template>
