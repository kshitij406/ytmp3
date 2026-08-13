from pydantic import BaseModel, HttpUrl


# HttpUrl validates that the string is a real URL before yt-dlp ever sees it.
class meta_data(BaseModel):
    url: HttpUrl


class download_target(BaseModel):
    url: HttpUrl
    path: str
    # Audio: mp3 bitrate ("128" | "192" | "320").
    # Video: max height ("480" | "720" | "1080" | "1440" | "2160") or "best".
    quality: str | None = None
