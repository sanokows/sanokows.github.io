import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (
    await Promise.all(entries.map((entry) => (entry.isDirectory() ? files(path.join(directory, entry.name)) : path.join(directory, entry.name))))
  ).flat();
}
const outputFiles = await files(dist);
const pages = outputFiles.filter((file) => file.endsWith(".html"));
const content = JSON.parse(await readFile(new URL("content.json", import.meta.url), "utf8"));
const projects = content.publications.filter((p) => p.project);
const course = content.talks.find((talk) => talk.tutorial).tutorial;
const tutorialRoute = `tutorials/${course.slug}/`;
assert.equal(pages.length, 4 + projects.length, "Unexpected number of published pages.");
let checked = 0;
const origin = "https://sanokows.github.io";
const sitemap = await readFile(path.join(dist, "sitemap.xml"), "utf8");
const locations = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
assert.deepEqual(locations.sort(), [
  origin + "/", origin + "/publications/", origin + "/" + tutorialRoute, ...projects.map((p) => origin + "/research/" + p.id + "/"),
].sort());
for (const [file, size] of [["favicon.png", 96], ["apple-touch-icon.png", 256]]) {
  const png = await readFile(path.join(dist, "assets", file));
  assert.deepEqual(png, await readFile(new URL(`logos/${content.logo}-${size}.png`, import.meta.url)), `Wrong logo in ${file}`);
  assert.equal(png.readUInt32BE(16), size);
  assert.equal(png.readUInt32BE(20), size);
}
const { cloudflareToken } = JSON.parse(await readFile(new URL("analytics.json", import.meta.url), "utf8"));
for (const file of pages) {
  const html = await readFile(file, "utf8");
  const beacons = [...html.matchAll(/<script\b[^>]*data-cf-beacon='([^']+)'[^>]*><\/script>/g)];
  assert.equal(beacons.length, cloudflareToken ? 1 : 0, "Each page needs exactly one configured analytics beacon, or none when disabled.");
  if (cloudflareToken) {
    assert.deepEqual(JSON.parse(beacons[0][1]), { token: cloudflareToken });
    assert.ok(beacons[0][0].includes('src="https://static.cloudflareinsights.com/beacon.min.js"'));
    assert.ok(beacons[0][0].includes('type="module"'));
  }
  const route = `/${path.relative(dist, file).split(path.sep).join("/")}`;
  assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1, `${route} needs one h1.`);
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<link rel="icon" href="[^"]*assets\/favicon\.png" type="image\/png" sizes="96x96">/);
  assert.match(html, /<a class="wordmark" [^>]+><img src="[^"]*assets\/favicon\.png"/);
  assert.ok(html.includes(`${tutorialRoute}"`), `Missing tutorial link on ${route}`);
  assert.match(html, /<meta name="description" content="[^"]+">/);
  const canonical = origin + route.replace(/index\.html$/, "");
  assert.ok(html.includes(`<link rel="canonical" href="${canonical}">`), `Wrong canonical URL for ${route}`);
  assert.equal(html.includes('content="noindex"'), route === "/404.html");
  assert.doesNotMatch(html, /mailto:|\bundefined\b/);
  assert.doesNotMatch(html, /Write your biography|you@example\.com|Albert Einstein|al-folio/);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(ids.length, new Set(ids).size, `${route} has duplicate IDs.`);
  for (const [, attribute, raw] of html.matchAll(/\b(href|src|poster)="([^"]+)"/g)) {
    if (/^(https:|mailto:)/.test(raw)) continue;
    const url = new URL(raw, `${origin}${route}`);
    assert.equal(url.origin, origin, `Unexpected URL: ${raw}`);
    const relative = decodeURIComponent(url.pathname).replace(/^\//, "");
    let target = path.join(dist, relative);
    assert.ok(target.startsWith(dist), `Path leaves the output: ${raw}`);
    const info = await stat(target).catch(() => null);
    assert.ok(info, `${route}: missing ${attribute} target ${raw}`);
    if (info.isDirectory()) target = path.join(target, "index.html");
    await stat(target);
    if (url.hash) {
      const targetHtml = await readFile(target, "utf8");
      assert.ok(targetHtml.includes(`id="${url.hash.slice(1)}"`), `${route}: missing anchor ${raw}`);
    }
    checked++;
  }
  for (const [anchor] of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    assert.match(anchor, /rel="[^"]*noopener/);
  }
}
const css = await readFile(path.join(dist, "assets/site.css"), "utf8");
for (const [, resource] of css.matchAll(/url\("([^"]+)"\)/g)) {
  await stat(path.resolve(dist, "assets", resource));
  checked++;
}
const homepage = await readFile(path.join(dist, "index.html"), "utf8");
const entities = JSON.parse(homepage.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
assert.ok(entities.some((item) => item["@type"] === "WebSite" && item.name === content.name && item.url === origin + "/"));
assert.ok(entities.some((item) => item["@type"] === "Person" && item.name === content.name));
assert.match(homepage, /<title>[^<]+Diffusion RL/);
assert.match(homepage, /<meta name="description" content="[^"]*Diffusion RL/);
assert.equal((homepage.match(/<p class="biography">/g) || []).length, content.biography.length);
assert.match(homepage, /<a class="wordmark" [^>]+aria-label="[^"]+ home"><img [^>]+><\/a>/);
const bibliography = await readFile(path.join(dist, "publications/index.html"), "utf8");
function checkResourcePage(html, abstract, links, media) {
  assert.equal((html.match(/<article class="project">/g) || []).length, 1);
  assert.match(html, /<h2>Abstract<\/h2>/);
  assert.ok(Array.isArray(abstract) && abstract.length);
  const section = html.match(/<section class="abstract">([\s\S]+?)<\/section>/)?.[1];
  const paragraphs = [...section.matchAll(/<p>(.*?)<\/p>/g)].map(([, text]) =>
    text.replaceAll("&amp;", "&").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&lt;", "<").replaceAll("&gt;", ">")
  );
  assert.deepEqual(paragraphs, abstract, "Abstract differs from the publication record");
  assert.doesNotMatch(html, /<math\b|<table\b|class="post-body"|min read|id="rebuttal"/);
  for (const link of links) assert.ok(html.includes(`href="${link.url}"`), `Missing ${link.label}`);
  if (media) {
    assert.ok(html.includes(`<source src="../../${media.video}"`));
    assert.ok(html.includes(`poster="../../${media.poster}"`));
    assert.ok(html.includes(`href="${media.source}"`));
    assert.match(html, /<video controls[^>]*preload="none"/);
  } else {
    assert.doesNotMatch(html, /<video\b|class="video-play"/);
  }
}
const tutorial = await readFile(path.join(dist, tutorialRoute, "index.html"), "utf8");
assert.doesNotMatch(tutorial, /<video\b|class="abstract"|summer-school\.(mp4|jpg)/);
const description = tutorial.indexOf(`<p class="tutorial-description">${course.description}</p>`);
const resources = tutorial.indexOf('<div class="resource-links">');
assert.ok(description > 0 && description < resources, "Tutorial description must precede the resources");
assert.ok(course.links[0].download, "Slides should be the first resource");
for (const item of course.links) assert.ok(tutorial.includes(`href="${item.url}"`), `Missing ${item.label}`);
assert.match(tutorial, /href="https:\/\/raw\.githubusercontent\.com\/sanokows\/SummerSchool\/main\/Slides\/main\.pdf" download/);
assert.ok(tutorial.includes("gaussian_policy_student.ipynb") && tutorial.includes("diffusion_sampler_student.ipynb"));
for (const paper of projects) {
  const route = `research/${paper.id}/`;
  assert.ok(homepage.includes(`href="./${route}"`) && bibliography.includes(`href="../${route}"`), `Missing link to ${route}`);
  const html = await readFile(path.join(dist, route, "index.html"), "utf8");
  checkResourcePage(html, paper.project.abstract, paper.links, paper.media);
  assert.ok(html.includes(`<title>${paper.project.name}`));
  assert.ok(html.includes(`<h1>${paper.title}</h1>`), `Missing original title in ${route}`);
  const authorLine = html.match(/<p class="paper-byline">(.*?)<\/p>/)?.[1];
  assert.equal(authorLine?.replace(/<[^>]+>/g, ""), paper.authors, `Incorrect author list in ${route}`);
  if (paper.project.poster) {
    assert.ok(html.includes(`src="../../${paper.project.poster}"`));
    assert.ok(html.includes(`class="poster" href="${paper.links.find((i) => i.label === "Poster").url}"`));
  }
}
assert.ok(!outputFiles.some((file) => path.basename(file).startsWith("sdds-results.")), "Retired SDDS media in build.");
for (const paper of content.publications) {
  assert.match(paper.id, /^[a-z0-9-]+$/);
  assert.ok(Number.isInteger(paper.year) && paper.year >= 2000);
  assert.ok(paper.authors.includes(content.name));
  assert.ok(paper.links.some((item) => item.label === "Paper"));
  assert.ok(bibliography.includes(`id="${paper.id}"`));
}
await stat(path.join(dist, ".nojekyll"));
const totalBytes = (await Promise.all(outputFiles.map(async (file) => (await stat(file)).size))).reduce((a, b) => a + b, 0);
// Research videos load only on demand; keep the rest of the site lightweight.
const videoBytes = (await Promise.all(outputFiles.filter((file) => file.endsWith(".mp4")).map(async (file) => (await stat(file)).size))).reduce(
  (a, b) => a + b,
  0
);
assert.ok(totalBytes - videoBytes < 2_000_000, "Unexpectedly large page and image assets.");
assert.ok(videoBytes < 30_000_000, "Research videos exceed the 30 MB budget.");
console.log(
  `Verified ${pages.length} pages, ${content.publications.length} publications, ${checked} local links/assets, and a ${(totalBytes / 1e6).toFixed(
    2
  )} MB output.`
);
