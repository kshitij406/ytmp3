import type { Job } from '../api'

const LABEL: Record<Job['status'], string> = {
  starting: 'Starting',
  downloading: 'Downloading',
  converting: 'Converting',
  done: 'Done',
  cancelled: 'Cancelled',
  error: 'Failed',
}

function rate(bytesPerSec: number | null) {
  if (!bytesPerSec) return null
  const units = ['B/s', 'KB/s', 'MB/s', 'GB/s']
  let v = bytesPerSec
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toFixed(v >= 100 || i === 0 ? 0 : 1)} ${units[i]}`
}

function eta(secs: number | null) {
  if (secs == null) return null
  if (secs < 60) return `${Math.round(secs)}s left`
  const m = Math.floor(secs / 60)
  const s = Math.round(secs % 60)
  return `${m}m ${String(s).padStart(2, '0')}s left`
}

export default function ProgressPanel({
  job,
  onCancel,
  onDismiss,
  cancelling,
}: {
  job: Job
  onCancel: () => void
  onDismiss: () => void
  cancelling: boolean
}) {
  const active =
    job.status === 'starting' || job.status === 'downloading' || job.status === 'converting'
  // No byte counts during the ffmpeg step, so the bar has nothing honest to show.
  const indeterminate = job.status === 'starting' || job.status === 'converting'
  const tone =
    job.status === 'error' ? 'var(--danger)' : job.status === 'done' ? 'var(--ok)' : 'var(--text-h)'

  return (
    <section className="rise panel panel-lg flex flex-col gap-3 p-4" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {active && (
            <span
              className="pulse-dot h-2 w-2 shrink-0 rounded-full"
              style={{ background: 'var(--accent)' }}
            />
          )}
          <span className="text-sm font-medium" style={{ color: tone }}>
            {LABEL[job.status]}
          </span>
          {job.status === 'downloading' && (
            <span className="font-(family-name:--mono) text-sm text-(--muted)">
              {job.percent.toFixed(1)}%
            </span>
          )}
          {job.items ? (
            <span className="shrink-0 text-sm text-(--muted)">
              item {job.item ?? 1} of {job.items}
            </span>
          ) : null}
        </div>

        {active ? (
          <button
            className="btn btn-danger px-3 py-2 text-sm"
            onClick={onCancel}
            disabled={cancelling}
          >
            {cancelling ? 'Cancelling…' : 'Cancel'}
          </button>
        ) : (
          <button className="btn px-3 py-2 text-sm" onClick={onDismiss}>
            Dismiss
          </button>
        )}
      </div>

      <div className={`bar ${indeterminate ? 'bar-indeterminate' : ''}`}>
        {!indeterminate && (
          <div
            className={`bar-fill ${job.status === 'downloading' ? 'is-live' : ''}`}
            style={{
              width: `${job.status === 'done' ? 100 : job.percent}%`,
              background: job.status === 'error' ? 'var(--danger)' : undefined,
            }}
          />
        )}
      </div>

      <div className="flex min-h-5 items-center justify-between gap-3 font-(family-name:--mono) text-xs text-(--muted)">
        <span className="truncate">{job.message ?? job.title ?? job.url}</span>
        <span className="shrink-0">{[rate(job.speed), eta(job.eta)].filter(Boolean).join(' · ')}</span>
      </div>
    </section>
  )
}
