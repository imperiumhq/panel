<script setup lang="ts">
import Ico from '../../../components/Ico.vue'
import Empty from '../../../components/ui/Empty.vue'
import Panel from '../../../components/ui/Panel.vue'

defineProps<{ title: string; body: string }>()
defineEmits<{ again: [] }>()
</script>

<template>
  <Panel flush><Empty :title="title" :body="body"><button type="button" class="btn btn-quiet" @click="$emit('again')"><Ico name="restart" class="text-[15px]" />Try again</button></Empty></Panel>
</template>
