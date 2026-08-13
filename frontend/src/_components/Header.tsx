export type Theme = 'system' | 'light' | 'dark'

const NEXT: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' }

export default function Header({
  theme,
  onThemeChange,
}: {
  theme: Theme
  onThemeChange: (t: Theme) => void
}) {
  return (
    <header className="sticky top-0 z-10 border-b border-(--border) bg-(--bg)/85 backdrop-blur">
      <div className="mx-auto flex w-full max-w-xl items-center justify-between px-5 py-3">
        <div className="flex items-center gap-2.5">
          <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="var(--accent)" opacity="0.14" />
            <g
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M16 6.5v11" />
              <path d="M10.8 12.8 16 18l5.2-5.2" />
              <path d="M8.5 24h15" />
            </g>
          </svg>
          <span className="font-semibold tracking-tight text-(--text-h)">ytmp3</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden font-(family-name:--mono) text-xs text-(--muted) sm:inline">
            yt-dlp &middot; local
          </span>
          <button
            className="btn h-9 w-9 p-0!"
            onClick={() => onThemeChange(NEXT[theme])}
            title={`Theme: ${theme} — click for ${NEXT[theme]}`}
            aria-label={`Theme: ${theme}. Switch to ${NEXT[theme]}.`}
          >
            <ThemeIcon theme={theme} />
          </button>
        </div>
      </div>
    </header>
  )
}

function ThemeIcon({ theme }: { theme: Theme }) {
  const stroke = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }

  if (theme === 'light') {
    return (
      <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
        <g {...stroke}>
          <circle cx="10" cy="10" r="3.6" />
          <path d="M10 2.4v1.8M10 15.8v1.8M2.4 10h1.8M15.8 10h1.8M4.6 4.6l1.3 1.3M14.1 14.1l1.3 1.3M15.4 4.6l-1.3 1.3M5.9 14.1l-1.3 1.3" />
        </g>
      </svg>
    )
  }

  if (theme === 'dark') {
    return (
      <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
        <path d="M16 12.4A6.8 6.8 0 0 1 7.6 4a6.9 6.9 0 1 0 8.4 8.4Z" {...stroke} />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
      <g {...stroke}>
        <rect x="2.5" y="4" width="15" height="10" rx="1.6" />
        <path d="M7 17h6" />
      </g>
    </svg>
  )
}
