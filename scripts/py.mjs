// Cross-platform helper for the Python backend (Windows uses .venv/Scripts, others .venv/bin).
// Usage: node scripts/py.mjs setup | personas | seed | api | test | setup-browser | check-browser | check-a11y
// MITUS_PYTHON=<path> picks the interpreter used to create the venv (default: python / python3).
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const backend = join(import.meta.dirname, "..", "backend");
const venv = join(backend, ".venv");
const py = process.platform === "win32" ? join(venv, "Scripts", "python.exe") : join(venv, "bin", "python");

function run(cmd, args) {
  const r = spawnSync(cmd, args, { cwd: backend, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const task = process.argv[2];
if (task === "setup") {
  if (!existsSync(py)) {
    const sys = process.env.MITUS_PYTHON || (process.platform === "win32" ? "python" : "python3");
    console.log(`Creating virtualenv in ${venv}`);
    run(sys, ["-m", "venv", ".venv"]);
  }
  run(py, ["-m", "pip", "install", "-q", "-r", "requirements.txt"]);
  run(py, [join("..", "scripts", "generate_personas.py")]);
  run(py, ["seed.py"]);
} else if (task === "personas") {
  run(py, [join("..", "scripts", "generate_personas.py")]);
} else if (task === "seed") {
  run(py, ["seed.py"]);
} else if (task === "api") {
  run(py, ["-m", "uvicorn", "main:app", "--port", "8000"]);
} else if (task === "setup-browser") {
  run(py, ["-m", "pip", "install", "-q", "-r", "requirements-dev.txt"]);
  run(py, ["-m", "playwright", "install", "chromium"]);
} else if (task === "check-browser") {
  run(py, [join("..", "scripts", "screenshots.py")]);
} else if (task === "check-a11y") {
  run(py, [join("..", "scripts", "a11y_check.py")]);
} else if (task === "test") {
  run(py, ["-m", "pytest", "-q", ...process.argv.slice(3)]);
} else {
  console.error("usage: node scripts/py.mjs setup|personas|seed|api|test|setup-browser|check-browser|check-a11y");
  process.exit(2);
}
