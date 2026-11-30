'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, Bookmark, Check, ChevronDown, CircleHelp, Clock3, CloudSun, Compass, Cpu, Globe2, Layers2, Menu, Moon, Mountain, PanelLeftClose, PanelLeftOpen, Route, Settings2, ShieldCheck, Sun, Wind, X } from 'lucide-react'
import { routes, navSections } from '@/lib/andes-demo'
import { cn } from '@/lib/utils'
import { Compare, Expeditions, Explorer, Model, Overview, Planner, Windows } from './panels'
import { ExpeditionReport } from './expedition-report'

const icons = { Compass, Wind, Route, Clock3, Layers2, Bookmark, Cpu }
const en: Record<string,string> = {inicio:'Overview',mapa:'Weather explorer',planner:'Route planner',windows:'Weather windows',compare:'GFS vs. AI',expeditions:'My expeditions',model:'About the model',analysis:'Expedition report'}

export function AppShell() {
 const [page,setPage]=useState('inicio')
 const [routeId,setRouteId]=useState('laguna69')
 const [savedIds,setSavedIds]=useState<string[]>(['laguna69','paron'])
 const [layer,setLayer]=useState('temperature')
 const [collapsed,setCollapsed]=useState(false)
 const [mobileMenu,setMobileMenu]=useState(false)
 const [dark,setDark]=useState(true)
 const [english,setEnglish]=useState(false)
 const [unit,setUnit]=useState<'km'|'mi'>('km')
 useEffect(()=>{window.scrollTo(0,0);document.documentElement.lang=english?'en':'es'},[page,english])
 const route=useMemo(()=>routes.find(r=>r.id===routeId)??routes[0],[routeId])
 const navigate=useCallback((destination:string)=>{
   if(destination.startsWith('route:')){setRouteId(destination.slice(6));setPage('planner');return}
   setPage(destination);setMobileMenu(false)
 },[])
 const title=english?en[page]:(page==='analysis'?'Informe de expedición':navSections.flatMap(s=>s.items).find(i=>i.id===page)?.label??'Inicio')
 const renderPage=()=>{
  if(page==='mapa')return <Explorer route={route} layer={layer} setLayer={setLayer} unit={unit}/>
  if(page==='planner')return <Planner route={route} setRoute={setRouteId} onNavigate={navigate} unit={unit}/>
  if(page==='windows')return <Windows route={route} onNavigate={navigate}/>
  if(page==='analysis')return <ExpeditionReport route={route} saved={savedIds.includes(route.id)} unit={unit} onSave={()=>setSavedIds(ids=>ids.includes(route.id)?ids.filter(id=>id!==route.id):[...ids,route.id])} onNavigate={navigate}/>
  if(page==='compare')return <Compare route={route}/>
  if(page==='expeditions')return <Expeditions savedIds={savedIds} onRemove={(id)=>setSavedIds(ids=>ids.filter(x=>x!==id))} onSelect={(id)=>{setRouteId(id);setPage('planner')}} unit={unit}/>
  if(page==='model')return <Model/>
  return <Overview route={route} layer={layer} setLayer={setLayer} onRoute={navigate} unit={unit}/>
 }
 return <div className={cn('andes-app',dark?'theme-dark':'theme-light')}>
  <aside className={cn('sidebar',collapsed&&'sidebar-collapsed',mobileMenu&&'sidebar-mobile-open')}>
   <div className="brand-lockup"><div className="brand-mark"><Mountain size={18}/><span/></div>{!collapsed&&<div className="brand-copy"><b>AndesWindow<span>AI</span></b><small>BURROSMX · PUCP 2026</small></div>}<button className="sidebar-collapse" onClick={()=>setCollapsed(!collapsed)} aria-label={collapsed?'Expandir menú':'Colapsar menú'}>{collapsed?<PanelLeftOpen size={15}/>:<PanelLeftClose size={15}/>}</button><button className="mobile-close" onClick={()=>setMobileMenu(false)} aria-label="Cerrar menú"><X size={18}/></button></div>
   <div className="workspace-label">{!collapsed&&'ESPACIO DE TRABAJO'}</div>
   <nav className="side-nav" aria-label="Navegación principal">{navSections.map(section=><div key={section.label} className="nav-group"><span className="nav-group-label">{!collapsed&&section.label}</span>{section.items.map(item=>{const Icon=icons[item.icon as keyof typeof icons];return <button key={item.id} onClick={()=>navigate(item.id)} title={collapsed?item.label:undefined} className={cn('nav-item',page===item.id&&'active')} aria-label={english?en[item.id]:item.label} aria-current={page===item.id?'page':undefined}><Icon size={17}/>{!collapsed&&<><span>{english?en[item.id]:item.label}</span>{item.id==='windows'&&<i className="nav-live-dot"/>}</>}</button>})}</div>)}</nav>
   <div className="sidebar-bottom"><div className="team-card"><div className="team-avatar">B</div>{!collapsed&&<div><b>BurrosMX</b><small>Hackathon IA PUCP</small></div>}{!collapsed&&<ChevronDown size={13}/>}</div><button className="nav-item help-item" title="Ayuda"><CircleHelp size={16}/>{!collapsed&&<span>Centro de ayuda</span>}</button><div className="version-line">{!collapsed&&<>BUILD <b>0.9.26</b><span>·</span> DEMO</>}</div></div>
  </aside>
  {mobileMenu&&<button className="mobile-scrim" aria-label="Cerrar menú" onClick={()=>setMobileMenu(false)}/>}
  <div className="main-shell">
   <header className="topbar"><div className="topbar-left"><button className="mobile-menu-button" aria-label="Abrir menú" onClick={()=>setMobileMenu(true)}><Menu size={18}/></button><div className="breadcrumb"><span>ANDESWINDOW</span><b>/</b><strong>{english?title.toUpperCase():title.toUpperCase()}</strong></div><span className="top-demo"><i/> DEMO</span></div><div className="topbar-right"><div className="model-status"><span className="model-status-dot"/><span>MODELO</span><b>SIMULADO</b></div><span className="updated-at">CICLO DEMOSTRATIVO · NO EN VIVO</span><span className="top-divider"/><button className="top-tool" onClick={()=>setUnit(unit==='km'?'mi':'km')} title="Cambiar unidades"><Settings2 size={15}/><span>{unit.toUpperCase()}</span></button><button className="top-tool" onClick={()=>setEnglish(!english)} title="Cambiar idioma"><Globe2 size={15}/><span>{english?'EN':'ES'}</span></button><button className="theme-button" onClick={()=>setDark(!dark)} aria-label="Cambiar tema">{dark?<Sun size={15}/>:<Moon size={15}/>}</button><div className="user-avatar" title="Equipo BurrosMX">B</div></div></header>
   <main className="page-content"><div className="page-context"><span className="context-location"><span/> CORDILLERA BLANCA, PERÚ</span><span>Lat. -9.45° <i/> Long. -77.48° <i/> Alt. 3.052 m</span></div>{renderPage()}</main>
   <footer className="app-footer"><span>ANDESWINDOW AI <i/> UN PROYECTO DE BURROSMX · HACKATHON IA PUCP 2026</span><span>NO ES UN PRONÓSTICO OPERATIVO <ShieldCheck size={11}/></span></footer>
  </div>
  <nav className="mobile-nav" aria-label="Navegación móvil">{navSections.flatMap(s=>s.items).map(item=>{const Icon=icons[item.icon as keyof typeof icons];return <button key={item.id} onClick={()=>navigate(item.id)} className={page===item.id?'active':''} aria-label={english?en[item.id]:item.label}><Icon size={17}/><span>{english?en[item.id]:item.label}</span></button>})}</nav>
 </div>
}
