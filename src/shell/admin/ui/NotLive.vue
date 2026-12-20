<script setup lang="ts">
import Empty from '../../../components/ui/Empty.vue'
import PageHead from './PageHead.vue'
import { go } from '../../../lib/app/route'

withDefaults(defineProps<{ title: string; heading?: string; body?: string }>(), { heading: 'Not available on this panel yet', body: 'This part of the admin area has no backend yet. It shows up here once the panel supports it.' })
</script>

<template>
  <div>
    <PageHead :title="title" />
    <div class="sheet">
      <Empty :title="heading" :body="body">
        <button class="btn btn-quiet" @click="go('admin')">Back to overview</button>
      </Empty>
    </div>
  </div>
</template>
