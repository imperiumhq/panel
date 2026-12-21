type Options = { sitekey: string; action: string; theme: 'light' | 'dark'; size: 'flexible'; callback: (token: string) => void; 'expired-callback': () => void; 'error-callback': () => boolean }
type Turnstile = { render: (el: HTMLElement, o: Options) => string; reset: (id: string) => void; remove: (id: string) => void }

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
let loading: Promise<Turnstile> | null = null

export function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((yes, no) => {
    const w = window as unknown as { turnstile?: Turnstile }
    if (w.turnstile) return yes(w.turnstile)
    const s = document.createElement('script')
    s.src = SRC
    s.async = true
    s.onload = () => (w.turnstile ? yes(w.turnstile) : no(new Error('turnstile')))
    s.onerror = () => no(new Error('turnstile'))
    document.head.append(s)
  }).catch((e) => {
    loading = null
    throw e
  })
  return loading
}
