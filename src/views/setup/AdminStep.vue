<script setup lang="ts">
import { computed } from 'vue'
import Field from '../../shell/ui/Field.vue'
import Password from '../../shell/ui/Password.vue'
import Strength from '../../shell/ui/Strength.vue'
import { setup } from '../../lib/app/setup'

const a = setup.admin
const emailBad = computed(() => a.email.length > 3 && !/^\S+@\S+\.\S+$/.test(a.email))
</script>

<template>
  <div class="grid gap-4">
    <div class="grid gap-4 sm:grid-cols-2">
      <Field label="Your name"><input v-model="a.name" class="field h-9" placeholder="Lucky" autocomplete="name" /></Field>
      <Field label="Username">
        <label class="field field-wrap h-9"><span class="text-ink-3">@</span><input v-model="a.user" placeholder="luckyz" autocomplete="username" class="h-full" /></label>
      </Field>
    </div>
    <Field label="Email" :error="emailBad ? 'Enter a full email, like name@example.com.' : undefined" hint="We send alerts and password resets here.">
      <input v-model="a.email" class="field h-9" placeholder="you@example.com" autocomplete="email" />
    </Field>
    <Field label="Password"><Password v-model="a.pass" :tall="false" class="h-9" placeholder="At least 10 characters" autocomplete="new-password" /></Field>
    <Strength :value="a.pass" />
  </div>
</template>
