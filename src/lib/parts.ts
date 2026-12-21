export type Step = { offset: number; done: boolean }

export type Parts = {
  size: number
  part: number
  offset: number
  put: (from: number, to: number) => Promise<Step>
  look: () => Promise<number | null>
  passing: (e: unknown) => boolean
  pause: (misses: number) => Promise<unknown>
  stopped: () => boolean
  onBytes: (n: number) => void
}

export const MISSES = 8
export const waitMs = (misses: number) => Math.min(30_000, 1000 * 2 ** (misses - 1))

export async function sendParts(p: Parts): Promise<'done' | 'stopped' | 'unsure'> {
  let offset = p.offset
  let misses = 0
  p.onBytes(offset)
  while (!p.stopped()) {
    const to = Math.min(p.size, offset + p.part)
    try {
      const said = await p.put(offset, to)
      if (said.offset > offset) misses = 0
      else if (!said.done && ++misses > MISSES) throw new Error('The node does not take more of this file.')
      offset = said.offset
      p.onBytes(offset)
      if (said.done) return 'done'
    } catch (e) {
      if (!p.passing(e) || ++misses > MISSES) throw e
      await p.pause(misses)
      if (p.stopped()) break
      let now: number | null
      try {
        now = await p.look()
      } catch (again) {
        if (!p.passing(again)) throw again
        continue
      }
      if (now === null) {
        if (to === p.size) return 'unsure'
        throw e
      }
      offset = now
      p.onBytes(offset)
    }
  }
  return 'stopped'
}
