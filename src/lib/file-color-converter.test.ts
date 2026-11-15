import { describe, expect, it } from 'vitest';
import { convertFileContent, findColors } from './file-color-converter';

describe('convertFileContent', () => {
  it('keeps transparency', () => {
    const { result } = convertFileContent('a { color: rgba(255, 0, 0, 0.5); }', 'hex');
    expect(result).toBe('a { color: #ff000080; }');
  });

  it('reads the modern syntax', () => {
    const { result } = convertFileContent('--ring: oklch(0.628 0.2577 29.23);\n--bg: rgb(0 0 255 / 25%);', 'rgb');
    expect(result).toBe('--ring: rgb(255, 0, 0);\n--bg: rgba(0, 0, 255, 0.25);');
  });

  it('leaves selectors, URL fragments and HTML entities alone', () => {
    const css = '#bed { color: #bed; }\na { background: url(icons.svg#add); }\n<p>&#123;</p>';
    const { result, count } = convertFileContent(css, 'rgb');
    expect(result).toBe('#bed { color: rgb(187, 238, 221); }\na { background: url(icons.svg#add); }\n<p>&#123;</p>');
    expect(count).toBe(1);
  });

  it('skips values it cannot compute', () => {
    const { result } = convertFileContent('color: rgb(var(--x)); fill: hsl(var(--primary));', 'hex');
    expect(result).toBe('color: rgb(var(--x)); fill: hsl(var(--primary));');
  });

  it('converts colour names only when asked, and only as values', () => {
    const json = '{ "label": "red team", "accent": "red" }';
    expect(convertFileContent(json, 'hex').result).toBe(json);
    expect(convertFileContent(json, 'hex', { namedColors: true }).result).toBe('{ "label": "red team", "accent": "#ff0000" }');
  });

  it('reports line numbers and leaves already-converted values uncounted', () => {
    const { matches, count } = convertFileContent('a: #ffffff;\nb: #000;', 'hex');
    expect(matches.map(m => m.line)).toEqual([1, 2]);
    expect(count).toBe(1);
  });
});

describe('findColors', () => {
  it('lists unique colours as written', () => {
    expect(findColors('#fff #fff hsl(0 100% 50%)')).toEqual(['#fff', 'hsl(0 100% 50%)']);
  });
});
