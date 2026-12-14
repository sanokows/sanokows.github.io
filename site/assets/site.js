document.querySelectorAll(".video-frame").forEach((frame) => {
  const video = frame.querySelector("video");
  const button = frame.querySelector(".video-play");
  const fallback = frame.closest("figure").querySelector(".video-fallback");
  // Native controls remain usable if JavaScript is unavailable.
  video.controls = false;
  button.hidden = false;
  video.addEventListener("play", () => {
    document.querySelectorAll("video").forEach((other) => {
      if (other !== video) other.pause();
    });
  });
  button.addEventListener("click", async () => {
    button.disabled = true;
    video.controls = true;
    try {
      await video.play();
      button.hidden = true;
      video.focus();
    } catch {
      button.hidden = true;
      fallback.hidden = false;
    } finally {
      button.disabled = false;
    }
  });
  video.addEventListener("error", () => {
    button.hidden = true;
    fallback.hidden = false;
  });
});

function revealBackground() {
  if (location.hash === "#background") {
    const background = document.getElementById("background");
    if (background) background.open = true;
  }
}
window.addEventListener("hashchange", revealBackground);
document.querySelectorAll('a[href="#background"]').forEach((link) => {
  link.addEventListener("click", () => {
    document.getElementById("background").open = true;
  });
});
revealBackground();

for (const figure of document.querySelectorAll(".comparison")) {
  const steps = figure.querySelector(".steps");
  const buttons = steps.querySelectorAll("button");
  const plots = figure.querySelectorAll("[data-step]");
  for (const button of buttons) {
    button.addEventListener("click", () => {
      for (const item of buttons) item.setAttribute("aria-pressed", String(item === button));
      for (const plot of plots) plot.toggleAttribute("hidden", plot.dataset.step !== button.value);
      figure.querySelector("[aria-live]").textContent = button.dataset.caption;
    });
  }
  steps.hidden = false;
}
