import type { Info } from '../api'

function hms(secs: number | null) {
  if (secs == null) return null
  const pad = (n: number) => String(n).padStart(2, '0')
  const h = Math.floor(secs / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = Math.floor(secs % 60)
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

export default function VideoCard({ info, loading }: { info: Info | null; loading: boolean }) {
  if (loading) {
    return (
      <div className="panel flex items-center gap-4 p-3">
        <div className="skeleton h-[76px] w-[135px] shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <div className="skeleton h-4 w-4/5" />
          <div className="skeleton h-3 w-2/5" />
          <div className="skeleton h-3 w-3/5" />
        </div>
      </div>
    )
  }

  if (!info) {
    return (
      <div className="panel flex items-center justify-center border-dashed p-7 text-center text-sm text-(--muted)">
        Paste a link above and the video details show up here.
      </div>
    )
  }

  const duration = hms(info.Duration)

  return (
    <div className="rise panel flex items-center gap-4 p-3">
      <div className="relative h-[76px] w-[135px] shrink-0 overflow-hidden rounded-md bg-(--panel-2)">
        {info.Thumbnail && (
          <img src={info.Thumbnail} alt="" className="h-full w-full object-cover" />
        )}
        {duration && (
          <span className="absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1.5 py-0.5 font-(family-name:--mono) text-[11px] leading-none text-white">
            {duration}
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="truncate text-[15px]" title={info.Title ?? ''}>
          {info.Title ?? 'Untitled'}
        </h2>
        <p className="flex items-center gap-2 truncate text-sm">
          {info.IsPlaylist && (
            <span
              className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              Playlist{info.Count ? ` · ${info.Count} items` : ''}
            </span>
          )}
          <span className="truncate">{info.Uploader}</span>
        </p>
        {info.Format && (
          <p
            className="truncate font-(family-name:--mono) text-[11px] text-(--muted)"
            title={info.Format}
          >
            {info.Format}
          </p>
        )}
      </div>
    </div>
  )
}
