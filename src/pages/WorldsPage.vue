<script setup lang="ts">
import NotYet from '../components/ui/NotYet.vue'
import { go } from '../lib/nav'
</script>

<template>
  <NotYet body="Listing, resetting and swapping worlds needs a worlds route on the panel API. Until then, world folders are in Files.">
    <button class="btn btn-quiet" @click="go('Files')">Open Files</button>
  </NotYet>
</template>
