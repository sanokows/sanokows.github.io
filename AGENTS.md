# Website project

- This repository hosts Sebastian Sanokowski's academic website on GitHub Pages.
- The active website is the classic academic design in `site/`. Original al-folio files remain in the repository but are not part of the production output.
- Edit `site/content.json` for biography, links, education, publication metadata, and the ordered homepage selection. Check publication details against the primary links; do not infer acceptance or current positions.
- List the full paper once when it supersedes a workshop version; retain separate workshop contributions. Record confirmed version relationships in `site/MEDIA.md`.
- `site/build.mjs` generates the homepage, publications page, 404 page, robots.txt, and sitemap in `dist/`. `site/assets/site.css` and `site/assets/site.js` control presentation and video playback. The build uses Node.js 22+ and no runtime dependencies.
- Run `node --run build` and `node --run check` after changes. Preview with `python3 -m http.server 4173 --bind 127.0.0.1 --directory dist`. Inspect desktop and mobile layouts and test video playback when changing those features.
- Keep media local where practical; record origin and attribution in `site/MEDIA.md`. Do not replace real research footage with illustrative footage.
- The decorative humanoid beneath the portrait randomly chooses Quiet emergence or Woven currents once per homepage load. It gathers during the first four seconds, keeps walking, and settles at fourteen seconds. The formed figure is enlarged and uses stronger particles; clicking the figure pauses its current frame, and clicking again resumes, with no visible icon or text. Phones and reduced-motion preferences get a still image; scrolling it out of view or hiding the page settles it immediately. Keep animation away from reading content. `site/assets/humanoid-model.mjs` contains the procedural artwork; `humanoid.mjs` handles playback, and the build generates a static SVG fallback.
- Do not display Sebastian's email address or mailto links on the website. Use his LinkedIn profile for contact. The CV is a private content source; do not copy it into the published assets.
- `.github/workflows/deploy.yml` builds and checks pull requests; only `main` or a manual run on `main` can deploy. GitHub Pages must use **GitHub Actions** as its publishing source. Do not re-enable the old Jekyll deployment workflow.
- Keep generated files and preview captures out of commits. Preserve the existing repository license and the font license.
