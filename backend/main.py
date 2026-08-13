from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from analyze import analyze_link
from download_service import cancel_job, get_job, start_audio, start_video
from use_types import meta_data, download_target

app = FastAPI(title="ytmp3")

# ponytail: wide-open CORS, fine for a localhost-only tool. Narrow allow_origins if this ships.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# POST, not GET: browsers cannot send a request body with GET.
@app.post("/analyze")
def metadata(item: meta_data):
    try:
        data = analyze_link(str(item.url))
    except ValueError as err:
        raise HTTPException(status_code=400, detail=f"Invalid data: {err}")
    except Exception as err:
        raise HTTPException(status_code=502, detail=f"Failed to fetch metadata: {err}")

    return {"url": str(item.url), "info": data}


@app.post("/download/video")
def download_video(item: download_target):
    return {"job_id": start_video(str(item.url), item.path, item.quality)}


@app.post("/download/audio")
def download_audio(item: download_target):
    return {"job_id": start_audio(str(item.url), item.path, item.quality)}


# ponytail: polled by the UI every ~400ms. Move to SSE only if the polling shows up in a profile.
@app.get("/jobs/{job_id}")
def job_status(job_id: str):
    job = get_job(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="No such job")
    return job


@app.post("/jobs/{job_id}/cancel")
def job_cancel(job_id: str):
    if not cancel_job(job_id):
        raise HTTPException(status_code=409, detail="Job already finished or unknown")
    return {"cancelling": job_id}


@app.post("/pick-folder")
def pick_folder():
    """Open a native folder dialog on the machine running the backend.

    A browser picker can't be used here: it hands back a sandboxed handle, not a
    filesystem path the backend can write to. Only sane because this runs locally.
    """
    import tkinter as tk
    from tkinter import filedialog

    try:
        root = tk.Tk()
        root.withdraw()
        root.attributes("-topmost", True)
        path = filedialog.askdirectory(title="Choose download folder")
        root.destroy()
    except Exception as err:
        raise HTTPException(status_code=500, detail=f"Could not open folder dialog: {err}")

    return {"path": path or None}
