export const SIZE_M = 6000
export const G = 150
export const CELL = SIZE_M / G
export const R = 450
const PIX = SIZE_M / R
export const EMIN = 1850
export const EMAX = 4180

export type Layer = 'terrain' | 'slope'
export type TerrainInfo = { name: string; color: [number, number, number]; cost: number }

export const TERR: TerrainInfo[] = [
  { name: 'Agua', color: [150, 182, 212], cost: Infinity },
  { name: 'Bosque', color: [92, 128, 102], cost: 1.25 },
  { name: 'Pradera alpina', color: [172, 192, 156], cost: 1 },
  { name: 'Pedregal', color: [184, 180, 168], cost: 1.6 },
  { name: 'Roca / escarpe', color: [128, 124, 118], cost: 2.4 },
  { name: 'Nieve', color: [246, 248, 250], cost: 1.9 },
]

export const SLOPE_CLASSES = [
  { max: 0.15, color: '#9FB5A7', label: '< 15%' },
  { max: 0.3, color: '#5E7F6B', label: '15–30%' },
  { max: 0.5, color: '#F29A5E', label: '30–50%' },
  { max: Infinity, color: '#C8460A', label: '> 50%' },
]
export const slopeColor = (s: number) =>
  (SLOPE_CLASSES.find((k) => Math.abs(s) < k.max) ?? SLOPE_CLASSES[3]).color

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
export const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))

function hash(x: number, y: number) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + 1013904223) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}
function vnoise(x: number, y: number) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const a = hash(xi, yi)
  const b = hash(xi + 1, yi)
  const c = hash(xi, yi + 1)
  const d = hash(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
function fbm(x: number, y: number) {
  let s = 0
  let a = 0.5
  let f = 1
  for (let i = 0; i < 5; i++) {
    s += a * vnoise(x * f, y * f)
    f *= 2
    a *= 0.5
  }
  return s
}
const inLake = (x: number, y: number) => {
  const lx = (x - 0.22) / 0.09
  const ly = (y - 0.74) / 0.06
  return lx * lx + ly * ly < 1
}
function heightN(x: number, y: number) {
  const dx = x - 0.56
  const dy = y - 0.38
  const peak = Math.exp(-(dx * dx + dy * dy) / 0.1)
  const along = dx * -0.6 + dy * 0.8
  const across = dx * 0.8 + dy * 0.6
  const ridge = along > 0 ? Math.exp(-(across * across) / 0.012) * Math.exp(-(along * along) / 0.25) : 0
  let f = 0.62 * peak + 0.3 * ridge + 0.22 * fbm(x * 6 + 3, y * 6 + 7) + 0.06 * (1 - y)
  f += 0.08 * peak * (1 - Math.abs(2 * vnoise(x * 14, y * 14) - 1))
  const lx = (x - 0.22) / 0.09
  const ly = (y - 0.74) / 0.06
  const ld = lx * lx + ly * ly
  if (ld < 1.6) f -= (0.08 * (1.6 - ld)) / 1.6
  return f
}
function classify(x: number, y: number, e: number, s: number) {
  if (inLake(x, y)) return 0
  if (s > 0.9) return 4
  const j = (vnoise(x * 40, y * 40) - 0.5) * 160
  if (e + j > 3850) return 5
  if (e + j > 3250 || s > 0.58) return 3
  if (e + j > 2650) return 2
  return 1
}

export type Terrain = {
  E: Float32Array
  S: Float32Array
  T: Uint8Array
  peak: number
  toE: (f: number) => number
}

let terrainCache: Terrain | null = null
export function getTerrain(): Terrain {
  if (terrainCache) return terrainCache
  const raw = new Float32Array(G * G)
  let mn = Infinity
  let mx = -Infinity
  for (let y = 0; y < G; y++)
    for (let x = 0; x < G; x++) {
      const v = heightN((x + 0.5) / G, (y + 0.5) / G)
      raw[y * G + x] = v
      if (v < mn) mn = v
      if (v > mx) mx = v
    }
  const toE = (f: number) => EMIN + ((f - mn) / (mx - mn)) * (EMAX - EMIN)
  const E = new Float32Array(G * G)
  const S = new Float32Array(G * G)
  const T = new Uint8Array(G * G)
  for (let i = 0; i < G * G; i++) E[i] = toE(raw[i])
  let peak = 0
  for (let y = 0; y < G; y++)
    for (let x = 0; x < G; x++) {
      const l = clamp(x - 1, 0, G - 1)
      const r = clamp(x + 1, 0, G - 1)
      const u = clamp(y - 1, 0, G - 1)
      const d = clamp(y + 1, 0, G - 1)
      const gx = (E[y * G + r] - E[y * G + l]) / ((r - l) * CELL)
      const gy = (E[d * G + x] - E[u * G + x]) / ((d - u) * CELL)
      const i = y * G + x
      S[i] = Math.hypot(gx, gy)
      T[i] = classify((x + 0.5) / G, (y + 0.5) / G, E[i], S[i])
      if (E[i] > E[peak]) peak = i
    }
  terrainCache = { E, S, T, peak, toE }
  return terrainCache
}

type Pixels = { PH: Float32Array; GX: Float32Array; GY: Float32Array; PS: Float32Array }
let pixelCache: Pixels | null = null
function getPixels(): Pixels {
  if (pixelCache) return pixelCache
  const { toE } = getTerrain()
  const PH = new Float32Array(R * R)
  const GX = new Float32Array(R * R)
  const GY = new Float32Array(R * R)
  const PS = new Float32Array(R * R)
  for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) PH[y * R + x] = toE(heightN((x + 0.5) / R, (y + 0.5) / R))
  for (let y = 0; y < R; y++)
    for (let x = 0; x < R; x++) {
      const l = clamp(x - 2, 0, R - 1)
      const r = clamp(x + 2, 0, R - 1)
      const u = clamp(y - 2, 0, R - 1)
      const d = clamp(y + 2, 0, R - 1)
      const i = y * R + x
      GX[i] = (PH[y * R + r] - PH[y * R + l]) / ((r - l) * PIX)
      GY[i] = (PH[d * R + x] - PH[u * R + x]) / ((d - u) * PIX)
      PS[i] = Math.hypot(GX[i], GY[i])
    }
  pixelCache = { PH, GX, GY, PS }
  return pixelCache
}

export function paintTerrain(ctx: CanvasRenderingContext2D, layer: Layer) {
  const { PH, GX, GY, PS } = getPixels()
  const img = ctx.createImageData(R, R)
  const D = img.data
  const L = [-0.55, -0.6, 0.58]
  const ink = [28, 43, 36]
  for (let y = 0; y < R; y++)
    for (let x = 0; x < R; x++) {
      const i = y * R + x
      const e = PH[i]
      const t = classify((x + 0.5) / R, (y + 0.5) / R, e, PS[i])
      const col = layer === 'slope' && t !== 0 ? hexRgb(slopeColor(PS[i])) : TERR[t].color
      let r = col[0]
      let g = col[1]
      let b = col[2]
      if (t !== 0) {
        const ax = -GX[i] * 1.6
        const ay = -GY[i] * 1.6
        const len = Math.hypot(ax, ay, 1)
        const sh = clamp((ax * L[0] + ay * L[1] + L[2]) / len, 0, 1)
        const k = 0.62 + 0.55 * sh
        r *= k
        g *= k
        b *= k
        const c0 = Math.floor(e / 100)
        const rx = x < R - 1 ? PH[i + 1] : e
        const dy = y < R - 1 ? PH[i + R] : e
        if (c0 !== Math.floor(rx / 100) || c0 !== Math.floor(dy / 100)) {
          const major = Math.floor(Math.max(e, rx, dy) / 100) % 5 === 0
          const a = major ? 0.55 : 0.25
          r = r * (1 - a) + ink[0] * a
          g = g * (1 - a) + ink[1] * a
          b = b * (1 - a) + ink[2] * a
        }
      }
      const o = i * 4
      D[o] = clamp(r, 0, 255)
      D[o + 1] = clamp(g, 0, 255)
      D[o + 2] = clamp(b, 0, 255)
      D[o + 3] = 255
    }
  ctx.putImageData(img, 0, 0)
}

export const toCell = (x: number, y: number) =>
  clamp(Math.floor(y * G), 0, G - 1) * G + clamp(Math.floor(x * G), 0, G - 1)

export function snap(t: Terrain, c: number) {
  if (t.T[c] !== 0) return c
  const cx = c % G
  const cy = (c / G) | 0
  for (let r = 1; r < G; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx
        const y = cy + dy
        if (x < 0 || y < 0 || x >= G || y >= G) continue
        const n = y * G + x
        if (t.T[n] !== 0) return n
      }
  return c
}

export type Poi = { id: string; name: string; cell: number }
let poiCache: Poi[] | null = null
export function getPois(): Poi[] {
  if (poiCache) return poiCache
  const t = getTerrain()
  poiCache = [
    { id: 'park', name: 'Estacionamiento', cell: toCell(0.86, 0.92) },
    { id: 'ref', name: 'Refugio Los Pinos', cell: toCell(0.7, 0.7) },
    { id: 'lago', name: 'Lago Espejo', cell: toCell(0.33, 0.75) },
    { id: 'mir', name: 'Mirador del Cóndor', cell: toCell(0.38, 0.6) },
    { id: 'col', name: 'Collado Norte', cell: toCell(0.3, 0.2) },
    { id: 'top', name: 'Cumbre', cell: t.peak },
  ].map((p) => ({ ...p, cell: snap(t, p.cell) }))
  return poiCache
}

class Heap {
  k: number[] = []
  v: number[] = []
  get size() {
    return this.k.length
  }
  push(n: number, p: number) {
    const { k, v } = this
    let i = k.length
    k.push(n)
    v.push(p)
    while (i > 0) {
      const a = (i - 1) >> 1
      if (v[a] <= v[i]) break
      ;[k[a], k[i]] = [k[i], k[a]]
      ;[v[a], v[i]] = [v[i], v[a]]
      i = a
    }
  }
  pop() {
    const { k, v } = this
    const top = k[0]
    const lk = k.pop() as number
    const lv = v.pop() as number
    if (k.length) {
      k[0] = lk
      v[0] = lv
      let i = 0
      const n = k.length
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < n && v[l] < v[m]) m = l
        if (r < n && v[r] < v[m]) m = r
        if (m === i) break
        ;[k[m], k[i]] = [k[i], k[m]]
        ;[v[m], v[i]] = [v[i], v[m]]
        i = m
      }
    }
    return top
  }
}

const tobler = (s: number) => 6 * Math.exp(-3.5 * Math.abs(s + 0.05))
const DIRS = [
  [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1],
]
function edgeTime(t: Terrain, a: number, b: number, d: number) {
  const s = (t.E[b] - t.E[a]) / d
  return { s, hours: (d / 1000 / tobler(s)) * ((TERR[t.T[a]].cost + TERR[t.T[b]].cost) / 2) }
}

export function astar(t: Terrain, start: number, goal: number, maxSlope: number): number[] | null {
  const N = G * G
  const gs = new Float64Array(N).fill(Infinity)
  const came = new Int32Array(N).fill(-1)
  const closed = new Uint8Array(N)
  const gx = goal % G
  const gy = (goal / G) | 0
  const heur = (n: number) => (Math.hypot((n % G) - gx, ((n / G) | 0) - gy) * CELL) / 1000 / 6
  const heap = new Heap()
  gs[start] = 0
  heap.push(start, heur(start))
  while (heap.size) {
    const c = heap.pop()
    if (c === goal) break
    if (closed[c]) continue
    closed[c] = 1
    const cx = c % G
    const cy = (c / G) | 0
    for (const [dx, dy] of DIRS) {
      const x = cx + dx
      const y = cy + dy
      if (x < 0 || y < 0 || x >= G || y >= G) continue
      const n = y * G + x
      if (closed[n] || t.T[n] === 0) continue
      const d = CELL * (dx && dy ? Math.SQRT2 : 1)
      const { s, hours } = edgeTime(t, c, n, d)
      if (Math.abs(s) > maxSlope) continue
      const ng = gs[c] + hours
      if (ng < gs[n]) {
        gs[n] = ng
        came[n] = c
        heap.push(n, ng + heur(n))
      }
    }
  }
  if (start !== goal && came[goal] === -1) return null
  const path = [goal]
  let c = goal
  while (c !== start) {
    c = came[c]
    path.push(c)
  }
  return path.reverse()
}

export type Route = {
  cells: number[]
  d: number[]
  t: number[]
  e: number[]
  s: number[]
  comp: Record<number, number>
  up: number
  down: number
  maxS: number
  dist: number
  time: number
  maxE: number
  minE: number
}

export function buildRoute(t: Terrain, cells: number[], pace: number): Route {
  const d = [0]
  const tt = [0]
  const e = [t.E[cells[0]]]
  const s = [0]
  const comp: Record<number, number> = {}
  let up = 0
  let down = 0
  let maxS = 0
  for (let i = 1; i < cells.length; i++) {
    const a = cells[i - 1]
    const b = cells[i]
    const diag = a % G !== b % G && ((a / G) | 0) !== ((b / G) | 0)
    const dd = CELL * (diag ? Math.SQRT2 : 1)
    const r = edgeTime(t, a, b, dd)
    d.push(d[i - 1] + dd)
    tt.push(tt[i - 1] + r.hours / pace)
    e.push(t.E[b])
    s.push(r.s)
    const dh = t.E[b] - t.E[a]
    if (dh > 0) up += dh
    else down -= dh
    maxS = Math.max(maxS, Math.abs(r.s))
    comp[t.T[b]] = (comp[t.T[b]] || 0) + dd
  }
  return {
    cells, d, t: tt, e, s, comp, up, down, maxS,
    dist: d[d.length - 1],
    time: tt[tt.length - 1],
    maxE: Math.max(...e),
    minE: Math.min(...e),
  }
}

export const fmt = (n: number) => Math.round(n).toLocaleString('es')
