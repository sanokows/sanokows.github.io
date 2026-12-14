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
assert.equal(pages.length, 3, "Only homepage, publications, and 404 should be published.");
let checked = 0;
const origin = "https://sanokows.github.io";
const content = JSON.parse(await readFile(new URL("content.json", import.meta.url), "utf8"));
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
  assert.match(html, /<meta name="description" content="[^"]+">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/sanokows.github.io\//);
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
const bibliography = await readFile(path.join(dist, "publications/index.html"), "utf8");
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
