# Sebastian's academic website

This is the active source for the classic academic layout. The homepage contains a short biography, portrait, six selected papers, playable videos for DiPLO, FERPO, DA-MDP, and DiffUCO, expandable academic background, selected honors, invited talks and tutorials, and contact links including LinkedIn. `/publications/` lists journal papers, conference papers, preprints, and workshop papers by year, with links to papers, code, and original social posts.

DA-MDP leads the homepage selection. Its title and those of DiPLO, FERPO, DiffUCO and SDDS link to research posts. Each publication with a `project` object in `content.json` gets its own page at `/research/<id>/` and an entry in the sitemap. Each post follows the paper’s motivation, mathematical argument and results. Its heading and author list come from the publication record. The project object provides the short name, search metadata and optional video caption. Write the article body in `posts/<id>.html` with paragraphs, section headings and links to the relevant pages of the paper. Insert `<!-- video -->` where the publication’s player belongs. For a post without video, supply a static `project.figure` for link previews and reference it in the article. The build supplies the heading, byline, estimated reading time, publication details and related links.

Equations use native MathML and the local STIX Two Math font. Group displayed formulas in a `div.equation` so they can wrap independently on small screens. Keep the TeX transcription inside each displayed formula’s `annotation` in sync with the MathML. The sampling posts use K for the number of steps. DiffUCO uses temperature T and SDDS uses inverse temperature β. Link the relevant derivation and the corresponding lines of the public implementation.

The IEEE RAS Summer School entry in `talks` supplies the tutorial metadata and links. Its article lives in `posts/diffusion-rl.html` and appears at `/tutorials/diffusion-rl/`. The lecture deck stays in the public course repository. The build replaces `<!-- comparison -->` in the tutorial and `<!-- critic -->` in FERPO with inline SVG from `figures.mjs`. JavaScript lets readers change the displayed step. The final plots and captions are available without it.

The `logo` setting in `content.json` accepts `golden-core` or `pixel-galaxy`. Both designs are in `logos/` at 96, 256 and 512 pixels. The homepage uses the selected logo as an accessible link with the author’s name in the introduction. Interior pages keep the name beside the logo. The build reuses the 96-pixel PNG at the stable favicon URL and exports the 256-pixel touch icon.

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

The homepage plays three artistic scenes: **walking**, **lifting a cube**, and **juggling three balls**. Each visit randomly chooses the first action and either **Quiet emergence** or **Woven currents** as the first drawing style; subsequent scenes alternate the styles. Each scene lasts twelve seconds. Particles gather into a figure over three seconds, act, then dissolve into a shared noise cloud before the next scene. The final scene settles into a still pose at thirty-six seconds rather than looping.

The illustration sits in the outer left margin, outside the unchanged 940-pixel content column. Its 365-pixel frame is centered in that margin, capped at 300 pixels wide, and scrolls with the introduction. Clicking the figure pauses its current frame; clicking again resumes. The whole illustration is an accessible keyboard button while playback is available, without visible text or an icon. Below 1200 pixels wide, the artwork is hidden to preserve the reading space. Reduced-motion preferences use a still frame on wider screens; scrolling away or hiding the tab also ends movement. There is no animation behind the biography or publications. The drawing is procedural artwork, not a robot rollout. Its shared geometry and rendering data are in `assets/humanoid-model.mjs`, with browser playback in `assets/humanoid.mjs` and a build-generated SVG fallback for visitors without JavaScript. `humanoid.test.mjs` checks scene continuity, framing, object motion, pausing, and reduced-motion behavior; it runs with `node --run check`.

- `content.json`: biography, affiliation, profile and contact links, academic background, selected honors, invited talks, publication list, and homepage paper IDs.
- `assets/site.css`: responsive layout and light/dark colors. The design follows the operating system's appearance.
- `assets/site.js`: video controls, plot selection and the academic background link. Content and native video controls also work without JavaScript.
- `build.mjs`: shared navigation, page markup, and build output.
- `MEDIA.md`: provenance for the portrait, footage, typeface, and factual content.

To add a publication, add an entry with a unique `id`, title, authors, year, venue or `Preprint`, and at least a `Paper` link. Add its ID to `selected` to feature it on the homepage. Label workshop papers explicitly and omit workshop versions superseded by a full paper. Video media is optional: include local video and poster paths, original source and attribution, dimensions, and optional captions. Narrated videos play with sound; silent animations may be muted and looped. All videos load on demand. The supplied CV is a private content source and is not published as a download.

## Publish on GitHub Pages

1. In this repository's Settings → Pages, choose **GitHub Actions** as the source.
2. Merge the reviewed website changes into `main`.
3. The **Build and deploy website** workflow builds, checks, and deploys `dist/` at https://sanokows.github.io/.

Pull requests build and validate the site without publishing. Publication changes use the same workflow. The former Jekyll deployment workflows have been consolidated; the retained al-folio source and example content are not included in `dist/`.
