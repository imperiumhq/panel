<script setup lang="ts">
import { computed, ref } from 'vue'
import Seg from '../../../../components/ui/Seg.vue'
import Cmd from '../../../../shell/ui/Cmd.vue'

const props = defineProps<{ version: string }>()

type Way = 'installer' | 'compose' | 'source'
const way = ref<Way>('installer')
const ways: { id: Way; label: string }[] = [
  { id: 'installer', label: 'Installer' },
  { id: 'compose', label: 'Docker Compose' },
  { id: 'source', label: 'From source' },
]

const steps = computed<{ text: string; cmds: string[] }[]>(() => {
  const v = props.version
  if (way.value === 'installer')
    return [
      { text: 'Back up the database on the machine that runs the panel.', cmds: ['cd /opt/imperium && sudo docker compose exec -T postgres pg_dump -U postgres -Fc imperium > ~/imperium.dump'] },
      { text: 'Run the installer again. It keeps your settings and data, and sets up updates from this page where it can.', cmds: ['curl -fsSL rcon.sh | sudo sh'] },
    ]
  if (way.value === 'compose')
    return [
      { text: 'Back up the database. Use your own service, user and database names.', cmds: ['docker compose exec -T postgres pg_dump -U postgres -Fc imperium > imperium.dump'] },
      { text: 'Set both images to this version in your compose file.', cmds: [`ghcr.io/imperiumhq/api:${v}`, `ghcr.io/imperiumhq/panel:${v}`] },
      { text: 'Download them and start again. The API updates the database as it starts.', cmds: ['docker compose pull && docker compose up -d'] },
    ]
  return [
    { text: 'Back up the database.', cmds: ['pg_dump -Fc "$DATABASE_URL" > imperium.dump'] },
    { text: 'In the API folder, move to the version, then restart the API. It updates the database as it starts.', cmds: [`git fetch --tags && git checkout v${v} && bun install --frozen-lockfile`] },
    { text: 'In the panel folder, build the same version and publish the dist folder as before.', cmds: [`git fetch --tags && git checkout v${v} && pnpm install --frozen-lockfile && pnpm build`] },
  ]
})
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-4">
    <div class="scroll-thin -mx-1 overflow-x-auto px-1 py-0.5"><Seg v-model="way" :options="ways" /></div>
    <ol class="grid grid-cols-[minmax(0,1fr)] gap-4">
      <li v-for="(s, i) in steps" :key="`${way}${i}`" class="grid grid-cols-[minmax(0,1fr)] gap-2">
        <p class="text-[13px] leading-[19px]">{{ i + 1 }}. {{ s.text }}</p>
        <Cmd v-for="c in s.cmds" :key="c" :text="c" :prompt="c.startsWith('ghcr.io') ? '' : '$'" />
      </li>
    </ol>
  </div>
</template>
