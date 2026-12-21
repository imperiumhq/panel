<script setup lang="ts">
import { computed, onMounted } from 'vue'
import Panel from '../../../components/ui/Panel.vue'
import Row from '../../../shell/admin/ui/Row.vue'
import { loadSetup, setup } from '../../../lib/api/setup'
import { go } from '../../../lib/app/route'

const done = computed(() => setup.value?.state === 'finished')
onMounted(() => loadSetup().catch(() => {}))
</script>

<template>
  <Panel v-if="setup" flush>
    <Row label="First-run setup" hint="The steps from the first sign-in: look, sign-ups, email, a node and games.">
      <button type="button" class="btn btn-quiet h-9" @click="go('setup')">{{ done ? 'Open it again' : 'Continue the setup' }}</button>
    </Row>
  </Panel>
</template>
