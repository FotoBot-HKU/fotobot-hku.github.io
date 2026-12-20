"use strict";

// Keep native controls available without JavaScript and after the first play.
const article = document.querySelector(".article-body");
for (const video of article.querySelectorAll(":scope > video")) {
  const demo = document.createElement("div");
  demo.className = "demo";
  const button = document.createElement("button");
  button.className = "poster-play";
  button.type = "button";
  button.setAttribute("aria-label", article.dataset.play + " " + video.getAttribute("aria-label"));
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>';
  video.before(demo);
  demo.append(video, button);
  video.controls = false;
  button.addEventListener("click", () => {
    video.controls = true;
    video.play().catch(() => video.focus());
    if (button === document.activeElement) video.focus({ preventScroll: true });
    button.remove();
  });
}

function setupReel(reel) {
  const track = reel.querySelector(".reel-track");
  const videos = Array.from(track.querySelectorAll("video"));
  const toggle = reel.querySelector(".toggle");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = reducedMotion.matches;
  let inView = false;
  let first = 0;
  let columns = 1;
  let settling;
  let active = [];

  function updatePlayback() {
    toggle.classList.toggle("paused", paused);
    toggle.setAttribute("aria-label", paused ? toggle.dataset.play : toggle.dataset.pause);
    for (const video of videos) {
      if (paused || !inView || document.hidden || !active.includes(video)) {
        video.pause();
      } else if (video.paused && !video.ended) {
        video.play().catch(error => {
          if (error.name === "NotAllowedError" && !paused) {
            paused = true;
            updatePlayback();
          }
        });
      }
    }
    advanceIfFinished();
  }

  // Use the actual end of each clip so slow connections still get a full preview.
  function advanceIfFinished() {
    if (!paused && inView && !document.hidden && !settling && active.length &&
        active.every(video => video.ended || video.error) && active.some(video => video.ended)) {
      move(1);
    }
  }

  function stride() {
    return videos[1].offsetLeft - videos[0].offsetLeft;
  }

  function selectVisible() {
    settling = null;
    columns = Number(getComputedStyle(track).getPropertyValue("--columns"));
    first = Math.round(track.scrollLeft / stride());
    const next = videos.slice(first, first + columns);
    if (next[0] !== active[0]) toggle.style.removeProperty("--remaining");
    for (const video of next) {
      if (!active.includes(video) && video.currentTime > 0) video.currentTime = 0;
    }
    active = next;
    updatePlayback();
  }

  function move(direction) {
    const last = videos.length - columns;
    let target = first + direction * columns;
    if (first === last && direction > 0) target = 0;
    if (first === 0 && direction < 0) target = last;
    target = Math.max(0, Math.min(target, last));
    const jump = reducedMotion.matches || Math.abs(target - first) > columns;
    track.scrollTo({ left: target * stride(), behavior: jump ? "instant" : "smooth" });
  }

  for (const video of videos) {
    video.controls = false;
    video.addEventListener("timeupdate", () => {
      if (video === active[0] && video.duration) {
        toggle.style.setProperty("--remaining", 1 - video.currentTime / video.duration);
      }
    });
    video.addEventListener("ended", advanceIfFinished);
    video.addEventListener("error", advanceIfFinished);
  }
  reel.classList.add("enhanced");
  reel.querySelector(".reel-controls").hidden = false;
  toggle.addEventListener("click", () => {
    paused = !paused;
    updatePlayback();
  });
  reel.querySelector(".previous").addEventListener("click", () => move(-1));
  reel.querySelector(".next").addEventListener("click", () => move(1));
  track.addEventListener("keydown", event => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  track.addEventListener("scroll", () => {
    clearTimeout(settling);
    settling = setTimeout(selectVisible, 90);
  });
  reducedMotion.addEventListener("change", () => {
    paused = reducedMotion.matches;
    updatePlayback();
  });
  document.addEventListener("visibilitychange", updatePlayback);
  new ResizeObserver(selectVisible).observe(track);
  new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= 0.5;
    updatePlayback();
  }, { threshold: 0.5 }).observe(track);
}

const reel = article.querySelector(".reel");
if (reel && "IntersectionObserver" in window && "ResizeObserver" in window) setupReel(reel);
