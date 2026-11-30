export const PALETTE = {
  ink: '#1C2B24',
  card: '#F8FAF6',
  muted: '#5E6E64',
  line: '#D3DAD2',
  accent: '#E8590C',
  rain: '#2F6FB0',
}

export function fitCanvas(cv: HTMLCanvasElement) {
  const r = cv.getBoundingClientRect()
  const d = window.devicePixelRatio || 1
  cv.width = Math.max(1, Math.round(r.width * d))
  cv.height = Math.max(1, Math.round(r.height * d))
  const c = cv.getContext('2d') as CanvasRenderingContext2D
  c.setTransform(d, 0, 0, d, 0, 0)
  return { c, w: r.width, h: r.height }
}
