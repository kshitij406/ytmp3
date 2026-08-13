import os
import threading
import uuid

import yt_dlp

COOKIE_FILE = os.path.join(os.path.dirname(__file__), "www.youtube.com_cookies.txt")

# ponytail: in-memory job table, single process. Cleared on restart — fine for a local tool.
# Swap for Redis only if this ever runs more than one worker.
jobs: dict[str, dict] = {}


class Cancelled(Exception):
    """Raised inside a yt-dlp hook to abort an in-flight download."""


def _new_job(url: str, path: str) -> str:
    job_id = uuid.uuid4().hex[:12]
    jobs[job_id] = {
        "id": job_id,
        "url": url,
        "path": path,
        # starting | downloading | converting | done | cancelled | error
        "status": "starting",
        "percent": 0.0,
        "speed": None,
        "eta": None,
        "title": None,
        "message": None,
        # Playlist position, both None for a single video.
        "item": None,
        "items": None,
        "cancel": False,
    }
    return job_id


def _progress_hook(job_id: str):
    def hook(d):
        job = jobs[job_id]
        if job["cancel"]:
            raise Cancelled()
        entry = d.get("info_dict") or {}
        job["item"] = entry.get("playlist_index") or job["item"]
        job["items"] = entry.get("n_entries") or entry.get("playlist_count") or job["items"]
        if entry.get("title"):
            job["title"] = entry["title"]

        if d["status"] == "downloading":
            # ponytail: video and audio are separate streams, so the bar fills twice on
            # /download/video. Weight the streams only if that actually annoys you.
            # The bar is per-file; `item`/`items` carry playlist position.
            total = d.get("total_bytes") or d.get("total_bytes_estimate")
            done = d.get("downloaded_bytes") or 0
            job["status"] = "downloading"
            job["percent"] = round(done / total * 100, 1) if total else 0.0
            job["speed"] = d.get("speed")
            job["eta"] = d.get("eta")
        elif d["status"] == "finished":
            job["percent"] = 100.0
            job["status"] = "converting"
            job["speed"] = None
            job["eta"] = None

    return hook


def _postprocessor_hook(job_id: str):
    def hook(d):
        if jobs[job_id]["cancel"]:
            raise Cancelled()
        if d["status"] == "started":
            jobs[job_id]["status"] = "converting"

    return hook


def _run(job_id: str, url: str, opts: dict):
    job = jobs[job_id]
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(url, download=True)
            job["title"] = info.get("title")
        job["status"] = "done"
        job["percent"] = 100.0
        count = job["items"]
        job["message"] = (
            f"Saved {count} items to {job['path']}" if count else f"Saved to {job['path']}"
        )
    except Exception as err:
        # yt-dlp wraps hook exceptions in DownloadError, so trust the flag over the type.
        if job["cancel"]:
            job["status"] = "cancelled"
            job["message"] = "Download cancelled"
        else:
            job["status"] = "error"
            job["message"] = str(err)
    finally:
        job["speed"] = None
        job["eta"] = None


def _start(url: str, path: str, extra: dict) -> str:
    job_id = _new_job(url, path)
    # A slash inside `%(field&…)s` gets sanitized into the filename, so the subfolder
    # has to be decided here. ponytail: URL sniff, which is exact for YouTube — a
    # `list=` URL always downloads as a playlist.
    playlist = "list=" in url or "/playlist" in url
    outtmpl = (
        f"{path}/%(playlist_title)s/%(title)s.%(ext)s" if playlist else f"{path}/%(title)s.%(ext)s"
    )

    opts = {
        **extra,
        "outtmpl": outtmpl,
        "quiet": True,
        "no_warnings": True,
        "noprogress": True,
        "progress_hooks": [_progress_hook(job_id)],
        "postprocessor_hooks": [_postprocessor_hook(job_id)],
        "remote_components": ["ejs:github"],
    }
    threading.Thread(target=_run, args=(job_id, url, opts), daemon=True).start()
    return job_id


def start_video(url: str, path: str, quality: str | None = None) -> str:
    extra = {}
    # quality is a max height; anything else (including "best") lets yt-dlp choose.
    if quality and quality.isdigit():
        extra["format"] = f"bestvideo[height<={quality}]+bestaudio/best[height<={quality}]/best"
    return _start(url, path, extra)


def start_audio(url: str, path: str, quality: str | None = None) -> str:
    extra = {
        "format": "bestaudio/best",
        "postprocessors": [
            {
                "key": "FFmpegExtractAudio",
                "preferredcodec": "mp3",
                "preferredquality": quality if quality and quality.isdigit() else "192",
            }
        ],
    }
    # Optional: yt-dlp only needs cookies for age-gated or throttled videos.
    if os.path.exists(COOKIE_FILE):
        extra["cookiefile"] = COOKIE_FILE
    return _start(url, path, extra)


def get_job(job_id: str) -> dict | None:
    job = jobs.get(job_id)
    if job is None:
        return None
    return {k: v for k, v in job.items() if k != "cancel"}


def cancel_job(job_id: str) -> bool:
    job = jobs.get(job_id)
    if job is None or job["status"] in ("done", "error", "cancelled"):
        return False
    job["cancel"] = True
    return True
