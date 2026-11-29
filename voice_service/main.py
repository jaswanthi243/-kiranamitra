
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from faster_whisper import WhisperModel
import io

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://kiranamitra-sigma.vercel.app"
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["*"]
)

print("Loading Whisper model...")

model = WhisperModel("tiny", device="cpu", compute_type="int8", cpu_threads=1)

print("Whisper model loaded successfully!")


@app.get("/")
def home():
    return {
        "status": "success",
        "message": "KiranaMitra Whisper is running"
    }


@app.post("/transcribe")
def transcribe(file: UploadFile = File(...)):
    try:
        audio = file.file.read(10 * 1024 * 1024 + 1)

        if not audio or len(audio) > 10 * 1024 * 1024:
            raise HTTPException(
                status_code=400,
                detail="Invalid audio file size"
            )

        segments, info = model.transcribe(
    io.BytesIO(audio),
    beam_size=1,
    vad_filter=True,
    condition_on_previous_text=False,
    initial_prompt="Kirana shop, show stock, billing, inventory, sales, profit, Tata Salt, Amul Milk, rice, sugar, cash, udhaar."
)

        text = " ".join(
            segment.text.strip()
            for segment in segments
        ).strip()

        return {
            "text": text,
            "language": info.language
        }

    except HTTPException:
        raise

    except Exception as e:
        print("Transcription error:", e)
        raise HTTPException(
            status_code=500,
            detail="Audio transcription failed"
        )
