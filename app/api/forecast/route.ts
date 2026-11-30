import type { NextRequest } from 'next/server'
import { EMIN } from '@/lib/terrain'
import { HOURS, STATIONS, type Forecast } from '@/lib/weather'

type OpenMeteo = {
  hourly: {
    time: string[]
    temperature_2m: (number | null)[]
    precipitation_probability: (number | null)[]
    relative_humidity_2m: (number | null)[]
    wind_speed_10m: (number | null)[]
  }
  daily: { time: string[]; sunrise: string[]; sunset: string[] }
}

const toHour = (iso: string) => {
  const [h, m] = iso.split('T')[1].split(':').map(Number)
  return h + m / 60
}

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('station')
  const st = STATIONS.find((s) => s.id === id) ?? STATIONS[0]
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${st.lat}&longitude=${st.lon}&elevation=${EMIN}` +
    '&hourly=temperature_2m,precipitation_probability,relative_humidity_2m,wind_speed_10m' +
    '&daily=sunrise,sunset&forecast_days=3&timezone=auto'

  try {
    const res = await fetch(url, { next: { revalidate: 1800 } })
    if (!res.ok) return Response.json({ error: 'upstream' }, { status: 502 })
    const j = (await res.json()) as OpenMeteo
    const h = j.hourly
    const forecast: Forecast = {
      hours: h.time.slice(0, HOURS).map((_, i) => ({
        temp: h.temperature_2m[i] ?? 0,
        rain: h.precipitation_probability[i] ?? 0,
        hum: h.relative_humidity_2m[i] ?? 50,
        wind: h.wind_speed_10m[i] ?? 0,
      })),
      days: j.daily.time.slice(0, 3),
      sunrise: j.daily.sunrise.slice(0, 3).map(toHour),
      sunset: j.daily.sunset.slice(0, 3).map(toHour),
      source: 'open-meteo',
      location: `${st.name}, ${st.region}`,
    }
    return Response.json(forecast)
  } catch {
    return Response.json({ error: 'network' }, { status: 502 })
  }
}
