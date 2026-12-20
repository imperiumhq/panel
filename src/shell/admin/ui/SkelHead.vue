<script setup lang="ts">
import Bone from '../../../components/skel/Bone.vue'

withDefaults(defineProps<{ actions?: number; back?: boolean; icon?: boolean }>(), { actions: 1 })
</script>

<template>
  <section class="pb-6 pt-7 sm:pt-9">
    <div v-if="back" class="mb-3 flex h-[18px] items-center"><Bone class="h-2.5 w-20" /></div>
    <div class="flex flex-wrap items-end gap-x-6 gap-y-4">
      <div class="min-w-0 flex-1">
        <div class="flex h-[29px] items-center gap-3"><Bone v-if="icon" class="size-9" /><Bone class="h-[20px] w-[220px] max-w-[60vw]" /></div>
        <div class="mt-2.5 flex h-[20px] items-center"><Bone class="h-3 w-[360px] max-w-[70vw]" /></div>
      </div>
      <div v-if="actions" class="flex items-center gap-2">
        <Bone v-for="i in actions" :key="i" class="h-8" :class="i === actions ? 'w-[112px]' : 'w-[84px]'" />
      </div>
    </div>
  </section>
</template>
