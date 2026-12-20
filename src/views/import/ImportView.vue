<script setup lang="ts">
import NotYet from '../../components/ui/NotYet.vue'
import AppShell from '../../shell/AppShell.vue'
import { go } from '../../lib/app/route'
</script>

<template>
  <AppShell :crumbs="['Import from Pterodactyl']">
    <section class="pb-6 pt-7 sm:pt-9">
      <h1 class="text-[26px] font-semibold leading-none tracking-[-0.03em]">Import from Pterodactyl</h1>
    </section>
    <NotYet body="Moving people, servers, nodes and templates over from Pterodactyl needs an import route on the panel API. It shows up here once it has one.">
      <button class="btn btn-quiet" @click="go('admin')">Back to admin</button>
    </NotYet>
  </AppShell>
</template>
