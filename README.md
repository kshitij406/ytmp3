# ytmp3

A local web front end for [yt-dlp](https://github.com/yt-dlp/yt-dlp). Paste a YouTube link
or playlist, pick a quality and a folder, and pull it down as MP3 or video — with live
progress and a working cancel button.

Both halves run on your own machine: the FastAPI backend does the downloading, so the
"save to" folder is a real path on that machine, not a browser download.

## Features

- Video details (thumbnail, channel, duration, format) appear as soon as a link is pasted
- Whole playlists, saved into a subfolder named after the playlist
- MP3 at 128/192/320 kbps, or video capped at 480p–4K
- Live progress: percent, speed, ETA, and playlist position
- Cancel mid-download
- Native folder picker, opened by the backend
- Light and dark themes

## Requirements

- Python 3.10+
- Node 18+
- [ffmpeg](https://ffmpeg.org/) on `PATH` (required for MP3 conversion)

## Running it

Backend:

```bash
cd backend
python -m venv venv
venv/Scripts/activate        # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --port 8000
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Point the UI at a different backend with
`VITE_API_URL=http://host:port` in `frontend/.env.local`.

## API

| Method | Path                | Purpose                                       |
| ------ | ------------------- | --------------------------------------------- |
| POST   | `/analyze`          | Metadata for a video or playlist              |
| POST   | `/download/audio`   | Start an MP3 job, returns `{job_id}`          |
| POST   | `/download/video`   | Start a video job, returns `{job_id}`         |
| GET    | `/jobs/{id}`        | Job status, percent, speed, ETA, playlist pos |
| POST   | `/jobs/{id}/cancel` | Cancel a running job                          |
| POST   | `/pick-folder`      | Open a native folder dialog on the backend    |

## Cookies

Some videos are age-gated or throttled. Export your YouTube cookies to
`backend/www.youtube.com_cookies.txt` and the audio downloader picks them up
automatically. **That file is a live session credential — it is gitignored, keep it that
way.**

## Notes

- Job state is in-memory and single-process; restarting the backend forgets running jobs.
- On a video download the bar fills twice, once for the video stream and once for audio.
- CORS is wide open because this is meant to run on localhost. Narrow it before exposing it.
