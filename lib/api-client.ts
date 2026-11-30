const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '')

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const base = API_URL || ''
  const response = await fetch(`${base}/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  })
  if (!response.ok) throw new Error(`AndesWindow API ${response.status}`)
  return response.json() as Promise<T>
}

export const API_MODE = API_URL ? 'api' : 'demo'
