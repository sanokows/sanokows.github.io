import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { criticComparison, samplerComparison } from "./figures.mjs";
import { duration, makeFrame } from "./assets/humanoid-model.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const source = path.join(root, "site");
const output = path.join(root, "dist");
const content = JSON.parse(await readFile(path.join(source, "content.json"), "utf8"));
const { cloudflareToken } = JSON.parse(await readFile(path.join(source, "analytics.json"), "utf8"));
if (typeof cloudflareToken !== "string" || (cloudflareToken && !/^[a-f0-9]{32}$/i.test(cloudflareToken))) {
  throw new Error("analytics.json must contain an empty or valid Cloudflare Web Analytics site token.");
}
const analytics = cloudflareToken
  ? `<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${JSON.stringify({
      token: cloudflareToken,
    })}'></script>`
  : "";
const displayName = [content.name, content.honorificSuffix].filter(Boolean).join(", ");
const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const publications = new Map(content.publications.map((paper) => [paper.id, paper]));
const projects = content.publications.filter((p) => p.project);
const projectRoute = (p) => `research/${p.id}/`;
const course = content.talks.find((talk) => talk.tutorial);
const tutorialRoute = `tutorials/${course.tutorial.slug}/`;
if (!["golden-core", "pixel-galaxy"].includes(content.logo)) throw new Error("Unknown Galaxy S logo.");
if (publications.size !== content.publications.length) throw new Error("Publication IDs must be unique.");
for (const id of publications.keys()) {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`Invalid publication ID: ${id}`);
}
for (const id of content.selected) {
  if (!publications.has(id)) throw new Error(`Unknown selected publication: ${id}`);
}

function link(item, className = "") {
  const url = new URL(item.url);
  if (!["https:", "mailto:"].includes(url.protocol)) throw new Error(`Unsupported link: ${item.url}`);
  return `<a href="${escape(item.url)}"${url.protocol === "https:" ? ' target="_blank" rel="noopener noreferrer"' : ""}${
    className ? ` class="${className}"` : ""
  }>${escape(item.label)}</a>`;
}

function authors(text) {
  return escape(text).replaceAll(escape(content.name), `<span class="author-self">${escape(content.name)}</span>`);
}

function resources(paper, base) {
  const article = paper.project ? `<a class="read-post" href="${base}${projectRoute(paper)}" aria-label="Read the ${escape(paper.project.name)} article">Read article →</a>` : "";
  return `<div class="paper-resources"><span class="venue">${escape(paper.venue)}</span>${article}${paper.links.map((item) => link(item)).join("")}${
    paper.note ? `<span class="paper-note">${escape(paper.note)}</span>` : ""
  }</div>`;
}

function media(paper, base, caption = paper.media?.caption) {
  const item = paper.media;
  if (!item) return "";
  const fallbackLabel = "Watch the original video";
  return `<figure class="research-media">
    <div class="video-frame">
      <video controls${item.muted ? " muted" : ""}${item.loop ? " loop" : ""} playsinline preload="none" width="${item.width || 1280}" height="${
        item.height || 720
      }" poster="${base}${escape(item.poster)}" aria-label="${escape(item.description)}">
        <source src="${base}${escape(item.video)}" type="video/mp4">
        ${
          item.captions
            ? `<track kind="captions" src="${base}${escape(item.captions)}" srclang="en" label="${escape(item.captionsLabel || "English")}">`
            : ""
        }
        <p>${link({ label: fallbackLabel, url: item.source })}</p>
      </video>
      <button class="video-play" type="button" aria-label="Play video: ${escape(
        paper.title
      )}" hidden><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5v14l11-7z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>Play video</button>
    </div>
    <figcaption><span>${escape(caption)}</span> ${link({ label: item.sourceLabel || "ATARI Lab", url: item.source })}</figcaption>
    <p class="video-fallback" role="status" hidden>Playback is unavailable. ${link({ label: fallbackLabel, url: item.source })}.</p>
  </figure>`;
}

function paper(p, base, featured = false) {
  const showVideo = featured && p.media;
  const classes = showVideo ? "paper paper-featured" : "paper paper-row";
  const title = p.project ? `<a href="${base}${projectRoute(p)}">${escape(p.title)}</a>` : escape(p.title);
  return `<article class="${classes}" id="${escape(p.id)}">
    ${showVideo ? media(p, base) : `<div class="paper-year">${p.year}</div>`}
    <div class="paper-body"><h3>${title}</h3>
      <p class="paper-authors">${authors(featured ? p.shortAuthors || p.authors : p.authors)}${showVideo ? ` · ${p.year}` : ""}</p>
      ${featured && p.summary ? `<p class="paper-summary">${escape(p.summary)}</p>` : ""}
      ${resources(p, base)}
    </div>
  </article>`;
}

function page({ title, description, body, route = "", base = "./", home = false, noindex = false, preview }) {
  const canonical = `${content.url}/${route}`;
  const structured = home
    ? `<script type="application/ld+json">${JSON.stringify([
        {
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: content.name,
          url: canonical,
        },
        {
          "@context": "https://schema.org",
          "@type": "Person",
          name: content.name,
          honorificSuffix: content.honorificSuffix,
          url: content.url,
          image: `${content.url}/assets/portrait.jpg`,
          affiliation: { "@type": "Organization", name: "Technical University of Munich", url: content.affiliationUrl },
          sameAs: content.socials.filter((item) => item.url.startsWith("https:")).map((item) => item.url),
        },
      ]).replaceAll("<", "\\u003c")}</script>`
    : "";
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="description" content="${escape(description)}">
  ${home ? '<meta name="google-site-verification" content="s3uuFgDoKrWgk52box3nS514Qa9ivKWRRkquvODCmw4">' : ""}
  ${noindex ? '<meta name="robots" content="noindex">' : ""}
  <title>${escape(title)}</title>
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="${preview ? "article" : "website"}">
  <meta property="og:site_name" content="${escape(content.name)}">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${content.url}/${escape(preview?.poster || "assets/portrait.jpg")}">
  <meta property="og:image:alt" content="${escape(preview?.caption || content.name)}">
  <meta name="twitter:card" content="${preview ? "summary_large_image" : "summary"}">
  <link rel="icon" href="${base}assets/favicon.png" type="image/png" sizes="96x96">
  <link rel="apple-touch-icon" href="${base}assets/apple-touch-icon.png" sizes="256x256">
  <link rel="preload" href="${base}assets/fonts/dm-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${base}assets/site.css">
  <script src="${base}assets/site.js" defer></script>
  ${home ? `<script type="module" src="${base}assets/humanoid.mjs"></script>` : ""}
  ${structured}
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <div class="site-shell">
    <header class="site-header${home ? " home-header" : ""}">
      <a class="wordmark" href="${base}" aria-label="${escape(content.name)} home"><img src="${base}assets/favicon.png" width="38" height="38" alt="">${home ? "" : escape(displayName)}</a>
      <nav class="site-nav" aria-label="Main navigation">
        <a href="${home ? "#about" : `${base}#about`}"${home ? ' aria-current="page"' : ""}>About</a>
        <a href="${base}publications/"${route === "publications/" ? ' aria-current="page"' : ""}>Publications</a>
        <a href="${base}${tutorialRoute}"${route === tutorialRoute ? ' aria-current="page"' : ""}>Tutorial</a>
        <a href="${home ? "#background" : `${base}#background`}">Background</a>
      </nav>
    </header>
    <main id="main">${body}</main>
    <footer class="site-footer"><span>${escape(displayName)}</span>${link({ label: "ATARI Lab · TUM", url: content.affiliationUrl })}</footer>
  </div>
  ${analytics}
</body>
</html>
`;
}

const home = `
  <section class="introduction" id="about" aria-labelledby="name">
    <div class="intro-copy"><p class="eyebrow">${escape(content.topics)}</p><h1 id="name">${escape(displayName)}</h1>
      <p class="affiliation">${link({ label: content.affiliation, url: content.affiliationUrl })}</p>
      ${content.biography.map((paragraph) => `<p class="biography">${escape(paragraph)}</p>`).join("")}
      <div class="social-links" aria-label="Contact and profiles">${content.socials.map((item) => link(item)).join("")}</div>
    </div>
    <div class="portrait-column">
      <img class="portrait" src="./assets/portrait.jpg" width="170" height="202" alt="${escape(content.name)}" fetchpriority="high">
    </div>
    <div class="humanoid-art">
      <img class="humanoid-fallback" src="./assets/humanoid-still.svg" alt="" width="300" height="365">
      <canvas aria-hidden="true"></canvas>
      <button class="humanoid-toggle" type="button" aria-label="Pause humanoid animation" hidden></button>
    </div>
  </section>
  <section class="research-section" aria-labelledby="research-title">
    <div class="section-heading"><h2 id="research-title">Selected research</h2><a href="./publications/">All publications (${
      content.publications.length
    })</a></div>
    <div class="paper-list">${content.selected.map((id) => paper(publications.get(id), "./", true)).join("")}</div>
  </section>
  <section class="highlights-section" id="highlights" aria-labelledby="highlights-title">
    <h2 id="highlights-title">Selected highlights</h2>
    <ul class="milestone-list">${content.highlights
      .map(
        (item) =>
          `<li class="milestone"><span class="milestone-year">${escape(item.years)}</span><div><h3>${escape(item.title)}</h3><p>${escape(
            item.detail
          )}</p></div></li>`
      )
      .join("")}</ul>
  </section>
  <details class="background" id="background">
    <summary>Academic background</summary>
    <dl>${content.background
      .map(
        (item) =>
          `<div><dt><span>${escape(item.title)}</span>${
            item.period ? `<span class="background-period">${escape(item.period)}</span>` : ""
          }</dt><dd>${escape(item.institution)}${item.detail ? `<p>${escape(item.detail)}</p>` : ""}</dd></div>`
      )
      .join("")}</dl>
  </details>
  <section class="talks-section" id="talks" aria-labelledby="talks-title">
    <h2 id="talks-title">Invited talks &amp; tutorials</h2>
    <ul class="milestone-list">${content.talks
      .map(
        (item) =>
          `<li class="milestone"><span class="milestone-year">${item.year}</span><div><h3>${escape(item.host)}</h3><p>${escape(
            item.title
          )}</p><p>${escape(item.detail)}</p>${item.tutorial ? `<a class="read-post" href="./${tutorialRoute}">Read the tutorial and try the exercises →</a>` : ""}</div></li>`
      )
      .join("")}</ul>
  </section>
  <section class="contact" id="contact" aria-label="Contact"><p>Interested in a student project or collaboration?</p>${link(
    content.contact
  )}</section>
`;

const years = [...new Set(content.publications.map((p) => p.year))].sort((a, b) => b - a);
const publicationsPage = `<header class="page-intro"><p class="eyebrow">Research</p><h1>Publications</h1><p>Journal and conference papers, preprints, and workshop papers, from generative modeling and robot learning to statistical physics and biophysics.</p><div class="social-links">${link(
  { label: "ORCID record", url: "https://orcid.org/0000-0001-8065-5805" }
)}</div></header>
  ${years
    .map(
      (year) =>
        `<section class="publication-year" aria-labelledby="year-${year}"><h2 id="year-${year}">${year}</h2><div class="paper-list">${content.publications
          .filter((p) => p.year === year)
          .map((p) => paper(p, "../"))
          .join("")}</div></section>`
    )
    .join("")}
  <section class="contact" aria-label="Contact"><p>Interested in discussing this research?</p>${link(content.contact)}</section>`;

function articleHeader(article, back, context, post, links = article.links) {
  // Count each formula once. MathML includes a TeX alternative for the same expression.
  const words = post.replace(/<math\b[^>]*>[\s\S]*?<\/math>/g, "formula").replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
  const minutes = Math.ceil(words / 220);
  return `<header>
        <div class="project-context">
          ${back}
          <span>${escape(context)}</span>
        </div>
        <h1>${escape(article.title)}</h1>
        ${article.authors ? `<p class="paper-byline">${authors(article.authors)}</p>` : ""}
        <div class="project-context">
          <span>${article.authors ? "" : `By ${escape(content.name)} · `}${minutes} min read</span>
          <div class="paper-resources">${links.map((resource) => link(resource)).join("")}</div>
        </div>
      </header>`;
}

async function tutorialPage() {
  const { tutorial } = course;
  const post = await readFile(path.join(source, "posts", `${tutorial.slug}.html`), "utf8");
  const comparison = await samplerComparison();
  return page({
    title: `${tutorial.title} | ${content.name}`,
    description: tutorial.description,
    route: tutorialRoute,
    preview: { poster: tutorial.figure, caption: tutorial.caption },
    base: "../../",
    body: `
      <article class="project">
        ${articleHeader(tutorial, '<a href="../../#talks">← Talks and tutorials</a>', `${course.host} · ${course.year}`, post)}
        <div class="post-body">${post.replace("<!-- comparison -->", () => comparison)}</div>
        <footer>
          <h2 class="eyebrow">${escape(course.host)} · ${course.year}</h2>
          <p>${escape(course.title)}</p>
          <p class="paper-authors">${escape(course.detail)}</p>
        </footer>
      </article>`,
  });
}

async function projectPage(p) {
  const { project: article } = p;
  const base = "../../";
  const related = projects.filter((other) => other !== p);
  const projectLinks = p.links.filter((item) => item.url !== p.media?.source);
  const post = await readFile(path.join(source, "posts", `${p.id}.html`), "utf8");
  const body = `
    <article class="project">
      ${articleHeader(p, `<a href="${base}#${p.id}">← Selected research</a>`, `${article.name} · ${p.venue} ${p.year}`, post, projectLinks)}
      <div class="post-body">${post.replace("<!-- video -->", () => media(p, base, article.caption)).replace("<!-- critic -->", criticComparison)}</div>
    </article>
    <nav class="project-links" aria-label="Related posts">
      <h2>More research</h2>
      ${related.map((other) => `<a href="../${other.id}/">${escape(other.project.name)} · ${escape(other.project.headline)}</a>`).join("")}
    </nav>`;
  return page({
    title: `${article.name} · ${article.headline} | ${content.name}`,
    description: article.description,
    route: projectRoute(p),
    preview: p.media || { poster: article.figure, caption: p.title },
    base,
    body,
  });
}

await rm(output, { recursive: true, force: true });
await mkdir(path.join(output, "publications"), { recursive: true });
await cp(path.join(source, "assets"), path.join(output, "assets"), { recursive: true });
await cp(path.join(source, "logos", `${content.logo}-96.png`), path.join(output, "assets/favicon.png"));
await cp(path.join(source, "logos", `${content.logo}-256.png`), path.join(output, "assets/apple-touch-icon.png"));
await cp(path.join(root, "assets/img/portrait.jpg"), path.join(output, "assets/portrait.jpg"));
// A static illustration also works with JavaScript disabled or unavailable.
const still = makeFrame("quiet", duration).dots.filter((_, i) => i % 2 === 0);
await writeFile(
  path.join(output, "assets/humanoid-still.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -205 120 224"><style>.blue{fill:#3767a5}.ink{fill:#23364b}.copper{fill:#b96d58}@media(prefers-color-scheme:dark){.blue{fill:#9bc7fb}.ink{fill:#d8e6f4}.copper{fill:#e4ab96}}</style>${still
    .map(
      (dot) =>
        `<circle cx="${dot.x.toFixed(2)}" cy="${dot.y.toFixed(2)}" r="${dot.radius.toFixed(2)}" class="${dot.color}" opacity="${dot.alpha.toFixed(
          2
        )}"/>`
    )
    .join("")}</svg>`
);
await writeFile(
  path.join(output, "index.html"),
  page({ title: `${displayName} · Diffusion RL & Robotics`, description: content.description, body: home, home: true })
);
for (const project of projects) {
  const directory = path.join(output, projectRoute(project));
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, "index.html"), await projectPage(project));
}
await mkdir(path.join(output, tutorialRoute), { recursive: true });
await writeFile(path.join(output, tutorialRoute, "index.html"), await tutorialPage());
await writeFile(
  path.join(output, "publications/index.html"),
  page({
    title: `Publications · ${displayName}`,
    description: `Publications by ${content.name} on diffusion models, optimization, sampling, and reinforcement learning.`,
    body: publicationsPage,
    route: "publications/",
    base: "../",
  })
);
await writeFile(
  path.join(output, "404.html"),
  page({
    title: `Page not found · ${displayName}`,
    description: "This page could not be found.",
    route: "404.html",
    base: "/",
    noindex: true,
    body: '<section class="page-intro"><p class="eyebrow">404</p><h1>Page not found</h1><p>The page may have moved. You can return to the homepage or browse the publications.</p><div class="social-links"><a href="/">Homepage</a><a href="/publications/">Publications</a></div></section>',
  })
);
await writeFile(path.join(output, ".nojekyll"), "");
await writeFile(path.join(output, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${content.url}/sitemap.xml\n`);
const routes = ["", "publications/", ...projects.map(projectRoute), tutorialRoute];
await writeFile(
  path.join(output, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${routes
    .map((route) => `  <url><loc>${content.url}/${route}</loc></url>`)
    .join("\n")}\n</urlset>\n`
);
console.log(`Built homepage, publications (${content.publications.length} papers), ${projects.length} research pages, tutorial and 404 page in dist/.`);
