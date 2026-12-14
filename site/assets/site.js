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
