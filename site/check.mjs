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
const tutorial = await readFile(path.join(dist, tutorialRoute, "index.html"), "utf8");
assert.ok(tutorial.includes(`<h1>${course.title}</h1>`));
assert.ok(tutorial.includes(`src="../../${course.figure}"`));
assert.equal((tutorial.match(/<h2>\d\./g) || []).length, 4);
assert.ok(tutorial.includes('href="../../research/da-mdp/"'));
assert.ok(tutorial.includes("gaussian_policy_student.ipynb") && tutorial.includes("diffusion_sampler_student.ipynb"));
assert.ok(tutorial.includes("Slides/main.pdf"));
function checkComparison(html) {
  const stages = [...html.matchAll(/<button type="button" value="(\d+)" aria-pressed="(true|false)" data-caption="([^"]+)"/g)];
  assert.ok(stages.length > 1);
  assert.equal(stages.filter(([, , selected]) => selected === "true").length, 1);
  for (const [, step, selected, caption] of stages) {
    const plot = `<path data-step="${step}"${selected === "true" ? "" : " hidden"} d="M`;
    assert.equal(html.split(plot).length - 1, 2, `Missing pair of plots for step ${step}`);
    if (selected === "true") assert.ok(html.includes(`<strong aria-live="polite">${caption}</strong>`));
  }
}
checkComparison(tutorial);
for (const project of projects) {
  const route = `research/${project.id}/`;
  assert.ok(homepage.includes(`href="./${route}"`) && bibliography.includes(`href="../${route}"`), `Missing link to ${route}`);
  const html = await readFile(path.join(dist, route, "index.html"), "utf8");
  if (project.id === "ferpo") checkComparison(html);
  assert.ok(html.includes(`<title>${project.project.name}`));
  assert.ok(html.includes(`<h1>${project.title}</h1>`), `Missing original title in ${route}`);
  const authorLine = html.match(/<p class="paper-byline">(.*?)<\/p>/)?.[1];
  assert.equal(authorLine?.replace(/<[^>]+>/g, ""), project.authors, `Incorrect author list in ${route}`);
  assert.equal((html.match(/<article class="project">/g) || []).length, 1);
  assert.ok((html.match(/<h2>/g) || []).length >= 3, `Missing post sections in ${route}`);
  assert.match(html, /href="https:\/\/[^"]+#page=\d+"/, `Missing paper reference in ${route}`);
  const formulas = html.match(/<math display="block">[\s\S]*?<\/math>/g) ?? [];
  assert.ok(formulas.length >= 3, `Missing core equations in ${route}`);
  for (const formula of formulas) {
    assert.match(formula, /<annotation encoding="application\/x-tex">[^<]+<\/annotation>/);
  }
  if (project.id !== "diplo") {
    assert.match(html, /href="https:\/\/github\.com\/[^"]+\/blob\/[^"]+#L\d+/, `Missing implementation reference in ${route}`);
  }
  assert.ok(html.includes(`content="${origin}/${project.media?.poster || project.project.figure}"`));
  if (project.media) {
    assert.ok(html.includes(`<source src="../../${project.media.video}"`));
  } else {
    assert.doesNotMatch(html, /<video\b|class="video-play"/);
    assert.ok(html.includes(`src="../../${project.project.figure}"`));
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
