<script setup lang="ts">
withDefaults(defineProps<{ title?: string; flush?: boolean; bodyClass?: string; lock?: boolean }>(), { flush: false, bodyClass: '' })
</script>

<template>
  <section class="sheet p-1.5">
    <header v-if="title || $slots.head || $slots.actions" class="flex min-h-11 flex-wrap items-center gap-3 py-1.5 pl-3 pr-1.5">
      <h2 v-if="title" class="text-[13.5px] font-semibold tracking-[-0.01em]">{{ title }}</h2>
      <slot name="head" />
      <div v-if="$slots.actions" class="ml-auto flex items-center gap-1.5">
        <slot name="actions" />
      </div>
    </header>
    <div class="inset" :class="[flush ? '' : 'p-4', bodyClass]">
      <fieldset v-if="lock" disabled class="contents"><slot /></fieldset>
      <slot v-else />
    </div>
    <footer v-if="$slots.foot && !lock" class="flex items-center gap-2 px-2 pb-0.5 pt-1.5">
      <slot name="foot" />
    </footer>
  </section>
</template>
