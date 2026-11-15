<p align="center">
  <img src="public/favicon.svg" width="64" height="64" alt="" />
</p>

<h1 align="center">Color Tools</h1>

<p align="center">
  Convertir des couleurs, créer des nuanciers et vérifier le contraste de vrais composants, directement dans le navigateur.
</p>

<p align="center">
  <a href="https://github.com/Joyboy-dy/color-tools/actions/workflows/ci.yml"><img src="https://github.com/Joyboy-dy/color-tools/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-blue.svg" alt="Licence MIT" /></a>
</p>

---

Color Tools est une application web libre pour les développeurs front-end et les designers. Tout fonctionne dans le navigateur : rien n'est envoyé à un serveur.

## Fonctionnalités

### Convertisseur
- Lit tous les formats CSS : HEX (3, 4, 6 ou 8 chiffres), `rgb()`, `hsl()`, `hwb()`, `oklab()`, `oklch()`, les noms CSS, l'ancienne syntaxe à virgules et la syntaxe moderne (`rgb(255 0 0 / 50%)`).
- Donne la couleur dans tous les formats, transparence comprise, plus le format des variables shadcn/ui (`H S% L%`) et une classe Tailwind arbitraire.
- Signale les couleurs OKLCH hors de l'espace sRGB des écrans.
- **Harmonies** (complémentaire, analogue, triadique…) calculées en OKLCH, pour garder la même luminosité perçue.
- **Nuancier 50 à 950** autour d'une couleur, exportable en variables CSS, `@theme` Tailwind 4, config Tailwind 3 ou JSON.

### Contraste (WCAG 2)
- **Deux couleurs** : ratio, niveaux AA, AA grand texte, AAA, et la couleur de texte ou de fond la plus proche qui passe AA.
- **Analyse de composant** : collez un composant Tailwind (React, Vue, Svelte, HTML) et votre thème.
  - Lit `className`, `class`, `cn()`/`clsx()`, les variantes `cva()`, les valeurs arbitraires (`bg-[#ff0000]`), l'opacité (`bg-primary/90`), les états `hover:` et le mode `dark:`.
  - Lit le thème : blocs `:root` et `.dark`, `@theme`, chaînes de `var()`, valeurs HSL de shadcn, `oklch()`, hex.
  - Vérifie chaque élément, chaque variante, chaque état et chaque mode, en associant le texte et le fond **du même élément**.
  - Propose une correction par couleur fautive, sans contradiction, écrite **dans le format de votre thème**, en modifiant le texte ou le fond selon le plus petit changement. Pour une couleur de la palette Tailwind, propose la nuance la plus proche qui passe (`text-gray-400` → `text-gray-500`).
  - Signale les tokens absents du thème et les couleurs d'erreur ou de succès utilisées hors de leur rôle.
- **Clair / sombre** : une couleur testée sur un fond clair et un fond sombre.

### Convertisseur de fichiers
- Convertit d'un coup toutes les couleurs d'une feuille de style, d'un thème JSON ou de tout fichier texte, en direct.
- Garde la transparence ; laisse intacts les sélecteurs (`#bed { … }`), les liens (`url(#id)`) et les valeurs calculées (`hsl(var(--x))`).
- Option pour convertir aussi les noms de couleurs utilisés comme valeurs.

## Démarrer

Prérequis : Node.js 20 ou plus et [pnpm](https://pnpm.io).

```bash
git clone https://github.com/Joyboy-dy/color-tools.git
cd color-tools
pnpm install
pnpm dev
```

Puis ouvrez http://localhost:8080.

| Commande | Rôle |
| --- | --- |
| `pnpm dev` | Serveur de développement |
| `pnpm test` | Tests unitaires (couleurs, contraste, analyse, conversion) |
| `pnpm lint` | ESLint |
| `pnpm build` | Build de production dans `dist/` |

## Organisation du code

| Fichier | Rôle |
| --- | --- |
| `src/lib/color-utils.ts` | Lecture et conversion des couleurs (sRGB, HSL, HWB, OKLab, OKLCH), avec alpha |
| `src/lib/color-helpers.ts` | Contraste WCAG, suggestion de couleur accessible, harmonies, nuancier |
| `src/lib/theme-parser.ts` | Lecture des variables CSS d'un thème, clair et sombre |
| `src/lib/component-analyzer.ts` | Extraction des éléments d'un composant, vérifications et corrections |
| `src/lib/file-color-converter.ts` | Détection et conversion des couleurs d'un fichier |

Stack : React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix), Vitest.

## Limites connues

- Le contraste suit WCAG 2 (le ratio des normes actuelles), pas encore APCA.
- La palette Tailwind intégrée est celle de Tailwind 3 (hex) ; celle de Tailwind 4 (OKLCH) en est très proche.
- L'analyse vérifie le texte sur son fond, pas les bordures ni les icônes (ratio 3:1).

## Contribuer

Les contributions sont bienvenues : lisez [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE) © Joyboy-dy
