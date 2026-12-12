"""Shared helpers for the browser scripts (check, walkthrough, demo recording).

`app_servers()` seeds a throwaway SQLite DB, starts its own API + Vite dev server on free
ports and yields the base URL; the demo DB in backend/data/ is never touched.
`save_webp()` stores a screenshot as WebP under a size budget (default 100 KB).
"""
from __future__ import annotations

import io
import os
import socket
import subprocess
import tempfile
import time
import urllib.request
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

ROOT = Path(__file__).resolve().parent.parent
BACKEND, FRONTEND = ROOT / "backend", ROOT / "frontend"
VENV_PY = BACKEND / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _wait_for(url: str, proc: subprocess.Popen, timeout: float = 90) -> None:
    end = time.time() + timeout
    while time.time() < end:
        if proc.poll() is not None:
            raise RuntimeError(f"server exited early while waiting for {url}")
        try:
            urllib.request.urlopen(url, timeout=2)
            return
        except Exception:
            time.sleep(0.5)
    raise TimeoutError(url)


@contextmanager
def app_servers() -> Iterator[str]:
    if not VENV_PY.exists():
        raise SystemExit("Backend venv missing: run `npm run setup` first.")
    api_port, web_port = free_port(), free_port()
    procs: list[subprocess.Popen] = []
    with tempfile.TemporaryDirectory() as tmp:
        env = {**os.environ, "MITUS_DB": str(Path(tmp) / "check.db"),
               "API_PROXY_TARGET": f"http://127.0.0.1:{api_port}"}
        try:
            subprocess.run([str(VENV_PY), "seed.py"], cwd=BACKEND, env=env, check=True, stdout=subprocess.DEVNULL)
            procs.append(subprocess.Popen(
                [str(VENV_PY), "-m", "uvicorn", "main:app", "--port", str(api_port), "--log-level", "warning"],
                cwd=BACKEND, env=env))
            procs.append(subprocess.Popen(
                ["node", str(FRONTEND / "node_modules" / "vite" / "bin" / "vite.js"),
                 "--port", str(web_port), "--strictPort", "--logLevel", "warn"],
                cwd=FRONTEND, env=env))
            _wait_for(f"http://127.0.0.1:{api_port}/patients", procs[0])
            _wait_for(f"http://localhost:{web_port}/", procs[1])
            yield f"http://localhost:{web_port}"
        finally:
            for p in procs:
                p.terminate()
            for p in procs:
                try:
                    p.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    p.kill()


def save_webp(png: bytes, path: Path, max_kb: int = 100, max_width: int | None = None) -> int:
    """Save PNG bytes as WebP under `max_kb`: lower the quality first, then scale down. Returns bytes."""
    from PIL import Image

    img = Image.open(io.BytesIO(png)).convert("RGB")
    if max_width and img.width > max_width:
        img = img.resize((max_width, round(img.height * max_width / img.width)), Image.LANCZOS)
    path.parent.mkdir(parents=True, exist_ok=True)
    while True:
        for q in (82, 72, 62, 52, 42):
            buf = io.BytesIO()
            img.save(buf, "WEBP", quality=q, method=6)
            if buf.tell() <= max_kb * 1024:
                path.write_bytes(buf.getvalue())
                return buf.tell()
        img = img.resize((int(img.width * 0.85), int(img.height * 0.85)), Image.LANCZOS)


def contrast_ratio(fg: str, bg: str) -> float:
    """WCAG contrast ratio of two CSS rgb()/rgba() strings."""
    def lum(css: str) -> float:
        nums = [float(x) for x in css[css.index("(") + 1:css.index(")")].replace("/", ",").split(",")[:3]]
        def ch(c: float) -> float:
            c /= 255
            return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
        r, g, b = (ch(c) for c in nums)
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
    a, b = sorted((lum(fg), lum(bg)), reverse=True)
    return round((a + 0.05) / (b + 0.05), 2)
