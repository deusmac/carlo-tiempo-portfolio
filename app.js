const filters = document.querySelector("#filters");
const rows = [...document.querySelectorAll("[data-kind]")];
filters.hidden = false;
filters.addEventListener("click", (event) => {
  const key = event.target.dataset.filter;
  if (!key) return;
  for (const button of filters.children) {
    button.setAttribute("aria-pressed", button === event.target);
  }
  for (const row of rows) {
    row.hidden = key !== "all" && row.dataset.kind !== key;
  }
  document.querySelector("#count").textContent =
    rows.filter((row) => !row.hidden).length + " projects";
});

const motion = matchMedia("(prefers-reduced-motion: reduce)");
const pause = document.querySelector("#pause");
const bridge = document.querySelector(".bridge");
const again = document.querySelector("#again");
const replay = document.querySelector("#replay");
let paused = false;
function updateMotion() {
  again.hidden = pause.hidden = replay.hidden = motion.matches;
  again.disabled = replay.disabled = paused;
  document.documentElement.classList.toggle("paused", paused || motion.matches);
  bridge.classList.toggle("running", !motion.matches);
  pause.textContent = paused ? "Resume motion" : "Pause motion";
}
pause.onclick = () => {
  paused = !paused;
  updateMotion();
};
replay.onclick = () => {
  for (const animation of bridge.getAnimations({ subtree: true })) {
    animation.currentTime = 0;
  }
};
again.onclick = () => {
  document
    .querySelector(".art")
    .scrollIntoView({ block: "center", behavior: "instant" });
  replay.focus({ preventScroll: true });
  replay.click();
};
motion.addEventListener("change", updateMotion);
updateMotion();

const copy = document.querySelector("#copy");
copy.hidden = !navigator.clipboard;
copy.onclick = async () => {
  const status = document.querySelector("#message");
  try {
    await navigator.clipboard.writeText(
      document.querySelector(".email").href.slice(7),
    );
    status.textContent = "Email copied.";
  } catch {
    status.textContent = "Select the address to copy it manually.";
  }
};

// An illustrated lens, with a direct disk and two bent images of its far side.
const portal = document.querySelector("#portal");
const hole = document.querySelector("#hole");
const hold = document.querySelector("#hold");
const canvas = hole.querySelector("canvas");
const pen = canvas.getContext("2d");
let frame,
  previous,
  time = 0,
  frozen = false;
let stars, streams;
function seedSky() {
  stars = Array.from({ length: 1600 }, () => [
    Math.random(),
    Math.random(),
    Math.random(),
  ]);
  streams = Array.from({ length: 8200 }, (_, i) => {
    const r = 1.07 + Math.pow(Math.random(), 1.65) * 3.55;
    return {
      r,
      a: Math.random() * Math.PI * 2,
      velocity: 1.4 / Math.pow(r, 1.5),
      jitter: (Math.random() - 0.5) * 0.15,
      ink: i % 5,
    };
  });
}
function halo(radius, color) {
  const light = pen.createRadialGradient(0, 0, 0, 0, 0, radius);
  light.addColorStop(0, color);
  light.addColorStop(1, "rgba(0,0,30,0)");
  pen.fillStyle = light;
  pen.fillRect(-radius, -radius, 2 * radius, 2 * radius);
}
function paint(now) {
  const still = motion.matches || frozen;
  if (!still && previous) time += Math.min(55, now - previous) / 1000;
  previous = now;
  const w = canvas.width,
    h = canvas.height;
  const scale = Math.min(w / 5.8, h / 4.9);
  const zoom = motion.matches ? 1 : 1 - 0.65 * Math.exp(-time * 4);
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.fillStyle = "#01020b";
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.translate(w / 2, h * (w < h ? 0.45 : 0.48));
  pen.scale(scale * zoom, scale * zoom);
  pen.rotate(-0.21);
  halo(4.6, "#1b3bec");
  halo(2.2, "#48c8ff");
  for (const [x, y, size] of stars) {
    const u = ((x - 0.5) * w * 1.65) / scale,
      v = ((y - 0.5) * h * 1.65) / scale;
    const dist = Math.hypot(u, v);
    const lens = 1 + 0.34 / (dist * dist + 0.01);
    pen.fillStyle = size > 0.85 ? "#f4f9ff" : "#8aaeff";
    pen.globalAlpha = 0.28 + 0.55 * size;
    pen.fillRect(u * lens, v * lens, (1 + size) / scale, (1 + size) / scale);
  }
  pen.globalAlpha = 1;
  pen.globalCompositeOperation = "lighter";
  const colors = ["#485aff", "#4a92ff", "#84eaff", "#fff4bc", "#ff9c56"];
  function disk(front) {
    const batches = Array.from({ length: 90 }, () => new Path2D());
    for (const s of streams) {
      const theta = s.a + time * s.velocity;
      const x = s.r * Math.cos(theta),
        y = s.r * Math.sin(theta);
      if (y > 0 !== front) continue;
      const strength = (4.65 - s.r) / 3.6;
      const glow = (1 - 0.18 * x) * strength * strength;
      const level = Math.min(17, Math.floor(18 * glow));
      const path = batches[5 * level + s.ink];
      const height = 0.16 * y + s.jitter;
      const length = 0.015 + 0.075 * Math.abs(y);

      path.moveTo(x, height);
      path.lineTo(x + length, height - 0.013 * x * (front ? 1 : -1));
      if (!front) {
        const curve = Math.sqrt(Math.max(0, s.r * s.r - x * x));
        const arch = height - (0.85 * curve) / (1 + 0.48 * (s.r - 1));
        path.moveTo(x, arch);
        path.lineTo(x + length * 0.45, arch + 0.035 * x);
        path.moveTo(x, -arch * 0.77);
        path.lineTo(x + length * 0.3, -arch * 0.77 - 0.023 * x);
      }
    }
    batches.forEach((path, i) => {
      const brightness = (Math.floor(i / 5) + 0.5) / 18;
      pen.globalAlpha = brightness * 0.68;
      pen.strokeStyle = colors[i % 5];
      pen.lineWidth = 0.004 + 0.016 * Math.sqrt(brightness);
      pen.stroke(path);
    });
  }
  disk(false);
  pen.globalAlpha = 1;
  pen.globalCompositeOperation = "source-over";
  pen.fillStyle = "#000008";
  pen.shadowBlur = scale * 0.12;
  pen.shadowColor = "#70ccff";
  pen.beginPath();
  pen.arc(0, 0, 0.92, 0, 2 * Math.PI);
  pen.fill();
  pen.strokeStyle = "#d8fcff";
  pen.lineWidth = 0.014;
  pen.stroke();
  pen.shadowBlur = 0;
  pen.globalCompositeOperation = "lighter";
  disk(true);
  pen.restore();
  if (!still) frame = requestAnimationFrame(paint);
}
function renderHole() {
  cancelAnimationFrame(frame);
  if (!hole.open) return;
  hold.hidden = motion.matches;
  hold.textContent = frozen ? "Resume motion" : "Pause motion";
  const ratio = Math.min(
    devicePixelRatio,
    1650 / Math.max(innerWidth, innerHeight),
  );
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
  previous = 0;
  paint(performance.now());
}
portal.hidden = false;
portal.onclick = () => {
  if (!stars) seedSky();
  frozen = paused;
  time = paused ? 2 : 0;
  hole.showModal();
  bridge.classList.add("covered");
  renderHole();
};
hold.onclick = () => {
  frozen = !frozen;
  renderHole();
};
document.querySelector("#closeHole").onclick = () => hole.close();
hole.onclose = () => {
  bridge.classList.remove("covered");
  cancelAnimationFrame(frame);
  updateMotion();
  portal.focus({ preventScroll: true });
};
window.addEventListener("resize", renderHole);
motion.addEventListener("change", renderHole);
