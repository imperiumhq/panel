<script setup lang="ts">
import Console from '../components/Console.vue'
import UsageRail from '../components/UsageRail.vue'
import SlotOutlet from '../components/plugins/SlotOutlet.vue'
</script>

<template>
  <div class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_348px]">
    <div class="relative h-[600px] lg:h-auto lg:min-h-[calc(100vh-260px)]">
      <div class="h-full lg:absolute lg:inset-0">
        <Console />
      </div>
    </div>
    <div class="flex flex-col gap-4">
      <UsageRail />
      <SlotOutlet name="server.console.side" />
    </div>
  </div>
</template>
