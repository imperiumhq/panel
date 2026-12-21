import { createApp } from 'vue'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/jetbrains-mono'
import '@fontsource/opendyslexic/400.css'
import '@fontsource/opendyslexic/700.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import { tweaks } from './lib/tweaks'
import { loadPack, packs } from './lib/icon-data'
import './lib/guard'
import './lib/plugins/core'
import './style.css'
import App from './App.vue'

const mount = () => createApp(App).mount('#app')
if (packs[tweaks.icons]) mount()
else loadPack(tweaks.icons).finally(mount)
