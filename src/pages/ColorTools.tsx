import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Droplets, Layers, Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CopyButton } from '@/components/CopyButton';
import { Swatch } from '@/components/Swatch';
import { ChipGroup } from '@/components/ChipGroup';
import {
  formatColor, formatHslChannels, formatOklch, oklchInSrgb, parseColor, rgbToHex, type ColorFormat, type RGB,
} from '@/lib/color-utils';
import { generatePalette, generateShades, getColorName, type PaletteType } from '@/lib/color-helpers';

const PALETTES: { label: string; value: PaletteType }[] = [
  { label: 'Complementary', value: 'complementary' },
  { label: 'Analogous', value: 'analogous' },
  { label: 'Triadic', value: 'triadic' },
  { label: 'Split', value: 'split-complementary' },
  { label: 'Tetradic', value: 'tetradic' },
];

const FORMATS: { label: string; format: ColorFormat }[] = [
  { label: 'HEX', format: 'hex' },
  { label: 'RGB', format: 'rgb' },
  { label: 'HSL', format: 'hsl' },
  { label: 'HWB', format: 'hwb' },
  { label: 'OKLAB', format: 'oklab' },
  { label: 'OKLCH', format: 'oklch' },
];

type ExportFormat = 'css' | 'tw4' | 'tw3' | 'json';
const EXPORTS: { label: string; value: ExportFormat }[] = [
  { label: 'CSS variables', value: 'css' },
  { label: 'Tailwind 4', value: 'tw4' },
  { label: 'Tailwind 3', value: 'tw3' },
  { label: 'JSON', value: 'json' },
];

function exportShades(name: string, shades: { step: number; rgb: RGB }[], format: ExportFormat): string {
  const id = name.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'brand';
  switch (format) {
    case 'css':
      return `:root {\n${shades.map(s => `  --${id}-${s.step}: ${formatOklch(s.rgb)};`).join('\n')}\n}`;
    case 'tw4':
      return `@theme {\n${shades.map(s => `  --color-${id}-${s.step}: ${formatOklch(s.rgb)};`).join('\n')}\n}`;
    case 'tw3':
      return `// tailwind.config.js → theme.extend.colors\n'${id}': {\n${shades.map(s => `  ${s.step}: '${rgbToHex(s.rgb)}',`).join('\n')}\n},`;
    case 'json':
      return JSON.stringify({ [id]: Object.fromEntries(shades.map(s => [s.step, rgbToHex(s.rgb)])) }, null, 2);
  }
}

/** For an oklch() input, whether it was outside sRGB and had to be adjusted. */
function outOfGamut(input: string): boolean {
  const m = input.trim().toLowerCase().match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)(%?)\s+([\d.]+)/);
  if (!m) return false;
  const L = m[2] ? +m[1] / 100 : +m[1];
  const C = m[4] ? (+m[3] / 100) * 0.4 : +m[3];
  return !oklchInSrgb({ L, C, h: +m[5] });
}

export default function ColorTools() {
  const [input, setInput] = useState('#6d5dfc');
  const [paletteType, setPaletteType] = useState<PaletteType>('complementary');
  const [scaleName, setScaleName] = useState('brand');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('css');

  const rgb = useMemo(() => parseColor(input), [input]);
  const opaque = useMemo(() => (rgb ? { ...rgb, a: 1 } : null), [rgb]);
  const name = useMemo(() => (opaque ? getColorName(opaque) : null), [opaque]);
  const palette = useMemo(() => (opaque ? generatePalette(opaque, paletteType) : []), [opaque, paletteType]);
  const shades = useMemo(() => (opaque ? generateShades(opaque) : []), [opaque]);
  const shadeExport = useMemo(() => exportShades(scaleName, shades, exportFormat), [scaleName, shades, exportFormat]);

  const rows = rgb
    ? [
        ...FORMATS.map(f => ({ label: f.label, value: formatColor(rgb, f.format) })),
        { label: 'shadcn var', value: formatHslChannels(rgb) },
        { label: 'Tailwind', value: `bg-[${rgbToHex(rgb, true)}]` },
      ]
    : [];

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-8">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
          <Droplets className="h-6 w-6" /> Color Converter
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Paste a colour in any CSS format to get every other format, harmonies and a full shade scale.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Input</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  aria-label="Pick a colour"
                  value={rgb ? rgbToHex(rgb) : '#000000'}
                  onChange={e => setInput(e.target.value)}
                  className="h-11 w-11 shrink-0 cursor-pointer rounded-md border border-border bg-transparent p-0.5"
                />
                <Input
                  aria-label="Colour value"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder="#6d5dfc, rgb(109 93 252 / 50%), oklch(0.6 0.2 280), tomato…"
                  className="font-mono text-sm"
                  spellCheck={false}
                />
              </div>
              {rgb ? (
                <>
                  <Swatch color={rgb} className="h-24 w-full rounded-md">
                    {name && (
                      <span className="absolute bottom-2 left-2 rounded bg-background/85 px-2 py-0.5 text-xs font-medium text-foreground">
                        {name.exact ? name.name : `≈ ${name.name}`}
                        {(rgb.a ?? 1) < 1 && ` · ${Math.round((rgb.a ?? 1) * 100)}% opacity`}
                      </span>
                    )}
                  </Swatch>
                  {outOfGamut(input) && (
                    <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      Outside the sRGB range most screens show: chroma was reduced to display and convert it.
                    </p>
                  )}
                  <Button asChild size="sm" variant="outline" className="text-xs">
                    <Link to={`/contrast?fg=${encodeURIComponent(rgbToHex(rgb))}`}>Check its contrast →</Link>
                  </Button>
                </>
              ) : (
                <p role="alert" className="text-xs text-destructive">
                  {input.trim() ? 'Not a colour this tool can read. Try hex, rgb(), hsl(), hwb(), oklab(), oklch() or a CSS name.' : 'Enter a colour.'}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Palette className="h-4 w-4" /> Harmonies
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <ChipGroup<PaletteType> label="Harmony" items={PALETTES} value={paletteType} onChange={setPaletteType} />
              <div className="flex overflow-hidden rounded-md border border-border">
                {palette.map((c, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setInput(rgbToHex(c))}
                    aria-label={`Use ${rgbToHex(c)}`}
                    className="group relative h-16 flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    style={{ backgroundColor: rgbToHex(c) }}
                  >
                    <span className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded bg-background/85 px-1.5 py-0.5 font-mono text-[10px] text-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      {rgbToHex(c)}
                    </span>
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Rotated in OKLCH, so every colour keeps the same perceived lightness. Click one to use it.</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">All formats</CardTitle>
          </CardHeader>
          <CardContent>
            {rows.length ? (
              <div className="space-y-2">
                {rows.map(row => (
                  <div key={row.label} className="flex items-center gap-3 rounded-md border border-border bg-muted/30 px-3 py-2">
                    <span className="w-20 shrink-0 text-xs font-medium text-muted-foreground">{row.label}</span>
                    <code className="min-w-0 flex-1 truncate font-mono text-sm text-foreground">{row.value}</code>
                    <CopyButton text={row.value} label={`Copy ${row.label}`} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">Enter a colour to see its conversions.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {opaque && (
        <Card className="mt-6">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              <Layers className="h-4 w-4" /> Shade scale
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-11 overflow-hidden rounded-md border border-border">
              {shades.map(s => (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => setInput(rgbToHex(s.rgb))}
                  aria-label={`Use shade ${s.step}, ${rgbToHex(s.rgb)}`}
                  className="flex h-20 flex-col justify-end p-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  style={{ backgroundColor: rgbToHex(s.rgb), color: s.step >= 500 ? '#fff' : '#000' }}
                >
                  <span className="text-[11px] font-semibold">{s.step}</span>
                  <span className="hidden font-mono text-[10px] opacity-80 md:block">{rgbToHex(s.rgb)}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                Name
                <Input value={scaleName} onChange={e => setScaleName(e.target.value)} className="h-8 w-32 font-mono text-xs" />
              </label>
              <ChipGroup<ExportFormat> label="Export format" items={EXPORTS} value={exportFormat} onChange={setExportFormat} />
              <CopyButton text={shadeExport} label="Copy code" showLabel className="ml-auto border border-border" />
            </div>
            <pre className="max-h-64 overflow-auto rounded-md border border-border bg-muted/40 p-3 font-mono text-xs text-foreground">{shadeExport}</pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
