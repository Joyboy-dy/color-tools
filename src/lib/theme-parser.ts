import { parseColor, parseHslChannels, type RGB } from './color-utils';

export type Mode = 'light' | 'dark';

/** Raw CSS custom property values by mode, names without the leading "--". */
export interface Theme {
  light: Record<string, string>;
  dark: Record<string, string>;
  /** Plain colours from a tailwind.config file, e.g. brand: '#ff0000'. */
  colors: Record<string, string>;
}

export const emptyTheme = (): Theme => ({ light: {}, dark: {}, colors: {} });

const DECLARATION = /--([\w-]+)\s*:\s*([^;{}]+)/g;

/**
 * Reads the custom properties of a stylesheet. Blocks whose selector, or an
 * enclosing @media/@container rule, mentions "dark" feed the dark mode;
 * :root, @theme and everything else feed the light mode.
 */
export function parseTheme(source: string): Theme {
  const theme = emptyTheme();
  const css = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const stack: string[] = [];
  let buffer = '';

  const flush = (target: Record<string, string>) => {
    for (const m of buffer.matchAll(DECLARATION)) target[m[1]] = m[2].trim();
    buffer = '';
  };

  for (const ch of css) {
    if (ch === '{') {
      // The text before "{" holds the selector, possibly after declarations.
      const lastSemicolon = buffer.lastIndexOf(';');
      const selector = buffer.slice(lastSemicolon + 1).trim();
      buffer = buffer.slice(0, lastSemicolon + 1);
      flush(stack.some(s => /dark/i.test(s)) ? theme.dark : theme.light);
      stack.push(selector);
    } else if (ch === '}') {
      flush(stack.some(s => /dark/i.test(s)) ? theme.dark : theme.light);
      stack.pop();
    } else {
      buffer += ch;
    }
  }
  flush(theme.light);

  // tailwind.config: colors written as plain values, e.g. brand: "#123456".
  for (const m of source.matchAll(/['"]?([\w-]+)['"]?\s*:\s*['"]([^'"\n]+)['"]/g)) {
    if (!m[2].includes('var(') && parseColor(m[2])) theme.colors[m[1]] = m[2];
  }
  return theme;
}

export const hasDarkMode = (theme: Theme) => Object.keys(theme.dark).length > 0;
export const tokenCount = (theme: Theme) =>
  new Set([...Object.keys(theme.light), ...Object.keys(theme.dark), ...Object.keys(theme.colors)]).size;

function rawValue(theme: Theme, name: string, mode: Mode): string | undefined {
  return (mode === 'dark' ? theme.dark[name] : undefined) ?? theme.light[name];
}

/** Replaces var(--x, fallback) references, following chains. */
export function resolveVars(value: string, theme: Theme, mode: Mode, depth = 0): string {
  if (depth > 12) return value;
  return value.replace(/var\(\s*--([\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g, (_, name: string, fallback?: string) => {
    const v = rawValue(theme, name, mode);
    if (v !== undefined) return resolveVars(v, theme, mode, depth + 1);
    return fallback?.trim() ?? `var(--${name})`;
  });
}

/** Reads a resolved value: any CSS colour, or shadcn's "H S% L%" channels. */
export function valueToColor(value: string): RGB | null {
  const v = value.trim();
  // hsl(var(--x)) once resolved becomes hsl(H S% L%): parseColor handles it.
  return parseColor(v) ?? parseHslChannels(v);
}

export interface TokenColor {
  rgb: RGB;
  /** The CSS variable that defines it, when there is one. */
  variable?: string;
  /** Its value as written, to suggest a fix in the same format. */
  raw?: string;
}

/** Colour of a Tailwind token such as "primary" or "primary-foreground". */
export function tokenColor(theme: Theme, token: string, mode: Mode): TokenColor | null {
  for (const name of [`color-${token}`, token]) {
    const raw = rawValue(theme, name, mode);
    if (raw === undefined) continue;
    const rgb = valueToColor(resolveVars(raw, theme, mode));
    if (!rgb) continue;
    // With Tailwind 4, --color-primary usually points at --primary: suggest fixes there.
    const ref = raw.match(/var\(\s*--([\w-]+)/);
    if (name.startsWith('color-') && ref && rawValue(theme, ref[1], mode) !== undefined) {
      return { rgb, variable: ref[1], raw: rawValue(theme, ref[1], mode) };
    }
    return { rgb, variable: name, raw };
  }
  const plain = theme.colors[token];
  if (plain) {
    const rgb = parseColor(plain);
    if (rgb) return { rgb };
  }
  return null;
}
