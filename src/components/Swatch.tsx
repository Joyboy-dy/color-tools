import type { ReactNode } from 'react';
import { formatRgb, type RGB } from '@/lib/color-utils';
import { cn } from '@/lib/utils';

const CHECKER = 'repeating-conic-gradient(#d4d4d4 0% 25%, #fafafa 0% 50%) 50% / 12px 12px';

/** A colour sample; translucent colours show over a checkerboard. */
export function Swatch({ color, className, children }: { color: RGB; className?: string; children?: ReactNode }) {
  return (
    <div className={cn('relative overflow-hidden border border-border', className)} style={{ background: CHECKER }}>
      <div className="absolute inset-0" style={{ backgroundColor: formatRgb(color) }} />
      {children}
    </div>
  );
}
