import { useEffect, useRef, useState } from 'react'
import Header, { type Theme } from './_components/Header.tsx'
import ProgressPanel from './_components/ProgressPanel.tsx'
import VideoCard from './_components/VideoCard.tsx'
import {
  analyze,
  cancelJob,
  getJob,
  pickFolder,
  QUALITIES,
  startDownload,
  type Info,
  type Job,
  type Kind,
} from './api'

const PATH_KEY = 'ytmp3:path'
const THEME_KEY = 'ytmp3:theme'

function isActive(job: Job | null) {
  return job?.status === 'starting' || job?.status === 'downloading' || job?.status === 'converting'
}

export default function App() {
  const [url, setUrl] = useState('')
  const [path, setPath] = useState(() => localStorage.getItem(PATH_KEY) ?? '')
  const [kind, setKind] = useState<Kind>('audio')
  const [quality, setQuality] = useState('192')
  const [info, setInfo] = useState<Info | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [job, setJob] = useState<Job | null>(null)
  const [jobId, setJobId] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [browsing, setBrowsing] = useState(false)
  const [error, setError] = useState('')
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem(THEME_KEY) as Theme | null) ?? 'system',
  )
  // Bumped to force a re-analyze of the same URL when the button is pressed.
  const [analyzeNonce, setAnalyzeNonce] = useState(0)
  const urlRef = useRef<HTMLInputElement>(null)

  useEffect(() => localStorage.setItem(PATH_KEY, path), [path])

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme)
    // No attribute at all = follow the OS, which is what the CSS expects.
    if (theme === 'system') delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = theme
  }, [theme])

  // Fetch details as soon as a URL is typed or pasted, so they are on screen
  // before the download button becomes usable. Debounced; stale requests abort.
  useEffect(() => {
    setInfo(null)
    setError('')
    if (!/^https?:\/\/\S+$/.test(url.trim())) {
      setAnalyzing(false)
      return
    }

    const ctrl = new AbortController()
    const timer = setTimeout(async () => {
      setAnalyzing(true)
      try {
        const data = await analyze(url.trim(), ctrl.signal)
        setInfo(data.info)
      } catch (err) {
        if (ctrl.signal.aborted) return
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!ctrl.signal.aborted) setAnalyzing(false)
      }
    }, 500)

    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [url, analyzeNonce])

  // ponytail: poll while a job runs. Swap for SSE only if 400ms polling ever costs something.
  useEffect(() => {
    if (!jobId) return
    const ctrl = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    let stopped = false

    const tick = async () => {
      try {
        const next = await getJob(jobId, ctrl.signal)
        if (stopped) return
        setJob(next)
        if (isActive(next)) {
          timer = setTimeout(tick, 400)
        } else {
          setJobId(null)
          setCancelling(false)
        }
      } catch (err) {
        if (stopped || ctrl.signal.aborted) return
        setError(err instanceof Error ? err.message : String(err))
        setJobId(null)
        setCancelling(false)
      }
    }
    tick()

    return () => {
      stopped = true
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [jobId])

  function chooseKind(next: Kind) {
    setKind(next)
    setQuality(next === 'audio' ? '192' : 'best')
  }

  async function download() {
    setError('')
    setJob(null)
    try {
      const { job_id } = await startDownload(kind, url.trim(), path.trim(), quality)
      setJobId(job_id)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  async function cancel() {
    if (!job) return
    setCancelling(true)
    try {
      await cancelJob(job.id)
    } catch (err) {
      setCancelling(false)
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  async function browse() {
    setBrowsing(true)
    try {
      const { path: picked } = await pickFolder()
      if (picked) setPath(picked)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBrowsing(false)
    }
  }

  const running = isActive(job)
  const canDownload = info !== null && path.trim() !== '' && !running

  return (
    <>
      <Header theme={theme} onThemeChange={setTheme} />

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-5 pt-8 pb-16">
        <div className="mb-1">
          <h1 className="text-[28px] leading-tight">Save a video or its audio</h1>
          <p className="mt-1.5 text-sm">
            Paste a link, pick a folder, and pull it down with yt-dlp.
          </p>
        </div>

        {/* URL */}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            setAnalyzeNonce((n) => n + 1)
          }}
        >
          <div className="relative flex-1">
            <input
              ref={urlRef}
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              aria-label="Video URL"
              spellCheck={false}
              className="field pr-11"
            />
            {url && (
              <button
                type="button"
                aria-label="Clear URL"
                onClick={() => {
                  setUrl('')
                  urlRef.current?.focus()
                }}
                className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-(--muted) transition-colors hover:bg-(--panel-2) hover:text-(--text-h)"
              >
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                  <path
                    d="M4 4l8 8M12 4l-8 8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            )}
          </div>
          <button type="submit" className="btn" disabled={!url.trim() || analyzing}>
            {analyzing ? (
              <>
                <Spinner /> Analyzing
              </>
            ) : (
              <>
                <SearchIcon /> Analyze
              </>
            )}
          </button>
        </form>

        <VideoCard info={info} loading={analyzing} />

        {/* Format + quality */}
        <div className="grid gap-3 sm:grid-cols-[1fr_11rem]">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium tracking-wide text-(--muted) uppercase">
              Format
            </span>
            <div className="seg">
              <span
                className="seg-thumb"
                style={{
                  left: '4px',
                  width: 'calc((100% - 10px) / 2)',
                  transform: kind === 'video' ? 'translateX(calc(100% + 2px))' : 'translateX(0)',
                }}
              />
              <button
                className="seg-btn"
                aria-pressed={kind === 'audio'}
                onClick={() => chooseKind('audio')}
                disabled={running}
              >
                MP3
              </button>
              <button
                className="seg-btn"
                aria-pressed={kind === 'video'}
                onClick={() => chooseKind('video')}
                disabled={running}
              >
                Video
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium tracking-wide text-(--muted) uppercase">
              Quality
            </span>
            <div className="relative">
              <select
                value={quality}
                onChange={(e) => setQuality(e.target.value)}
                aria-label="Quality"
                disabled={running}
                className="field cursor-pointer appearance-none pr-9"
              >
                {QUALITIES[kind].map((q) => (
                  <option key={q.value} value={q.value}>
                    {q.label}
                  </option>
                ))}
              </select>
              <svg
                viewBox="0 0 16 16"
                className="pointer-events-none absolute top-1/2 right-3 h-3.5 w-3.5 -translate-y-1/2 text-(--muted)"
                aria-hidden="true"
              >
                <path
                  d="m4 6.5 4 4 4-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Folder */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium tracking-wide text-(--muted) uppercase">
            Save to
          </span>
          <div className="flex gap-2">
            <input
              value={path}
              onChange={(e) => setPath(e.target.value)}
              placeholder="Choose a folder…"
              aria-label="Destination folder"
              spellCheck={false}
              disabled={running}
              className="field font-(family-name:--mono) text-sm"
            />
            <button className="btn" onClick={browse} disabled={browsing || running}>
              {browsing ? (
                <>
                  <Spinner /> Waiting…
                </>
              ) : (
                <>
                  <FolderIcon /> Browse
                </>
              )}
            </button>
          </div>
          <p className="text-xs text-(--muted)">
            Folder on the machine running the backend — the dialog opens there.
          </p>
        </div>

        <button className="btn btn-primary btn-lg mt-1" onClick={download} disabled={!canDownload}>
          {running ? (
            <>
              <Spinner /> Downloading…
            </>
          ) : (
            <>
              <DownloadIcon />
              {kind === 'audio' ? 'Download MP3' : 'Download video'}
            </>
          )}
        </button>

        {job && (
          <ProgressPanel
            job={job}
            cancelling={cancelling}
            onCancel={cancel}
            onDismiss={() => setJob(null)}
          />
        )}

        {error && (
          <p
            className="rise panel px-3.5 py-3 text-sm"
            style={{ color: 'var(--danger)', background: 'var(--danger-soft)', borderColor: 'transparent' }}
            role="alert"
          >
            {error}
          </p>
        )}
      </main>
    </>
  )
}

function Spinner() {
  return (
    <svg viewBox="0 0 16 16" className="spin h-4 w-4" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.25" />
      <path
        d="M8 1.5a6.5 6.5 0 0 1 6.5 6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 2v8" />
        <path d="M4.5 6.5 8 10l3.5-3.5" />
        <path d="M3 13h10" />
      </g>
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
        <circle cx="7.2" cy="7.2" r="4.4" />
        <path d="m10.6 10.6 3 3" />
      </g>
    </svg>
  )
}

function FolderIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden="true">
      <path
        d="M1.75 4.25c0-.55.45-1 1-1h3.1c.3 0 .58.13.77.36l.76.9h5.87c.55 0 1 .45 1 1v6.24c0 .55-.45 1-1 1H2.75c-.55 0-1-.45-1-1V4.25Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  )
}
