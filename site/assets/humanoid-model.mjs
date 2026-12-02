// Procedural artwork adapted from the approved Quiet emergence and Woven currents previews.
const TAU = Math.PI * 2,
  DURATION = 14;
const fract = (x) => x - Math.floor(x);
const rand = (i) => fract(Math.sin(i * 127.1 + 83.4) * 43758.5453);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => {
  x = clamp(x);
  return x * x * (3 - 2 * x);
};
const add = (a, b) => a.map((x, i) => x + b[i]);
const sub = (a, b) => a.map((x, i) => x - b[i]);
const mul = (a, s) => a.map((x) => x * s);
const unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function knee(a, b) {
  const upper = 46,
    lower = 44,
    dx = b[0] - a[0],
    dy = b[1] - a[1],
    d = Math.min(upper + lower - 0.01, Math.hypot(dx, dy));
  const along = (upper * upper - lower * lower + d * d) / (2 * d),
    h = Math.sqrt(Math.max(0, upper * upper - along * along));
  return [a[0] + (dx / d) * along - (dy / d) * h, a[1] + (dy / d) * along + (dx / d) * h, a[2]];
}
function pose(progress, kind) {
  const seconds = progress * DURATION;
  // Keep the gathered figure walking, then ease into its resting pose.
  const walk = smooth(seconds / 2) * (1 - smooth((seconds - (DURATION - 2)) / 2)) * 0.9,
    phase = seconds * 2.35 + 1.4;
  const hy = 91 + walk * Math.cos(phase * 2) * 2;
  const p = { pelvis: [0, hy, 0], chest: [4, 144 + hy - 91, 0], neck: [5, 158 + hy - 91, 0], head: [6, 174 + hy - 91, 0] };
  ["L", "R"].forEach((side, i) => {
    const z = i === 0 ? -14 : 14,
      ph = phase + i * Math.PI,
      rest = i === 0 ? -10 : 11;
    const foot = [rest + Math.cos(ph) * 23 * walk, 6 + Math.max(0, Math.sin(ph)) * 10 * walk, z];
    p["hip" + side] = [0, hy, z * 0.8];
    p["knee" + side] = knee(p["hip" + side], foot);
    p["ankle" + side] = foot;
    p["heel" + side] = add(foot, [-8, -3, 0]);
    p["toe" + side] = add(foot, [15, -3, 0]);
    p["shoulder" + side] = [4, 144 + hy - 91, z * 1.75];
    p["elbow" + side] = [7 - 15 * Math.cos(ph) * walk, 113 + hy - 91, z * 1.85];
    p["wrist" + side] = [17 - 20 * Math.cos(ph) * walk, 86 + hy - 91, z * 1.8];
  });
  if (kind === "woven") {
    const e = smooth(progress * 0.9 + 0.1);
    p.elbowR = [lerp(p.elbowR[0], 24, e), lerp(p.elbowR[1], 124, e), 34];
    p.wristR = [lerp(p.wristR[0], 49, e), lerp(p.wristR[1], 137, e), 35];
  }
  if (kind === "sculpture") {
    p.elbowL[2] -= 5;
    p.wristL[2] += 8;
    p.elbowR[0] -= 4;
    p.wristR[0] -= 4;
  }
  return p;
}
const limbs = [
  ["hipL", "kneeL", 9.8],
  ["kneeL", "ankleL", 6.9],
  ["hipR", "kneeR", 9.8],
  ["kneeR", "ankleR", 6.9],
  ["shoulderL", "elbowL", 7],
  ["elbowL", "wristL", 5],
  ["shoulderR", "elbowR", 7],
  ["elbowR", "wristR", 5],
  ["heelL", "toeL", 5],
  ["heelR", "toeR", 5],
  ["chest", "neck", 5],
];
const seeds = Array.from({ length: 3600 }, (_, i) => ({
  i,
  group: i % 24,
  u: rand(i + 11),
  angle: rand(i + 33) * TAU,
  r: rand(i + 55),
  shade: rand(i + 77),
  cloud: rand(i + 101),
}));
function sample(seed, p, offset = 0, surface = false) {
  const u = clamp(seed.u + offset),
    a = seed.angle;
  if (seed.group < 13) {
    const limb = limbs[seed.group % limbs.length],
      from = p[limb[0]],
      to = p[limb[1]],
      dir = unit(sub(to, from));
    const n = unit(cross(dir, Math.abs(dir[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])),
      b = cross(dir, n);
    const normal = add(mul(n, Math.cos(a)), mul(b, Math.sin(a)));
    const radius = limb[2] * (0.7 + 0.3 * Math.sin(u * Math.PI)) * (surface ? 1 : Math.sqrt(seed.r));
    return { point: add(add(from, mul(sub(to, from), u)), mul(normal, radius)), normal };
  }
  if (seed.group < 19) {
    const width = 17 + 9 * smooth(u),
      depth = 12 + 3 * Math.sin(u * Math.PI),
      rad = surface ? 1 : Math.sqrt(seed.r);
    return {
      point: [lerp(0, 4, u) + Math.cos(a) * depth * rad, lerp(p.pelvis[1] + 1, p.chest[1] + 2, u), Math.sin(a) * width * rad],
      normal: [Math.cos(a), 0.12, Math.sin(a)],
    };
  }
  if (seed.group < 23) {
    const y = 2 * u - 1,
      r = Math.sqrt(Math.max(0, 1 - y * y)),
      rad = surface ? 1 : Math.pow(seed.r, 1 / 3);
    return {
      point: add(p.head, [12 * r * Math.cos(a) * rad, 15 * y * rad, 11 * r * Math.sin(a) * rad]),
      normal: [r * Math.cos(a), y, r * Math.sin(a)],
    };
  }
  return {
    point: [Math.cos(a) * 17 * Math.sqrt(seed.r), p.pelvis[1] - u * 8, Math.sin(a) * 17 * Math.sqrt(seed.r)],
    normal: [Math.cos(a), 0.3, Math.sin(a)],
  };
}
function project(p, angle) {
  return [
    p[0] * Math.cos(angle) + p[2] * Math.sin(angle),
    -p[1] + (p[2] * Math.cos(angle) - p[0] * Math.sin(angle)) * 0.13,
    p[2] * Math.cos(angle) - p[0] * Math.sin(angle),
  ];
}
function particle(seed, p, progress, kind, angle, offset = 0) {
  const surface = kind === "sculpture" || kind === "woven",
    sampled = sample(seed, p, offset, surface);
  const target = project(sampled.point, angle),
    q = clamp(progress);
  let f = smooth((q - seed.r * 0.13) / 0.73),
    x,
    y;
  if (kind === "quiet") {
    const theta = seed.angle + 0.6 * q,
      r = 24 + seed.cloud * 94;
    const cloud = [Math.cos(theta) * r, Math.sin(theta) * r * 0.85 - 93];
    x = lerp(cloud[0], target[0], f) + Math.sin(Math.PI * f) * Math.sin(theta + f * 3) * 13;
    y = lerp(cloud[1], target[1], f) + Math.sin(Math.PI * f) * Math.cos(theta) * 8;
  } else if (kind === "woven") {
    f = smooth((q - seed.r * 0.15) / 0.78);
    const sweep = Math.sin(Math.PI * f),
      side = seed.i % 2 ? 1 : -1;
    x = lerp(side * (72 + seed.cloud * 25) + Math.sin(seed.u * TAU + side * 0.8) * 24, target[0], f) + sweep * Math.sin(seed.angle + f * TAU) * 39;
    y = lerp(-185 + seed.u * 182 + Math.cos(seed.angle) * 7, target[1], f) + sweep * Math.cos(seed.angle + f * TAU) * 23;
  } else {
    const height = clamp(sampled.point[1] / 190);
    f = smooth((q * 1.28 - height * 0.3 - seed.r * 0.06) / 0.82);
    x = target[0] + (1 - f) * ((seed.cloud - 0.5) * 95 + Math.sin(q * 2 + seed.angle) * 19);
    y = target[1] - (1 - f) * (14 + seed.r * 38);
  }
  const lighting = clamp(0.5 + sampled.normal[0] * 0.2 + sampled.normal[1] * 0.16 + sampled.normal[2] * 0.36);
  return { x, y, depth: target[2], f, lighting, target, normal: sampled.normal };
}
export const duration = DURATION;
export function chooseVariant(random = Math.random) {
  return random() < 0.5 ? "quiet" : "woven";
}
export function makeFrame(kind, elapsed) {
  const progress = clamp(elapsed / 4);
  const p = pose(clamp(elapsed / DURATION), kind);
  const angle = kind === "woven" ? 0.64 + 0.2 * (1 - smooth(progress)) : 0.57;
  const points = seeds.map((seed) => ({ seed, pt: particle(seed, p, progress, kind, angle) })).sort((a, b) => a.pt.depth - b.pt.depth);
  const dots = points.map(({ seed, pt }) => ({
    x: pt.x,
    y: pt.y,
    radius: kind === "woven" ? 0.28 + seed.shade * 0.38 : 0.43 + seed.shade * 0.65,
    color: seed.i % (kind === "woven" ? 14 : 23) === 0 ? "copper" : seed.i % 3 ? "blue" : "ink",
    alpha: 0.98 * (kind === "woven" ? 0.2 + 0.3 * seed.shade : (0.2 + 0.49 * seed.shade) * (0.68 + 0.32 * pt.f)),
  }));
  const lines = [];
  if (kind === "woven") {
    points
      .filter(({ seed }) => seed.i % 3 === 0)
      .forEach(({ seed, pt }) => {
        const end = particle(seed, p, pt.f < 0.99 ? Math.max(0, progress - 0.09) : progress, kind, angle, pt.f < 0.99 ? 0 : 0.18);
        lines.push({
          from: [pt.x, pt.y],
          to: [end.x, end.y],
          control: [(pt.x + end.x) / 2 + (pt.f < 0.99 ? 4 * (1 - pt.f) : Math.cos(seed.angle) * 0.9), (pt.y + end.y) / 2],
          color: seed.i % 7 === 0 ? "copper" : "blue",
          alpha: 0.98 * 0.32,
          width: 0.48,
        });
      });
  } else if (progress > 0.05 && progress < 0.9) {
    points
      .filter(({ seed }) => seed.i % 19 === 0)
      .forEach(({ seed, pt }) => {
        const end = particle(seed, p, Math.max(0, progress - 0.025), kind, angle);
        lines.push({ from: [pt.x, pt.y], to: [end.x, end.y], color: "blue", alpha: 0.84 * 0.13 * (1 - pt.f), width: 0.4 });
      });
  }
  return { dots, lines };
}
