// Pitch deck navigation: arrow keys, space, PageUp/PageDown, buttons.
(function () {
  "use strict";
  const slides = document.querySelectorAll(".slide");
  let i = 0;
  function show(n) {
    i = Math.max(0, Math.min(slides.length - 1, n));
    slides.forEach(function (s, k) { s.classList.toggle("on", k === i); });
    document.getElementById("counter").textContent = (i + 1) + " / " + slides.length;
    document.getElementById("progress").style.width = ((i + 1) / slides.length * 100) + "%";
  }
  document.getElementById("prev").addEventListener("click", function () { show(i - 1); });
  document.getElementById("nextSlide").addEventListener("click", function () { show(i + 1); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight" || e.key === " " || e.key === "PageDown") { e.preventDefault(); show(i + 1); }
    if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); show(i - 1); }
  });
  show(0);
})();
