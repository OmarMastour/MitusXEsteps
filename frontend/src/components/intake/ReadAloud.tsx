import { useEffect, useState } from "react";
import { Volume2, Square } from "lucide-react";

/** Reads a question aloud with the browser's built-in speech (Web Speech API): no network, no external service. */
export function ReadAloud({ text, label }: { text: string; label: string }) {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => { if (speaking) window.speechSynthesis?.cancel(); }, [speaking]);
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;

  const toggle = () => {
    const synth = window.speechSynthesis;
    synth.cancel();
    if (speaking) { setSpeaking(false); return; }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-GB";
    u.rate = 0.9;
    u.onend = u.onerror = () => setSpeaking(false);
    synth.speak(u);
    setSpeaking(true);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`${speaking ? "Stop reading" : "Read aloud"}: ${label}`}
      aria-pressed={speaking}
      className="read-aloud inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-input bg-card px-3 text-sm font-medium text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {speaking ? <Square className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
      <span>{speaking ? "Stop" : "Read aloud"}</span>
    </button>
  );
}
