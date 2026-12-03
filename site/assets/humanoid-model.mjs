// Procedural artwork adapted from the approved Quiet emergence and Woven currents previews.
const TAU = Math.PI * 2;
export const sceneDuration = 12;
export const duration = sceneDuration * 3;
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
function pose(seconds, kind, action) {
  const walk = action === "walk" ? smooth(seconds - 3) * (1 - smooth((seconds - 10) / 2)) * 0.9 : 0,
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
  if (action === "walk" && kind === "woven") {
    const e = smooth((seconds / sceneDuration) * 0.9 + 0.1);
    p.elbowR = [lerp(p.elbowR[0], 24, e), lerp(p.elbowR[1], 124, e), 34];
    p.wristR = [lerp(p.wristR[0], 49, e), lerp(p.wristR[1], 137, e), 35];
  }
  if (action === "lift") {
    const crouch = smooth((seconds - 3) / 1.8) * (1 - smooth((seconds - 5) / 3));
    p.pelvis = [-6 * crouch, 91 - 35 * crouch, 0];
    p.chest = [4 + 24 * crouch, 144 - 62 * crouch, 0];
    p.neck = [5 + 26 * crouch, 158 - 62 * crouch, 0];
    p.head = [6 + 26 * crouch, 174 - 62 * crouch, 0];
    p.cube = [42, 20 + 96 * smooth((seconds - 5) / 3), 0];
    ["L", "R"].forEach((side, i) => {
      const sign = i ? 1 : -1;
      p["hip" + side] = add(p.pelvis, [0, 0, sign * 11.2]);
      p["knee" + side] = knee(p["hip" + side], p["ankle" + side]);
      p["shoulder" + side] = add(p.chest, [0, 0, sign * 24.5]);
      const grip = add(p.cube, [0, 6, sign * 18]);
      const reach = smooth((seconds - 3) / 1.8);
      p["wrist" + side] = p["wrist" + side].map((x, j) => lerp(x, grip[j], reach));
      p["elbow" + side] = elbow(p["shoulder" + side], p["wrist" + side], sign);
    });
  }
  if (action === "juggle") {
    const time = jugglingTime(seconds),
      caught = smooth((seconds - 10) / 2);
    ["L", "R"].forEach((side, i) => {
      const sign = i ? 1 : -1;
      p["wrist" + side] = [27, 112 + 5 * Math.sin((TAU * time) / 0.8 + i * Math.PI) * (1 - caught), sign * 38];
      p["elbow" + side] = elbow(p["shoulder" + side], p["wrist" + side], sign);
    });
    p.balls = Array.from({ length: 3 }, (_, i) => {
      const cycle = (time + i * 0.8) / 1.2;
      const u = fract(cycle),
        flight = clamp(u / 0.86);
      const sign = Math.floor(cycle) % 2 ? 1 : -1;
      const point = [27, 112 + 4 * 94 * flight * (1 - flight), lerp(sign * 38, -sign * 38, flight)];
      const rest = add(p[i === 0 ? "wristL" : "wristR"], [0, i === 2 ? 17 : 5, 0]);
      return point.map((x, j) => lerp(x, rest[j], caught));
    });
  }
  return p;
}

function elbow(shoulder, wrist, side) {
  const direction = unit(sub(wrist, shoulder));
  const distance = Math.min(62.99, Math.hypot(...sub(wrist, shoulder)));
  const along = (32 ** 2 - 31 ** 2 + distance ** 2) / (2 * distance);
  const pole = [-0.3, -1, side * 0.7];
  const projection = pole.reduce((sum, x, i) => sum + x * direction[i], 0);
  const bend = unit(sub(pole, mul(direction, projection)));
  return add(add(shoulder, mul(direction, along)), mul(bend, Math.sqrt(Math.max(0, 32 ** 2 - along ** 2))));
}

function jugglingTime(seconds) {
  const t = Math.max(0, Math.min(7, seconds - 3));
  if (t < 1) return (t * t) / 2;
  if (t <= 6) return t - 0.5;
  return 5.5 + (t - 6) - (t - 6) ** 2 / 2;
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
const seeds = Array.from({ length: 4080 }, (_, i) => ({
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
      point: [lerp(p.pelvis[0], p.chest[0], u) + Math.cos(a) * depth * rad, lerp(p.pelvis[1] + 1, p.chest[1] + 2, u), Math.sin(a) * width * rad],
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
    point: add(p.pelvis, [Math.cos(a) * 17 * Math.sqrt(seed.r), -u * 8, Math.sin(a) * 17 * Math.sqrt(seed.r)]),
    normal: [Math.cos(a), 0.3, Math.sin(a)],
  };
}

function objectSample(seed, p, action) {
  if (action === "lift") {
    const face = seed.i % 6,
      axis = Math.floor(face / 2),
      sign = face % 2 ? 1 : -1;
    const point = [0, 0, 0],
      normal = [0, 0, 0];
    point[axis] = sign * 18;
    point[(axis + 1) % 3] = (seed.u * 2 - 1) * 18;
    point[(axis + 2) % 3] = (seed.r * 2 - 1) * 18;
    normal[axis] = sign;
    return { point: add(p.cube, point), normal };
  }
  const y = seed.u * 2 - 1,
    r = Math.sqrt(Math.max(0, 1 - y * y));
  const normal = [r * Math.cos(seed.angle), y, r * Math.sin(seed.angle)];
  return { point: add(p.balls[seed.i % 3], mul(normal, 6)), normal };
}
function project(p, angle) {
  return [
    p[0] * Math.cos(angle) + p[2] * Math.sin(angle),
    -p[1] + (p[2] * Math.cos(angle) - p[0] * Math.sin(angle)) * 0.13,
    p[2] * Math.cos(angle) - p[0] * Math.sin(angle),
  ];
}
function particle(seed, p, formation, kind, angle, action, noiseTime, offset = 0) {
  const isObject = seed.i >= 3600 && action !== "walk";
  const sampled = isObject ? objectSample(seed, p, action) : sample(seed, p, offset, kind === "woven");
  const target = project(sampled.point, angle);
  // Both drawing styles share exactly the same noise field at scene boundaries.
  const theta = seed.angle + noiseTime * 0.15;
  const radius = 24 + seed.cloud * 94;
  const cloud = [Math.cos(theta) * radius, Math.sin(theta) * radius * 0.85 - 93];
  const f = smooth((formation - seed.r * 0.12) / 0.88);
  const sweep = Math.sin(Math.PI * f);
  const curl = kind === "woven" ? 25 : 11;
  return {
    x: lerp(cloud[0], target[0], f) + sweep * Math.sin(seed.angle + f * TAU) * curl,
    y: lerp(cloud[1], target[1], f) + sweep * Math.cos(seed.angle + f * TAU) * curl * 0.5,
    depth: lerp(seed.cloud * 60 - 30, target[2], f),
    f,
    isObject,
  };
}

export function chooseVariant(random = Math.random) {
  return random() < 0.5 ? "quiet" : "woven";
}

export function chooseSequence(random = Math.random) {
  const style = chooseVariant(random),
    other = style === "quiet" ? "woven" : "quiet";
  const actions = ["walk", "lift", "juggle"],
    start = Math.min(2, Math.floor(random() * 3));
  return actions.map((_, i) => ({ action: actions[(start + i) % 3], style: i % 2 ? other : style }));
}

export function makeSequenceFrame(sequence, elapsed) {
  const time = Math.max(0, Math.min(duration, elapsed));
  const index = Math.min(sequence.length - 1, Math.floor(time / sceneDuration));
  const localTime = time - index * sceneDuration;
  const formation = smooth(localTime / 3) * (index < sequence.length - 1 ? 1 - smooth((localTime - 9) / 3) : 1);
  return {
    ...makeFrame(sequence[index].style, localTime, sequence[index].action, formation, time),
    scene: index,
    phase: localTime < 3 ? "forming" : index < sequence.length - 1 && localTime > 9 ? "dissolving" : time === duration ? "still" : "acting",
  };
}

export function makeFrame(kind, elapsed, action = "walk", formation = smooth(elapsed / 3), noiseTime = elapsed) {
  const seconds = Math.max(0, Math.min(sceneDuration, elapsed));
  const p = pose(seconds, kind, action);
  const angle = action === "juggle" ? 1 : kind === "woven" ? 0.64 : 0.57;
  const points = seeds
    .map((seed) => ({ seed, pt: particle(seed, p, formation, kind, angle, action, noiseTime) }))
    .sort((a, b) => a.pt.depth - b.pt.depth);
  const dots = points.map(({ seed, pt }) => ({
    id: seed.i,
    x: pt.x,
    y: pt.y,
    radius: lerp(
      0.35 + seed.shade * 0.4,
      pt.isObject ? 0.5 + seed.shade * 0.5 : kind === "woven" ? 0.28 + seed.shade * 0.38 : 0.43 + seed.shade * 0.65,
      pt.f
    ),
    color: seed.i >= 3600 || seed.i % 23 === 0 ? "copper" : seed.i % 3 ? "blue" : "ink",
    alpha: lerp(
      0.12 + seed.shade * 0.22,
      pt.isObject ? 0.6 + seed.shade * 0.3 : kind === "woven" ? 0.2 + 0.3 * seed.shade : 0.2 + 0.49 * seed.shade,
      pt.f
    ),
  }));
  const lines = [];
  if (kind === "woven") {
    points
      .filter(({ seed }) => seed.i < 3600 && seed.i % 3 === 0)
      .forEach(({ seed, pt }) => {
        const end = particle(seed, p, formation, kind, angle, action, noiseTime, 0.18);
        lines.push({
          from: [pt.x, pt.y],
          to: [end.x, end.y],
          control: [(pt.x + end.x) / 2 + (pt.f < 0.99 ? 4 * (1 - pt.f) : Math.cos(seed.angle) * 0.9), (pt.y + end.y) / 2],
          color: seed.i % 7 === 0 ? "copper" : "blue",
          alpha: 0.32 * formation,
          width: 0.48,
        });
      });
  } else if (formation > 0.05 && formation < 0.9) {
    points
      .filter(({ seed }) => seed.i % 19 === 0)
      .forEach(({ seed, pt }) => {
        const end = particle(seed, p, Math.max(0, formation - 0.025), kind, angle, action, noiseTime);
        lines.push({ from: [pt.x, pt.y], to: [end.x, end.y], color: "blue", alpha: 0.84 * 0.13 * (1 - pt.f), width: 0.4 });
      });
  }
  if (action === "lift" && formation > 0.75) {
    const corners = Array.from({ length: 8 }, (_, i) => add(p.cube, [i & 1 ? 18 : -18, i & 2 ? 18 : -18, i & 4 ? 18 : -18]));
    corners.forEach((corner, i) => {
      for (const bit of [1, 2, 4])
        if (!(i & bit)) {
          lines.push({
            from: project(corner, angle).slice(0, 2),
            to: project(corners[i | bit], angle).slice(0, 2),
            color: "copper",
            alpha: 0.7 * smooth((formation - 0.75) / 0.25),
            width: 0.65,
          });
        }
    });
  }
  const camera = {
    horizontalSpan: lerp(280, 108, formation),
    verticalSpan: lerp(280, action === "juggle" ? 238 : 210, formation),
    x: 10 * formation,
    y: lerp(93, action === "juggle" ? 108 : 91, formation),
  };
  // Leave room for curling particles at every noise orientation and margin width.
  function contain(x, y, padding) {
    camera.horizontalSpan = Math.max(camera.horizontalSpan, 2 * (Math.abs(x - camera.x) + padding));
    camera.verticalSpan = Math.max(camera.verticalSpan, 2.1 * (Math.abs(y + camera.y) + padding));
  }
  for (const dot of dots) contain(dot.x, dot.y, dot.radius + 2);
  for (const line of lines) {
    contain(...line.from, line.width + 2);
    contain(...line.to, line.width + 2);
    if (line.control) contain(...line.control, line.width + 2);
  }
  return {
    dots,
    lines,
    style: kind,
    action,
    formation,
    camera,
  };
}
