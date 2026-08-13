import yt_dlp


def analyze_link(url: str):
    ydl_opts = {
        'simulate': True,       # Never download here
        'quiet': True,
        'no_warnings': True,
        'extract_flat': True,   # Playlist entries stay shallow, so this returns fast
    }

    try:
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=False)

            if info.get('_type') == 'playlist':
                entries = [e for e in (info.get('entries') or []) if e]
                return {
                    'Title': info.get('title'),
                    'Duration': sum(e.get('duration') or 0 for e in entries) or None,
                    'Thumbnail': _thumbnail(info) or (_thumbnail(entries[0]) if entries else None),
                    'Uploader': info.get('uploader') or info.get('channel'),
                    'WebPageURL': info.get('webpage_url'),
                    'Format': None,
                    'IsPlaylist': True,
                    'Count': info.get('playlist_count') or len(entries) or None,
                }

            return {
                'Title': info.get('title'),
                'Duration': info.get('duration'),
                'Thumbnail': _thumbnail(info),
                'Uploader': info.get('uploader'),
                'WebPageURL': info.get('webpage_url'),
                'Format': info.get('format'),
                'IsPlaylist': False,
                'Count': None,
            }

    except yt_dlp.utils.DownloadError as e:
        # Raise so main.py returns a 4xx instead of a 200 carrying an error string.
        raise ValueError(f"Link cannot be parsed by yt-dlp: {e}")


def _thumbnail(entry: dict) -> str | None:
    """Flat playlist entries carry a `thumbnails` list instead of `thumbnail`."""
    if entry.get('thumbnail'):
        return entry['thumbnail']
    thumbs = entry.get('thumbnails') or []
    return thumbs[-1].get('url') if thumbs else None
