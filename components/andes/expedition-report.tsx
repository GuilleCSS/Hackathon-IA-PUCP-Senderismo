'use client'

import { useMemo, useState } from 'react'
import { Activity, ArrowLeft, ArrowRight, Download, Save, Share2, ShieldAlert, Wind } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { RouteInfo } from '@/lib/andes-demo'
import { MapView } from './map-view'
import { Disclaimer, PageTitle } from './panels'

type Props = { route: RouteInfo; saved: boolean; unit:'km'|'mi'; onSave: () => void; onNavigate: (id: string) => void }
const distanceText = (km:number, unit:'km'|'mi') => unit==='mi' ? `${(km*0.621371).toFixed(1)} mi` : `${km.toFixed(1)} km`

export function ExpeditionReport({ route, saved, unit, onSave, onNavigate }: Props) {
  const [shareMessage, setShareMessage] = useState('')
  const data = useMemo(() => Array.from({ length: 8 }, (_, i) => {
    const elevation = Math.round(route.high - route.gain + (route.gain * i) / 7)
    return {
      hour: `${String(6 + Math.floor(i * route.distance / 7 / 2)).padStart(2, '0')}:00`,
      temperature: Number((13.6 - Math.max(0, elevation - 3000) * 0.0064 + Math.sin(i * 1.1) * 0.8).toFixed(1)),
      humidity: Math.round(46 + i * 3 + Math.sin(i) * 5),
      wind: Math.round(12 + i * 3.2 + Math.cos(i * 1.4) * 3),
      elevation,
      favorability: Math.max(36, Math.round(91 - i * 7.4)),
      km: Number((route.distance * i / 7 * (unit==='mi'?0.621371:1)).toFixed(1)),
    }
  }), [route, unit])

  const download = () => {
    const rows = [
      ['AndesWindow AI · informe de expedición', route.name],
      ['Estado', 'Demostración · no es un pronóstico operativo'],
      ['Salida recomendada', '06:00'],
      ['Distancia', distanceText(route.distance,unit)],
      ['Desnivel positivo', `${route.gain} m`],
      ['Duración aproximada', route.duration],
      [],
      ['Hora', `Distancia acumulada (${unit})`, 'Altitud demo (m)', 'Temperatura demo (°C)', 'Humedad demo (%)', 'Viento demo (km/h)', 'Favorabilidad demo (/100)'],
      ...data.map((x) => [x.hour, x.km, x.elevation, x.temperature, x.humidity, x.wind, x.favorability]),
    ]
    const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `andeswindow-${route.id}-demo.csv`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const share = async () => {
    const shareData = { title: `AndesWindow AI · ${route.name}`, text: `Planificación demostrativa para ${route.name}.`, url: window.location.href }
    try {
      if (navigator.share) await navigator.share(shareData)
      else {
        await navigator.clipboard.writeText(shareData.url)
        setShareMessage('Enlace copiado')
      }
    } catch {
      setShareMessage('No fue posible compartir desde este navegador')
    }
  }

  return <div className="page-stack">
    <PageTitle eyebrow="INFORME DE EXPEDICIÓN · MODO DEMO" title={`${route.name}, tramo a tramo.`} sub="Una lectura meteorológica simulada de la ruta en el momento estimado de llegada a cada segmento." />
    <div className="report-hero">
      <div className="report-map"><MapView routeId={route.id} layer="favorable" /></div>
      <div className="report-overview">
        <span className="demo-pill">DATOS SIMULADOS · NO OPERATIVOS</span>
        <span className="eyebrow">VENTANA RECOMENDADA</span>
        <strong className="report-time">06:00 <span>→</span> 12:40</strong>
        <p>Favorable en los tramos iniciales. Atención al descenso de temperatura y aumento del viento en la zona expuesta.</p>
        <div className="report-score"><b>92</b><span>/100 · Favorabilidad<br />No es una probabilidad de seguridad</span></div>
        <div className="report-actions">
          <button className="primary-action" onClick={onSave}><Save size={14} />{saved ? 'Guardada en demo' : 'Guardar expedición'}</button>
          <button className="quiet-action" onClick={download}><Download size={14} />Descargar CSV</button>
          <button className="quiet-action" onClick={share}><Share2 size={14} />Compartir</button>
        </div>
        {shareMessage && <span className="form-note">{shareMessage}</span>}
      </div>
    </div>

    <div className="report-kpis">
      <div><span>DISTANCIA</span><b>{distanceText(route.distance,unit)}</b></div>
      <div><span>DESNIVEL +</span><b>+{route.gain} m</b></div>
      <div><span>DURACIÓN</span><b>{route.duration}</b></div>
      <div><span>TEMPERATURA DEMO</span><b>{Math.min(...data.map(x => x.temperature))}° – {Math.max(...data.map(x => x.temperature))}°</b></div>
      <div><span>VIENTO MÁX. DEMO</span><b>{Math.max(...data.map(x => x.wind))} km/h</b></div>
      <div><span>HUMEDAD MEDIA DEMO</span><b>{Math.round(data.reduce((s, x) => s + x.humidity, 0) / data.length)}%</b></div>
    </div>

    <div className="report-chart-grid">
      {[
        { title: 'Temperatura · °C', key: 'temperature', color: '#69c9ff' },
        { title: 'Viento · km/h', key: 'wind', color: '#45d6a0' },
        { title: 'Humedad relativa · %', key: 'humidity', color: '#9c8cff' },
        { title: 'Favorabilidad · /100', key: 'favorability', color: '#f0b85a' },
      ].map((chart) => <section className="panel-card report-chart" key={chart.key}>
        <span className="eyebrow">SERIE SIMULADA POR HORA</span><h3>{chart.title}</h3>
        <ResponsiveContainer width="100%" height={150}><LineChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid stroke="#253338" strokeDasharray="3 5" vertical={false} />
          <XAxis dataKey="hour" tick={{ fill: '#85948f', fontSize: 10 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#85948f', fontSize: 10 }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={{ background: '#121b20', border: '1px solid #2a383d', borderRadius: 8, color: '#eaf0ed' }} />
          <Line dataKey={chart.key} type="monotone" stroke={chart.color} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
        </LineChart></ResponsiveContainer>
      </section>)}
      <section className="panel-card report-chart report-elevation">
        <span className="eyebrow">PERFIL Y DISTANCIA</span><h3>Elevación durante el recorrido</h3>
        <ResponsiveContainer width="100%" height={170}><LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#253338" strokeDasharray="3 5" vertical={false} /><XAxis dataKey="km" unit={unit==='mi'?' mi':' km'} tick={{ fill: '#85948f', fontSize: 10 }} axisLine={false} tickLine={false} /><YAxis unit=" m" tick={{ fill: '#85948f', fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ background: '#121b20', border: '1px solid #2a383d', borderRadius: 8, color: '#eaf0ed' }} /><Line dataKey="elevation" type="monotone" stroke="#e9e3d2" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
        </LineChart></ResponsiveContainer>
      </section>
    </div>

    <div className="panel-card report-attention">
      <span className="eyebrow">TRAMOS A REVISAR</span>
      <div><ShieldAlert size={17} /><p><b>Paso expuesto · 10:00–11:00</b><br />El escenario simulado señala viento creciente y temperatura baja en altura. Lleva capas térmicas y verifica las condiciones observadas antes de continuar.</p></div>
      <div><Wind size={17} /><p><b>Laguna alta · 11:00–12:00</b><br />La humedad relativa sube en el escenario de muestra. La aplicación no calcula lluvia, visibilidad, tormentas ni riesgo de avalancha.</p></div>
    </div>

    <div className="report-footer-actions">
      <button className="quiet-action" onClick={() => onNavigate('inicio')}><ArrowLeft size={14} />Volver al mapa</button>
      <button className="primary-action" onClick={() => onNavigate('windows')}>Comparar otro horario <ArrowRight size={14} /></button>
    </div>
    <Disclaimer />
  </div>
}
