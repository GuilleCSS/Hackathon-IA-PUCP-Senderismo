import { EMIN, clamp, hexRgb, type Route } from './terrain'

export type Hour = { temp: number; rain: number; hum: number; wind: number }
export type Forecast = {
  hours: Hour[]
  days: string[]
  sunrise: number[]
  sunset: number[]
  source: 'open-meteo' | 'simulado'
  location: string
}

export const STATIONS = [
  { id: 'toluca', name: 'Nevado de Toluca', region: 'México', lat: 19.1, lon: -99.76 },
  { id: 'sierranevada', name: 'Sierra Nevada', region: 'España', lat: 37.05, lon: -3.31 },
  { id: 'aneto', name: 'Pirineo · Aneto', region: 'España', lat: 42.63, lon: 0.66 },
  { id: 'cocuy', name: 'El Cocuy', region: 'Colombia', lat: 6.42, lon: -72.33 },
  { id: 'aconcagua', name: 'Aconcagua', region: 'Argentina', lat: -32.65, lon: -70.01 },
]

export const HOURS = 72
export const START_HOURS = Array.from({ length: 11 }, (_, i) => i + 5)

function mulberry(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function simulatedForecast(location: string): Forecast {
  const rnd = mulberry(11)
  const bump = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2))
  const sstep = (a: number, b: number, x: number) => {
    const t = clamp((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
  }
  const hours: Hour[] = []
  for (let h = 0; h < HOURS; h++) {
    const day = (h / 24) | 0
    const hr = h % 24
    const di = Math.sin(((hr - 9) / 24) * 2 * Math.PI)
    const temp = [13, 14, 9][day] + 6 * di + (rnd() - 0.5) * 1.4
    let rain = day === 0 ? 4 + 22 * bump(hr, 16, 2.5) : day === 1 ? 10 + 75 * sstep(11, 17, hr) : 8 + 70 * (1 - sstep(2, 9, hr))
    rain = clamp(rain + (rnd() - 0.5) * 8, 0, 100)
    const hum = clamp(48 + 0.42 * rain - 1.3 * (temp - 10) + (rnd() - 0.5) * 6, 18, 100)
    const wind = Math.max(2, [12, 24, 30][day] + 8 * di + (rnd() - 0.5) * 6)
    hours.push({ temp, rain, hum, wind })
  }
  const base = new Date()
  base.setHours(12, 0, 0, 0)
  const days = [0, 1, 2].map((d) => {
    const dt = new Date(base.getTime() + d * 864e5)
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
  })
  return { hours, days, sunrise: [7.2, 7.2, 7.2], sunset: [18.3, 18.3, 18.3], source: 'simulado', location }
}

export function wx(f: Forecast, hf: number, elev: number): Hour {
  const last = f.hours.length - 1
  const i = clamp(Math.floor(hf), 0, last)
  const j = Math.min(last, i + 1)
  const k = clamp(hf - i, 0, 1)
  const a = f.hours[i]
  const b = f.hours[j]
  const L = (key: keyof Hour) => a[key] + (b[key] - a[key]) * k
  const dz = (elev - EMIN) / 1000
  return {
    temp: L('temp') - 6.5 * dz,
    rain: Math.min(100, L('rain') + 5 * dz),
    hum: Math.min(100, L('hum') + 4 * dz),
    wind: L('wind') + 8 * dz,
  }
}

export type ValidEval = {
  h0: number
  invalid: false
  end: number
  score: number
  tmin: number
  tmax: number
  rmax: number
  hum: number
  wmax: number
  icy: boolean
}
export type DepartEval = { h0: number; invalid: true } | ValidEval

export function evalDepart(f: Forecast, route: Route, T: Uint8Array, h0: number): DepartEval {
  const day = (h0 / 24) | 0
  const hr = h0 % 24
  const dur = route.time
  if (hr + dur > f.sunset[day] || h0 + dur > f.hours.length - 1) return { h0, invalid: true }
  let pen = 0
  let n = 0
  let tmin = Infinity
  let tmax = -Infinity
  let rmax = 0
  let hs = 0
  let wmax = 0
  let icy = false
  for (let i = 0; i < route.cells.length; i += 2) {
    const c = wx(f, h0 + route.t[i], route.e[i])
    const terr = T[route.cells[i]]
    let p = c.rain * 0.7
    if (c.temp < -2) p += (-2 - c.temp) * 3
    if (c.temp > 18) p += (c.temp - 18) * 3
    if (c.hum > 75) p += (c.hum - 75) * 0.6
    if (c.wind > 35) p += c.wind - 35
    if (c.temp < 0 && (terr === 3 || terr === 4)) {
      p += 6
      icy = true
    }
    pen += p
    n++
    tmin = Math.min(tmin, c.temp)
    tmax = Math.max(tmax, c.temp)
    rmax = Math.max(rmax, c.rain)
    hs += c.hum
    wmax = Math.max(wmax, c.wind)
  }
  let score = 100 - pen / n - rmax * 0.2
  if (hr < f.sunrise[day]) score -= 6
  return { h0, invalid: false, end: h0 + dur, score: clamp(Math.round(score), 0, 100), tmin, tmax, rmax, hum: hs / n, wmax, icy }
}

export function evaluateAll(f: Forecast, route: Route, T: Uint8Array) {
  const out: DepartEval[] = []
  for (let d = 0; d < f.days.length; d++) for (const h of START_HOURS) out.push(evalDepart(f, route, T, d * 24 + h))
  return out
}

export const verdict = (s: number) => (s >= 75 ? 'Óptimo' : s >= 55 ? 'Aceptable' : 'Desfavorable')

export function scoreColor(s: number) {
  const a = hexRgb('#E8590C')
  const m = hexRgb('#E9E3D2')
  const b = hexRgb('#1C2B24')
  const t = s / 100
  const [p, q, k] = t < 0.5 ? [a, m, t * 2] : [m, b, (t - 0.5) * 2]
  return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * k)).join(',')})`
}

export function dayLabel(f: Forecast, d: number) {
  const iso = f.days[d]
  if (!iso) return ''
  const s = new Date(`${iso}T12:00:00`).toLocaleDateString('es', { weekday: 'short', day: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1).replace('.', '')
}

export const hhmm = (h: number) => {
  const v = ((h % 24) + 24) % 24
  let H = Math.floor(v)
  let M = Math.round((v - H) * 60)
  if (M === 60) {
    H++
    M = 0
  }
  return `${String(H).padStart(2, '0')}:${String(M).padStart(2, '0')}`
}

export const fmtDur = (h: number) => {
  const H = Math.floor(h)
  const M = Math.round((h - H) * 60)
  return H ? `${H} h ${String(M).padStart(2, '0')} min` : `${M} min`
}

export function advice(e: ValidEval) {
  const tips: string[] = []
  if (e.icy) tips.push('Posible hielo en pedregal y roca: lleva crampones y bastones.')
  else if (e.tmin < 2) tips.push('Frío en altura: lleva capas térmicas, guantes y gorro.')
  if (e.rmax > 40) tips.push('Riesgo de lluvia en parte del trayecto: lleva impermeable.')
  if (e.wmax > 40) tips.push('Viento fuerte en zonas expuestas: evita las crestas.')
  if (e.hum > 80) tips.push('Humedad alta: posible niebla, revisa la orientación.')
  if (!tips.length) tips.push('Condiciones estables para la travesía. Disfruta la subida.')
  return tips
}
