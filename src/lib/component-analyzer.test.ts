import { describe, expect, it } from 'vitest';
import { analyzeComponent, detectSemanticMisuse, extractElements, parseColorClass, suggestFixes } from './component-analyzer';
import { emptyTheme, parseTheme, tokenColor } from './theme-parser';
import { contrastRatio } from './color-helpers';
import { rgbToHex } from './color-utils';

const SHADCN_BUTTON = `const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium [&_svg]:size-4 focus-visible:ring-2 ring-offset-2",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: { default: "h-10 px-4 py-2", sm: "h-9 px-3" },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)`;

const SHADCN_THEME = `:root {
  --background: 0 0% 100%;
  --foreground: 222.2 84% 4.9%;
  --primary: 222.2 47.4% 11.2%;
  --primary-foreground: 210 40% 98%;
  --secondary: 210 40% 96.1%;
  --secondary-foreground: 222.2 47.4% 11.2%;
  --destructive: 0 84.2% 60.2%;
  --destructive-foreground: 210 40% 98%;
  --accent: 210 40% 96.1%;
  --accent-foreground: 222.2 47.4% 11.2%;
  --input: 214.3 31.8% 91.4%;
}`;

const V4_THEME = `
:root {
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --primary: oklch(0.205 0 0);
  --primary-foreground: oklch(0.985 0 0);
  --muted-foreground: oklch(0.75 0 0);
}
.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --primary: oklch(0.922 0 0);
  --primary-foreground: oklch(0.205 0 0);
  --muted-foreground: oklch(0.708 0 0);
}
@theme inline {
  --color-background: var(--background);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-muted-foreground: var(--muted-foreground);
}`;

describe('parseColorClass', () => {
  it('ignores utilities that only look like colours', () => {
    for (const c of ['text-sm', 'text-center', 'border', 'border-2', 'border-t', 'ring-2', 'ring-offset-2', 'shadow-md', 'outline-none', 'bg-cover', 'bg-gradient-to-r', 'divide-y', 'from-10%', 'border-[3px]']) {
      expect(parseColorClass(c), c).toBeNull();
    }
  });

  it('reads modifiers, opacity and arbitrary values', () => {
    expect(parseColorClass('dark:hover:bg-primary/90')).toMatchObject({ modifiers: ['dark', 'hover'], property: 'bg', token: 'primary', opacity: 0.9 });
    expect(parseColorClass('text-[#ff0000]')).toMatchObject({ token: '[#ff0000]' });
    expect(parseColorClass('ring-offset-background')).toMatchObject({ property: 'ring-offset', token: 'background' });
  });
});

describe('extractElements', () => {
  it('reads every cva variant with the base classes', () => {
    const variants = extractElements(SHADCN_BUTTON).filter(e => e.kind === 'variant').map(e => e.label);
    expect(variants).toEqual([
      'variant: default', 'variant: destructive', 'variant: outline', 'variant: secondary', 'variant: ghost', 'variant: link',
      'size: default', 'size: sm',
    ]);
  });

  it('keeps each element separate', () => {
    const code = `<div className="bg-slate-900 text-white"><p className={cn("text-slate-500", active && "font-bold")}>x</p></div>`;
    const els = extractElements(code);
    expect(els.map(e => e.label)).toEqual(['<p>', '<div>']);
  });
});

describe('theme', () => {
  it('reads light and dark values and follows var() chains', () => {
    const theme = parseTheme(V4_THEME);
    expect(rgbToHex(tokenColor(theme, 'primary', 'light')!.rgb)).toBe('#171717');
    expect(rgbToHex(tokenColor(theme, 'primary', 'dark')!.rgb)).toBe('#e5e5e5');
    // Fixes target the variable that holds the value, not the @theme alias.
    expect(tokenColor(theme, 'primary', 'light')!.variable).toBe('primary');
  });
});

describe('analyzeComponent', () => {
  it('only pairs colours of the same element, state and mode', () => {
    const { checks, unresolved } = analyzeComponent(SHADCN_BUTTON, parseTheme(SHADCN_THEME));
    expect(unresolved).toEqual([]);
    const failing = checks.filter(c => c.ratio < 4.5).map(c => `${c.element} ${c.state}`);
    // shadcn's former red button really is below 4.5:1 (white on #ef4444).
    expect(failing).toEqual(['variant: destructive default', 'variant: destructive hover']);
    const ghost = checks.filter(c => c.element === 'variant: ghost').map(c => c.state);
    expect(ghost).toEqual(['hover']);
  });

  it('suggests one consistent fix, in the theme format', () => {
    const { checks } = analyzeComponent(SHADCN_BUTTON, parseTheme(SHADCN_THEME));
    const fixes = suggestFixes(checks);
    expect(fixes).toHaveLength(1);
    expect(fixes[0].kind).toBe('variable');
    expect(fixes[0].target).toBe('--destructive');
    expect(fixes[0].replacement).toMatch(/^[\d.]+ [\d.]+% [\d.]+%$/);
    for (const c of fixes[0].checks) expect(contrastRatio(c.fg, fixes[0].preview)).toBeGreaterThanOrEqual(4.5);
  });

  it('checks dark mode and answers in OKLCH for an OKLCH theme', () => {
    const { checks, modes } = analyzeComponent('<p class="text-muted-foreground">Hint</p>', parseTheme(V4_THEME));
    expect(modes).toEqual(['light', 'dark']);
    const failing = checks.filter(c => c.ratio < 4.5);
    expect(failing.map(c => c.mode)).toEqual(['light']);
    const [fix] = suggestFixes(checks);
    expect(fix).toMatchObject({ target: '--muted-foreground', mode: 'light' });
    expect(fix.replacement).toMatch(/^oklch\(/);
  });

  it('blends translucent backgrounds over the page', () => {
    const { checks } = analyzeComponent('<span class="bg-black/5 text-gray-400">x</span>', emptyTheme());
    expect(checks[0].bg.r).toBeGreaterThan(240);
    const [fix] = suggestFixes(checks);
    expect(fix).toMatchObject({ kind: 'class', target: 'text-gray-400' });
    expect(fix.replacement).toMatch(/^text-gray-(500|600)$/);
  });

  it('lists tokens missing from the theme', () => {
    const { unresolved } = analyzeComponent('<a class="bg-brand text-white border-2 text-lg">x</a>', parseTheme(SHADCN_THEME));
    expect(unresolved).toEqual(['brand']);
  });
});

describe('detectSemanticMisuse', () => {
  it('flags error colours only outside error variants', () => {
    const code = `cva("", { variants: { variant: { default: "bg-red-600 text-white", destructive: "bg-destructive text-white" } } })`;
    const issues = detectSemanticMisuse(extractElements(code));
    expect(issues.map(i => i.element)).toEqual(['variant: default']);
  });
});
