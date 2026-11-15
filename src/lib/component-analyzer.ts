import {
  composite, formatHsl, formatHslChannels, formatOklch, formatRgb, parseColor, rgbToHex, rgbToOklch, type RGB,
} from './color-utils';
import { contrastRatio, suggestAccessibleColor, WCAG } from './color-helpers';
import { TAILWIND_COLORS, TAILWIND_STEPS } from './tailwind-palette';
import { hasDarkMode, tokenColor, type Mode, type Theme } from './theme-parser';

// ── Tailwind colour classes ──

const COLOR_PROPERTIES = [
  'bg', 'text', 'border', 'ring', 'outline', 'fill', 'stroke', 'decoration', 'accent', 'caret',
  'shadow', 'divide', 'placeholder', 'from', 'via', 'to', 'ring-offset',
] as const;
type ColorProperty = (typeof COLOR_PROPERTIES)[number];

/** Utilities that share a prefix with colour classes but are not colours. */
const NOT_COLORS: Partial<Record<ColorProperty, RegExp>> = {
  text: /^(xs|sm|base|lg|xl|\dxl|left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip)$/,
  bg: /^(fixed|local|scroll|clip-.*|origin-.*|repeat.*|no-repeat|cover|contain|auto|center|top|bottom|left|right|(left|right)-(top|bottom)|none|gradient-.*|linear-.*|radial.*|conic.*|blend-.*|opacity-.*)$/,
  border: /^([xytblrse](-\d.*)?|solid|dashed|dotted|double|hidden|none|collapse|separate|spacing.*)$/,
  ring: /^(inset|offset-\d.*)$/,
  outline: /^(none|solid|dashed|dotted|double|hidden|offset-.*)$/,
  shadow: /^(xs|sm|md|lg|xl|2xl|inner|none)$/,
  divide: /^([xy](-\d.*)?|solid|dashed|dotted|double|none|[xy]-reverse)$/,
  decoration: /^(solid|double|dotted|dashed|wavy|auto|from-font|clone|slice)$/,
  fill: /^none$/,
  stroke: /^none$/,
  accent: /^auto$/,
  caret: /^auto$/,
};
const KEYWORDS = new Set(['inherit', 'current', 'transparent']);

export interface ColorClass {
  raw: string;
  /** Variant prefixes such as dark, hover, md. */
  modifiers: string[];
  property: ColorProperty;
  token: string;
  opacity?: number;
}

function splitModifiers(cls: string): string[] {
  const parts: string[] = [];
  let depth = 0, current = '';
  for (const ch of cls) {
    if (ch === '[') depth++;
    if (ch === ']') depth--;
    if (ch === ':' && depth === 0) {
      parts.push(current);
      current = '';
    } else current += ch;
  }
  parts.push(current);
  return parts;
}

/** Reads a class such as "dark:hover:bg-primary/90". Null when it is not a colour class. */
export function parseColorClass(raw: string): ColorClass | null {
  const parts = splitModifiers(raw.replace(/^!/, ''));
  const utility = parts.pop()!.replace(/^!|!$/g, '');
  const property = [...COLOR_PROPERTIES]
    .sort((a, b) => b.length - a.length)
    .find(p => utility.startsWith(`${p}-`));
  if (!property) return null;
  let rest = utility.slice(property.length + 1);
  let opacity: number | undefined;
  const op = rest.match(/\/(\d+(?:\.\d+)?|\[[\d.]+%?\])$/);
  if (op) {
    rest = rest.slice(0, op.index);
    const v = op[1].replace(/[[\]]/g, '');
    opacity = v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v) > 1 ? parseFloat(v) / 100 : parseFloat(v);
  }
  if (!rest || /^-?\d/.test(rest) || NOT_COLORS[property]?.test(rest)) return null;
  if (rest.startsWith('[') && !parseColor(rest.slice(1, -1).replace(/_/g, ' ')) && !rest.includes('var(')) return null;
  return { raw, modifiers: parts, property, token: rest, opacity };
}

export interface ResolvedColor {
  rgb: RGB;
  source: 'theme' | 'palette' | 'arbitrary' | 'keyword';
  variable?: string;
  raw?: string;
}

export function resolveColorClass(cls: ColorClass, theme: Theme, mode: Mode): ResolvedColor | null {
  const { token } = cls;
  let resolved: ResolvedColor | null = null;
  if (token === 'transparent') resolved = { rgb: { r: 0, g: 0, b: 0, a: 0 }, source: 'keyword' };
  else if (token.startsWith('[')) {
    const inner = token.slice(1, -1).replace(/_/g, ' ');
    const varRef = inner.match(/^(?:color:)?var\(--([\w-]+)\)$/);
    const t = varRef ? tokenColor(theme, varRef[1], mode) : null;
    const rgb = t?.rgb ?? parseColor(inner);
    if (rgb) resolved = { rgb, source: t ? 'theme' : 'arbitrary', variable: t?.variable, raw: t?.raw };
  } else {
    const t = tokenColor(theme, token, mode);
    if (t) resolved = { rgb: t.rgb, source: 'theme', variable: t.variable, raw: t.raw };
    else if (TAILWIND_COLORS[token]) resolved = { rgb: parseColor(TAILWIND_COLORS[token])!, source: 'palette' };
  }
  if (resolved && cls.opacity !== undefined) {
    resolved = { ...resolved, rgb: { ...resolved.rgb, a: (resolved.rgb.a ?? 1) * cls.opacity } };
  }
  return resolved;
}

// ── Extracting elements from source code ──

export interface SourceElement {
  label: string;
  kind: 'variant' | 'element';
  classes: string[];
}

const STRING_LITERAL = /(["'`])((?:\\.|(?!\1)[^\\])*)\1/g;
const classList = (text: string) => text.split(/\s+/).filter(c => c && !c.includes('${'));

function balanced(code: string, open: number): number {
  const pair: Record<string, string> = { '(': ')', '{': '}', '[': ']' };
  const stack = [pair[code[open]]];
  for (let i = open + 1; i < code.length; i++) {
    const ch = code[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      const end = code.indexOf(ch, i + 1);
      if (end < 0) return code.length;
      i = end;
    } else if (pair[ch]) stack.push(pair[ch]);
    else if (ch === stack[stack.length - 1]) {
      stack.pop();
      if (!stack.length) return i;
    }
  }
  return code.length;
}

/** Index of the end of a value: the next top-level comma, skipping strings and brackets. */
function skipValue(body: string, i: number): number {
  let depth = 0;
  for (; i < body.length; i++) {
    const ch = body[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      const end = body.indexOf(ch, i + 1);
      i = end < 0 ? body.length : end;
    } else if ('{[('.includes(ch)) depth++;
    else if ('}])'.includes(ch)) {
      if (--depth < 0) return i;
    } else if (ch === ',' && depth === 0) return i;
  }
  return i;
}

/** Reads the top-level `key: value` entries of an object literal body. */
function objectEntries(body: string): Record<string, string> {
  const entries: Record<string, string> = {};
  let i = 0;
  while (i < body.length) {
    while (i < body.length && /[\s,]/.test(body[i])) i++;
    if (i >= body.length) break;
    let key: string;
    if (body[i] === '"' || body[i] === "'") {
      const end = body.indexOf(body[i], i + 1);
      key = body.slice(i + 1, end);
      i = end + 1;
    } else {
      const m = body.slice(i).match(/^[\w$-]+/);
      if (!m) {
        i = skipValue(body, i + 1);
        continue;
      }
      key = m[0];
      i += key.length;
    }
    while (/\s/.test(body[i] ?? '')) i++;
    if (body[i] !== ':') {
      i = skipValue(body, i); // shorthand property or spread
      continue;
    }
    const start = ++i;
    i = skipValue(body, i);
    entries[key] = body.slice(start, i);
  }
  return entries;
}

const literalClasses = (expr: string) => [...expr.matchAll(STRING_LITERAL)].flatMap(m => classList(m[2]));

/** Every cva() call: one element per variant value, with the base classes. */
function cvaElements(code: string): { elements: SourceElement[]; ranges: [number, number][] } {
  const elements: SourceElement[] = [];
  const ranges: [number, number][] = [];
  for (const m of code.matchAll(/\bcva\s*\(/g)) {
    const open = m.index! + m[0].length - 1;
    const close = balanced(code, open);
    ranges.push([m.index!, close]);
    const call = code.slice(open + 1, close);
    const configStart = call.search(/\{/);
    const base = literalClasses(configStart >= 0 ? call.slice(0, configStart) : call);
    if (configStart < 0) continue;
    const config = objectEntries(call.slice(configStart + 1, balanced(call, configStart)));
    const variantsBody = config.variants?.trim();
    if (!variantsBody?.startsWith('{')) continue;
    const groups = objectEntries(variantsBody.slice(1, balanced(variantsBody, 0)));
    for (const [group, groupExpr] of Object.entries(groups)) {
      const g = groupExpr.trim();
      if (!g.startsWith('{')) continue;
      for (const [value, expr] of Object.entries(objectEntries(g.slice(1, balanced(g, 0))))) {
        elements.push({ label: `${group}: ${value}`, kind: 'variant', classes: [...base, ...literalClasses(expr)] });
      }
    }
  }
  return { elements, ranges };
}

/** Finds the components of a source file and the classes each one uses. */
export function extractElements(code: string): SourceElement[] {
  const { elements, ranges } = cvaElements(code);
  const outside = (index: number) => !ranges.some(([a, b]) => index >= a && index <= b);
  const seen = new Set<string>();
  const add = (classes: string[], index: number) => {
    if (!outside(index) || !classes.some(c => parseColorClass(c))) return;
    const key = classes.join(' ');
    if (seen.has(key)) return;
    seen.add(key);
    const tag = code.slice(0, index).match(/<([\w.-]+)[^<]*$/)?.[1];
    elements.push({ label: tag ? `<${tag}>` : `Element ${elements.length + 1}`, kind: 'element', classes });
  };

  // className={cn("a", cond && "b")} and friends: one element per call.
  for (const m of code.matchAll(/\b(?:className|class)\s*=\s*\{?\s*(?:cn|clsx|classNames|twMerge|cx)\s*\(/g)) {
    const open = m.index! + m[0].length - 1;
    add(literalClasses(code.slice(open + 1, balanced(code, open))), m.index!);
  }
  // className="..." / class='...' / className={`...`}
  for (const m of code.matchAll(/\b(?:className|class)\s*=\s*\{?\s*(["'`])((?:(?!\1)[\s\S])*)\1/g)) {
    add(classList(m[2]), m.index!);
  }
  if (!elements.length) {
    // Plain list of classes, or code without recognisable attributes.
    const all = [...code.matchAll(STRING_LITERAL)].flatMap(m => classList(m[2]));
    const loose = all.length ? all : classList(code);
    if (loose.some(c => parseColorClass(c))) elements.push({ label: 'Classes', kind: 'element', classes: loose });
  }
  return elements;
}

// ── Contrast evaluation ──

export type State = 'default' | 'hover';

export interface ContrastCheck {
  element: string;
  mode: Mode;
  state: State;
  fg: RGB;
  bg: RGB;
  fgLabel: string;
  bgLabel: string;
  /** Where each colour comes from, to suggest a fix in the right place. */
  fgOrigin: Origin;
  bgOrigin: Origin;
  ratio: number;
}

export interface Origin {
  cls?: ColorClass;
  color?: ResolvedColor;
}

const DEFAULTS: Record<Mode, { background: string; foreground: string }> = {
  light: { background: '#ffffff', foreground: '#0a0a0a' },
  dark: { background: '#0a0a0a', foreground: '#fafafa' },
};

const SUPPORTED_MODIFIERS = new Set(['dark', 'hover', 'group-hover']);

/** The class of a property that applies in a mode and state, most specific last-wins. */
function pick(classes: ColorClass[], property: ColorProperty, mode: Mode, state: State) {
  const active = new Set([...(mode === 'dark' ? ['dark'] : []), ...(state === 'hover' ? ['hover', 'group-hover'] : [])]);
  let best: ColorClass | undefined;
  let bestScore = -1;
  for (const c of classes) {
    if (c.property !== property || !c.modifiers.every(m => active.has(m))) continue;
    const score = c.modifiers.length;
    if (score >= bestScore) {
      best = c;
      bestScore = score;
    }
  }
  return best;
}

export interface AnalysisResult {
  checks: ContrastCheck[];
  unresolved: string[];
  elements: SourceElement[];
  modes: Mode[];
}

export function analyzeComponent(code: string, theme: Theme): AnalysisResult {
  const elements = extractElements(code);
  const unresolved = new Set<string>();
  const checks: ContrastCheck[] = [];
  const anyDark = elements.some(e => e.classes.some(c => parseColorClass(c)?.modifiers.includes('dark')));
  const modes: Mode[] = hasDarkMode(theme) || anyDark ? ['light', 'dark'] : ['light'];

  for (const el of elements) {
    const classes = el.classes
      .map(parseColorClass)
      .filter((c): c is ColorClass => !!c && c.modifiers.every(m => SUPPORTED_MODIFIERS.has(m)));
    for (const mode of modes) {
      for (const c of classes) {
        if (!KEYWORDS.has(c.token) && !resolveColorClass(c, theme, mode)) unresolved.add(c.token);
      }
      const pageToken = (name: 'background' | 'foreground'): ResolvedColor => {
        const t = tokenColor(theme, name, mode);
        return t ? { ...t, source: 'theme' } : { rgb: parseColor(DEFAULTS[mode][name])!, source: 'keyword' };
      };
      const pageBg = pageToken('background');
      const pageFg = pageToken('foreground');
      const page = { background: pageBg.rgb, foreground: pageFg.rgb };
      const states: State[] = classes.some(c => c.modifiers.some(m => m.includes('hover')) && (c.property === 'bg' || c.property === 'text'))
        ? ['default', 'hover']
        : ['default'];
      for (const state of states) {
        const bgClass = pick(classes, 'bg', mode, state);
        const textClass = pick(classes, 'text', mode, state);
        if (!bgClass && !textClass) continue;
        if (textClass && KEYWORDS.has(textClass.token) && textClass.token !== 'transparent') continue;
        const bgColor = bgClass ? resolveColorClass(bgClass, theme, mode) : null;
        const fgColor = textClass ? resolveColorClass(textClass, theme, mode) : null;
        if ((bgClass && !bgColor) || (textClass && !fgColor)) continue;
        const bg = bgColor ? composite(bgColor.rgb, page.background) : page.background;
        const fg = fgColor ? composite(fgColor.rgb, bg) : page.foreground;
        checks.push({
          element: el.label,
          mode,
          state,
          fg,
          bg,
          fgLabel: textClass?.raw ?? 'inherited text (foreground)',
          bgLabel: bgClass?.raw ?? 'page background',
          fgOrigin: textClass ? { cls: textClass, color: fgColor! } : { color: pageFg },
          bgOrigin: bgClass ? { cls: bgClass, color: bgColor! } : { color: pageBg },
          ratio: contrastRatio(fg, bg),
        });
      }
    }
  }
  return { checks, unresolved: [...unresolved], elements, modes };
}

// ── Fixes ──

export interface ContrastFix {
  /** What to change: a CSS variable, a Tailwind class, or a plain colour. */
  kind: 'variable' | 'class' | 'color';
  mode: Mode;
  target: string;
  replacement: string;
  preview: RGB;
  checks: ContrastCheck[];
}

/** Writes a colour the way the original value was written. */
function formatLike(raw: string | undefined, rgb: RGB): string {
  const v = raw?.trim() ?? '';
  if (/^oklch\(/i.test(v)) return formatOklch(rgb);
  if (/^hsla?\(/i.test(v)) return formatHsl(rgb);
  if (/^rgba?\(/i.test(v)) return formatRgb(rgb);
  if (/^-?[\d.]+(deg)?\s+[\d.]+%\s+[\d.]+%/.test(v)) return formatHslChannels(rgb);
  return rgbToHex(rgb);
}

/** The nearest shade of the same Tailwind colour that passes on every background. */
function paletteFix(token: string, backgrounds: RGB[], target: number): string | null {
  const m = token.match(/^([a-z]+)-(\d+)$/);
  if (!m) return null;
  const current = TAILWIND_STEPS.indexOf(+m[2]);
  const ordered = TAILWIND_STEPS.map((step, i) => ({ step, d: Math.abs(i - current) })).sort((a, b) => a.d - b.d);
  for (const { step } of ordered) {
    const hex = TAILWIND_COLORS[`${m[1]}-${step}`];
    if (hex && backgrounds.every(bg => contrastRatio(parseColor(hex)!, bg) >= target)) return `${m[1]}-${step}`;
  }
  return null;
}

const originKey = (o: Origin, label: string) =>
  o.color?.variable ? `var:${o.color.variable}` : o.cls ? `class:${o.cls.raw}` : `color:${label}`;

/** A fix that changes one colour so it contrasts with every colour in `others`. */
function fixFor(origin: Origin, current: RGB, label: string, others: RGB[], mode: Mode, target: number, checks: ContrastCheck[]) {
  const { cls, color } = origin;
  const fixed = suggestAccessibleColor({ ...current, a: 1 }, others, target);
  if (!fixed) return null;
  const change = Math.abs(rgbToOklch(fixed).L - rgbToOklch(current).L);
  if (color?.variable) {
    return { change, fix: { kind: 'variable', mode, target: `--${color.variable}`, replacement: formatLike(color.raw, fixed), preview: fixed, checks } as ContrastFix };
  }
  if (cls && color?.source === 'palette') {
    const prefix = cls.raw.slice(0, cls.raw.lastIndexOf(cls.token));
    const shade = paletteFix(cls.token, others, target);
    const preview = shade ? parseColor(TAILWIND_COLORS[shade])! : fixed;
    return {
      change: Math.abs(rgbToOklch(preview).L - rgbToOklch(current).L),
      fix: { kind: 'class', mode, target: cls.raw, replacement: `${prefix}${shade ?? `[${rgbToHex(fixed)}]`}`, preview, checks } as ContrastFix,
    };
  }
  return { change, fix: { kind: 'color', mode, target: label, replacement: rgbToHex(fixed), preview: fixed, checks } as ContrastFix };
}

/**
 * One fix per failing text colour, satisfying all of its backgrounds at once,
 * so fixes never contradict each other. When every failure shares a single
 * background and changing that background is the smaller change, the fix
 * targets the background instead (white text on a too-light red, say).
 */
export function suggestFixes(checks: ContrastCheck[], target: number = WCAG.AA): ContrastFix[] {
  const groups = new Map<string, ContrastCheck[]>();
  for (const check of checks.filter(c => c.ratio < target)) {
    const key = `${check.mode}|${originKey(check.fgOrigin, check.fgLabel)}`;
    groups.set(key, [...(groups.get(key) ?? []), check]);
  }

  const fixes: ContrastFix[] = [];
  for (const group of groups.values()) {
    const first = group[0];
    const fgCurrent = first.fgOrigin.color?.rgb ?? first.fg;
    const fgFix = fixFor(first.fgOrigin, fgCurrent, first.fgLabel, group.map(c => c.bg), first.mode, target, group);
    const sameBg = new Set(group.map(c => originKey(c.bgOrigin, c.bgLabel))).size === 1;
    // A translucent background (bg-black/5) is a tint, not a colour to replace.
    const bgColor = first.bgOrigin.color;
    const bgFix = sameBg && bgColor && bgColor.source !== 'keyword' && (bgColor.rgb.a ?? 1) >= 1
      ? fixFor(first.bgOrigin, first.bgOrigin.color.rgb, first.bgLabel, group.map(c => c.fg), first.mode, target, group)
      : null;
    const best = [fgFix, bgFix].filter(Boolean).sort((a, b) => a!.change - b!.change)[0];
    if (best) fixes.push(best.fix);
  }
  return fixes;
}

// ── Semantic colours ──

export interface SemanticIssue {
  element: string;
  className: string;
  message: string;
}

const FEEDBACK_VARIANTS = /^(destructive|danger|error|warning|success|positive|negative|info)$/;

/** Error or success colours used by a variant that is not about errors or success. */
export function detectSemanticMisuse(elements: SourceElement[]): SemanticIssue[] {
  const issues: SemanticIssue[] = [];
  for (const el of elements) {
    if (el.kind !== 'variant') continue;
    const value = el.label.split(': ')[1] ?? '';
    if (FEEDBACK_VARIANTS.test(value)) continue;
    for (const raw of el.classes) {
      const c = parseColorClass(raw);
      if (!c || c.property !== 'bg' || c.modifiers.length) continue;
      if (/^(destructive|red-\d+)$/.test(c.token)) {
        issues.push({ element: el.label, className: raw, message: 'Error colour on a variant that is not about errors: readers may think something went wrong.' });
      }
      if (/^(success|green-\d+|emerald-\d+)$/.test(c.token)) {
        issues.push({ element: el.label, className: raw, message: 'Success colour on a variant that is not about success: it may read as a confirmation.' });
      }
    }
  }
  return issues;
}
