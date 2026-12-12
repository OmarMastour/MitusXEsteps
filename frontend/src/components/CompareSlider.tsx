import { ZoomImage } from "@/components/ZoomImage";

/**
 * Before/after shown side by side. The two screenshots are different screens (a long page vs one step),
 * so overlaying them with a divider would not line up; side by side they can be read at a glance.
 * Hover either picture to zoom in.
 */
export function CompareSlider({ before, after, label }: { before: string; after: string; label: string }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {([["Before", before, "bg-foreground/85 text-background"], ["After", after, "bg-primary text-primary-foreground"]] as const).map(([tag, src, cls]) => (
        <div key={tag} className="flex flex-col gap-2">
          <span className={`self-start rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{tag}</span>
          <ZoomImage src={src} alt={`${tag}: ${label}`} width={821} height={1181} className="aspect-[821/1181]" crop />
        </div>
      ))}
    </div>
  );
}
