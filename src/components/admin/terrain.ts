import { fbm, mcPlaces, rustHeight, SEA, type McWorld } from '../../lib/gameadmin'

type RGB = [number, number, number]

const hexRgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const shade = (c: RGB, f: number): RGB => [c[0] * f, c[1] * f, c[2] * f]

function put(img: ImageData, i: number, c: RGB) {
  img.data[i * 4] = Math.max(0, Math.min(255, c[0]))
  img.data[i * 4 + 1] = Math.max(0, Math.min(255, c[1]))
  img.data[i * 4 + 2] = Math.max(0, Math.min(255, c[2]))
  img.data[i * 4 + 3] = 255
}

const R = {
  deep: hexRgb('#8fb6ca'),
  shallow: hexRgb('#b7d4de'),
  sand: hexRgb('#e4dab6'),
  grass: hexRgb('#a9c080'),
  forest: hexRgb('#8aa96b'),
  desert: hexRgb('#e0cd9d'),
  tundra: hexRgb('#c9d2c4'),
  snow: hexRgb('#eff2f1'),
  rock: hexRgb('#b4ae9f'),
  road: hexRgb('#d9d3c3'),
}

export const rustSea = '#8fb6ca'

export function paintRust(seed: number) {
  return (img: ImageData) => {
    const n = img.width
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = x / n
        const v = y / n
        const h = rustHeight(u, v, seed)
        let c: RGB
        if (h <= SEA) {
          const d = Math.min(1, (SEA - h) / 0.16)
          c = mix(R.shallow, R.deep, Math.sqrt(d))
        } else if (h < SEA + 0.03) c = R.sand
        else {
          const b = v + (fbm(u * 4 + 40, v * 4 + 40, seed + 3, 3) - 0.5) * 0.22
          const f = fbm(u * 9 + 11, v * 9 + 7, seed + 9, 3)
          if (b < 0.3) c = h > 0.62 ? R.snow : mix(R.tundra, R.snow, Math.min(1, (0.3 - b) * 5))
          else if (b > 0.72) c = h > 0.7 ? R.rock : R.desert
          else c = h > 0.86 ? R.rock : f > 0.56 ? R.forest : R.grass
          const e = rustHeight(u - 0.004, v - 0.004, seed)
          c = shade(c, 1 + Math.max(-0.06, Math.min(0.06, (h - e) * 4)))
        }
        put(img, y * n + x, c)
      }
  }
}

const M = {
  deep: hexRgb('#3b5fa8'),
  water: hexRgb('#4a72c0'),
  sand: hexRgb('#dcd3a0'),
  plains: hexRgb('#7eaa45'),
  forest: hexRgb('#4f7f2e'),
  dark: hexRgb('#3f6b25'),
  desert: hexRgb('#ded195'),
  snow: hexRgb('#eef2f3'),
  stone: hexRgb('#8d8d8d'),
  roof: hexRgb('#9a6f4a'),
  path: hexRgb('#a58e64'),
  rack: hexRgb('#6f3532'),
  lava: hexRgb('#d2661c'),
  soul: hexRgb('#51402f'),
  crimson: hexRgb('#8c2626'),
  warped: hexRgb('#2c6d68'),
  basalt: hexRgb('#4d4b51'),
  endstone: hexRgb('#dedba3'),
  void: hexRgb('#16141c'),
  obsidian: hexRgb('#211a2b'),
}

export const mcSea: Record<McWorld, string> = { overworld: '#3b5fa8', nether: '#3a1916', end: '#16141c' }

function hashN(x: number, y: number) {
  let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function overworld(u: number, v: number, seed: number) {
  const h = fbm(u * 5, v * 5, seed)
  const d = Math.hypot(u - 0.5, v - 0.5)
  const hh = h + Math.max(0, 0.18 - d) * 0.9
  return hh
}

export function paintMc(world: McWorld, seed: number) {
  return (img: ImageData) => {
    const n = img.width
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = x / n
        const v = y / n
        const j = 0.95 + hashN(x, y) * 0.1
        let c: RGB
        if (world === 'overworld') {
          const h = overworld(u, v, seed)
          const river = Math.abs(fbm(u * 2.6 + 5, v * 2.6 + 5, seed + 7, 4) - 0.5) < 0.011
          const t = fbm(u * 1.6 + 30, v * 1.6 + 30, seed + 11, 3)
          const m = fbm(u * 3 + 60, v * 3 + 60, seed + 13, 3)
          if (h < 0.4) c = h < 0.33 ? M.deep : M.water
          else if (river && h < 0.62) c = M.water
          else if (h < 0.415) c = M.sand
          else if (h > 0.7) c = h > 0.76 ? M.snow : M.stone
          else if (t < 0.33) c = M.snow
          else if (t > 0.6 && m < 0.47) c = M.desert
          else if (m > 0.6) c = hashN(x + 3, y) > 0.5 ? M.forest : M.dark
          else c = M.plains
          const e = overworld(u - 1 / n, v, seed)
          if (h >= 0.4) c = shade(c, h > e + 0.004 ? 1.07 : h < e - 0.004 ? 0.9 : 1)
        } else if (world === 'nether') {
          const a = fbm(u * 6, v * 6, seed + 21)
          const b = fbm(u * 2.4 + 9, v * 2.4 + 9, seed + 23, 3)
          if (a < 0.36) c = M.lava
          else if (b < 0.36) c = M.soul
          else if (b > 0.66) c = M.warped
          else if (b > 0.58) c = M.crimson
          else if (a > 0.68) c = M.basalt
          else c = M.rack
        } else {
          const d = Math.hypot(u - 0.5, v - 0.5)
          const isl = fbm(u * 7, v * 7, seed + 31)
          const ring = Math.abs(d - 0.075) < 0.004 && hashN(Math.round(Math.atan2(v - 0.5, u - 0.5) * 10), 1) > 0.4
          if (ring) c = M.obsidian
          else if (d < 0.14 + (isl - 0.5) * 0.06) c = M.endstone
          else if (d > 0.3 && isl > 0.66) c = M.endstone
          else c = M.void
        }
        if (world === 'overworld') {
          for (const p of mcPlaces) {
            if (p.world !== 'overworld' || p.kind !== 'town') continue
            const dx = Math.abs(u - p.u) * n
            const dy = Math.abs(v - p.v) * n
            if (dx < 5 && dy < 5) {
              if ((Math.round(dx) === 0 || Math.round(dy) === 0) && dx + dy < 7) c = M.path
              else if (hashN(x * 7, y * 3) > 0.62) c = M.roof
            }
          }
        }
        put(img, y * n + x, world === 'end' && c === M.void ? c : shade(c, j))
      }
  }
}
