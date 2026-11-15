import { Link } from 'react-router-dom';
import { ArrowRight, Code2, Eye, FileText, Layers, Moon, Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';

const FEATURES = [
  {
    icon: Palette,
    title: 'Any format in, every format out',
    description: 'HEX, RGB, HSL, HWB, OKLAB, OKLCH and CSS names, old and modern syntax, transparency included.',
    link: '/colors',
  },
  {
    icon: Layers,
    title: 'Shade scales and harmonies',
    description: 'An 11-step scale from 50 to 950, exported as CSS variables, Tailwind 3 or 4 config, or JSON.',
    link: '/colors',
  },
  {
    icon: Eye,
    title: 'WCAG contrast',
    description: 'Ratios, AA and AAA levels, and the nearest text or background colour that passes.',
    link: '/contrast',
  },
  {
    icon: Code2,
    title: 'Component analyzer',
    description: 'Paste a Tailwind component and your theme: every element, variant and hover state is checked.',
    link: '/contrast',
  },
  {
    icon: Moon,
    title: 'Light and dark mode',
    description: 'Reads :root and .dark from your CSS, and writes fixes in your theme’s own format.',
    link: '/contrast',
  },
  {
    icon: FileText,
    title: 'Whole-file conversion',
    description: 'Convert every colour of a stylesheet or JSON theme at once. Selectors and links are left alone.',
    link: '/file-converter',
  },
];

export default function Index() {
  return (
    <div className="flex flex-col">
      <section className="flex flex-col items-center px-6 py-24 text-center">
        <h1 className="max-w-2xl animate-fade-in text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
          Colour tools for people who ship interfaces
        </h1>
        <p className="mt-5 max-w-xl animate-fade-in text-lg text-muted-foreground" style={{ animationDelay: '0.1s' }}>
          Convert colours, build shade scales, and check the contrast of real components against your own theme. Free, in your browser.
        </p>
        <div className="mt-8 flex animate-fade-in flex-wrap justify-center gap-3" style={{ animationDelay: '0.2s' }}>
          <Button asChild size="lg">
            <Link to="/colors">Open the converter <ArrowRight className="ml-1.5 h-4 w-4" /></Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/contrast">Check a component</Link>
          </Button>
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl gap-4 px-6 pb-24 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f, i) => (
          <Link
            key={f.title}
            to={f.link}
            className="flex animate-fade-in flex-col rounded-lg border border-border bg-card p-6 transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            style={{ animationDelay: `${0.25 + i * 0.06}s` }}
          >
            <f.icon className="mb-4 h-5 w-5 text-foreground" />
            <h2 className="mb-2 font-semibold text-foreground">{f.title}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{f.description}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
