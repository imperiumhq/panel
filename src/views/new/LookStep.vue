<script setup lang="ts">
import { computed, ref } from 'vue'
import Ico from '../../components/Ico.vue'
import Select from '../../components/ui/Select.vue'
import ServerIcon from '../../components/ui/ServerIcon.vue'
import Field from '../../shell/ui/Field.vue'
import { folders } from '../../lib/app/data'
import { gameLabel, gameOf } from '../../lib/app/games'
import { chosen } from '../../lib/api/create'
import { draft } from '../../lib/app/newserver'
import { toast } from '../../lib/toast'

const file = ref<HTMLInputElement>()
const g = computed(() => gameOf(draft.game)!)
const sw = computed(() => chosen(draft))
const auto = computed(() => (g.value.id === 'minecraft' && draft.software !== 'vanilla' ? `the ${sw.value?.name} icon` : g.value.id === 'discord' ? `the ${sw.value?.name} icon` : `the ${gameLabel(g.value)} icon`))
const folderOpts = folders.map((f) => ({ value: f as string, label: f }))

function rename(v: string) {
  draft.name = v
  draft.named = true
}

function upload(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0]
  if (!f) return
  if (f.size > 2 * 1024 * 1024) return toast({ title: 'That image is too big', body: 'Pick one under 2 MB.' })
  const img = new Image()
  img.onload = () => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const side = Math.min(img.width, img.height)
    c.getContext('2d')?.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 64, 64)
    URL.revokeObjectURL(img.src)
    draft.icon = c.toDataURL('image/png')
  }
  img.onerror = () => toast({ title: 'That is not an image we can read', body: 'Try a PNG or JPEG.', tone: 'bad' })
  img.src = URL.createObjectURL(f)
}
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-5">
    <div class="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
      <Field label="Name">
        <input :value="draft.name" class="field h-9" maxlength="40" autofocus @input="rename(($event.target as HTMLInputElement).value)" />
      </Field>
      <Field label="Folder">
        <Select v-model="draft.folder" :options="folderOpts" class="h-9" />
      </Field>
    </div>

    <Field label="Description" hint="Optional. Shown to people you share the server with.">
      <textarea v-model="draft.desc" maxlength="160" rows="2" class="field block h-auto w-full resize-none py-2 leading-[19px]" placeholder="Whitelisted survival for the Discord crew" />
    </Field>

    <div class="grid gap-2 border-t border-line pt-5">
      <span class="text-[12.5px] font-medium text-ink-2">Icon</span>
      <div class="flex items-center gap-4">
        <Transition name="icon" mode="out-in">
          <ServerIcon :key="draft.icon || draft.software" :game="draft.game" :loader="draft.software" :src="draft.icon" :size="48" />
        </Transition>
        <div class="min-w-0 flex-1">
          <p class="text-[13px] leading-[19px]">{{ draft.icon ? 'Your own image' : 'Automatic' }}</p>
          <p class="text-[12px] leading-[17px] text-ink-3">{{ draft.icon ? 'Square images look best.' : `Uses ${auto}. It changes if you switch software.` }}</p>
        </div>
        <div class="flex shrink-0 items-center gap-1.5">
          <button v-if="draft.icon" class="btn btn-quiet h-8 px-2.5 text-[12.5px]" @click="draft.icon = ''"><Ico name="undo" class="text-[14px]" /><span class="max-sm:hidden">Use automatic</span></button>
          <button class="btn btn-quiet h-8 px-2.5 text-[12.5px]" @click="file?.click()"><Ico name="upload" class="text-[14px]" />Upload</button>
        </div>
        <input ref="file" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" class="hidden" @change="upload" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.icon-enter-active,
.icon-leave-active {
  transition:
    opacity 0.2s var(--ease-out-soft),
    transform 0.28s var(--ease-out-soft);
}
.icon-enter-from {
  opacity: 0;
  transform: scale(0.85);
}
.icon-leave-to {
  opacity: 0;
  transform: scale(0.92);
}
</style>
