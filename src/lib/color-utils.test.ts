import { describe, expect, it } from 'vitest';
import {
  formatColor, formatOklch, hexToRgb, oklchInSrgb, parseColor, parseHslChannels, rgbToHex, rgbToOklch,
} from './color-utils';
import {
  contrastRatio, formatRatio, generateShades, getColorName, suggestAccessibleColor,
} from './color-helpers';

const hex = (input: string) => {
  const c = parseColor(input);
  return c ? rgbToHex(c, true) : null;
};

describe('parseColor', () => {
  it.each([
    ['#6d5dfc', '#6d5dfc'],
    ['6D5DFC', '#6d5dfc'],
    ['#fff', '#ffffff'],
    ['#f008', '#ff000088'],
    ['#ff000080', '#ff000080'],
    ['rgb(255, 0, 0)', '#ff0000'],
    ['rgb(255 0 0 / 50%)', '#ff000080'],
    ['rgba(0, 0, 255, 0.5)', '#0000ff80'],
    ['rgb(100% 0% 0%)', '#ff0000'],
    ['hsl(0, 100%, 50%)', '#ff0000'],
    ['hsl(120deg 100% 25%)', '#008000'],
    ['hsl(0.5turn 100% 50%)', '#00ffff'],
    ['hwb(0 0% 0%)', '#ff0000'],
    ['oklch(0.628 0.2577 29.23)', '#ff0000'],
    ['oklch(62.8% 0.2577 29.23 / 0.5)', '#ff000080'],
    ['oklab(1 0 0)', '#ffffff'],
    ['RebeccaPurple', '#663399'],
    ['transparent', '#00000000'],
  ])('reads %s', (input, expected) => {
    expect(hex(input)).toBe(expected);
  });

  it.each(['#12345', 'rgb(1, 2)', 'hsl(red, 1%, 2%)', 'notacolor', '', 'rgb(1 2 3 4 5)'])('rejects %s', input => {
    expect(parseColor(input)).toBeNull();
  });

  it('reads shadcn channel variables', () => {
    expect(rgbToHex(parseHslChannels('222.2 47.4% 11.2%')!)).toBe('#0f172a');
  });
});

describe('formatting', () => {
  it('keeps the alpha channel in every format', () => {
    const c = parseColor('rgba(109, 93, 252, 0.5)')!;
    expect(formatColor(c, 'hex')).toBe('#6d5dfc80');
    expect(formatColor(c, 'rgb')).toBe('rgba(109, 93, 252, 0.5)');
    expect(formatColor(c, 'hsl')).toMatch(/^hsla\(.*, 0\.5\)$/);
    expect(formatColor(c, 'oklch')).toMatch(/ \/ 0\.5\)$/);
  });

  it('round-trips through OKLCH', () => {
    for (const input of ['#6d5dfc', '#000000', '#ffffff', '#0f172a', '#f59e0b']) {
      expect(hex(formatOklch(hexToRgb(input)!))).toBe(input);
    }
  });

  it('gives greys a hue of 0', () => {
    expect(rgbToOklch(hexToRgb('#808080')!).h).toBe(0);
  });

  it('detects colours outside sRGB', () => {
    expect(oklchInSrgb({ L: 0.7, C: 0.1, h: 150 })).toBe(true);
    expect(oklchInSrgb({ L: 0.7, C: 0.4, h: 150 })).toBe(false);
  });
});

describe('contrast', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio(hexToRgb('#000')!, hexToRgb('#fff')!)).toBeCloseTo(21, 5);
    expect(contrastRatio(hexToRgb('#777')!, hexToRgb('#fff')!)).toBeCloseTo(4.48, 2);
  });

  it('paints translucent text over its background first', () => {
    const half = parseColor('rgba(0, 0, 0, 0.5)')!;
    expect(contrastRatio(half, hexToRgb('#fff')!)).toBeCloseTo(contrastRatio(hexToRgb('#808080')!, hexToRgb('#fff')!), 1);
  });

  it('never rounds a failing ratio up to a passing one', () => {
    expect(formatRatio(4.499)).toBe('4.49:1');
  });

  it('suggests the nearest passing colour, darker or lighter', () => {
    const white = hexToRgb('#fff')!;
    const fixed = suggestAccessibleColor(hexToRgb('#a3a3a3')!, white)!;
    expect(contrastRatio(fixed, white)).toBeGreaterThanOrEqual(4.5);
    const onBlack = suggestAccessibleColor(hexToRgb('#404040')!, hexToRgb('#000')!)!;
    expect(rgbToOklch(onBlack).L).toBeGreaterThan(rgbToOklch(hexToRgb('#404040')!).L);
  });

  it('satisfies several backgrounds at once', () => {
    const bgs = [hexToRgb('#ffffff')!, hexToRgb('#f1f5f9')!];
    const fixed = suggestAccessibleColor(hexToRgb('#94a3b8')!, bgs)!;
    for (const bg of bgs) expect(contrastRatio(fixed, bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('palettes', () => {
  it('builds 11 shades from light to dark', () => {
    const shades = generateShades(hexToRgb('#6d5dfc')!);
    expect(shades.map(s => s.step)).toEqual([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]);
    const L = shades.map(s => rgbToOklch(s.rgb).L);
    expect([...L].sort((a, b) => b - a)).toEqual(L);
  });

  it('names colours', () => {
    expect(getColorName(hexToRgb('#ff0000')!)).toEqual({ name: 'red', exact: true });
    expect(getColorName(hexToRgb('#fe0101')!)).toEqual({ name: 'red', exact: false });
  });
});
