import { readFile } from "node:fs/promises";

// Each pair uses the same checkpoint and axes. Keep the final plots visible without JavaScript.
export async function samplerComparison() {
  const { bound, centers, snapshots } = JSON.parse(await readFile(new URL("sampler.json", import.meta.url), "utf8"));
  const last = snapshots.at(-1).step;
  const targets = centers.map(([x, y]) => `<circle cx="${x}" cy="${-y}" r="2.35"/>`).join("");
  function panel(key, title) {
    const points = snapshots.map(({ step, [key]: samples }) => {
      // Short round strokes let a single path draw all the points of a scatter plot.
      const d = samples.map(([x, y]) => `M${x} ${-y}h.01`).join("");
      return `<path data-step="${step}"${step === last ? "" : " hidden"} d="${d}"/>`;
    });
    return `<div>${title}
      <svg viewBox="${-bound} ${-bound} ${2 * bound} ${2 * bound}" aria-hidden="true" fill="none">
        <path stroke="var(--line)" stroke-width=".4" d="M-${bound} 0H${bound}M0 -${bound}V${bound}"/>
        <g class="targets" stroke-width=".5">${targets}</g>
        <g stroke="var(--accent)" stroke-width="1.25" stroke-linecap="round">${points.join("")}</g>
      </svg></div>`;
  }
  return `<figure class="comparison sampler">
    <div class="plot-pair">${panel("plain", "Without preconditioning")}${panel("guided", "With preconditioning")}</div>
    <div class="steps" role="group" aria-label="Training updates" hidden>
      ${snapshots.map(({ step }) => `<button type="button" value="${step}" aria-pressed="${step === last}" data-caption="${step.toLocaleString("en-US")} training updates.">${step.toLocaleString("en-US")}</button>`).join("")}
    </div>
    <figcaption><strong aria-live="polite">${last.toLocaleString("en-US")} training updates.</strong>
      Blue dots show samples and the rings mark the 40 target centers. Both axes run from −${bound} to +${bound}.
      Each model generated 600 points per snapshot. Points outside the frame are omitted.</figcaption>
  </figure>`;
}

// Plot the analytic critic in the FERPO example. Fixed axes keep the amplitudes comparable.
export function criticComparison() {
  const values = [2, 4, 8];
  const initial = values.at(-1);
  const caption = (n) => `Maximum error at n = ${n} is ${1 / n} in value and ${n} in slope.`;
  function panel(title, min, max, truth, error) {
    const y = (v) => +(15 + (max - v) * 157 / (max - min)).toFixed(2);
    function curve(fn) {
      return "M" + Array.from({ length: 521 }, (_, i) => `${34 + i / 2} ${y(fn(i / 260 - 1))}`).join(" ");
    }
    const paths = values.map((n) => {
      const d = curve((a) => truth(a) + error(a, n));
      return `<path data-step="${n}"${n === initial ? "" : " hidden"} d="${d}"/>`;
    });
    return `<div>${title}
      <svg viewBox="0 0 310 204" aria-hidden="true" fill="none">
        <path stroke="var(--line)" d="M34 15H294V172H34ZM34 ${y(0)}H294M164 15V172"/>
        <g text-anchor="end">
          ${[max, 0, min].map((v) => `<text x="29" y="${y(v) + 5}">${v}</text>`).join("")}
        </g>
        <g text-anchor="middle">
          <text x="34" y="193">−1</text><text x="164" y="193">Action</text><text x="294" y="193">1</text>
        </g>
        <g stroke="var(--accent)" stroke-width="2">${paths.join("")}</g>
        <path d="${curve(truth)}" stroke="var(--ink)" stroke-width="2" stroke-dasharray="5 4"/>
      </svg></div>`;
  }
  return `<figure class="comparison critic">
    <div class="plot-pair">
      ${panel("Value", -3, 1, (a) => -((a - 0.5) ** 2), (a, n) => Math.cos(n * n * a) / n)}
      ${panel("Slope", -12, 12, (a) => 1 - 2 * a, (a, n) => -n * Math.sin(n * n * a))}
    </div>
    <div class="steps" role="group" aria-label="Ripple frequency parameter" hidden>
      ${values.map((n) => `<button type="button" value="${n}" aria-pressed="${n === initial}" data-caption="${caption(n)}">n = ${n}</button>`).join("")}
    </div>
    <figcaption><strong aria-live="polite">${caption(initial)}</strong>
      The dashed lines show the true reward and its slope. The blue curves show the critic.
      As the ripple gets smaller, its slope gets steeper.</figcaption>
  </figure>`;
}
