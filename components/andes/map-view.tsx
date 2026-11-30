'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Map as MapLibreMap, AttributionControl, type Map as MlMap, type GeoJSONSource } from 'maplibre-gl'
import { Activity, LocateFixed, MapPin, Minus, Plus, RotateCcw, Waves } from 'lucide-react'
import { routes, type RouteInfo } from '@/lib/andes-demo'
import { cn } from '@/lib/utils'

const syncGroups = new Map<string, Set<MlMap>>()

type Props = { routeId: string; layer: string; className?: string; customRoute?: [number, number][]; syncKey?: string; onPoint?: (point: { lng: number; lat: number }) => void; onRoutePoint?: (point: [number, number]) => void }
const styleUrl = 'https://tiles.openfreemap.org/styles/dark'
const colorFor: Record<string, string> = { 'Laguna 69': '#46d49a', 'Laguna Parón': '#66b5ff', 'Laguna Churup': '#f4b455', 'Laguna Wilcacocha': '#a78bfa', 'Nevado Pastoruri': '#f58b72', 'Santa Cruz Trek': '#e879a9' }
const overlayLabel: Record<string, string> = { temperature: 'Temperatura · °C', humidity: 'Humedad relativa · %', wind: 'Viento · km/h', direction: 'Dirección del viento', u: 'Componente U · m/s', v: 'Componente V · m/s', elevation: 'Elevación · m', favorable: 'Índice de favorabilidad' }

export function MapView({ routeId, layer, className, customRoute, syncKey, onPoint, onRoutePoint }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const map = useRef<MlMap | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [coords, setCoords] = useState<{ lng: number; lat: number } | null>(null)
  const activeRoute = routes.find((r) => r.id === routeId) ?? routes[0]
  const features = useMemo(() => {
    const demoFeatures = routes.map((route) => ({ type: 'Feature' as const, properties: { id: route.id, name: route.name, selected: route.id === routeId && !(customRoute && customRoute.length > 1) }, geometry: { type: 'LineString' as const, coordinates: route.coords } }))
    if (customRoute && customRoute.length > 1) demoFeatures.push({ type: 'Feature' as const, properties: { id: 'custom', name: 'Ruta personalizada', selected: true }, geometry: { type: 'LineString' as const, coordinates: customRoute } })
    return { type: 'FeatureCollection' as const, features: demoFeatures }
  }, [routeId, customRoute])
  const waypointFeatures = useMemo(() => ({ type: 'FeatureCollection' as const, features: (customRoute ?? []).map((coordinate, index) => ({ type: 'Feature' as const, properties: { label: String(index + 1) }, geometry: { type: 'Point' as const, coordinates: coordinate } })) }), [customRoute])

  useEffect(() => {
    if (!host.current || map.current) return
    const instance = new MapLibreMap({
      container: host.current,
      style: styleUrl,
      center: [-77.48, -9.46],
      zoom: 9.3,
      minZoom: 6,
      maxZoom: 15,
      attributionControl: false,
      pitch: 38,
      bearing: -10,
      maxPitch: 55,
    })
    map.current = instance
    const group = syncKey ? (syncGroups.get(syncKey) ?? new Set<MlMap>()) : null
    if (group && syncKey) { group.add(instance); syncGroups.set(syncKey, group) }
    const syncView = () => {
      if (!group) return
      const center = instance.getCenter()
      const zoom = instance.getZoom()
      const bearing = instance.getBearing()
      const pitch = instance.getPitch()
      group.forEach((other) => {
        if (other === instance) return
        const otherCenter = other.getCenter()
        if (Math.abs(otherCenter.lng - center.lng) > 0.00001 || Math.abs(otherCenter.lat - center.lat) > 0.00001 || Math.abs(other.getZoom() - zoom) > 0.01 || Math.abs(other.getBearing() - bearing) > 0.1 || Math.abs(other.getPitch() - pitch) > 0.1) {
          other.jumpTo({ center, zoom, bearing, pitch })
        }
      })
    }
    instance.on('move', syncView)
    instance.addControl(new AttributionControl({ compact: true }), 'bottom-right')
    instance.on('load', () => {
      setLoaded(true)
      instance.addSource('andean-routes', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
      instance.addLayer({ id: 'route-casing', type: 'line', source: 'andean-routes', filter: ['==', ['get', 'selected'], true], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#06120f', 'line-width': 8, 'line-opacity': 0.9 } })
      instance.addLayer({ id: 'route-line', type: 'line', source: 'andean-routes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 'name'], 'Laguna 69', '#46d49a', 'Laguna Parón', '#66b5ff', 'Laguna Churup', '#f4b455', 'Laguna Wilcacocha', '#a78bfa', 'Nevado Pastoruri', '#f58b72', 'Ruta personalizada', '#52d6a0', '#e879a9'], 'line-width': ['case', ['get', 'selected'], 4.5, 2], 'line-opacity': ['case', ['get', 'selected'], 0.96, 0.47], 'line-dasharray': ['case', ['get', 'selected'], ['literal', [1, 0]], ['literal', [2, 2]]] } })
      instance.addLayer({ id: 'route-dots', type: 'circle', source: 'andean-routes', filter: ['==', ['get', 'selected'], true], paint: { 'circle-radius': 4, 'circle-color': '#f5f7f5', 'circle-stroke-width': 2, 'circle-stroke-color': '#46d49a' } })
      instance.addSource('route-waypoints', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
      instance.addLayer({ id: 'route-waypoint-circles', type: 'circle', source: 'route-waypoints', paint: { 'circle-radius': 9, 'circle-color': '#10191b', 'circle-stroke-width': 2, 'circle-stroke-color': '#52d6a0' } })
      instance.addLayer({ id: 'route-waypoint-labels', type: 'symbol', source: 'route-waypoints', layout: { 'text-field': ['get', 'label'], 'text-size': 10, 'text-font': ['Open Sans Semibold', 'Arial Unicode MS Regular'], 'text-allow-overlap': true }, paint: { 'text-color': '#f5f7f5' } })
    })
    instance.on('click', (event) => {
      const point = { lng: Number(event.lngLat.lng.toFixed(4)), lat: Number(event.lngLat.lat.toFixed(4)) }
      setCoords(point)
      onPoint?.(point)
      onRoutePoint?.([point.lng, point.lat])
    })
    return () => {
      instance.off('move', syncView)
      if (group && syncKey) {
        group.delete(instance)
        if (!group.size) syncGroups.delete(syncKey)
      }
      instance.remove()
      map.current = null
    }
  }, [onPoint, onRoutePoint, syncKey])

  useEffect(() => {
    const instance = map.current
    if (!instance || !loaded) return
    const source = instance.getSource('andean-routes') as GeoJSONSource | undefined
    source?.setData(features)
    const waypoints = instance.getSource('route-waypoints') as GeoJSONSource | undefined
    waypoints?.setData(waypointFeatures)
  }, [features, waypointFeatures, loaded])

  const zoom = (step: number) => map.current?.zoomTo(Math.max(6, Math.min(15, (map.current.getZoom() || 9) + step)), { duration: 450 })
  const reset = () => map.current?.flyTo({ center: [-77.48, -9.46], zoom: 9.3, pitch: 38, bearing: -10, duration: 750 })
  const gradient = layer === 'temperature' ? 'radial-gradient(ellipse at 40% 38%,rgba(245,115,74,.35),rgba(247,180,85,.1) 29%,transparent 55%),radial-gradient(ellipse at 70% 70%,rgba(68,142,246,.22),transparent 36%)' : layer === 'humidity' ? 'radial-gradient(ellipse at 43% 45%,rgba(68,142,246,.38),transparent 40%),radial-gradient(ellipse at 74% 68%,rgba(70,212,154,.25),transparent 35%)' : layer === 'wind' || layer === 'direction' || layer === 'u' || layer === 'v' ? 'radial-gradient(ellipse at 65% 42%,rgba(70,212,154,.25),transparent 38%),radial-gradient(ellipse at 30% 70%,rgba(102,181,255,.18),transparent 38%)' : layer === 'favorable' ? 'radial-gradient(ellipse at 34% 58%,rgba(70,212,154,.4),transparent 35%),radial-gradient(ellipse at 72% 34%,rgba(240,91,99,.3),transparent 37%)' : 'radial-gradient(ellipse at 50% 50%,rgba(130,170,150,.16),transparent 45%)'

  return <div className={cn('map-scene', className)} style={{ position: 'relative', height: 'clamp(360px, 58vh, 640px)', minHeight: 360, overflow: 'hidden' }}>
    <div ref={host} className="map-canvas" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-label="Mapa interactivo de la Cordillera Blanca" />
    <div className="map-weather-wash" style={{ backgroundImage: gradient }} />
    <div className="map-grid-overlay" />
    <div className="map-label map-label-huascaran"><span className="summit-dot" />HUASCARÁN <b>6.768 m</b></div>
    <div className="map-label map-label-huandoy">HUANDOY <b>6.395 m</b></div>
    <div className="map-label map-label-city">HUARAZ <span>3.052 m</span></div>
    <div className="map-label map-label-lagoon">CORDILLERA BLANCA</div>
    <div className="coverage-badge"><span /> MODELO IA · 3 KM</div>
    <div className="map-top-right">
      <span className="map-hud-tag"><Activity size={12} /> {overlayLabel[layer] ?? 'Terreno'} <i /></span>
    </div>
    <div className="map-controls">
      <button onClick={() => zoom(1)} aria-label="Acercar"><Plus size={16} /></button>
      <button onClick={() => zoom(-1)} aria-label="Alejar"><Minus size={16} /></button>
      <span />
      <button onClick={reset} aria-label="Centrar mapa"><LocateFixed size={15} /></button>
    </div>
    <div className="map-compass"><span>N</span><RotateCcw size={14} /></div>
    <div className="map-scale"><i /> 5 km</div>
    {coords && <div className="map-coordinate"><MapPin size={13} /> {coords.lat}°, {coords.lng}° <button onClick={() => setCoords(null)} aria-label="Cerrar punto">×</button></div>}
    <div className="map-legend"><span><i style={{ background: colorFor[activeRoute.name] }} />Ruta activa</span><span><i className="legend-route-soft" />Otras rutas</span><span><Waves size={11} />Índice local interpolado</span></div>
    <div className="map-attribution-note">© OpenStreetMap · OpenFreeMap · capas demostrativas</div>
    {!loaded && <div className="map-loading"><span className="loader-dot" />Preparando cartografía…</div>}
  </div>
}
