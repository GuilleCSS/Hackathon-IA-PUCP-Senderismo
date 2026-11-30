import { departureScores, hourly, routes } from '@/lib/andes-demo'

const metadata = {
  name: 'AndesWindow AI',
  version: '0.9.26-demo',
  provider: 'BurrosMX · Hackathon IA PUCP 2026',
  demo: true,
  region: 'Áncash, Perú',
  model: { inputResolutionKm: 27, outputResolutionKm: 3, gfsGrid: [17, 13], outputGrid: [70, 35], variables: ['temperature', 'relative_humidity', 'wind_u', 'wind_v'] },
  supportedRoutes: routes.map(({ id, name, region }) => ({ id, name, region })),
  limitations: ['No pronostica directamente precipitación, tormentas, avalanchas, visibilidad ni ráfagas máximas.', 'No es una garantía de seguridad.'],
}

export async function GET(request: Request, context: { params: Promise<{ endpoint: string[] }> }) {
  const { endpoint } = await context.params
  const path = endpoint.join('/')
  const { searchParams } = new URL(request.url)
  if (path === 'health') return Response.json({ status: 'ok', mode: 'demo', timestamp: new Date().toISOString() })
  if (path === 'metadata') return Response.json(metadata)
  if (path === 'forecast') {
    const route = routes.find((r) => r.id === searchParams.get('route')) ?? routes[0]
    return Response.json({ source: 'simulated', mode: 'demo', validFor: new Date().toISOString(), location: route.name, elevation: route.high, hours: hourly })
  }
  if (path === 'weather/point') {
    const lat = Number(searchParams.get('lat') ?? -9.45)
    const lng = Number(searchParams.get('lng') ?? -77.48)
    const elevation = Number(searchParams.get('elevation') ?? 3052)
    const hour = hourly[Math.abs(Math.round(lat * 100 + lng * 100)) % hourly.length]
    return Response.json({ source: 'simulated', coordinates: { lat, lng }, elevation, temperature: hour.temperature - (elevation - 3052) * 0.0065, humidity: hour.humidity, windSpeed: hour.wind, windDirection: hour.direction, u: hour.u, v: hour.v, note: 'Datos demostrativos, no son un pronóstico real.' })
  }
  if (path === 'routes') return Response.json({ mode: 'demo', routes })
  if (path === 'model/metrics') return Response.json({ mode: 'demo', unit: 'métrica de competencia Kaggle; no es porcentaje de exactitud meteorológica', results: [{ round: 2, score: 0.50091 }, { round: 3, score: 0.50303 }, { round: 4, score: 0.50468 }, { round: 6, score: 0.50721 }], date: '2026-11-29' })
  return Response.json({ error: 'Endpoint no encontrado', path }, { status: 404 })
}

export async function POST(request: Request, context: { params: Promise<{ endpoint: string[] }> }) {
  const { endpoint } = await context.params
  const path = endpoint.join('/')
  const body = await request.json().catch(() => ({})) as { routeId?: string; departure?: string; date?: string }
  const route = routes.find((r) => r.id === body.routeId) ?? routes[0]
  if (path === 'routes/analyze') return Response.json({ mode: 'demo', route, duration: route.duration, favorableIndex: route.score, segments: Array.from({ length: 6 }, (_, i) => ({ segment: i + 1, arrivalHour: `${String(6 + i).padStart(2, '0')}:00`, altitude: Math.round(3150 + ((route.high - 3150) / 6) * (i + 1)), temperature: 11 - (i + 1) * 1.5, humidity: 62 + i * 3, windSpeed: 14 + i * 3, favorable: Math.max(37, 92 - i * 9) })) })
  if (path === 'routes/optimize') return Response.json({ mode: 'demo', routeId: route.id, candidates: departureScores.map((d) => ({ ...d, explanation: d.note })), disclaimer: 'Índice explicable de favorabilidad, no una probabilidad de seguridad.' })
  return Response.json({ error: 'Endpoint no encontrado', path }, { status: 404 })
}
