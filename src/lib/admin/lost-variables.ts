type Change = { part: string; before: string; after: string }

function namesIn(text: string) {
  const out = new Map<string, string>()
  const lines = text.split('\n')
  lines.forEach((env, i) => {
    const name = /^ {2}Name: (.*)$/.exec(lines[i + 1] ?? '')
    if (name && /^\S+$/.test(env)) out.set(env, name[1]!.trim() || env)
  })
  return out
}

export function lostVariables(changes: Change[]) {
  const c = changes.find((x) => x.part === 'variables')
  if (!c) return []
  const after = namesIn(c.after)
  return [...namesIn(c.before)].filter(([env]) => !after.has(env)).map(([, name]) => name)
}
