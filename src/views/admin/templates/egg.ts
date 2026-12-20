import type { GameId } from '../../../lib/app/games'
import type { Parser, Template, TemplateVar } from '../../../lib/admin/data'

type Egg = {
  meta?: { version?: string }
  name?: string
  author?: string
  description?: string
  features?: string[] | null
  docker_images?: Record<string, string>
  startup?: string
  config?: { files?: string; startup?: string; stop?: string }
  scripts?: { installation?: { script?: string; container?: string; entrypoint?: string } }
  variables?: { name?: string; description?: string; env_variable?: string; default_value?: string; user_viewable?: boolean; user_editable?: boolean; rules?: string }[]
}

export function toEgg(t: Template) {
  const files: Record<string, { parser: string; find: Record<string, string> }> = {}
  for (const p of t.parsers) files[p.file] = { parser: p.parser, find: Object.fromEntries(p.find) }
  return JSON.stringify(
    {
      _comment: 'Exported from Imperium. Works in Pterodactyl and Pelican too.',
      meta: { version: 'PTDL_v2', update_url: null },
      exported_at: new Date().toISOString(),
      name: t.name,
      author: t.author.includes('@') ? t.author : 'templates@imperiumpanel.com',
      description: t.desc,
      features: t.features,
      docker_images: Object.fromEntries(t.images.map((i) => [i.label, i.image])),
      file_denylist: [],
      startup: t.startup,
      config: { files: JSON.stringify(files), startup: JSON.stringify({ done: t.done }), logs: '{}', stop: t.stop },
      scripts: { installation: { script: t.install, container: t.installImage, entrypoint: t.install.startsWith('#!/bin/ash') ? 'ash' : 'bash' } },
      variables: t.vars.map((v) => ({ name: v.name, description: v.desc, env_variable: v.env, default_value: v.value, user_viewable: v.visible, user_editable: v.editable, rules: v.rules, field_type: 'text' })),
    },
    null,
    2,
  )
}

export type Parsed = { ok: true; t: Omit<Template, 'id' | 'game' | 'software'>; warnings: string[]; guess: GameId } | { ok: false; error: string }

export function fromEgg(text: string): Parsed {
  let e: Egg
  try {
    e = JSON.parse(text)
  } catch {
    return { ok: false, error: 'That isn’t valid JSON. Export the egg again from Pterodactyl and try once more.' }
  }
  if (!e.name || !e.startup) return { ok: false, error: 'This JSON has no name or startup command, so it doesn’t look like an egg.' }
  const warnings: string[] = []
  if (e.meta?.version && e.meta.version !== 'PTDL_v2') warnings.push(`Made with ${e.meta.version}. It was converted, check the variables.`)
  let parsers: Parser[] = []
  try {
    const files = JSON.parse(e.config?.files || '{}') as Record<string, { parser: string; find: Record<string, string> }>
    parsers = Object.entries(files).map(([file, v]) => ({ file, parser: (['properties', 'yaml', 'json', 'ini', 'file'].includes(v.parser) ? v.parser : 'file') as Parser['parser'], find: Object.entries(v.find ?? {}) }))
  } catch {
    warnings.push('The config file parsers couldn’t be read and were left out.')
  }
  let done = ''
  try {
    done = (JSON.parse(e.config?.startup || '{}') as { done?: string | string[] }).done?.toString() ?? ''
  } catch {
    done = ''
  }
  const vars: TemplateVar[] = (e.variables ?? []).map((v) => ({ name: v.name ?? v.env_variable ?? 'Variable', env: v.env_variable ?? 'VAR', desc: v.description ?? '', value: v.default_value ?? '', rules: v.rules ?? 'nullable|string', visible: v.user_viewable ?? true, editable: v.user_editable ?? true }))
  if (vars.some((v) => v.rules.includes('regex'))) warnings.push('Some rules use regex. They were kept as they are.')
  const s = `${e.name} ${e.startup}`.toLowerCase()
  const guess: GameId = s.includes('rust') ? 'rust' : s.includes('valheim') ? 'valheim' : s.includes('terraria') ? 'terraria' : s.includes('bedrock') ? 'bedrock' : s.includes('palworld') ? 'palworld' : s.includes('node') || s.includes('python') ? 'discord' : 'minecraft'
  return {
    ok: true,
    warnings,
    guess,
    t: {
      name: e.name,
      desc: e.description ?? '',
      author: e.author ?? 'Unknown',
      source: 'imported',
      updated: 0,
      images: Object.entries(e.docker_images ?? {}).map(([label, image]) => ({ label, image })),
      startup: e.startup,
      stop: e.config?.stop ?? 'stop',
      done,
      vars,
      installImage: e.scripts?.installation?.container ?? 'debian:bookworm-slim',
      install: (e.scripts?.installation?.script ?? '').replace(/\r\n/g, '\n'),
      parsers,
      features: e.features ?? [],
    },
  }
}

export function describeRules(rules: string) {
  return rules
    .split('|')
    .filter(Boolean)
    .map((r) => {
      const [k, a = ''] = r.split(/:(.*)/s)
      if (k === 'required') return 'Can’t be empty'
      if (k === 'nullable') return 'Can be empty'
      if (k === 'string') return 'Text'
      if (k === 'integer' || k === 'numeric') return 'A whole number'
      if (k === 'boolean') return 'On or off, 1 or 0'
      if (k === 'url') return 'A web address'
      if (k === 'alpha_dash') return 'Letters, numbers, - and _'
      if (k === 'max') return `At most ${a} characters`
      if (k === 'min') return `At least ${a}`
      if (k === 'between') return `Between ${a.replace(',', ' and ')}`
      if (k === 'in') return `One of ${a.split(',').join(', ')}`
      if (k === 'regex') return `Matches ${a}`
      return r
    })
}

export function check(rules: string, v: string): string {
  const list = rules.split('|').filter(Boolean)
  const empty = v.trim() === ''
  if (empty) return list.includes('required') ? 'Can’t be empty.' : ''
  for (const r of list) {
    const [k, a = ''] = r.split(/:(.*)/s)
    if ((k === 'integer' || k === 'numeric') && !/^-?\d+$/.test(v)) return 'Must be a whole number.'
    if (k === 'boolean' && !['0', '1', 'true', 'false'].includes(v)) return 'Must be 1 or 0.'
    if (k === 'url' && !/^https?:\/\/\S+$/.test(v)) return 'Must be a web address.'
    if (k === 'alpha_dash' && !/^[\w-]+$/.test(v)) return 'Only letters, numbers, - and _.'
    if (k === 'max' && (list.includes('integer') ? +v > +a : v.length > +a)) return list.includes('integer') ? `At most ${a}.` : `At most ${a} characters.`
    if (k === 'min' && (list.includes('integer') ? +v < +a : v.length < +a)) return list.includes('integer') ? `At least ${a}.` : `At least ${a} characters.`
    if (k === 'between') {
      const [lo, hi] = a.split(',').map(Number)
      if (+v < lo || +v > hi) return `Between ${lo} and ${hi}.`
    }
    if (k === 'in' && !a.split(',').includes(v)) return `One of ${a.split(',').join(', ')}.`
    if (k === 'regex') {
      const m = a.match(/^\/(.*)\/([a-z]*)$/s)
      try {
        if (m && !new RegExp(m[1], m[2]).test(v)) return 'Doesn’t match the pattern.'
      } catch {
        return ''
      }
    }
  }
  return ''
}
