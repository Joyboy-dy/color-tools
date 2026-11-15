import {
  NAMED_COLORS, composite, hexToRgb, oklchToRgbInGamut, rgbToHex, rgbToOklab, rgbToOklch, srgbToLinear,
  type OKLCH, type RGB,
} from './color-utils';

// ── Names ──

/** Closest CSS colour name, measured in OKLab (close to how eyes judge differences). */
export function getColorName(rgb: RGB): { name: string; exact: boolean } {
  const hex = rgbToHex(rgb);
  const target = rgbToOklab(rgb);
  let best = { name: '', exact: false, dist: Infinity };
  for (const [name, value] of Object.entries(NAMED_COLORS)) {
    if (value === hex) return { name, exact: true };
    const lab = rgbToOklab(hexToRgb(value)!);
    const dist = Math.hypot(lab.L - target.L, lab.a - target.a, lab.b - target.b);
    if (dist < best.dist) best = { name, exact: false, dist };
  }
  return { name: best.name, exact: false };
}

// ── WCAG 2 contrast ──

export function relativeLuminance(rgb: RGB): number {
  return 0.2126 * srgbToLinear(rgb.r) + 0.7152 * srgbToLinear(rgb.g) + 0.0722 * srgbToLinear(rgb.b);
}

/**
 * WCAG 2.x contrast ratio. A translucent foreground is first painted over
 * the background, as the browser would.
 */
export function contrastRatio(fg: RGB, bg: RGB): number {
  const solidBg = composite(bg, { r: 255, g: 255, b: 255 });
  const l1 = relativeLuminance(composite(fg, solidBg));
  const l2 = relativeLuminance(solidBg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export const WCAG = { AA: 4.5, AA_LARGE: 3, AAA: 7, AAA_LARGE: 4.5 } as const;

export function getWcagLevel(ratio: number) {
  // Ratios are compared unrounded: 4.49 fails AA even if it displays as 4.5.
  return { aa: ratio >= WCAG.AA, aaLarge: ratio >= WCAG.AA_LARGE, aaa: ratio >= WCAG.AAA, aaaLarge: ratio >= WCAG.AAA_LARGE };
}

/** Displays a ratio without rounding a failing value up to a passing one. */
export function formatRatio(ratio: number): string {
  return `${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`;
}

/**
 * The colour closest to `fg` (same hue and chroma, lightness changed in OKLCH)
 * that reaches `target` against every background. Tries lighter and darker,
 * keeps the smaller change. Null when no lightness works.
 */
export function suggestAccessibleColor(fg: RGB, backgrounds: RGB | RGB[], target: number = WCAG.AA): RGB | null {
  const bgs = Array.isArray(backgrounds) ? backgrounds : [backgrounds];
  const lch = rgbToOklch(fg);
  const passes = (L: number) => bgs.every(bg => contrastRatio(oklchToRgbInGamut({ ...lch, L }), bg) >= target);
  if (passes(lch.L)) return { ...fg };

  const search = (toward: 0 | 1): number | null => {
    if (!passes(toward)) return null;
    // Binary search for the passing lightness nearest to the original.
    let near = lch.L;
    let far: number = toward;
    for (let i = 0; i < 30; i++) {
      const mid = (near + far) / 2;
      if (passes(mid)) far = mid;
      else near = mid;
    }
    return far;
  };
  const candidates = [search(0), search(1)].filter((L): L is number => L !== null);
  if (!candidates.length) return null;
  const L = candidates.reduce((a, b) => (Math.abs(a - lch.L) <= Math.abs(b - lch.L) ? a : b));
  return { ...oklchToRgbInGamut({ ...lch, L }), a: fg.a };
}

// ── Palettes ──

export type PaletteType = 'complementary' | 'analogous' | 'triadic' | 'split-complementary' | 'tetradic';

const HARMONIES: Record<PaletteType, number[]> = {
  complementary: [0, 180],
  analogous: [-30, 0, 30],
  triadic: [0, 120, 240],
  'split-complementary': [0, 150, 210],
  tetradic: [0, 90, 180, 270],
};

/** Hue rotations in OKLCH, so every colour keeps the same perceived lightness. */
export function generatePalette(rgb: RGB, type: PaletteType): RGB[] {
  const lch = rgbToOklch(rgb);
  return HARMONIES[type].map(shift =>
    shift === 0 ? { ...rgb, a: 1 } : oklchToRgbInGamut({ ...lch, h: (lch.h + shift + 360) % 360 }),
  );
}

export const SHADE_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

/** Lightness targets close to Tailwind's default palette. */
const SHADE_LIGHTNESS: Record<(typeof SHADE_STEPS)[number], number> = {
  50: 0.971, 100: 0.936, 200: 0.885, 300: 0.808, 400: 0.704, 500: 0.627, 600: 0.553, 700: 0.484, 800: 0.42, 900: 0.37, 950: 0.268,
};

/**
 * An 11-step scale (50-950) around a colour. Hue is kept, chroma follows the
 * base colour and tapers at both ends so light and dark shades stay clean.
 */
export function generateShades(rgb: RGB): { step: (typeof SHADE_STEPS)[number]; rgb: RGB }[] {
  const base: OKLCH = rgbToOklch(rgb);
  return SHADE_STEPS.map(step => {
    const L = SHADE_LIGHTNESS[step];
    const taper = 1 - Math.abs(L - 0.6) * 1.1;
    return { step, rgb: oklchToRgbInGamut({ L, C: base.C * Math.max(0.25, taper), h: base.h }) };
  });
}
