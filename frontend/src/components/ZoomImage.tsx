import { useState } from "react";
import { cn } from "@/lib/utils";

/** Screenshot that zooms 2× under the pointer on hover (desktop). Touch and keyboard users see the plain image. */
export function ZoomImage({ src, alt, width, height, className }: {
  src: string; alt: string; width?: number; height?: number; className?: string;
}) {
  const [origin, setOrigin] = useState("50% 0%");
  const [zoom, setZoom] = useState(false);
  return (
    <div
      className={cn("relative w-full cursor-zoom-in overflow-hidden rounded-lg border bg-muted", className)}
      onPointerEnter={(e) => e.pointerType === "mouse" && setZoom(true)}
      onPointerLeave={() => setZoom(false)}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`);
      }}
    >
      <img src={src} alt={alt} width={width} height={height} loading="lazy" draggable={false}
        style={{ transformOrigin: origin, transform: zoom ? "scale(2)" : "scale(1)" }}
        className="h-full w-full object-cover object-top transition-transform duration-200 ease-out motion-reduce:transition-none" />
    </div>
  );
}
