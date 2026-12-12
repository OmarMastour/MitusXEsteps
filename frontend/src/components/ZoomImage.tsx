import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Maximize2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Screenshot thumbnail that pops out above the page, large and whole, when hovered (mouse)
 * or clicked / pressed with Enter (touch and keyboard). Esc, a click or moving away closes it.
 */
export function ZoomImage({ src, alt, width, height, className, crop = false }: {
  src: string; alt: string; width?: number; height?: number; className?: string; crop?: boolean;
}) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hover || pinned;

  useEffect(() => {
    if (!pinned) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPinned(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pinned]);

  return (
    <>
      <button
        type="button"
        aria-label={`Enlarge: ${alt}`}
        aria-expanded={open}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
        onPointerLeave={() => setHover(false)}
        onClick={() => { setHover(false); setPinned((p) => !p); }}
        className={cn("group relative block w-full cursor-zoom-in overflow-hidden rounded-lg border bg-muted",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}
      >
        <img src={src} alt={alt} width={width} height={height} loading="lazy" draggable={false}
          className={cn("w-full", crop ? "h-full object-cover object-top" : "h-auto object-contain")} />
        <span className="absolute right-2 bottom-2 flex size-8 items-center justify-center rounded-full bg-card/90 text-foreground shadow opacity-80 group-hover:opacity-100" aria-hidden>
          <Maximize2 className="size-4" />
        </span>
      </button>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              key="zoom"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
              className={cn("fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-6 backdrop-blur-[2px]",
                pinned ? "cursor-zoom-out" : "pointer-events-none")}
              onClick={() => setPinned(false)}
              role={pinned ? "dialog" : undefined}
              aria-label={pinned ? alt : undefined}
            >
              <motion.img
                src={src} alt="" aria-hidden
                initial={{ scale: 0.9, y: 8 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95 }}
                transition={{ duration: 0.18, ease: "easeOut" }}
                className="max-h-[88vh] max-w-[92vw] rounded-xl border bg-card object-contain shadow-2xl"
              />
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
