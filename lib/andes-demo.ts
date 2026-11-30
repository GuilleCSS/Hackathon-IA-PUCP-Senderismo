export type RouteInfo = {
  id: string
  name: string
  region: string
  difficulty: string
  distance: number
  duration: string
  gain: number
  high: number
  score: number
  temp: string
  wind: string
  coords: [number, number][]
  image: string
  tag: string
}

export const routes: RouteInfo[] = [
  { id: 'laguna69', name: 'Laguna 69', region: 'Parque Nacional Huascarán', difficulty: 'Alta', distance: 13.8, duration: '6–7 h', gain: 820, high: 4_600, score: 87, temp: '4°', wind: '18 km/h', coords: [[-77.611, -9.392], [-77.624, -9.405], [-77.636, -9.421], [-77.646, -9.44], [-77.652, -9.46]], image: '/images/laguna-69.jpg', tag: 'Ruta destacada' },
  { id: 'paron', name: 'Laguna Parón', region: 'Cordillera Blanca · Caraz', difficulty: 'Moderada', distance: 8.2, duration: '4–5 h', gain: 430, high: 4_200, score: 92, temp: '8°', wind: '12 km/h', coords: [[-77.681, -8.998], [-77.692, -9.015], [-77.703, -9.031], [-77.712, -9.046]], image: '/images/laguna-paron.jpg', tag: 'Mejor ventana' },
  { id: 'churup', name: 'Laguna Churup', region: 'Huaraz · Pitec', difficulty: 'Alta', distance: 7.2, duration: '5–6 h', gain: 620, high: 4_450, score: 79, temp: '3°', wind: '22 km/h', coords: [[-77.447, -9.471], [-77.455, -9.483], [-77.462, -9.494], [-77.469, -9.504]], image: '/images/laguna-churup.jpg', tag: 'Desnivel exigente' },
  { id: 'wilcacocha', name: 'Laguna Wilcacocha', region: 'Cordillera Negra · Huaraz', difficulty: 'Fácil', distance: 6.4, duration: '3–4 h', gain: 530, high: 3_750, score: 95, temp: '11°', wind: '9 km/h', coords: [[-77.553, -9.573], [-77.565, -9.586], [-77.576, -9.598], [-77.588, -9.612]], image: '/images/wilcacocha.jpg', tag: 'Ideal para hoy' },
  { id: 'pastoruri', name: 'Nevado Pastoruri', region: 'Pueblo de Catac', difficulty: 'Moderada', distance: 4.8, duration: '3–4 h', gain: 300, high: 5_000, score: 68, temp: '-2°', wind: '31 km/h', coords: [[-77.18, -9.812], [-77.19, -9.828], [-77.204, -9.841], [-77.215, -9.852]], image: '/images/pastoruri.jpg', tag: 'Viento elevado' },
  { id: 'santacruz', name: 'Santa Cruz Trek', region: 'Vaquería · Cashapampa', difficulty: 'Alta', distance: 50, duration: '3–4 días', gain: 2_100, high: 4_750, score: 74, temp: '1°', wind: '26 km/h', coords: [[-77.55, -9.185], [-77.535, -9.202], [-77.52, -9.23], [-77.53, -9.26], [-77.56, -9.29], [-77.57, -9.33]], image: '/images/santa-cruz.jpg', tag: 'Expedición' },
]

export const navSections = [
  { label: 'Explorar', items: [
    { id: 'inicio', label: 'Inicio', icon: 'Compass' },
    { id: 'mapa', label: 'Explorador meteo', icon: 'Wind' },
    { id: 'planner', label: 'Planificador', icon: 'Route' },
    { id: 'windows', label: 'Ventanas óptimas', icon: 'Clock3' },
  ] },
  { label: 'Analizar', items: [
    { id: 'compare', label: 'GFS vs. IA', icon: 'Layers2' },
    { id: 'expeditions', label: 'Expediciones', icon: 'Bookmark' },
  ] },
  { label: 'Plataforma', items: [
    { id: 'model', label: 'Acerca del modelo', icon: 'Cpu' },
  ] },
]

export const hourly = Array.from({ length: 48 }, (_, i) => {
  const hour = i % 24
  const day = Math.floor(i / 24)
  const wave = Math.sin(((hour - 8) / 24) * Math.PI * 2)
  return {
    index: i,
    label: `${String(hour).padStart(2, '0')}:00`,
    day: day === 0 ? 'Hoy' : 'Mañana',
    temperature: Math.round((day ? 7 : 8) + wave * 4 + Math.sin(i * 1.73) * 1.2),
    humidity: Math.round(57 + Math.cos(i * 0.36) * 15),
    wind: Math.round(14 + Math.sin(i * 0.2) * 7 + (day ? 3 : 0)),
    direction: ['NO', 'N', 'NE', 'E', 'SE', 'S', 'SO', 'O'][Math.floor(i / 6) % 8],
    u: Math.round((14 + Math.sin(i * 0.2) * 7) * Math.cos((i * 17) * Math.PI / 180)),
    v: Math.round((14 + Math.sin(i * 0.2) * 7) * Math.sin((i * 17) * Math.PI / 180)),
    favorable: Math.round(Math.max(20, 91 - Math.max(0, hour - 11) * 7 - (day ? 16 : 0) + Math.sin(i * 1.2) * 10)),
  }
})

export const departureScores = [
  { hour: '06:00', score: 92, state: 'Muy favorable', note: 'Viento suave en el collado; temperatura fría al amanecer.' },
  { hour: '07:00', score: 86, state: 'Favorable', note: 'Buena estabilidad durante el ascenso.' },
  { hour: '08:00', score: 74, state: 'Moderada', note: 'El viento aumenta cerca del tramo alto.' },
  { hour: '09:00', score: 51, state: 'Poco favorable', note: 'Mayor exposición al viento en la cumbre.' },
  { hour: '10:00', score: 34, state: 'Desfavorable', note: 'Condiciones menos favorables en el regreso.' },
]
