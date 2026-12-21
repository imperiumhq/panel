<script setup lang="ts">
import Choice from './Choice.vue'
import { draft, problem } from './draft'
</script>

<template>
  <div class="grid gap-6">
    <Choice
      v-model="draft.access.signups"
      legend="Who can make an account"
      name="signups"
      :options="[
        { value: 'invite', label: 'Invite only', hint: 'People need a link from an admin or a server owner.' },
        { value: 'open', label: 'Anyone', hint: 'Anyone who can open the panel can sign up.' },
        { value: 'off', label: 'Nobody', hint: 'Only admins can make accounts.' },
      ]"
    />
    <Choice
      v-model="draft.access.creation"
      legend="Who can create servers"
      name="creation"
      :options="[
        { value: 'admins', label: 'Only admins', hint: 'People get a server when an admin makes one for them.' },
        { value: 'anyone', label: 'Anyone with an account', hint: 'Good for friends or a team. They use the space on your nodes.' },
      ]"
    />
    <p v-if="problem.text" class="text-[12.5px] text-bad" role="alert">{{ problem.text }}</p>
  </div>
</template>
