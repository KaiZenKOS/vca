// Home page: 4-step network scenario (synthetic).
// Complexity: constant work per step (3 nodes, 2 links). The animation reads one point per frame: O(1).
(function () {
  "use strict";
  const data = window.SYNESIS_DATA.scenario;
  const button = document.getElementById("next");
  const log = document.getElementById("log");
  const stepper = document.getElementById("stepper");
  const dot = document.getElementById("antibody");
  const path = document.getElementById("lineAB");
  const lines = [document.getElementById("lineAB"), document.getElementById("lineAC")];
  const nodes = {
    A: document.getElementById("nodeA"),
    B: document.getElementById("nodeB"),
    C: document.getElementById("nodeC")
  };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let step = 0;
  let frame = 0;

  // Node state for each step: [mode, label]. mode = "" | "alarm" | "immune".
  const states = [
    { A: ["", "Normal"], B: ["", "Normal"], C: ["", "Normal"] },
    { A: ["alarm", "Alarme vibration"], B: ["", "Normal"], C: ["", "Normal"] },
    { A: ["", "Réparé · AB-017"], B: ["", "Reçoit AB-017…"], C: ["immune", "AB-017 reçu · RAS"] },
    { A: ["", "Réparé · AB-017"], B: ["immune", "Protégé · ticket préventif"], C: ["immune", "AB-017 reçu · RAS"] }
  ];

  data.steps.forEach(function (name) {
    const li = document.createElement("li");
    li.textContent = name;
    stepper.appendChild(li);
  });

  function setNode(el, mode, label) {
    el.classList.toggle("alarm", mode === "alarm");
    el.classList.toggle("immune", mode === "immune");
    const d = el.querySelector(".dot");
    d.className = "dot " + (mode === "alarm" ? "alarm pulse" : mode === "immune" ? "ab" : "ok");
    el.querySelector(".state").textContent = label;
  }

  function animateAntibody() {
    cancelAnimationFrame(frame);
    if (reduceMotion) {
      dot.hidden = true;
      return;
    }
    dot.hidden = false;
    const total = path.getTotalLength();
    const start = performance.now();
    const duration = 1600;
    function tick(now) {
      const t = ((now - start) % duration) / duration;
      const p = path.getPointAtLength(t * total);
      const box = path.ownerSVGElement.getBoundingClientRect();
      // viewBox is 560 x 400: scale to the rendered size.
      dot.style.transform = "translate(" + (p.x * box.width / 560) + "px," + (p.y * box.height / 400) + "px)";
      dot.style.opacity = t < 0.1 || t > 0.9 ? "0.3" : "1";
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  function render() {
    const s = states[step];
    Object.keys(nodes).forEach(function (k) { setNode(nodes[k], s[k][0], s[k][1]); });
    button.textContent = data.buttons[step];
    log.textContent = data.logs[step];
    Array.prototype.forEach.call(stepper.children, function (li, i) {
      li.classList.toggle("done", i <= step);
      li.classList.toggle("current", i === step);
    });
    lines.forEach(function (l) { l.classList.toggle("active", step >= 2); });
    if (step === 2) {
      animateAntibody();
    } else {
      cancelAnimationFrame(frame);
      dot.hidden = true;
    }
  }

  button.addEventListener("click", function () {
    step = (step + 1) % data.steps.length;
    render();
  });

  render();
})();
