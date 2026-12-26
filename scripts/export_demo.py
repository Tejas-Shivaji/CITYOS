"""Run from backend with PYTHONPATH=. after building the replay frontend."""
import os, json, tempfile
from pathlib import Path

with tempfile.TemporaryDirectory() as tmp:
    os.environ["DATABASE_URL"] = "sqlite:///" + Path(tmp, "demo.db").as_posix()
    os.environ["GEMINI_API_KEY"] = ""
    from app.main import app
    from fastapi.testclient import TestClient
    from app.database import engine
    with TestClient(app) as client:
        city = client.get("/api/city").raise_for_status().json()
        frames = [client.post("/api/simulation/step", json={"steps": 4}).raise_for_status().json() for _ in range(12)]
        assert all("traffic" in f for f in frames)
        out = Path(__file__).resolve().parents[1] / "frontend/dist/pages/replay.json"
        out.write_text(json.dumps(dict(city=city, frames=frames), separators=(",", ":")), encoding="utf8")
    engine.dispose()
