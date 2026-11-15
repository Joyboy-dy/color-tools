import { cn } from '@/lib/utils';

/** A row of buttons where exactly one is selected. */
export function ChipGroup<T extends string>({ items, value, onChange, label }: {
  items: { label: string; value: T }[]; value: T; onChange: (v: T) => void; label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {items.map(item => (
        <button
          key={item.value}
          type="button"
          role="radio"
          aria-checked={value === item.value}
          onClick={() => onChange(item.value)}
          className={cn(
            'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === item.value ? 'border-foreground bg-foreground text-background' : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
