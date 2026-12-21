export type Rule = { kind: 'bool'; on: string; off: string } | { kind: 'pick'; options: string[] } | { kind: 'number'; min?: number; max?: number; whole: boolean } | { kind: 'text'; min?: number; max?: number }

const partsOf = (rules: string) => rules.replace(/(not_)?regex:.*$/, '').split('|').map((r) => r.trim()).filter(Boolean)
const num = (v: string | undefined) => (v !== undefined && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined)

export function ruleOf(rules: string, value = ''): Rule {
  const parts = partsOf(rules)
  const arg = (name: string) => parts.find((p) => p.startsWith(`${name}:`))?.slice(name.length + 1)
  const list = arg('in')?.split(',').map((x) => x.trim())
  if (parts.includes('boolean') || (list && list.length === 2 && ['true,false', 'false,true', '0,1', '1,0'].includes(list.join(',')))) {
    const words = list ? list.includes('true') : /^(true|false)$/.test(value)
    if (!value || /^(true|false|0|1)$/.test(value)) return words ? { kind: 'bool', on: 'true', off: 'false' } : { kind: 'bool', on: '1', off: '0' }
  }
  if (list?.length) return { kind: 'pick', options: list }
  const between = arg('between')?.split(',')
  const min = num(between?.[0] ?? arg('min'))
  const max = num(between?.[1] ?? arg('max'))
  if (parts.includes('integer') || parts.includes('numeric') || parts.includes('port')) return { kind: 'number', min, max, whole: !parts.includes('numeric') }
  return { kind: 'text', min, max }
}

export function ruleProblem(rule: Rule, value: string, required: boolean) {
  const v = value.trim()
  if (!v) return required ? 'This one is needed.' : ''
  if (rule.kind === 'number') {
    if (!/^-?\d+(\.\d+)?$/.test(v)) return rule.whole ? 'Whole numbers only.' : 'Numbers only.'
    if (rule.whole && v.includes('.')) return 'Whole numbers only.'
    if (rule.min !== undefined && Number(v) < rule.min) return `At least ${rule.min}.`
    if (rule.max !== undefined && Number(v) > rule.max) return `At most ${rule.max}.`
  }
  if (rule.kind === 'text') {
    if (rule.min !== undefined && v.length < rule.min) return `At least ${rule.min} characters.`
    if (rule.max !== undefined && v.length > rule.max) return `At most ${rule.max} characters.`
  }
  if (rule.kind === 'pick' && !rule.options.includes(v)) return 'Pick one from the list.'
  return ''
}
