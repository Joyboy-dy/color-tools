import { useDeferredValue, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeftRight, CheckCircle2, ChevronDown, ChevronRight, Code2, Eye, Info, Moon, ShieldAlert, Sun, Wrench,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { CopyButton } from '@/components/CopyButton';
import { Swatch } from '@/components/Swatch';
import { formatRgb, parseColor, rgbToHex, type RGB } from '@/lib/color-utils';
import { contrastRatio, formatRatio, getWcagLevel, suggestAccessibleColor, WCAG } from '@/lib/color-helpers';
import {
  analyzeComponent, detectSemanticMisuse, suggestFixes, type ContrastCheck, type ContrastFix,
} from '@/lib/component-analyzer';
import { hasDarkMode, parseTheme, tokenCount } from '@/lib/theme-parser';
import { cn } from '@/lib/utils';

// ── Shared pieces ──

function Level({ pass, label }: { pass: boolean; label: string }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold',
      pass ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : 'bg-red-500/10 text-red-700 dark:text-red-400',
    )}>
      {label} {pass ? '✓' : '✗'}
    </span>
  );
}

function Levels({ ratio }: { ratio: number }) {
  const l = getWcagLevel(ratio);
  return (
    <div className="flex flex-wrap gap-1.5">
      <Level pass={l.aa} label="AA" />
      <Level pass={l.aaLarge} label="AA large" />
      <Level pass={l.aaa} label="AAA" />
      <Level pass={l.aaaLarge} label="AAA large" />
    </div>
  );
}

function Sample({ fg, bg, compact }: { fg: RGB; bg: RGB; compact?: boolean }) {
  return (
    <Swatch color={bg} className={cn('rounded-md', compact ? 'px-3 py-2' : 'p-4')}>
      <div className="relative" style={{ color: formatRgb(fg) }}>
        <p className={cn('font-bold', compact ? 'text-sm' : 'text-lg')}>Sample text Aa</p>
        {!compact && <p className="mt-1 text-sm">The quick brown fox jumps over the lazy dog.</p>}
      </div>
    </Swatch>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const rgb = parseColor(value);
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</span>
      <span className="flex items-center gap-3">
        <input type="color" aria-label={`${label} picker`} value={rgb ? rgbToHex(rgb) : '#000000'} onChange={e => onChange(e.target.value)}
          className="h-10 w-10 shrink-0 cursor-pointer rounded border border-border bg-transparent p-0.5" />
        <Input value={value} onChange={e => onChange(e.target.value)} className="font-mono text-sm" spellCheck={false}
          aria-invalid={!rgb} />
      </span>
      {!rgb && <span role="alert" className="mt-1 block text-xs text-destructive">Not a colour this tool can read.</span>}
    </label>
  );
}

// ── Examples ──

const EXAMPLE_COMPONENT = `import { cva } from "class-variance-authority"

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-white hover:bg-destructive/90",
        outline: "border bg-background hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
    },
  }
)

export function Hint() {
  return <p className="text-sm text-muted-foreground">Saved 2 minutes ago</p>
}`;

const EXAMPLE_THEME = `:root {
  --background: oklch(1 0 0);
  --foreground: oklch(0.145 0 0);
  --primary: oklch(0.205 0 0);
  --primary-foreground: oklch(0.985 0 0);
  --secondary: oklch(0.97 0 0);
  --secondary-foreground: oklch(0.205 0 0);
  --accent: oklch(0.97 0 0);
  --accent-foreground: oklch(0.205 0 0);
  --muted-foreground: oklch(0.7 0 0);
  --destructive: oklch(0.65 0.22 27);
}

.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --primary: oklch(0.922 0 0);
  --primary-foreground: oklch(0.205 0 0);
  --secondary: oklch(0.269 0 0);
  --secondary-foreground: oklch(0.985 0 0);
  --accent: oklch(0.269 0 0);
  --accent-foreground: oklch(0.985 0 0);
  --muted-foreground: oklch(0.708 0 0);
  --destructive: oklch(0.704 0.191 22.216);
}`;

// ── Manual check ──

function ManualCheck({ fg, setFg }: { fg: string; setFg: (v: string) => void }) {
  const [bg, setBg] = useState('#ffffff');
  const fgRgb = parseColor(fg);
  const bgRgb = parseColor(bg);
  const ratio = fgRgb && bgRgb ? contrastRatio(fgRgb, bgRgb) : null;
  const solidBg = bgRgb ? { ...bgRgb, a: 1 } : null;
  const fixFg = ratio !== null && ratio < WCAG.AA && fgRgb && solidBg ? suggestAccessibleColor(fgRgb, solidBg) : null;
  const fixBg = ratio !== null && ratio < WCAG.AA && fgRgb && solidBg ? suggestAccessibleColor(solidBg, { ...fgRgb, a: 1 }) : null;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Colours</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <ColorField label="Text" value={fg} onChange={setFg} />
          <ColorField label="Background" value={bg} onChange={setBg} />
          <Button size="sm" variant="outline" className="text-xs" onClick={() => { setFg(bg); setBg(fg); }}>
            <ArrowLeftRight className="mr-1 h-3 w-3" /> Swap
          </Button>
        </CardContent>
      </Card>
      <div className="space-y-4">
        {fgRgb && bgRgb && ratio !== null ? (
          <>
            <Card>
              <CardContent className="space-y-3 p-4">
                <Sample fg={fgRgb} bg={bgRgb} />
                <div className="flex items-baseline justify-between">
                  <span className="text-sm text-muted-foreground">Contrast ratio</span>
                  <span className="text-2xl font-bold tabular-nums text-foreground">{formatRatio(ratio)}</span>
                </div>
                <Levels ratio={ratio} />
              </CardContent>
            </Card>
            {(fixFg || fixBg) && (
              <Card>
                <CardContent className="space-y-3 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-foreground"><Wrench className="h-3.5 w-3.5" /> Nearest colours that pass AA (4.5:1)</p>
                  {[{ label: 'Text', rgb: fixFg, apply: setFg }, { label: 'Background', rgb: fixBg, apply: setBg }].map(s => s.rgb && (
                    <div key={s.label} className="flex items-center gap-3">
                      <Swatch color={s.rgb} className="h-8 w-8 rounded" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">{s.label}</p>
                        <code className="font-mono text-sm text-foreground">{rgbToHex(s.rgb)}</code>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {formatRatio(s.label === 'Text' ? contrastRatio(s.rgb, solidBg!) : contrastRatio(fgRgb, s.rgb))}
                      </span>
                      <Button size="sm" variant="outline" className="ml-auto text-xs" onClick={() => s.apply(rgbToHex(s.rgb!))}>Apply</Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
            <p className="flex items-start gap-2 rounded-md bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              WCAG 2 asks for 4.5:1 for body text (AA), 3:1 for large text (24px, or 18.66px bold) and 7:1 for AAA.
              Translucent colours are first blended over the background, as the browser does.
            </p>
          </>
        ) : (
          <Card><CardContent className="py-12 text-center text-sm text-muted-foreground">Enter two colours to compare them.</CardContent></Card>
        )}
      </div>
    </div>
  );
}

// ── Component analyzer ──

function FixList({ fixes }: { fixes: ContrastFix[] }) {
  const variables = fixes.filter(f => f.kind === 'variable');
  const block = (['light', 'dark'] as const)
    .map(mode => {
      const lines = variables.filter(f => f.mode === mode).map(f => `  ${f.target}: ${f.replacement};`);
      return lines.length ? `${mode === 'light' ? ':root' : '.dark'} {\n${lines.join('\n')}\n}` : '';
    })
    .filter(Boolean)
    .join('\n\n');

  return (
    <div className="space-y-2">
      {fixes.map((f, i) => (
        <div key={i} className="rounded-md border border-border p-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded bg-muted px-1.5 py-0.5 font-medium text-muted-foreground">{f.mode === 'dark' ? 'Dark' : 'Light'}</span>
            <code className="font-mono text-foreground">{f.target}</code>
            <span className="text-muted-foreground">→</span>
            <Swatch color={f.preview} className="h-4 w-4 rounded-sm" />
            <code className="font-mono text-foreground">{f.replacement}</code>
            <CopyButton text={f.kind === 'variable' ? `${f.target}: ${f.replacement};` : f.replacement} className="ml-auto" />
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Fixes {f.checks.map(c => `${c.element}${c.state === 'hover' ? ' (hover)' : ''}`).filter((v, j, a) => a.indexOf(v) === j).join(', ')}.
          </p>
        </div>
      ))}
      {block && (
        <div className="rounded-md border border-border bg-muted/40 p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-medium text-foreground">All variable changes</p>
            <CopyButton text={block} label="Copy CSS" showLabel />
          </div>
          <pre className="overflow-x-auto font-mono text-xs text-foreground">{block}</pre>
        </div>
      )}
    </div>
  );
}

function CheckRow({ check }: { check: ContrastCheck }) {
  const pass = check.ratio >= WCAG.AA;
  return (
    <div className="grid grid-cols-[96px_1fr_auto] items-center gap-3 py-2">
      <Sample fg={check.fg} bg={check.bg} compact />
      <div className="min-w-0 text-[11px] leading-relaxed">
        <div className="flex gap-1.5 text-muted-foreground">
          {check.mode === 'dark' ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
          <span>{check.mode === 'dark' ? 'Dark' : 'Light'}{check.state === 'hover' ? ' · hover' : ''}</span>
        </div>
        <code className="block truncate font-mono text-foreground" title={check.fgLabel}>{check.fgLabel}</code>
        <code className="block truncate font-mono text-muted-foreground" title={check.bgLabel}>on {check.bgLabel}</code>
      </div>
      <div className="text-right">
        <p className={cn('text-sm font-bold tabular-nums', pass ? 'text-foreground' : 'text-red-700 dark:text-red-400')}>{formatRatio(check.ratio)}</p>
        <p className="text-[10px] text-muted-foreground">{pass ? 'AA ✓' : getWcagLevel(check.ratio).aaLarge ? 'Large text only' : 'Fails'}</p>
      </div>
    </div>
  );
}

function ElementGroup({ name, checks }: { name: string; checks: ContrastCheck[] }) {
  const worst = Math.min(...checks.map(c => c.ratio));
  const [open, setOpen] = useState(worst < WCAG.AA);
  return (
    <div className="rounded-lg border border-border">
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
        className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-muted/50">
        {open ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
        <code className="font-mono text-xs text-foreground">{name}</code>
        <span className="ml-auto text-xs text-muted-foreground">{checks.length} check{checks.length > 1 ? 's' : ''}</span>
        <span className={cn('text-xs font-semibold tabular-nums', worst >= WCAG.AA ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400')}>
          {formatRatio(worst)}
        </span>
      </button>
      {open && <div className="divide-y divide-border border-t border-border px-3">{checks.map((c, i) => <CheckRow key={i} check={c} />)}</div>}
    </div>
  );
}

function ComponentAnalyzer() {
  const [code, setCode] = useState('');
  const [themeText, setThemeText] = useState('');
  const deferredCode = useDeferredValue(code);
  const deferredTheme = useDeferredValue(themeText);

  const theme = useMemo(() => parseTheme(deferredTheme), [deferredTheme]);
  const analysis = useMemo(() => (deferredCode.trim() ? analyzeComponent(deferredCode, theme) : null), [deferredCode, theme]);
  const fixes = useMemo(() => (analysis ? suggestFixes(analysis.checks) : []), [analysis]);
  const semantic = useMemo(() => (analysis ? detectSemanticMisuse(analysis.elements) : []), [analysis]);
  const grouped = useMemo(() => {
    const map = new Map<string, ContrastCheck[]>();
    for (const c of analysis?.checks ?? []) map.set(c.element, [...(map.get(c.element) ?? []), c]);
    return [...map.entries()];
  }, [analysis]);

  const failing = analysis?.checks.filter(c => c.ratio < WCAG.AA).length ?? 0;
  const themeTokens = tokenCount(theme);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-sm font-medium"><Code2 className="h-4 w-4" /> Component code</CardTitle>
              <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { setCode(EXAMPLE_COMPONENT); setThemeText(EXAMPLE_THEME); }}>
                Load example
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Textarea value={code} onChange={e => setCode(e.target.value)} spellCheck={false} aria-label="Component code"
              placeholder={'Paste a component that uses Tailwind classes: React, Vue, Svelte, HTML…\n\nRead: className="…", class="…", cn()/clsx(), cva() variants, arbitrary values like bg-[#ff0000], opacity like bg-primary/90, dark: and hover: states.'}
              className="min-h-[240px] font-mono text-xs leading-relaxed" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-medium">
              Theme <span className="font-normal text-muted-foreground">(optional)</span>
              {themeTokens > 0 && (
                <span className="ml-auto text-xs font-normal text-muted-foreground">
                  {themeTokens} variables{hasDarkMode(theme) ? ' · light and dark' : ''}
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Textarea value={themeText} onChange={e => setThemeText(e.target.value)} spellCheck={false} aria-label="Theme CSS"
              placeholder={':root { --primary: …; }  .dark { --primary: …; }\n\nPaste your whole globals.css or tailwind.config: only colour variables are used. HSL channels (shadcn), oklch(), hex, @theme and var() chains are read.'}
              className="min-h-[140px] font-mono text-xs leading-relaxed" />
            <p className="text-[11px] text-muted-foreground">Without a theme, only Tailwind's default palette and arbitrary values can be checked.</p>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        {!analysis ? (
          <Card>
            <CardContent className="py-16 text-center">
              <Code2 className="mx-auto mb-4 h-12 w-12 text-muted-foreground/30" />
              <p className="mb-1 text-sm font-medium text-foreground">Paste a component to check it</p>
              <p className="mx-auto max-w-sm text-xs leading-relaxed text-muted-foreground">
                Every element, variant, hover state and mode is checked against WCAG AA, with fixes written in your theme's format.
              </p>
              <Button variant="outline" size="sm" className="mt-4 text-xs" onClick={() => { setCode(EXAMPLE_COMPONENT); setThemeText(EXAMPLE_THEME); }}>
                Try the example
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            <Card>
              <CardContent className="flex items-center gap-3 p-4">
                {failing ? <AlertTriangle className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" /> : <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />}
                <div className="text-sm">
                  <p className="font-medium text-foreground">
                    {analysis.checks.length === 0 ? 'No text and background pair found' : failing ? `${failing} of ${analysis.checks.length} checks fail WCAG AA` : `All ${analysis.checks.length} checks pass WCAG AA`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {analysis.elements.length} element{analysis.elements.length > 1 ? 's' : ''} · {analysis.modes.length > 1 ? 'light and dark modes' : 'light mode'}
                  </p>
                </div>
              </CardContent>
            </Card>

            {analysis.unresolved.length > 0 && (
              <Card>
                <CardContent className="space-y-2 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-foreground"><AlertTriangle className="h-3.5 w-3.5" />
                    {themeTokens ? 'Not defined in your theme' : 'Unknown colours: paste your theme to check them'}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {analysis.unresolved.map(t => <code key={t} className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">{t}</code>)}
                  </div>
                </CardContent>
              </Card>
            )}

            {fixes.length > 0 && (
              <Card>
                <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-sm font-medium"><Wrench className="h-4 w-4" /> Suggested fixes</CardTitle></CardHeader>
                <CardContent><FixList fixes={fixes} /></CardContent>
              </Card>
            )}

            {semantic.length > 0 && (
              <Card>
                <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-sm font-medium"><ShieldAlert className="h-4 w-4" /> Meaning of colours</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {semantic.map((s, i) => (
                    <p key={i} className="text-xs leading-relaxed text-muted-foreground">
                      <code className="font-mono text-foreground">{s.className}</code> in <code className="font-mono text-foreground">{s.element}</code>: {s.message}
                    </p>
                  ))}
                </CardContent>
              </Card>
            )}

            {grouped.length > 0 && (
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Checks by element</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {grouped.map(([name, checks]) => <ElementGroup key={name + checks.length} name={name} checks={checks} />)}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ── Light and dark ──

function LightDark({ fg, setFg }: { fg: string; setFg: (v: string) => void }) {
  const [lightBg, setLightBg] = useState('#ffffff');
  const [darkBg, setDarkBg] = useState('#0a0a0a');
  const fgRgb = parseColor(fg);
  const modes = [
    { name: 'Light', icon: Sun, bg: parseColor(lightBg) },
    { name: 'Dark', icon: Moon, bg: parseColor(darkBg) },
  ];
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_1fr]">
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Colours</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <ColorField label="Colour to test" value={fg} onChange={setFg} />
          <ColorField label="Light background" value={lightBg} onChange={setLightBg} />
          <ColorField label="Dark background" value={darkBg} onChange={setDarkBg} />
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        {fgRgb && modes.map(({ name, icon: Icon, bg }) => bg && (
          <Card key={name}>
            <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-sm font-medium"><Icon className="h-4 w-4" /> {name}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Swatch color={bg} className="rounded-lg p-5">
                <div className="relative space-y-2" style={{ color: formatRgb(fgRgb) }}>
                  <p className="text-xl font-bold">Heading</p>
                  <p className="text-sm">Body text, the quick brown fox.</p>
                  <span className="inline-block rounded-md border px-3 py-1 text-sm font-medium" style={{ borderColor: formatRgb(fgRgb) }}>Outline button</span>
                </div>
              </Swatch>
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted-foreground">Ratio</span>
                <span className="text-lg font-bold tabular-nums text-foreground">{formatRatio(contrastRatio(fgRgb, bg))}</span>
              </div>
              <Levels ratio={contrastRatio(fgRgb, bg)} />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function ContrastChecker() {
  const [searchParams] = useSearchParams();
  const [fg, setFg] = useState(searchParams.get('fg') || '#6d5dfc');

  return (
    <div className="mx-auto max-w-7xl px-6 py-10">
      <div className="mb-8">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground"><Eye className="h-6 w-6" /> Contrast Checker</h1>
        <p className="mt-1 text-sm text-muted-foreground">Check WCAG contrast for two colours, a whole component, or a colour in light and dark mode.</p>
      </div>
      <Tabs defaultValue={searchParams.get('fg') ? 'manual' : 'component'} className="space-y-6">
        <TabsList className="grid w-full max-w-xl grid-cols-3">
          <TabsTrigger value="manual" className="gap-1.5"><Eye className="h-3.5 w-3.5" /> Two colours</TabsTrigger>
          <TabsTrigger value="component" className="gap-1.5"><Code2 className="h-3.5 w-3.5" /> Component</TabsTrigger>
          <TabsTrigger value="themes" className="gap-1.5"><Sun className="h-3.5 w-3.5" /> Light / dark</TabsTrigger>
        </TabsList>
        <TabsContent value="manual"><ManualCheck fg={fg} setFg={setFg} /></TabsContent>
        <TabsContent value="component"><ComponentAnalyzer /></TabsContent>
        <TabsContent value="themes"><LightDark fg={fg} setFg={setFg} /></TabsContent>
      </Tabs>
    </div>
  );
}
