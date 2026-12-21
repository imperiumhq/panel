import { addCollection, type IconifyJSON } from '@iconify/vue'
import { shallowReactive, shallowRef, watch } from 'vue'
import { collections, map as lucide } from './icons/lucide'
import { tweaks, type Tweaks } from './tweaks'

export const iconMap = { lucide }

export type IconRole = keyof typeof lucide
type Names = Partial<Record<IconRole, string>>
type Pack = { map: Names; collections: IconifyJSON[] }

const files = import.meta.glob<Pack>(['./icons/*.ts', '!./icons/lucide.ts'])
const loading = new Map<string, Promise<Names>>()

for (const c of collections) addCollection(c)

export const packs = shallowReactive<Record<string, Names>>({ lucide })
export const shownPack = shallowRef<Names>(lucide)

export function loadPack(name: Tweaks['icons']): Promise<Names> {
  if (packs[name]) return Promise.resolve(packs[name])
  let p = loading.get(name)
  if (!p) {
    p = files[`./icons/${name}.ts`]!().then((m) => {
      for (const c of m.collections) addCollection(c)
      return (packs[name] = m.map)
    })
    p.catch(() => loading.delete(name))
    loading.set(name, p)
  }
  return p
}

watch(
  () => tweaks.icons,
  (name) => {
    if (packs[name]) shownPack.value = packs[name]
    else loadPack(name).then((m) => tweaks.icons === name && (shownPack.value = m), () => {})
  },
  { immediate: true, flush: 'sync' },
)
