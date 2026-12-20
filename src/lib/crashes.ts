export type Diagnosis = {
  id: string
  title: string
  explanation: string
  fix: string
  command?: string
  action?: { label: string; to: 'startup' | 'files' | 'plugins' | 'properties' | 'versions' }
  evidence: string[]
}

export type CrashReport = {
  name: string
  size: number
  ago: number
  exception: string
  description: string
  suspected: { name: string; version: string; why: string }[]
  diagnoses: Diagnosis[]
}
