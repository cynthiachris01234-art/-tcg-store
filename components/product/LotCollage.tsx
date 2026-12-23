/* eslint-disable @next/next/no-img-element */

// A grid of the actual products inside a mixed lot or bundle, so customers can
// see at a glance that it contains several different sets.
export function LotCollage({
  images, max = 4, className = '', label,
}: { images: string[]; max?: number; className?: string; label?: string }) {
  const list = images.filter(Boolean);
  if (!list.length) return null;
  // 2×2 for small lots, 3×3 for big ones; the last tile shows "+N more".
  const cells = Math.min(max, list.length <= 4 ? 4 : 9);
  const cols = cells <= 4 ? 'grid-cols-2' : 'grid-cols-3';
  const shown = list.slice(0, cells);
  const extra = list.length - shown.length;

  return (
    <div className={`relative w-full h-full grid ${cols} gap-1.5 p-2 ${className}`}>
      {shown.map((src, i) => {
        const isLast = i === shown.length - 1 && extra > 0;
        return (
          <div key={i} className="relative bg-black/30 rounded-lg overflow-hidden flex items-center justify-center">
            <img src={src} alt={label ? `${label} product ${i + 1}` : `Sealed product ${i + 1}`} loading="lazy" decoding="async" className="w-full h-full object-contain p-1" />
            {isLast && (
              <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                <span className="text-white font-black text-lg">+{extra + 1}</span>
              </div>
            )}
          </div>
        );
      })}
      {label && (
        <span className="absolute bottom-3 left-1/2 -translate-x-1/2 badge bg-black/80 text-white border border-white/20 text-[10px] whitespace-nowrap">
          {label}
        </span>
      )}
    </div>
  );
}
