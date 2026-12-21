export type Tok = { c: string; v: string }
export type Lang = 'properties' | 'yaml' | 'json' | 'shell' | 'log' | 'text'

export const langNames: Record<Lang, string> = { properties: 'Properties', yaml: 'YAML', json: 'JSON', shell: 'Shell', log: 'Log', text: 'Plain text' }

export function langOf(name: string): Lang {
  if (/\.(properties|txt)$/.test(name) && name !== 'notes.txt') return 'properties'
  if (/\.ya?ml$/.test(name)) return 'yaml'
  if (/\.json$/.test(name)) return 'json'
  if (/\.sh$/.test(name)) return 'shell'
  if (/\.log$/.test(name)) return 'log'
  return 'text'
}

function scalar(v: string): string {
  const s = v.trim()
  if (!s) return 'plain'
  if (/^(true|false|on|off|yes|no|null|~)$/i.test(s)) return 'bool'
  if (/^-?\d[\d_.]*[a-z%]*$/i.test(s)) return 'num'
  if (/^["'].*["']$/.test(s)) return 'str'
  return 'str'
}

function lineTokens(line: string, lang: Lang): Tok[] {
  if (lang === 'properties') {
    if (/^\s*#/.test(line)) return [{ c: 'com', v: line }]
    const m = line.match(/^(\s*)([^=:\s]+)(\s*[=:]\s*)(.*)$/)
    if (!m) return [{ c: 'plain', v: line }]
    return [
      { c: 'plain', v: m[1] },
      { c: 'key', v: m[2] },
      { c: 'pun', v: m[3] },
      { c: scalar(m[4]), v: m[4] },
    ]
  }
  if (lang === 'yaml') {
    const out: Tok[] = []
    let rest = line
    let comment = ''
    const ci = rest.search(/(^|\s)#/)
    if (ci >= 0) {
      comment = rest.slice(ci)
      rest = rest.slice(0, ci)
    }
    const m = rest.match(/^(\s*)(- )?([^:#]+?)(:)(\s.*|$)/)
    if (m) {
      out.push({ c: 'plain', v: m[1] })
      if (m[2]) out.push({ c: 'pun', v: m[2] })
      out.push({ c: 'key', v: m[3] }, { c: 'pun', v: m[4] })
      if (m[5]) out.push({ c: scalar(m[5]), v: m[5] })
    } else {
      const d = rest.match(/^(\s*)(- )(.*)$/)
      if (d) out.push({ c: 'plain', v: d[1] }, { c: 'pun', v: d[2] }, { c: scalar(d[3]), v: d[3] })
      else out.push({ c: 'plain', v: rest })
    }
    if (comment) out.push({ c: 'com', v: comment })
    return out
  }
  if (lang === 'json') {
    const out: Tok[] = []
    const re = /("(?:[^"\\]|\\.)*")(\s*:)?|(-?\d+(?:\.\d+)?)|(true|false|null)|([{}[\],])|(\s+)|(.)/g
    let m: RegExpExecArray | null
    while ((m = re.exec(line))) {
      if (m[1]) {
        out.push({ c: m[2] ? 'key' : 'str', v: m[1] })
        if (m[2]) out.push({ c: 'pun', v: m[2] })
      } else if (m[3]) out.push({ c: 'num', v: m[3] })
      else if (m[4]) out.push({ c: 'bool', v: m[4] })
      else if (m[5]) out.push({ c: 'pun', v: m[5] })
      else out.push({ c: 'plain', v: m[0] })
    }
    return out
  }
  if (lang === 'shell') {
    if (/^\s*#/.test(line)) return [{ c: 'com', v: line }]
    const out: Tok[] = []
    line.split(/(\s+)/).forEach((w, i) => {
      if (!w) return
      if (/^\s+$/.test(w)) out.push({ c: 'plain', v: w })
      else if (i === 0) out.push({ c: 'kw', v: w })
      else if (/^--?[A-Za-z]/.test(w)) out.push({ c: 'key', v: w })
      else if (/\.jar$/.test(w)) out.push({ c: 'str', v: w })
      else out.push({ c: 'plain', v: w })
    })
    return out
  }
  if (lang === 'log') {
    const m = line.match(/^(\[[\d:]+ )(INFO|WARN|ERROR)(\]:? ?)(.*)$/)
    if (!m) return [{ c: 'plain', v: line }]
    return [
      { c: 'com', v: m[1] },
      { c: m[2] === 'WARN' ? 'warn' : m[2] === 'ERROR' ? 'err' : 'com', v: m[2] },
      { c: 'com', v: m[3] },
      { c: m[2] === 'ERROR' ? 'err' : 'plain', v: m[4] },
    ]
  }
  return [{ c: 'plain', v: line }]
}

export function highlight(text: string, lang: Lang): Tok[][] {
  return text.split('\n').map((l) => lineTokens(l, lang).filter((t) => t.v))
}

export type DiffRow = { kind: 'same' | 'add' | 'del'; text: string; a?: number; b?: number }

const MOST_CELLS = 16_000_000

export function diff(before: string, after: string): DiffRow[] {
  const A = before.split('\n')
  const B = after.split('\n')
  const rows: DiffRow[] = []
  let i = 0
  let j = 0
  while (i < A.length && i < B.length && A[i] === B[i]) rows.push({ kind: 'same', text: A[i]!, a: ++i, b: ++j })
  let endA = A.length
  let endB = B.length
  while (endA > i && endB > j && A[endA - 1] === B[endB - 1]) {
    endA--
    endB--
  }
  const n = endA - i
  const m = endB - j
  if (n * m <= MOST_CELLS) {
    const L = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1))
    const [a0, b0] = [i, j]
    for (let x = n - 1; x >= 0; x--) for (let y = m - 1; y >= 0; y--) L[x]![y] = A[a0 + x] === B[b0 + y] ? L[x + 1]![y + 1]! + 1 : Math.max(L[x + 1]![y]!, L[x]![y + 1]!)
    while (i < endA && j < endB) {
      if (A[i] === B[j]) rows.push({ kind: 'same', text: A[i]!, a: ++i, b: ++j })
      else if (L[i - a0 + 1]![j - b0]! >= L[i - a0]![j - b0 + 1]!) rows.push({ kind: 'del', text: A[i]!, a: ++i })
      else rows.push({ kind: 'add', text: B[j]!, b: ++j })
    }
  }
  while (i < endA) rows.push({ kind: 'del', text: A[i]!, a: ++i })
  while (j < endB) rows.push({ kind: 'add', text: B[j]!, b: ++j })
  while (i < A.length) rows.push({ kind: 'same', text: A[i]!, a: ++i, b: ++j })
  return rows
}

export function getProp(text: string, key: string) {
  const m = text.match(new RegExp(`^${key.replace(/[-]/g, '\\-')}=(.*)$`, 'm'))
  return m ? m[1] : ''
}

export function setProp(text: string, key: string, value: string) {
  const re = new RegExp(`^${key.replace(/[-]/g, '\\-')}=.*$`, 'm')
  return re.test(text) ? text.replace(re, () => `${key}=${value}`) : `${text}\n${key}=${value}`
}
