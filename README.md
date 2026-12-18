# Capture Studio

Site statique pour GitHub Pages.

## Publication

1. Activer GitHub Pages depuis **Settings > Pages**.
2. Choisir **Deploy from a branch**, puis `main` / `/ (root)`.
3. Ajouter les droits Pages Actions si nécessaire.

## Administration des photos

Ouvrir `admin.html`, puis saisir :
- `utilisateur/depot`
- un Personal Access Token GitHub classique avec les permissions Contents et Pull requests

La photo et ses informations sont envoyées dans une nouvelle branche. Une Pull Request est créée pour validation. Après fusion, GitHub Pages publie la modification.

**Important :** le jeton n’est pas enregistré par le site. Il reste accessible dans la mémoire de la page de cette session. Pour plus de sécurité, utilisez un jeton de durée limitée.
