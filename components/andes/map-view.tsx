'use client'

import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Map as MapLibreMap, NavigationControl, ScaleControl, FullscreenControl, AttributionControl, setWorkerUrl, type Map as MlMap, type MapMouseEvent, type GeoJSONSource, type LngLatBoundsLike } from 'maplibre-gl'
import { Activity, LocateFixed, MapPin, Minus, Plus, Waves } from 'lucide-react'
import { routes, type RouteInfo } from '@/lib/andes-demo'
import { cn } from '@/lib/utils'

type Point = { lng: number; lat: number }
type Position = [number, number]
type MapFeature = { type: 'Feature'; properties: Record<string, string | number | boolean>; geometry: { type: 'Point'; coordinates: Position } | { type: 'LineString'; coordinates: Position[] } | { type: 'Polygon'; coordinates: Position[][] } }
type MapFeatureCollection = { type: 'FeatureCollection'; features: MapFeature[] }
type Props = { routeId: string; layer: string; className?: string; customRoute?: [number, number][]; syncKey?: string; gridModel?: 'gfs' | 'wrf' | 'both' | 'none'; onPoint?: (point: Point) => void; onRoutePoint?: (point: [number, number]) => void }
setWorkerUrl('/maplibre-gl-worker.mjs')
const styleUrl = 'https://tiles.openfreemap.org/styles/dark'
const overlayLabel: Record<string, string> = { temperature: 'Temperatura · °C', humidity: 'Humedad relativa · %', wind: 'Viento · km/h', direction: 'Dirección del viento', u: 'Componente U · m/s', v: 'Componente V · m/s', elevation: 'Elevación · m', favorable: 'Índice de favorabilidad' }
const routeColors: Record<string, string> = { 'Laguna 69': '#46d49a', 'Laguna Parón': '#66b5ff', 'Laguna Churup': '#f4b455', 'Laguna Wilcacocha': '#a78bfa', 'Nevado Pastoruri': '#f58b72', 'Santa Cruz Trek': '#e879a9' }
const compareGroups = new Map<string, { maps: Set<MlMap>; syncing: boolean }>()
const EMPTY: MapFeatureCollection = { type: 'FeatureCollection', features: [] }

function routeBounds(coordinates: [number, number][]): LngLatBoundsLike {
  const lngs = coordinates.map(([lng]) => lng)
  const lats = coordinates.map(([, lat]) => lat)
  return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]]
}

function gridFeatures(spacing: number): MapFeatureCollection {
  const features: MapFeature[] = []
  for (let lng = -78.1; lng <= -76.8; lng += spacing) features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[lng, -10.05], [lng, -8.75]] } })
  for (let lat = -10.05; lat <= -8.75; lat += spacing) features.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[-78.1, lat], [-76.8, lat]] } })
  return { type: 'FeatureCollection', features }
}

function weatherFeatures(layer: string, gridModel: Props['gridModel'] = 'none'): MapFeatureCollection {
  const bounds = { west: -78.08, east: -76.86, south: -10.02, north: -8.78 }
  const columns = gridModel === 'gfs' ? 6 : 14
  const rows = gridModel === 'gfs' ? 6 : 14
  const dx = (bounds.east - bounds.west) / columns
  const dy = (bounds.north - bounds.south) / rows
  const metric = layer === 'temperature' ? 'temperature' : layer === 'humidity' ? 'humidity' : layer === 'wind' ? 'wind' : layer === 'direction' ? 'direction' : layer === 'u' ? 'u' : layer === 'v' ? 'v' : layer === 'elevation' ? 'elevation' : 'favorable'
  const features: MapFeature[] = []
  for (let x = 0; x < columns; x++) for (let y = 0; y < rows; y++) {
    const lng = bounds.west + (x + 0.5) * dx
    const lat = bounds.south + (y + 0.5) * dy
    const value = metric === 'temperature' ? 3 + Math.sin(x * 0.65) * 4 + Math.cos(y * 0.52) * 3 : metric === 'humidity' ? 55 + Math.sin((x + y) * 0.42) * 24 : metric === 'wind' ? 12 + Math.cos(x * 0.5) * 9 + Math.sin(y * 0.6) * 5 : metric === 'direction' ? (x * 41 + y * 23) % 360 : metric === 'u' ? Math.cos((x + y) * 0.3) * 12 : metric === 'v' ? Math.sin((x - y) * 0.3) * 12 : metric === 'elevation' ? 3300 + Math.max(0, 1300 - (Math.abs(x - 7) + Math.abs(y - 7)) * 135) : 48 + Math.sin(x * 0.6) * 36 - Math.cos(y * 0.45) * 15
    features.push({ type: 'Feature', properties: { value: Math.round(value), grid: layer === 'gfs' ? 'GFS' : 'WRF' }, geometry: { type: 'Polygon', coordinates: [[[lng - dx / 2, lat - dy / 2], [lng + dx / 2, lat - dy / 2], [lng + dx / 2, lat + dy / 2], [lng - dx / 2, lat + dy / 2], [lng - dx / 2, lat - dy / 2]]] } })
  }
  return { type: 'FeatureCollection', features }
}

const places: MapFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { name: 'HUASCARÁN', detail: '6.768 m', kind: 'summit' }, geometry: { type: 'Point', coordinates: [-77.605, -9.121] } },
    { type: 'Feature', properties: { name: 'HUANDOY', detail: '6.395 m', kind: 'summit' }, geometry: { type: 'Point', coordinates: [-77.65, -9.012] } },
    { type: 'Feature', properties: { name: 'HUARAZ', detail: '3.052 m', kind: 'town' }, geometry: { type: 'Point', coordinates: [-77.528, -9.53] } },
    { type: 'Feature', properties: { name: 'CORDILLERA BLANCA', detail: '', kind: 'range' }, geometry: { type: 'Point', coordinates: [-77.45, -9.29] } },
  ],
}

export function MapView({ routeId, layer, className, customRoute, syncKey, gridModel = 'none', onPoint, onRoutePoint }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const map = useRef<MlMap | null>(null)
  const callbackRef = useRef({ onPoint, onRoutePoint })
  const previousRouteId = useRef(routeId)
  const [loaded, setLoaded] = useState(false)
  const [coords, setCoords] = useState<Point | null>(null)
  const [weatherOpacity, setWeatherOpacity] = useState(0.38)
  const [showRoutes, setShowRoutes] = useState(true)
  const [showPlaces, setShowPlaces] = useState(true)
  const [showGrid, setShowGrid] = useState(gridModel !== 'none')
  const activeRoute = routes.find((route) => route.id === routeId) ?? routes[0]
  const features = useMemo(() => {
    const routeFeatures: MapFeature[] = routes.map((route) => ({ type: 'Feature', properties: { id: route.id, name: route.name, selected: route.id === routeId && !(customRoute && customRoute.length > 1) }, geometry: { type: 'LineString', coordinates: route.coords } }))
    if (customRoute && customRoute.length > 1) routeFeatures.push({ type: 'Feature', properties: { id: 'custom', name: 'Ruta personalizada', selected: true }, geometry: { type: 'LineString', coordinates: customRoute } })
    return { type: 'FeatureCollection' as const, features: routeFeatures }
  }, [routeId, customRoute])
  const waypointFeatures = useMemo(() => ({ type: 'FeatureCollection' as const, features: (customRoute ?? []).map((coordinate, index) => ({ type: 'Feature' as const, properties: { label: String(index + 1), kind: index === 0 ? 'start' : index === (customRoute?.length ?? 0) - 1 ? 'destination' : 'waypoint' }, geometry: { type: 'Point' as const, coordinates: coordinate } })) }), [customRoute])
  const selectedCoordinates = customRoute && customRoute.length > 1 ? customRoute : activeRoute.coords
  const routeMarkerFeatures = useMemo(() => ({ type: 'FeatureCollection' as const, features: [{ type: 'Feature' as const, properties: { label: 'INICIO' }, geometry: { type: 'Point' as const, coordinates: selectedCoordinates[0] } }, { type: 'Feature' as const, properties: { label: 'DESTINO' }, geometry: { type: 'Point' as const, coordinates: selectedCoordinates[selectedCoordinates.length - 1] } }] }), [selectedCoordinates])
  const weatherSegmentFeatures = useMemo(() => ({ type: 'FeatureCollection' as const, features: selectedCoordinates.slice(1).map((coordinate, index) => ({ type: 'Feature' as const, properties: { value: Math.round(35 + ((index * 17 + selectedCoordinates.length * 11) % 60)) }, geometry: { type: 'Point' as const, coordinates: [(selectedCoordinates[index][0] + coordinate[0]) / 2, (selectedCoordinates[index][1] + coordinate[1]) / 2] as [number, number] } })) }), [selectedCoordinates])

  useEffect(() => { callbackRef.current = { onPoint, onRoutePoint } }, [onPoint, onRoutePoint])
  useEffect(() => {
    if (!host.current || map.current) return
    const instance = new MapLibreMap({ container: host.current, style: styleUrl, center: [-77.48, -9.46], zoom: 9.3, minZoom: 5, maxZoom: 16, attributionControl: false, pitch: 38, bearing: -10, maxPitch: 55 })
    map.current = instance
    let group: { maps: Set<MlMap>; syncing: boolean } | undefined
    if (syncKey) {
      group = compareGroups.get(syncKey) ?? { maps: new Set<MlMap>(), syncing: false }
      group.maps.add(instance)
      compareGroups.set(syncKey, group)
    }
    const syncView = () => {
      if (!group || group.syncing) return
      group.syncing = true
      const view = { center: instance.getCenter(), zoom: instance.getZoom(), bearing: instance.getBearing(), pitch: instance.getPitch() }
      group.maps.forEach((other) => { if (other !== instance && other.getCanvas().isConnected) other.jumpTo(view) })
      requestAnimationFrame(() => { if (group) group.syncing = false })
    }
    const clickHandler = (event: MapMouseEvent) => {
      const point = { lng: Number(event.lngLat.lng.toFixed(4)), lat: Number(event.lngLat.lat.toFixed(4)) }
      setCoords(point)
      callbackRef.current.onPoint?.(point)
      callbackRef.current.onRoutePoint?.([point.lng, point.lat])
    }
    instance.on('move', syncView)
    instance.on('click', clickHandler)
    instance.addControl(new AttributionControl({ compact: true }), 'bottom-right')
    instance.addControl(new NavigationControl({ showCompass: true, showZoom: false, visualizePitch: true }), 'top-right')
    instance.addControl(new ScaleControl({ maxWidth: 90, unit: 'metric' }), 'bottom-right')
    instance.addControl(new FullscreenControl(), 'top-right')
    instance.on('load', () => {
      instance.addSource('andes-routes', { type: 'geojson', data: EMPTY })
      instance.addSource('andes-waypoints', { type: 'geojson', data: EMPTY })
      instance.addSource('andes-route-markers', { type: 'geojson', data: EMPTY })
      instance.addSource('andes-weather-segments', { type: 'geojson', data: EMPTY })
      instance.addSource('andes-places', { type: 'geojson', data: places })
      instance.addSource('andes-weather', { type: 'geojson', data: weatherFeatures('temperature', gridModel) })
      instance.addSource('andes-grid-gfs', { type: 'geojson', data: gridFeatures(0.22) })
      instance.addSource('andes-grid-wrf', { type: 'geojson', data: gridFeatures(0.087) })
      instance.addSource('andes-coverage', { type: 'geojson', data: { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[-78.08, -10.02], [-76.86, -10.02], [-76.86, -8.78], [-78.08, -8.78], [-78.08, -10.02]]] } }] } })
      instance.addLayer({ id: 'andes-weather-cells', type: 'fill', source: 'andes-weather', paint: { 'fill-color': ['interpolate', ['linear'], ['get', 'value'], 0, '#4388db', 10, '#48c99b', 20, '#e9c66e', 35, '#ee765f'], 'fill-opacity': weatherOpacity, 'fill-outline-color': 'rgba(220,245,235,0.2)' } })
      instance.addLayer({ id: 'andes-weather-segments', type: 'circle', source: 'andes-weather-segments', paint: { 'circle-radius': 5, 'circle-color': ['interpolate', ['linear'], ['get', 'value'], 30, '#ef7776', 55, '#f2c76e', 85, '#4ad3a0'], 'circle-stroke-color': '#10191b', 'circle-stroke-width': 1.5, 'circle-opacity': 0.9 } })
      instance.addLayer({ id: 'andes-coverage-fill', type: 'fill', source: 'andes-coverage', paint: { 'fill-color': '#4ad3a0', 'fill-opacity': 0.025 } })
      instance.addLayer({ id: 'andes-coverage-outline', type: 'line', source: 'andes-coverage', paint: { 'line-color': '#4ad3a0', 'line-width': 1, 'line-dasharray': [2, 2], 'line-opacity': 0.55 } })
      instance.addLayer({ id: 'andes-grid-gfs', type: 'line', source: 'andes-grid-gfs', layout: { visibility: 'none' }, paint: { 'line-color': '#a4c9ba', 'line-width': 0.7, 'line-opacity': 0.28 } })
      instance.addLayer({ id: 'andes-grid-wrf', type: 'line', source: 'andes-grid-wrf', layout: { visibility: 'none' }, paint: { 'line-color': '#67c7f1', 'line-width': 0.65, 'line-opacity': 0.3, 'line-dasharray': [2, 2] } })
      if (gridModel === 'gfs' || gridModel === 'both') instance.setLayoutProperty('andes-grid-gfs', 'visibility', 'visible')
      if (gridModel === 'wrf' || gridModel === 'both') instance.setLayoutProperty('andes-grid-wrf', 'visibility', 'visible')
      instance.addLayer({ id: 'andes-routes-muted', type: 'line', source: 'andes-routes', filter: ['!=', ['get', 'selected'], true], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 'name'], 'Laguna Parón', '#66b5ff', 'Laguna Churup', '#f4b455', 'Laguna Wilcacocha', '#a78bfa', 'Nevado Pastoruri', '#f58b72', '#e879a9'], 'line-width': 2, 'line-opacity': 0.55, 'line-dasharray': [2, 2] } })
      instance.addLayer({ id: 'andes-route-casing', type: 'line', source: 'andes-routes', filter: ['==', ['get', 'selected'], true], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#071411', 'line-width': 8, 'line-opacity': 0.88 } })
      instance.addLayer({ id: 'andes-route-selected', type: 'line', source: 'andes-routes', filter: ['==', ['get', 'selected'], true], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['match', ['get', 'name'], 'Laguna 69', '#46d49a', 'Laguna Parón', '#66b5ff', 'Laguna Churup', '#f4b455', 'Laguna Wilcacocha', '#a78bfa', 'Nevado Pastoruri', '#f58b72', '#e879a9'], 'line-width': 4.5, 'line-opacity': 0.98 } })
      instance.addLayer({ id: 'andes-route-points', type: 'circle', source: 'andes-routes', filter: ['==', ['get', 'selected'], true], paint: { 'circle-radius': 3, 'circle-color': '#f5f7f5', 'circle-stroke-width': 1.5, 'circle-stroke-color': '#46d49a' } })
      instance.addLayer({ id: 'andes-waypoint-circles', type: 'circle', source: 'andes-waypoints', paint: { 'circle-radius': 8, 'circle-color': '#10191b', 'circle-stroke-width': 2, 'circle-stroke-color': '#52d6a0' } })
      instance.addLayer({ id: 'andes-waypoint-labels', type: 'symbol', source: 'andes-waypoints', layout: { 'text-field': ['get', 'label'], 'text-size': 10, 'text-font': ['Open Sans Semibold'], 'text-allow-overlap': true }, paint: { 'text-color': '#f5f7f5' } })
      instance.addLayer({ id: 'andes-route-marker-circles', type: 'circle', source: 'andes-route-markers', paint: { 'circle-radius': 7, 'circle-color': '#10191b', 'circle-stroke-width': 2, 'circle-stroke-color': '#f2c76e' } })
      instance.addLayer({ id: 'andes-route-marker-labels', type: 'symbol', source: 'andes-route-markers', layout: { 'text-field': ['get', 'label'], 'text-size': 9, 'text-font': ['Open Sans Semibold'], 'text-offset': [0, 1.4], 'text-allow-overlap': true }, paint: { 'text-color': '#f2c76e', 'text-halo-color': '#10191b', 'text-halo-width': 1.2 } })
      instance.addLayer({ id: 'andes-place-points', type: 'circle', source: 'andes-places', filter: ['!=', ['get', 'kind'], 'range'], paint: { 'circle-radius': ['match', ['get', 'kind'], 'summit', 4, 3], 'circle-color': ['match', ['get', 'kind'], 'summit', '#f2c76e', '#67c7f1'], 'circle-stroke-color': '#081110', 'circle-stroke-width': 1.5 } })
      instance.addLayer({ id: 'andes-place-labels', type: 'symbol', source: 'andes-places', layout: { 'text-field': ['concat', ['get', 'name'], ['case', ['==', ['get', 'detail'], ''], '', ['concat', '\n', ['get', 'detail']]]], 'text-size': 10, 'text-font': ['Open Sans Semibold'], 'text-offset': [0, 1.1], 'text-anchor': 'top', 'text-allow-overlap': false }, paint: { 'text-color': '#edf5f1', 'text-halo-color': '#10191b', 'text-halo-width': 1.4 } })
      instance.addLayer({ id: 'andes-range-label', type: 'symbol', source: 'andes-places', filter: ['==', ['get', 'kind'], 'range'], layout: { 'text-field': ['get', 'name'], 'text-size': 10, 'text-letter-spacing': 0.18, 'text-allow-overlap': false }, paint: { 'text-color': '#cde3d8', 'text-halo-color': '#10191b', 'text-halo-width': 1.5 } })
      setLoaded(true)
      instance.fitBounds(routeBounds(activeRoute.coords), { padding: 55, maxZoom: 12, duration: 0 })
    })
    const observer = new ResizeObserver(() => instance.resize())
    observer.observe(host.current)
    return () => {
      observer.disconnect()
      instance.off('move', syncView)
      instance.off('click', clickHandler)
      if (group && syncKey) { group.maps.delete(instance); if (!group.maps.size) compareGroups.delete(syncKey) }
      instance.remove()
      map.current = null
      setLoaded(false)
    }
  }, [syncKey])

  useEffect(() => {
    if (!loaded || !map.current) return
    const instance = map.current
    ;(instance.getSource('andes-routes') as GeoJSONSource | undefined)?.setData(features)
    ;(instance.getSource('andes-waypoints') as GeoJSONSource | undefined)?.setData(waypointFeatures)
    if (previousRouteId.current !== routeId && !(customRoute && customRoute.length > 1)) {
      instance.fitBounds(routeBounds(activeRoute.coords), { padding: 55, maxZoom: 12, duration: 450 })
    }
    previousRouteId.current = routeId
  }, [features, waypointFeatures, loaded, customRoute, routeId, activeRoute])

  useEffect(() => {
    if (!loaded || !map.current) return
    const instance = map.current
    ;(instance.getSource('andes-route-markers') as GeoJSONSource | undefined)?.setData(routeMarkerFeatures)
    ;(instance.getSource('andes-weather-segments') as GeoJSONSource | undefined)?.setData(weatherSegmentFeatures)
  }, [routeMarkerFeatures, weatherSegmentFeatures, loaded])

  useEffect(() => {
    if (!loaded || !map.current) return
    ;(map.current.getSource('andes-weather') as GeoJSONSource | undefined)?.setData(weatherFeatures(layer, gridModel))
  }, [layer, gridModel, loaded])

  const zoom = (step: number) => map.current?.zoomTo(Math.max(5, Math.min(16, (map.current.getZoom() || 9) + step)), { duration: 350 })
  const centerRoute = () => { const route = customRoute && customRoute.length > 1 ? customRoute : activeRoute.coords; map.current?.fitBounds(routeBounds(route), { padding: 55, maxZoom: 12, duration: 650 }) }
  const setLayerVisibility = (id: string, visible: boolean) => { const current = map.current?.getLayer(id); if (current) map.current?.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none') }
  const toggleRoutes = () => { setShowRoutes((visible) => { setLayerVisibility('andes-routes-muted', !visible); return !visible }) }
  const togglePlaces = () => { setShowPlaces((visible) => { for (const id of ['andes-place-points', 'andes-place-labels', 'andes-range-label']) setLayerVisibility(id, !visible); return !visible }) }
  const toggleGrid = () => { setShowGrid((visible) => { for (const id of ['andes-grid-gfs', 'andes-grid-wrf']) setLayerVisibility(id, !visible); return !visible }) }
  const changeOpacity = (value: number) => { setWeatherOpacity(value); if (map.current?.getLayer('andes-weather-cells')) map.current.setPaintProperty('andes-weather-cells', 'fill-opacity', value) }

  return <div className={cn('map-scene', className)}>
    <div ref={host} className="map-canvas" aria-label="Mapa interactivo de la Cordillera Blanca" />
    <div className="coverage-badge"><span /> MODELO IA · 3 KM</div>
    <div className="map-top-right"><span className="map-hud-tag"><Activity size={12} /> {overlayLabel[layer] ?? 'Terreno'} <i /></span></div>
    <div className="map-controls">
      <button onClick={() => zoom(1)} aria-label="Acercar"><Plus size={16} /></button>
      <button onClick={() => zoom(-1)} aria-label="Alejar"><Minus size={16} /></button>
      <span />
      <button onClick={centerRoute} aria-label="Centrar en la ruta seleccionada"><LocateFixed size={15} /></button>
    </div>
    <div className="map-layer-tools" aria-label="Capas del mapa">
      <button type="button" onClick={toggleRoutes} aria-pressed={showRoutes}>Rutas {showRoutes ? '−' : '+'}</button>
      <button type="button" onClick={togglePlaces} aria-pressed={showPlaces}>Lugares {showPlaces ? '−' : '+'}</button>
      <button type="button" onClick={toggleGrid} aria-pressed={showGrid}>Cuadrícula {showGrid ? '−' : '+'}</button>
      <label title="Opacidad de campo meteorológico">Capa <input aria-label="Opacidad de la capa meteorológica" type="range" min="0" max="0.8" step="0.05" value={weatherOpacity} onChange={(event) => changeOpacity(Number(event.target.value))} /></label>
    </div>
    {coords && <div className="map-coordinate"><MapPin size={13} /> {coords.lat}°, {coords.lng}° <button onClick={() => setCoords(null)} aria-label="Cerrar punto">×</button></div>}
    <div className="map-legend"><span><i style={{ background: routeColors[activeRoute.name] }} />Ruta activa</span><span><i className="legend-route-soft" />Otras rutas</span><span><Waves size={11} />Campo espacial · DEMO</span></div>
    <div className="map-attribution-note">© OpenStreetMap · OpenFreeMap · datos demostrativos</div>
    {!loaded && <div className="map-loading"><span className="loader-dot" />Preparando cartografía…</div>}
  </div>
}
