<script setup lang="ts">
import Ico from '../../components/Ico.vue'
import AuthShell from '../../shell/AuthShell.vue'
import { go } from '../../lib/app/route'

const back = () => history.back()
</script>

<template>
  <AuthShell :width="420" center title="This page is not here" sub="The link may be old, or the page has moved.">
    <template #art>
      <div aria-hidden="true" class="nf select-none text-[128px] font-bold leading-none tracking-[-0.06em] sm:text-[156px]">404</div>
    </template>
    <div class="-mt-2 flex flex-wrap justify-center gap-2">
      <button class="btn btn-primary h-10 px-4" @click="go('home')"><Ico name="home" class="text-[15px]" />Back to home</button>
      <button class="btn btn-quiet h-10 px-4" @click="back">Go back</button>
    </div>
  </AuthShell>
</template>

<style scoped>
.nf {
  margin-bottom: 28px;
  color: transparent;
  background: linear-gradient(var(--color-accent-deep), color-mix(in srgb, var(--color-accent) 55%, var(--color-ground)));
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-mask-image: linear-gradient(#000 35%, transparent 35%), radial-gradient(circle, #000 1.15px, transparent 1.45px);
  mask-image: linear-gradient(#000 35%, transparent 35%), radial-gradient(circle, #000 1.15px, transparent 1.45px);
  -webkit-mask-size: auto, 4px 4px;
  mask-size: auto, 4px 4px;
}
</style>
