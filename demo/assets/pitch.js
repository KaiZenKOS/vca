// Pitch deck: scales the 1600 x 900 stage to the screen and moves between slides.
// Keys: right arrow, space, PageDown = next. Left arrow, PageUp = back. F = full screen.
// A click on a slide goes to the next slide. A click on a link keeps its normal action.
// Slides with the class "annex" are appendix slides: they have no number. A link "#n" opens slide n.
(function () {
  "use strict";
  const stage = document.getElementById("stage");
  const slides = stage.querySelectorAll(".slide");
  const total = slides.length;
  let main = 0;
  slides.forEach(function (s) { if (!s.classList.contains("annex")) { main++; } });
  let i = 0;

  // Waffle chart on the problem slide: 100 squares, 11 red.
  const waffle = document.getElementById("waffle");
  if (waffle) {
    const squares = document.createDocumentFragment();
    for (let k = 0; k < 100; k++) {
      const sq = document.createElement("i");
      if (k < 11) sq.className = "r";
      squares.appendChild(sq);
    }
    waffle.replaceChildren(squares);
  }

  // Slide number on each main slide. Appendix slides show no number.
  slides.forEach(function (s, k) {
    const c = s.querySelector(".count");
    if (c) { c.textContent = s.classList.contains("annex") ? "" : (k + 1) + " / " + main; }
  });

  function fit() {
    const scale = Math.min(window.innerWidth / 1600, window.innerHeight / 900);
    stage.style.transform = "scale(" + scale + ")";
  }

  function show(n) {
    i = Math.max(0, Math.min(total - 1, n));
    slides.forEach(function (s, k) {
      s.classList.toggle("on", k === i);
      s.setAttribute("aria-hidden", k === i ? "false" : "true");
    });
    try { history.replaceState(null, "", "#" + (i + 1)); } catch (e) { /* the hash is optional */ }
  }

  function fromHash() {
    const n = parseInt((location.hash || "").replace("#", ""), 10);
    return isNaN(n) ? 0 : n - 1;
  }

  document.getElementById("viewport").addEventListener("click", function (e) {
    if (e.target.closest("a, button")) { return; }
    show(i + 1);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") { e.preventDefault(); show(i + 1); }
    if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); show(i - 1); }
    if (e.key === "f" || e.key === "F") {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) { el.requestFullscreen().catch(function () {}); }
      else if (document.exitFullscreen) { document.exitFullscreen().catch(function () {}); }
    }
  });
  window.addEventListener("hashchange", function () { show(fromHash()); });
  window.addEventListener("resize", fit);

  fit();
  show(fromHash());
})();
