import { ref } from 'vue'

export const palette = ref(false)
export const paletteText = ref('')
export const folder = ref<string>('all')
export const view = ref<'grid' | 'list'>((localStorage.getItem('iq:view') as 'grid' | 'list') ?? 'grid')

export function openCustomize() {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '.', bubbles: true }))
}
