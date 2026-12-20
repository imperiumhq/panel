import { reactive } from 'vue'

export type Framework = 'vanilla' | 'oxide' | 'carbon' | 'carbon-minimal'

export const rust = reactive({
  framework: 'vanilla' as Framework,
  seed: 0,
  size: 0,
})

