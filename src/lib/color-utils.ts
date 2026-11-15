// Colour conversions between sRGB, HSL, HWB, OKLab and OKLCH, with alpha.

/** sRGB channels 0-255, alpha 0-1 (1 when omitted). */
export interface RGB { r: number; g: number; b: number; a?: number }
export interface HSL { h: number; s: number; l: number }
export interface HWB { h: number; w: number; b: number }
export interface OKLAB { L: number; a: number; b: number }
export interface OKLCH { L: number; C: number; h: number }

export type ColorFormat = 'hex' | 'rgb' | 'hsl' | 'hwb' | 'oklab' | 'oklch';

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
export const round = (v: number, d = 0) => {
  const f = 10 ** d;
  return Math.round(v * f) / f;
};
const alphaOf = (c: { a?: number }) => (c.a === undefined ? 1 : clamp(c.a, 0, 1));

// ── HEX ──
export function hexToRgb(hex: string): RGB | null {
  let h = hex.replace(/^#/, '');
  if (!/^[0-9a-f]+$/i.test(h) || ![3, 4, 6, 8].includes(h.length)) return null;
  if (h.length <= 4) h = [...h].map(c => c + c).join('');
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
  return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? round(n(6) / 255, 3) : 1 };
}

export function rgbToHex(rgb: RGB, withAlpha = false): string {
  const c = (v: number) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0');
  const a = alphaOf(rgb);
  return `#${c(rgb.r)}${c(rgb.g)}${c(rgb.b)}${withAlpha && a < 1 ? c(a * 255) : ''}`;
}

// ── HSL ──
export function rgbToHsl(rgb: RGB): HSL {
  const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100 };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: h * 60, s: s * 100, l: l * 100 };
}

export function hslToRgb(hsl: HSL): RGB {
  const h = (((hsl.h % 360) + 360) % 360) / 360;
  const s = clamp(hsl.s, 0, 100) / 100, l = clamp(hsl.l, 0, 100) / 100;
  if (s === 0) {
    const v = l * 255;
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return { r: hue2rgb(p, q, h + 1 / 3) * 255, g: hue2rgb(p, q, h) * 255, b: hue2rgb(p, q, h - 1 / 3) * 255 };
}

// ── HWB ──
export function rgbToHwb(rgb: RGB): HWB {
  const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
  return { h: rgbToHsl(rgb).h, w: Math.min(r, g, b) * 100, b: (1 - Math.max(r, g, b)) * 100 };
}

export function hwbToRgb(hwb: HWB): RGB {
  const w = clamp(hwb.w, 0, 100) / 100, b = clamp(hwb.b, 0, 100) / 100;
  if (w + b >= 1) {
    const v = (w / (w + b)) * 255;
    return { r: v, g: v, b: v };
  }
  const pure = hslToRgb({ h: hwb.h, s: 100, l: 50 });
  const f = (v: number) => ((v / 255) * (1 - w - b) + w) * 255;
  return { r: f(pure.r), g: f(pure.g), b: f(pure.b) };
}

// ── OKLab / OKLCH (Björn Ottosson) ──
export function srgbToLinear(c: number): number {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(c: number): number {
  return (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.sign(c) * Math.abs(c) ** (1 / 2.4) - 0.055) * 255;
}

export function rgbToOklab(rgb: RGB): OKLAB {
  const r = srgbToLinear(rgb.r), g = srgbToLinear(rgb.g), b = srgbToLinear(rgb.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** Unclamped: channels can fall outside 0-255 for colours outside sRGB. */
function oklabToRgbRaw(lab: OKLAB): RGB {
  const l = (lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b) ** 3;
  const m = (lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b) ** 3;
  const s = (lab.L - 0.0894841775 * lab.a - 1.291485548 * lab.b) ** 3;
  return {
    r: linearToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  };
}

const clampRgb = (c: RGB): RGB => ({ ...c, r: clamp(c.r, 0, 255), g: clamp(c.g, 0, 255), b: clamp(c.b, 0, 255) });

export function oklabToRgb(lab: OKLAB): RGB {
  return clampRgb(oklabToRgbRaw(lab));
}

export function oklabToOklch(lab: OKLAB): OKLCH {
  const C = Math.hypot(lab.a, lab.b);
  // Greys have no hue: report 0 instead of a meaningless angle.
  const h = C < 1e-4 ? 0 : ((Math.atan2(lab.b, lab.a) * 180) / Math.PI + 360) % 360;
  return { L: lab.L, C, h };
}

export function oklchToOklab(lch: OKLCH): OKLAB {
  const rad = (lch.h * Math.PI) / 180;
  return { L: lch.L, a: lch.C * Math.cos(rad), b: lch.C * Math.sin(rad) };
}

export const rgbToOklch = (rgb: RGB) => oklabToOklch(rgbToOklab(rgb));
export const oklchToRgb = (lch: OKLCH) => oklabToRgb(oklchToOklab(lch));

/** True when an OKLCH colour can be shown exactly on an sRGB screen. */
export function oklchInSrgb(lch: OKLCH): boolean {
  const c = oklabToRgbRaw(oklchToOklab(lch));
  return [c.r, c.g, c.b].every(v => v >= -0.5 && v <= 255.5);
}

/**
 * Brings an OKLCH colour inside sRGB by lowering its chroma, keeping
 * lightness and hue (the CSS Color 4 approach, simplified).
 */
export function oklchToRgbInGamut(lch: OKLCH): RGB {
  if (oklchInSrgb(lch)) return oklchToRgb(lch);
  let lo = 0, hi = lch.C;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (oklchInSrgb({ ...lch, C: mid })) lo = mid;
    else hi = mid;
  }
  return oklchToRgb({ ...lch, C: lo });
}

// ── Formatting ──
const alphaSuffix = (rgb: RGB, sep: string) => {
  const a = alphaOf(rgb);
  return a < 1 ? `${sep}${round(a, 3)}` : '';
};

export function formatRgb(rgb: RGB): string {
  const [r, g, b] = [rgb.r, rgb.g, rgb.b].map(v => Math.round(clamp(v, 0, 255)));
  return alphaOf(rgb) < 1 ? `rgba(${r}, ${g}, ${b}${alphaSuffix(rgb, ', ')})` : `rgb(${r}, ${g}, ${b})`;
}

export function formatHsl(rgb: RGB): string {
  const { h, s, l } = rgbToHsl(rgb);
  const body = `${round(h, 1)}, ${round(s, 1)}%, ${round(l, 1)}%`;
  return alphaOf(rgb) < 1 ? `hsla(${body}${alphaSuffix(rgb, ', ')})` : `hsl(${body})`;
}

export function formatHwb(rgb: RGB): string {
  const { h, w, b } = rgbToHwb(rgb);
  return `hwb(${round(h, 1)} ${round(w, 1)}% ${round(b, 1)}%${alphaSuffix(rgb, ' / ')})`;
}

export function formatOklab(rgb: RGB): string {
  const { L, a, b } = rgbToOklab(rgb);
  return `oklab(${round(L, 4)} ${round(a, 4)} ${round(b, 4)}${alphaSuffix(rgb, ' / ')})`;
}

export function formatOklch(rgb: RGB): string {
  const { L, C, h } = rgbToOklch(rgb);
  return `oklch(${round(L, 4)} ${round(C, 4)} ${round(h, 1)}${alphaSuffix(rgb, ' / ')})`;
}

export function formatColor(rgb: RGB, format: ColorFormat): string {
  switch (format) {
    case 'hex': return rgbToHex(rgb, true);
    case 'rgb': return formatRgb(rgb);
    case 'hsl': return formatHsl(rgb);
    case 'hwb': return formatHwb(rgb);
    case 'oklab': return formatOklab(rgb);
    case 'oklch': return formatOklch(rgb);
  }
}

/** shadcn/ui (Tailwind 3) style: "H S% L%" without the hsl() wrapper. */
export function formatHslChannels(rgb: RGB): string {
  const { h, s, l } = rgbToHsl(rgb);
  return `${round(h, 1)} ${round(s, 1)}% ${round(l, 1)}%`;
}

// ── Parsing ──
export const NAMED_COLORS: Record<string, string> = {
  aliceblue: '#f0f8ff', antiquewhite: '#faebd7', aqua: '#00ffff', aquamarine: '#7fffd4', azure: '#f0ffff',
  beige: '#f5f5dc', bisque: '#ffe4c4', black: '#000000', blanchedalmond: '#ffebcd', blue: '#0000ff',
  blueviolet: '#8a2be2', brown: '#a52a2a', burlywood: '#deb887', cadetblue: '#5f9ea0', chartreuse: '#7fff00',
  chocolate: '#d2691e', coral: '#ff7f50', cornflowerblue: '#6495ed', cornsilk: '#fff8dc', crimson: '#dc143c',
  cyan: '#00ffff', darkblue: '#00008b', darkcyan: '#008b8b', darkgoldenrod: '#b8860b', darkgray: '#a9a9a9',
  darkgreen: '#006400', darkgrey: '#a9a9a9', darkkhaki: '#bdb76b', darkmagenta: '#8b008b',
  darkolivegreen: '#556b2f', darkorange: '#ff8c00', darkorchid: '#9932cc', darkred: '#8b0000',
  darksalmon: '#e9967a', darkseagreen: '#8fbc8f', darkslateblue: '#483d8b', darkslategray: '#2f4f4f',
  darkslategrey: '#2f4f4f', darkturquoise: '#00ced1', darkviolet: '#9400d3', deeppink: '#ff1493',
  deepskyblue: '#00bfff', dimgray: '#696969', dimgrey: '#696969', dodgerblue: '#1e90ff', firebrick: '#b22222',
  floralwhite: '#fffaf0', forestgreen: '#228b22', fuchsia: '#ff00ff', gainsboro: '#dcdcdc',
  ghostwhite: '#f8f8ff', gold: '#ffd700', goldenrod: '#daa520', gray: '#808080', grey: '#808080',
  green: '#008000', greenyellow: '#adff2f', honeydew: '#f0fff0', hotpink: '#ff69b4', indianred: '#cd5c5c',
  indigo: '#4b0082', ivory: '#fffff0', khaki: '#f0e68c', lavender: '#e6e6fa', lavenderblush: '#fff0f5',
  lawngreen: '#7cfc00', lemonchiffon: '#fffacd', lightblue: '#add8e6', lightcoral: '#f08080',
  lightcyan: '#e0ffff', lightgoldenrodyellow: '#fafad2', lightgray: '#d3d3d3', lightgreen: '#90ee90',
  lightgrey: '#d3d3d3', lightpink: '#ffb6c1', lightsalmon: '#ffa07a', lightseagreen: '#20b2aa',
  lightskyblue: '#87cefa', lightslategray: '#778899', lightslategrey: '#778899', lightsteelblue: '#b0c4de',
  lightyellow: '#ffffe0', lime: '#00ff00', limegreen: '#32cd32', linen: '#faf0e6', magenta: '#ff00ff',
  maroon: '#800000', mediumaquamarine: '#66cdaa', mediumblue: '#0000cd', mediumorchid: '#ba55d3',
  mediumpurple: '#9370db', mediumseagreen: '#3cb371', mediumslateblue: '#7b68ee',
  mediumspringgreen: '#00fa9a', mediumturquoise: '#48d1cc', mediumvioletred: '#c71585',
  midnightblue: '#191970', mintcream: '#f5fffa', mistyrose: '#ffe4e1', moccasin: '#ffe4b5',
  navajowhite: '#ffdead', navy: '#000080', oldlace: '#fdf5e6', olive: '#808000', olivedrab: '#6b8e23',
  orange: '#ffa500', orangered: '#ff4500', orchid: '#da70d6', palegoldenrod: '#eee8aa', palegreen: '#98fb98',
  paleturquoise: '#afeeee', palevioletred: '#db7093', papayawhip: '#ffefd5', peachpuff: '#ffdab9',
  peru: '#cd853f', pink: '#ffc0cb', plum: '#dda0dd', powderblue: '#b0e0e6', purple: '#800080',
  rebeccapurple: '#663399', red: '#ff0000', rosybrown: '#bc8f8f', royalblue: '#4169e1',
  saddlebrown: '#8b4513', salmon: '#fa8072', sandybrown: '#f4a460', seagreen: '#2e8b57', seashell: '#fff5ee',
  sienna: '#a0522d', silver: '#c0c0c0', skyblue: '#87ceeb', slateblue: '#6a5acd', slategray: '#708090',
  slategrey: '#708090', snow: '#fffafa', springgreen: '#00ff7f', steelblue: '#4682b4', tan: '#d2b48c',
  teal: '#008080', thistle: '#d8bfd8', tomato: '#ff6347', turquoise: '#40e0d0', violet: '#ee82ee',
  wheat: '#f5deb3', white: '#ffffff', whitesmoke: '#f5f5f5', yellow: '#ffff00', yellowgreen: '#9acd32',
};

/** A number, a percentage of `percentOf`, or `none` (0). */
function num(token: string | undefined, percentOf = 100): number {
  if (token === undefined || token === 'none') return 0;
  return token.endsWith('%') ? (parseFloat(token) / 100) * percentOf : parseFloat(token);
}

function hue(token: string | undefined): number {
  if (token === undefined || token === 'none') return 0;
  const v = parseFloat(token);
  if (token.endsWith('turn')) return v * 360;
  if (token.endsWith('grad')) return v * 0.9;
  if (token.endsWith('rad')) return (v * 180) / Math.PI;
  return v;
}

const alpha = (token: string | undefined) => (token === undefined ? 1 : clamp(num(token, 1), 0, 1));
const NUMBER = /^(?:none|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?(?:%|deg|rad|grad|turn)?)$/i;

/**
 * Reads any CSS colour: hex (3, 4, 6, 8 digits), named colours, rgb(), hsl(),
 * hwb(), oklab() and oklch() in both the comma and the space syntax, with alpha.
 */
export function parseColor(input: string): RGB | null {
  const text = input.trim().toLowerCase();
  if (!text) return null;
  if (text === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (NAMED_COLORS[text]) return hexToRgb(NAMED_COLORS[text]);
  if (/^#?[0-9a-f]+$/.test(text)) return hexToRgb(text);

  const fn = text.match(/^([a-z]+)\(\s*(.*?)\s*\)$/);
  if (!fn) return null;
  const [, name, body] = fn;
  // "a b c / alpha" or "a, b, c, alpha"
  const [main, slashAlpha] = body.split('/').map(s => s.trim());
  const parts = main.includes(',') ? main.split(',').map(s => s.trim()) : main.split(/\s+/);
  if (slashAlpha !== undefined) parts.push(slashAlpha);
  if (parts.length < 3 || parts.length > 4 || !parts.every(p => NUMBER.test(p))) return null;
  const [p1, p2, p3, p4] = parts;
  const a = alpha(p4);

  switch (name) {
    case 'rgb':
    case 'rgba':
      return { r: clamp(num(p1, 255), 0, 255), g: clamp(num(p2, 255), 0, 255), b: clamp(num(p3, 255), 0, 255), a };
    case 'hsl':
    case 'hsla':
      return { ...hslToRgb({ h: hue(p1), s: num(p2), l: num(p3) }), a };
    case 'hwb':
      return { ...hwbToRgb({ h: hue(p1), w: num(p2), b: num(p3) }), a };
    case 'oklab':
      return { ...oklabToRgb({ L: num(p1, 1), a: num(p2, 0.4), b: num(p3, 0.4) }), a };
    case 'oklch':
      return { ...oklchToRgbInGamut({ L: num(p1, 1), C: num(p2, 0.4), h: hue(p3) }), a };
    default:
      return null;
  }
}

/** Reads the "H S% L%" channels shadcn/ui stores in CSS variables. */
export function parseHslChannels(input: string): RGB | null {
  const m = input.trim().match(/^(-?[\d.]+)(?:deg)?\s+([\d.]+)%\s+([\d.]+)%(?:\s*\/\s*([\d.]+%?))?$/);
  if (!m) return null;
  return { ...hslToRgb({ h: +m[1], s: +m[2], l: +m[3] }), a: alpha(m[4]) };
}

// ── Mixing ──

/** Paints a translucent colour over an opaque background. */
export function composite(fg: RGB, bg: RGB): RGB {
  const a = alphaOf(fg);
  if (a >= 1) return { r: fg.r, g: fg.g, b: fg.b, a: 1 };
  return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 };
}

export const sameColor = (x: RGB, y: RGB) => rgbToHex(x, true) === rgbToHex(y, true);
