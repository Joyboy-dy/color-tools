import { useDeferredValue, useMemo, useRef, useState, type DragEvent } from 'react';
import { Download, FileText, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { ChipGroup } from '@/components/ChipGroup';
import { CopyButton } from '@/components/CopyButton';
import { Swatch } from '@/components/Swatch';
import { convertFileContent, type OutputFormat } from '@/lib/file-color-converter';
import { cn } from '@/lib/utils';

const FORMATS: { label: string; value: OutputFormat }[] = [
  { label: 'HEX', value: 'hex' },
  { label: 'RGB', value: 'rgb' },
  { label: 'HSL', value: 'hsl' },
  { label: 'HWB', value: 'hwb' },
  { label: 'OKLAB', value: 'oklab' },
  { label: 'OKLCH', value: 'oklch' },
];

const ACCEPT = '.css,.scss,.sass,.less,.json,.svg,.html,.htm,.xml,.txt,.md,.ts,.tsx,.js,.jsx,.mjs,.vue,.svelte,.yaml,.yml,.toml';
const MAX_BYTES = 5 * 1024 * 1024;

export default function FileConverter() {
  const [content, setContent] = useState('');
  const [fileName, setFileName] = useState('');
  const [format, setFormat] = useState<OutputFormat>('oklch');
  const [namedColors, setNamedColors] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const deferred = useDeferredValue(content);

  const { result, count, matches } = useMemo(
    () => convertFileContent(deferred, format, { namedColors }),
    [deferred, format, namedColors],
  );
  const unique = useMemo(() => {
    const seen = new Map<string, (typeof matches)[number]>();
    for (const m of matches) if (!seen.has(m.original)) seen.set(m.original, m);
    return [...seen.values()];
  }, [matches]);

  const readFile = (file: File) => {
    if (file.size > MAX_BYTES) {
      toast.error('This file is over 5 MB. Split it or paste only the part with colours.');
      return;
    }
    file.text().then(text => {
      setContent(text);
      setFileName(file.name);
    }, () => toast.error('This file could not be read as text.'));
  };

  const onDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) readFile(file);
  };

  const download = () => {
    const dot = fileName.lastIndexOf('.');
    const name = fileName ? (dot > 0 ? `${fileName.slice(0, dot)}-${format}${fileName.slice(dot)}` : `${fileName}-${format}`) : `colors-${format}.txt`;
    const url = URL.createObjectURL(new Blob([result], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const clear = () => {
    setContent('');
    setFileName('');
    if (fileInput.current) fileInput.current.value = '';
  };

  return (
    <div
      className="mx-auto max-w-6xl px-6 py-10"
      onDragOver={e => { e.preventDefault(); setDragging(true); }}
      onDragLeave={e => { if (e.currentTarget === e.target) setDragging(false); }}
      onDrop={onDrop}
    >
      <div className="mb-8">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground"><FileText className="h-6 w-6" /> File Converter</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Convert every colour of a stylesheet, a JSON theme or any text file to one format. Transparency is kept; selectors and links are left alone.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className={cn(dragging && 'ring-2 ring-ring')}>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex min-w-0 items-center gap-2 text-sm font-medium">
                <Upload className="h-4 w-4 shrink-0" />
                <span className="truncate">{fileName || 'Source'}</span>
              </CardTitle>
              <div className="flex items-center gap-1">
                <input ref={fileInput} type="file" accept={ACCEPT} className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) readFile(f); }} />
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => fileInput.current?.click()}>Open a file</Button>
                {content && (
                  <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={clear} aria-label="Clear">
                    <X className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              value={content}
              onChange={e => setContent(e.target.value)}
              spellCheck={false}
              aria-label="Source content"
              placeholder={dragging ? 'Drop the file here' : 'Drop a file anywhere on this page, open one, or paste its content.\n\n:root {\n  --primary: #6d5dfc;\n  --overlay: rgba(0, 0, 0, 0.5);\n}'}
              className="min-h-[320px] font-mono text-xs leading-relaxed"
            />
            {unique.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-muted-foreground">
                  {unique.length} colour{unique.length > 1 ? 's' : ''} found ({matches.length} use{matches.length > 1 ? 's' : ''})
                </p>
                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                  {unique.map(m => (
                    <span key={m.original} className="flex items-center gap-1.5 rounded border border-border bg-background px-2 py-1" title={`Line ${m.line}`}>
                      <Swatch color={m.rgb} className="h-3 w-3 rounded-sm" />
                      <code className="font-mono text-[10px] text-foreground">{m.original}</code>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm font-medium">Converted</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <ChipGroup<OutputFormat> label="Target format" items={FORMATS} value={format} onChange={setFormat} />
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={namedColors} onChange={e => setNamedColors(e.target.checked)} className="h-3.5 w-3.5 accent-foreground" />
              Also convert colour names used as values (red, white…)
            </label>
            {content ? (
              <>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    {count ? `${count} value${count > 1 ? 's' : ''} converted` : matches.length ? 'Already in this format' : 'No colour found'}
                  </p>
                  <div className="flex gap-1">
                    <CopyButton text={result} label="Copy" showLabel />
                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={download} disabled={!matches.length}>
                      <Download className="mr-1 h-3.5 w-3.5" /> Download
                    </Button>
                  </div>
                </div>
                <Textarea value={result} readOnly aria-label="Converted content" className="min-h-[320px] font-mono text-xs leading-relaxed" />
              </>
            ) : (
              <p className="py-16 text-center text-sm text-muted-foreground">The converted file appears here as you type.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
