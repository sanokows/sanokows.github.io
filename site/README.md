# Sebastian's academic website

This is the active source for the classic academic layout. The homepage contains a short biography, portrait, six selected papers, playable videos for DiPLO, FERPO, DA-MDP, and DiffUCO, expandable academic background, selected honors, invited talks and tutorials, and contact links including LinkedIn. `/publications/` lists journal papers, conference papers, preprints, and workshop papers by year, with links to papers, code, and original social posts.

## Develop

Requires Node.js 22 or later. Building and checking do not require `npm install`.

```bash
node --run build
node --run check
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:4173. Run the build again after editing and reload the page.

This is a local preliminary preview, available while the server is running on this computer. It does not publish to GitHub Pages.

## Update content

- `content.json`: biography, affiliation, profile and contact links, academic background, selected honors, invited talks, publication list, and homepage paper IDs.
- `assets/site.css`: responsive layout and light/dark colors. The design follows the operating system's appearance.
- `assets/site.js`: progressive video controls and opening academic background from a navigation link. Content and native video controls also work without JavaScript.
- `build.mjs`: shared navigation, page markup, and build output.
- `MEDIA.md`: provenance for the portrait, footage, typeface, and factual content.

To add a publication, add an entry with a unique `id`, title, authors, year, venue or `Preprint`, and at least a `Paper` link. Add its ID to `selected` to feature it on the homepage. Label workshop papers explicitly and omit workshop versions superseded by a full paper. Video media is optional: include local video and poster paths, original source and attribution, dimensions, and optional captions. Narrated videos play with sound; silent animations may be muted and looped. All videos load on demand. The supplied CV is a private content source and is not published as a download.

## Publish on GitHub Pages

1. In this repository's Settings → Pages, choose **GitHub Actions** as the source.
2. Merge the reviewed website changes into `main`.
3. The **Build and deploy website** workflow builds, checks, and deploys `dist/` at https://sanokows.github.io/.

Pull requests build and validate the site without publishing. Publication changes use the same workflow. The former Jekyll deployment workflows have been consolidated; the retained al-folio source and example content are not included in `dist/`.
