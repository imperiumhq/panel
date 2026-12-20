import { reactive, watch } from 'vue'

export type ToastStyle = 'classic' | 'minimal' | 'inverted' | 'bar' | 'stack'
export type ToastPlace = 'bottom' | 'bottom-right' | 'top' | 'top-right'

const saved = JSON.parse(localStorage.getItem('iq:toast') ?? '{}') as Partial<{ style: ToastStyle; place: ToastPlace }>

export const toastPrefs = reactive({ style: saved.style ?? ('classic' as ToastStyle), place: saved.place ?? ('bottom' as ToastPlace) })

export const toastStyles: { value: ToastStyle; label: string; hint: string }[] = [
  { value: 'classic', label: 'Classic', hint: 'Sheet with a round status icon' },
  { value: 'minimal', label: 'Minimal', hint: 'Plain icon, nothing behind it' },
  { value: 'inverted', label: 'Inverted', hint: 'Dark on light, light on dark' },
  { value: 'bar', label: 'Accent bar', hint: 'A thin coloured edge' },
  { value: 'stack', label: 'Stack', hint: 'Piles up, opens on hover' },
]

export const toastPlaces: { value: ToastPlace; label: string }[] = [
  { value: 'bottom', label: 'Bottom centre' },
  { value: 'bottom-right', label: 'Bottom right' },
  { value: 'top', label: 'Top centre' },
  { value: 'top-right', label: 'Top right' },
]

watch(toastPrefs, (p) => localStorage.setItem('iq:toast', JSON.stringify(p)), { deep: true })
