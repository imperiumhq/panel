export type RuleItem = { name: string; args: string[] }

export function parseRules(text: string): RuleItem[] {
  const out: RuleItem[] = []
  const s = text.trim()
  let i = 0
  while (i < s.length) {
    const end = s.indexOf('|', i)
    const head = s.slice(i, end === -1 ? undefined : end)
    const m = head.match(/^\s*(not_regex|regex):(.)/)
    if (m) {
      const start = i + m[0].length - 1
      const delim = m[2]!
      let stop = -1
      for (let at = s.indexOf(delim, start + 1); at !== -1; at = s.indexOf(delim, at + 1)) {
        if (s[at - 1] !== '\\' && /^[a-zA-Z]*(\||$)/.test(s.slice(at + 1))) {
          stop = at
          break
        }
      }
      const flags = stop === -1 ? '' : s.slice(stop + 1).match(/^[a-zA-Z]*/)![0]
      out.push({ name: m[1]!, args: [stop === -1 ? s.slice(start) : s.slice(start, stop + 1 + flags.length)] })
      if (stop === -1) break
      i = stop + flags.length + 2
      continue
    }
    const part = head.trim()
    const colon = part.indexOf(':')
    if (part) out.push(colon === -1 ? { name: part.toLowerCase(), args: [] } : { name: part.slice(0, colon).toLowerCase(), args: part.slice(colon + 1).split(',') })
    if (end === -1) break
    i = end + 1
  }
  return out
}

function pattern(source: string): RegExp | null {
  const m = source.match(/^(.)([\s\S]*)\1([a-zA-Z]*)$/)
  try {
    return m ? new RegExp(m[2]!, [...new Set(m[3]!.replace(/[^imsu]/g, ''))].join('')) : null
  } catch {
    return null
  }
}

const whole = /^[+-]?\d+$/
const number = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/
const isUrl = (v: string) => {
  try {
    return !!new URL(v)
  } catch {
    return false
  }
}

export function checkValue(rules: string, v: string): string {
  const list = parseRules(rules)
  const has = (n: string) => list.some((r) => r.name === n)
  if (v === '') return has('required') ? 'Can’t be empty.' : ''
  const counts = has('integer') || has('numeric')
  const size = counts ? Number(v) : v.length
  const unit = counts ? '' : ' characters'
  for (const { name, args: a } of list) {
    if (name === 'integer' && !whole.test(v)) return 'Must be a whole number.'
    if (name === 'numeric' && !number.test(v)) return 'Must be a number.'
    if (name === 'boolean' && !['true', 'false', '1', '0'].includes(v.toLowerCase())) return 'Must be 1, 0, true or false.'
    if (name === 'in' && !a.includes(v)) return `Must be one of ${a.join(', ')}.`
    if (name === 'not_in' && a.includes(v)) return `Can’t be ${v}.`
    if (name === 'min' && size < Number(a[0])) return `At least ${a[0]}${unit}.`
    if (name === 'max' && size > Number(a[0])) return `At most ${a[0]}${unit}.`
    if (name === 'size' && size !== Number(a[0])) return `Must be ${a[0]}${unit}.`
    if (name === 'between' && (size < Number(a[0]) || size > Number(a[1]))) return `Between ${a[0]} and ${a[1]}${unit}.`
    if (name === 'digits' && (!/^\d+$/.test(v) || v.length !== Number(a[0]))) return `Must be ${a[0]} digits.`
    if (name === 'digits_between' && (!/^\d+$/.test(v) || v.length < Number(a[0]) || v.length > Number(a[1]))) return `Must be ${a[0]} to ${a[1]} digits.`
    if (name === 'alpha' && !/^\p{L}+$/u.test(v)) return 'Only letters.'
    if (name === 'alpha_num' && !/^[\p{L}\p{N}]+$/u.test(v)) return 'Only letters and numbers.'
    if (name === 'alpha_dash' && !/^[\p{L}\p{N}_-]+$/u.test(v)) return 'Only letters, numbers, - and _.'
    if (name === 'url' && !isUrl(v)) return 'Must be a web address.'
    if (name === 'regex' || name === 'not_regex') {
      const re = pattern(a[0] ?? '')
      if (re && re.test(v) !== (name === 'regex')) return 'Doesn’t match the pattern.'
    }
  }
  return ''
}

const plain: Record<string, string> = { required: 'Can’t be empty', nullable: 'Can be empty', string: 'Text', integer: 'A whole number', numeric: 'A number', boolean: 'On or off', url: 'A web address', alpha: 'Only letters', alpha_num: 'Letters and numbers', alpha_dash: 'Letters, numbers, - and _' }
const known = ['in', 'not_in', 'min', 'max', 'size', 'between', 'digits', 'digits_between', 'regex', 'not_regex']

export function describeRules(rules: string): string[] {
  const list = parseRules(rules)
  const counts = list.some((r) => r.name === 'integer' || r.name === 'numeric')
  const unit = counts ? '' : ' characters'
  return list.map(({ name, args: a }) => {
    if (Object.hasOwn(plain, name)) return plain[name]!
    if (!known.includes(name)) return `${[name, a.join(',')].filter(Boolean).join(':')} is kept but not checked here`
    if (name === 'in') return `One of ${a.join(', ')}`
    if (name === 'not_in') return `Not ${a.join(', ')}`
    if (name === 'min') return `At least ${a[0]}${unit}`
    if (name === 'max') return `At most ${a[0]}${unit}`
    if (name === 'size') return `Exactly ${a[0]}${unit}`
    if (name === 'between') return `Between ${a[0]} and ${a[1]}${unit}`
    if (name === 'digits') return `${a[0]} digits`
    if (name === 'digits_between') return `${a[0]} to ${a[1]} digits`
    return `${name === 'regex' ? 'Matches' : 'Does not match'} ${a[0] ?? ''}`
  })
}

const versionName = /(^|_)VERSION$/i
export const isVersion = (env: string) => versionName.test(env) && !/BUILD|IMAGE/i.test(env)
