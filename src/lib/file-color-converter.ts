import { NAMED_COLORS, formatColor, parseColor, type ColorFormat, type RGB } from './color-utils';

export type OutputFormat = ColorFormat;

export interface ColorMatch {
  original: string;
  converted: string;
  index: number;
  line: number;
  rgb: RGB;
}

export interface FindOptions {
  /** Also convert words such as "red" or "white" used as values. Off by default. */
  namedColors?: boolean;
}

const FUNCTION_COLOR = /\b(?:rgba?|hsla?|hwb|oklab|oklch)\(\s*[^()]*?\)/gi;
const HEX_COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z_-])/gi;
const NAMED = new RegExp(`\\b(?:${Object.keys(NAMED_COLORS).join('|')})\\b`, 'gi');

/** A hex-looking token used as a CSS selector (#bed { … }) or a URL fragment is not a colour. */
function isHexInValueContext(content: string, start: number, end: number): boolean {
  const before = content[start - 1] ?? '';
  if (/[\w&/-]/.test(before)) return false; // a#fff, &#123;, /path#abc
  const lineStart = content.lastIndexOf('\n', start) + 1;
  if (/url\([^)]*$/i.test(content.slice(lineStart, start))) return false;
  const rest = content.slice(end).match(/^[^;\n}]*/)?.[0] ?? '';
  return !rest.includes('{');
}

/** A colour word is converted only where a value is expected: after ":", "(", ",", "=" or a quote. */
function isNamedInValueContext(content: string, start: number, end: number): boolean {
  const before = content.slice(Math.max(0, start - 40), start).replace(/\s+$/, '');
  const after = content.slice(end).replace(/^\s+/, '');
  return /[:(,='"]$/.test(before) && /^($|[;),'"}!\n])/.test(after);
}

export function findColorMatches(content: string, options: FindOptions = {}): Omit<ColorMatch, 'converted'>[] {
  const found: { index: number; end: number; original: string; rgb: RGB }[] = [];
  const push = (index: number, original: string) => {
    const rgb = parseColor(original);
    if (rgb) found.push({ index, end: index + original.length, original, rgb });
  };
  for (const m of content.matchAll(FUNCTION_COLOR)) push(m.index!, m[0]);
  for (const m of content.matchAll(HEX_COLOR)) {
    if (isHexInValueContext(content, m.index!, m.index! + m[0].length)) push(m.index!, m[0]);
  }
  if (options.namedColors) {
    for (const m of content.matchAll(NAMED)) {
      if (isNamedInValueContext(content, m.index!, m.index! + m[0].length)) push(m.index!, m[0]);
    }
  }
  // Keep the first match of overlapping ones, in reading order.
  found.sort((a, b) => a.index - b.index);
  const result: Omit<ColorMatch, 'converted'>[] = [];
  let lastEnd = -1;
  for (const f of found) {
    if (f.index < lastEnd) continue;
    lastEnd = f.end;
    result.push({ original: f.original, index: f.index, rgb: f.rgb, line: content.slice(0, f.index).split('\n').length });
  }
  return result;
}

/** Unique colour values of a file, as written. */
export function findColors(content: string, options: FindOptions = {}): string[] {
  return [...new Set(findColorMatches(content, options).map(m => m.original))];
}

export function convertFileContent(content: string, targetFormat: OutputFormat, options: FindOptions = {}) {
  const matches: ColorMatch[] = findColorMatches(content, options).map(m => ({
    ...m,
    converted: formatColor(m.rgb, targetFormat),
  }));
  let result = '';
  let cursor = 0;
  for (const m of matches) {
    result += content.slice(cursor, m.index) + m.converted;
    cursor = m.index + m.original.length;
  }
  result += content.slice(cursor);
  const changed = matches.filter(m => m.converted !== m.original);
  return { result, count: changed.length, matches };
}
