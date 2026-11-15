# Contribuer à Color Tools

Merci de votre aide. Signalements de bugs, idées et pull requests sont bienvenus.

## Signaler un bug ou proposer une idée

Ouvrez une issue avec le modèle adapté. Pour un bug, donnez la couleur, le code ou le fichier qui pose problème, ce que vous attendiez et ce que vous avez obtenu.

## Proposer une modification

1. Forkez le dépôt et créez une branche depuis `main`.
2. Installez et lancez l'application :

   ```bash
   pnpm install
   pnpm dev
   ```

3. Faites votre modification. La logique se trouve dans `src/lib/` sous forme de fonctions pures : ajoutez un test dans le fichier `.test.ts` voisin pour toute nouvelle fonction ou correction.
4. Vérifiez que tout passe avant d'ouvrir la pull request :

   ```bash
   pnpm lint
   pnpm test
   pnpm build
   ```

5. Ouvrez la pull request en expliquant ce qui change pour l'utilisateur et pourquoi.

## Règles

- L'interface reste neutre (gris) : aucune teinte ne doit fausser la perception des couleurs étudiées.
- Toute paire texte/fond de l'interface passe WCAG AA, en clair et en sombre.
- Un ratio de contraste n'est jamais arrondi vers le haut : 4,49 échoue.
- Rien n'est envoyé à un serveur.

En contribuant, vous acceptez que votre contribution soit publiée sous [licence MIT](LICENSE).
