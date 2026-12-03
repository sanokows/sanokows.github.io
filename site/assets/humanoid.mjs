import { chooseSequence, duration, makeSequenceFrame } from "./humanoid-model.mjs";

const artwork = document.querySelector(".humanoid-art");
if (artwork) {
  const canvas = artwork.querySelector("canvas");
  const context = canvas.getContext("2d");
  const button = artwork.querySelector("button");
  if (context) {
    const sequence = chooseSequence();
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const smallScreen = matchMedia("(max-width: 1199px)");
    const darkMode = matchMedia("(prefers-color-scheme: dark)");
    let elapsed = duration;
    let finished = false;
    let started = false;
    let paused = false;
    let visible = false;
    let animation = 0;
    let previous = 0;
    let lastPaint = 0;
    let frame = makeSequenceFrame(sequence, duration);

    function render() {
      const { width, height } = artwork.getBoundingClientRect();
      if (!width || !height) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(width * dpr),
        pixelHeight = Math.round(height * dpr);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      const css = getComputedStyle(artwork);
      const colors = {
        ink: css.getPropertyValue("--art-ink"),
        blue: css.getPropertyValue("--art-blue"),
        copper: css.getPropertyValue("--art-copper"),
      };
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);
      context.save();
      artwork.dataset.variant = frame.style;
      artwork.dataset.action = frame.action;
      artwork.dataset.phase = frame.phase;
      const scale = Math.min((width - 12) / frame.camera.horizontalSpan, (height - 20) / frame.camera.verticalSpan, 2.4);
      context.translate(width * 0.5, height * 0.52);
      context.scale(scale, scale);
      context.translate(-frame.camera.x, frame.camera.y);
      context.lineCap = "round";
      for (const line of frame.lines) {
        context.beginPath();
        context.moveTo(...line.from);
        if (line.control) context.quadraticCurveTo(...line.control, ...line.to);
        else context.lineTo(...line.to);
        context.strokeStyle = colors[line.color];
        context.globalAlpha = line.alpha;
        context.lineWidth = line.width;
        context.stroke();
      }
      for (const dot of frame.dots) {
        context.beginPath();
        context.arc(dot.x, dot.y, dot.radius, 0, Math.PI * 2);
        context.fillStyle = colors[dot.color];
        context.globalAlpha = dot.alpha;
        context.fill();
      }
      context.restore();
      context.globalAlpha = 1;
      artwork.classList.add("art-ready");
    }
    function settle() {
      cancelAnimationFrame(animation);
      animation = 0;
      elapsed = duration;
      finished = true;
      paused = false;
      frame = makeSequenceFrame(sequence, duration);
      render();
      artwork.dataset.motion = "still";
      button.hidden = true;
    }
    function tick(now) {
      if (paused || finished) return;
      if (!visible || document.hidden || reducedMotion.matches || smallScreen.matches) {
        settle();
        return;
      }
      if (previous) elapsed += Math.max(0, (now - previous) / 1000);
      previous = now;
      if (elapsed >= duration) {
        settle();
        return;
      }
      if (now - lastPaint >= 1000 / 30) {
        frame = makeSequenceFrame(sequence, elapsed);
        render();
        lastPaint = now;
      }
      animation = requestAnimationFrame(tick);
    }
    function start() {
      if (started || finished || !visible) return;
      started = true;
      if (document.hidden || reducedMotion.matches || smallScreen.matches) {
        settle();
        return;
      }
      elapsed = 0;
      previous = 0;
      lastPaint = 0;
      artwork.dataset.motion = "playing";
      button.hidden = false;
      animation = requestAnimationFrame(tick);
    }
    button.addEventListener("click", () => {
      if (!started || finished) return;
      if (paused) {
        if (!visible || document.hidden || reducedMotion.matches || smallScreen.matches) {
          settle();
          return;
        }
        paused = false;
        previous = 0;
        artwork.dataset.motion = "playing";
        button.setAttribute("aria-label", "Pause humanoid animation");
        animation = requestAnimationFrame(tick);
      } else {
        paused = true;
        cancelAnimationFrame(animation);
        animation = 0;
        previous = 0;
        artwork.dataset.motion = "paused";
        button.setAttribute("aria-label", "Resume humanoid animation");
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) settle();
    });
    for (const query of [reducedMotion, smallScreen])
      query.addEventListener("change", () => {
        if (query.matches) settle();
      });
    darkMode.addEventListener("change", render);
    new ResizeObserver(render).observe(artwork);
    render();
    if (reducedMotion.matches || smallScreen.matches || document.hidden) settle();
    new IntersectionObserver(
      (entries) => {
        visible = entries[0].isIntersecting;
        if (visible) start();
        else if (started && !finished) settle();
      },
      { threshold: 0.25 }
    ).observe(artwork);
    window.addEventListener("pagehide", settle);
  }
}
