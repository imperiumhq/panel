import { startAuthentication } from '@simplewebauthn/browser'
import { reactive } from 'vue'
import { api, ApiError, message } from '../api/client'
import type { UpdateRun, Updates, UpdateStep } from '../api/contract'

type Proof = { password: string } | { passkey: unknown }

export const updates = reactive<{ data: Updates | null; error: string; hidden: boolean; away: boolean; reload: boolean }>({ data: null, error: '', hidden: true, away: false, reload: false })

export const stepText: Record<UpdateStep, string> = {
  check: 'Check the release and the disk',
  download: 'Download the new version',
  backup: 'Back up the database',
  install: 'Start the new version',
  health: 'Wait until it is healthy',
  rollback: 'Go back to the previous version',
}

const order: UpdateStep[] = ['check', 'download', 'backup', 'install', 'health']

export type StepView = { id: UpdateStep; text: string; state: 'done' | 'now' | 'next' | 'failed' }

export function stepsOf(run: UpdateRun): StepView[] {
  const back = run.steps.some((s) => s.step === 'rollback')
  const reached = run.steps.filter((s) => s.step !== 'rollback').map((s) => order.indexOf(s.step))
  const last = reached.length ? Math.max(...reached) : -1
  const over = !!run.finishedAt
  const list: StepView[] = order.map((id, i) => ({
    id,
    text: stepText[id],
    state: i < last || (i === last && run.state === 'done') ? 'done' : i > last ? 'next' : back || over ? 'failed' : 'now',
  }))
  if (!back) return list
  const gone = list.filter((s) => s.state !== 'next')
  gone.push({ id: 'rollback', text: `Go back to ${run.from}`, state: !over ? 'now' : run.state === 'rolled_back' ? 'done' : 'failed' })
  return gone
}

export function outcome(run: UpdateRun) {
  const many = run.nodes.length
  if (run.kind === 'nodes') {
    const done = run.nodes.filter((n) => n.state === 'done').length
    if (run.state === 'done') return `${many === 1 ? `${run.nodes[0]!.name} was` : `${many} nodes were`} updated to ${run.to}.`
    return `Stopped after ${done} of ${many}. The nodes after the failed one were left alone.`
  }
  if (run.state === 'done') return `Updated from ${run.from} to ${run.to}.`
  if (run.state === 'rolled_back') return `${run.to} was not kept. The panel runs ${run.from} again.`
  if (run.state === 'restored') return `The database was put back on the machine. The panel runs ${run.from}.`
  if (run.state === 'stuck') return `The update to ${run.to} needs someone on the machine.`
  return `${run.to} was not installed. The panel stayed on ${run.from}.`
}

export const toneOf = (run: UpdateRun): 'good' | 'warn' | 'bad' => (run.state === 'done' || run.state === 'restored' ? 'good' : run.state === 'stuck' ? 'bad' : 'warn')

function take(next: Updates) {
  const was = updates.data?.current
  if (was?.kind === 'panel' && next.history.some((r) => r.id === was.id && r.state === 'done')) updates.reload = true
  updates.data = next
  updates.error = ''
  updates.away = false
  updates.hidden = false
}

export async function loadUpdates() {
  try {
    take(await api.get<Updates>('/admin/updates'))
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) updates.hidden = true
    else if (updates.data?.current && e instanceof ApiError && (e.status === 0 || e.status >= 500)) updates.away = true
    else {
      updates.hidden = false
      updates.error = message(e)
    }
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
let watching = false

function next() {
  clearTimeout(timer)
  if (!watching) return
  timer = setTimeout(async () => {
    await loadUpdates()
    next()
  }, updates.data?.current ? 2500 : 60_000)
}

export function watchUpdates() {
  watching = true
  void loadUpdates().then(next)
  return () => {
    watching = false
    clearTimeout(timer)
  }
}

export async function proveWithPasskey(): Promise<Proof> {
  const optionsJSON = await api.post<Parameters<typeof startAuthentication>[0]['optionsJSON']>('/admin/updates/confirm')
  return { passkey: await startAuthentication({ optionsJSON }) }
}

export async function checkNow() {
  take(await api.post<Updates>('/admin/updates/check'))
}

export async function saveChecks(b: { enabled?: boolean; channel?: 'stable' | 'beta' }) {
  take(await api.put<Updates>('/admin/updates', b))
}

export async function updatePanel(version: string, proof: Proof) {
  take(await api.post<Updates>('/admin/updates/panel', { version, ...proof }))
  next()
}

export async function updateNodes(nodes: string[], proof: Proof) {
  take(await api.post<Updates>('/admin/updates/nodes', { nodes, ...proof }))
  next()
}
