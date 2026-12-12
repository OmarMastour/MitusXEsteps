import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

const KEY = "mitus.theme";

/** Light/dark switch. The choice is remembered; until then the OS setting applies (see index.html). */
export function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));

  useEffect(() => {
    const root = document.documentElement;
    if (root.classList.contains("dark") === dark) return;
    root.classList.add("theme-transition");
    root.classList.toggle("dark", dark);
    const t = window.setTimeout(() => root.classList.remove("theme-transition"), 250);
    return () => window.clearTimeout(t);
  }, [dark]);

  return (
    <button
      type="button"
      aria-pressed={dark}
      aria-label="Dark mode"
      title={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => { const next = !dark; localStorage.setItem(KEY, next ? "dark" : "light"); setDark(next); }}
      className="inline-flex size-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
    </button>
  );
}
