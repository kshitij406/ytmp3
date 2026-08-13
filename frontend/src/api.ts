const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

export type Info = {
  Title: string | null
  Duration: number | null
  Thumbnail: string | null
  Uploader: string | null
  WebPageURL: string | null
  Format: string | null
  IsPlaylist: boolean
  Count: number | null
}

export type JobStatus = 'starting' | 'downloading' | 'converting' | 'done' | 'cancelled' | 'error'

export type Job = {
  id: string
  url: string
  path: string
  status: JobStatus
  percent: number
  speed: number | null
  eta: number | null
  title: string | null
  message: string | null
  item: number | null
  items: number | null
}

export type Kind = 'audio' | 'video'

async function request(path: string, init?: RequestInit) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(detail(data) ?? `Request failed (${res.status})`)
  return data
}

// FastAPI errors are {detail: string}, or {detail: [{msg, loc}, ...]} for validation failures.
function detail(data: unknown): string | null {
  if (!data || typeof data !== 'object' || !('detail' in data)) return null
  const d = (data as { detail: unknown }).detail
  if (typeof d === 'string') return d
  if (Array.isArray(d)) return d.map((e) => e?.msg ?? String(e)).join(', ')
  return null
}

export function analyze(url: string, signal?: AbortSignal): Promise<{ info: Info }> {
  return request('/analyze', { method: 'POST', body: JSON.stringify({ url }), signal })
}

export const QUALITIES: Record<Kind, { value: string; label: string }[]> = {
  audio: [
    { value: '320', label: '320 kbps' },
    { value: '192', label: '192 kbps' },
    { value: '128', label: '128 kbps' },
  ],
  video: [
    { value: 'best', label: 'Best available' },
    { value: '2160', label: '2160p · 4K' },
    { value: '1440', label: '1440p' },
    { value: '1080', label: '1080p' },
    { value: '720', label: '720p' },
    { value: '480', label: '480p' },
  ],
}

export function startDownload(
  kind: Kind,
  url: string,
  path: string,
  quality: string,
): Promise<{ job_id: string }> {
  return request(`/download/${kind}`, {
    method: 'POST',
    body: JSON.stringify({ url, path, quality }),
  })
}

export function getJob(id: string, signal?: AbortSignal): Promise<Job> {
  return request(`/jobs/${id}`, { signal })
}

export function cancelJob(id: string): Promise<unknown> {
  return request(`/jobs/${id}/cancel`, { method: 'POST' })
}

/** Opens a native folder dialog on the machine running the backend. */
export function pickFolder(): Promise<{ path: string | null }> {
  return request('/pick-folder', { method: 'POST' })
}
