const motion = matchMedia("(prefers-reduced-motion: reduce)");
const compact = matchMedia("(max-width: 740px)");
const pause = document.querySelector("#pause");
const bridge = document.querySelector(".bridge");
const hold = document.querySelector("#hold");
const replay = document.querySelector("#replay");
const scene = document.querySelector(".scene");
const art = document.querySelector(".art");
const span = bridge.querySelector(".span");
const skyline = bridge.querySelector(".skyline");
const showcase = document.querySelector(".showcase");
const labels = scene.querySelectorAll("header, .intro, .rail, .plans, .annotations");
const root = document.documentElement;
let paused = false;
let flying = false;
let startAngle;
let lastProgress;
const ramp = (x, a, b) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Move the camera toward the pivot line. Near steel passes the lens
// faster than the skyline. The first project settles at its native size.
function frameBridge() {
  const p = flying ? Math.min(1, Math.max(0, scrollY / scene.clientHeight)) : 0;
  if (lastProgress === p) return;
  lastProgress = p;
  const focus = ramp(p, 0, .45);
  const reveal = ramp(p, .54, .84);
  labels.forEach(el => {
    el.style.opacity = 1 - ramp(p, 0, .29);
    el.style.pointerEvents = p > .29 ? "none" : "";
  });
  scene.style.setProperty("--fade", ramp(p, .63, .88));
  skyline.style.opacity = 1 - ramp(p, .44, .69);
  art.style.translate = p ? (scene.clientWidth / 2 - art.offsetWidth / 2 - art.offsetLeft - art.offsetParent.offsetLeft) * focus + "px" : "";
  const depth = ramp(p, .18, .91);
  span.style.transform = p ? "scale(" + 1 / (1 - .83 * depth) + ")" : "";
  skyline.style.transform = p ? "scale(" + (1 + depth * .77) + ")" : "";
  showcase.style.opacity = flying ? ramp(p, .50, .71) : "";
  showcase.style.transform = flying && p < 1
    ? `translateY(${-100 * (1-p)}svh) perspective(1000px) translateZ(${-1600*(1-reveal)}px) rotateX(${12*(1-reveal)}deg)`
    : "";
  showcase.style.pointerEvents = flying && p < .7 ? "none" : "";
  if (p > 0 && startAngle === undefined) {
    const pose = getComputedStyle(bridge.querySelector(".lift")).transform;
    startAngle = Math.atan2(new DOMMatrix(pose).b, new DOMMatrix(pose).a) * 180 / Math.PI;
    bridge.classList.add("scrubbing");
  }
  if (p > 0) {
    const angle = startAngle + (-68 - startAngle) * focus;
    bridge.style.setProperty("--lift", angle + "deg");
    bridge.style.setProperty("--gear", -angle * 28 / 16 + "deg");
    bridge.style.setProperty("--traffic", 1 - ramp(p, 0, .12));
  } else {
    startAngle = undefined;
    bridge.classList.remove("scrubbing");
  }
}
function layout() {
  root.classList.remove("flying");
  flying = !paused && !motion.matches && !compact.matches &&
    scene.offsetHeight <= innerHeight && innerWidth > innerHeight;
  root.classList.toggle("flying", flying);
  lastProgress = undefined;
  frameBridge();
}
function updateMotion() {
  hold.hidden = pause.hidden = motion.matches;
  replay.hidden = motion.matches || compact.matches;
  replay.disabled = paused;
  root.classList.toggle("paused", paused || motion.matches);
  bridge.classList.toggle("running", !motion.matches && !compact.matches);
  hold.textContent = pause.textContent = paused ? "Resume motion" : "Pause motion";
  layout();
  renderHole();
}
let pending = false;
window.addEventListener("scroll", () => {
  if (!flying || pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    frameBridge();
  });
}, { passive:true });
window.addEventListener("resize", layout);
compact.addEventListener("change", updateMotion);
document.fonts.ready.then(layout);
scene.addEventListener("focusin", () => {
  if (flying && lastProgress > .1) window.scrollTo({top:0, behavior:"instant"});
});
showcase.addEventListener("focusin", () => {
  if (flying && lastProgress < .92) window.scrollTo({top:scene.clientHeight, behavior:"instant"});
});
pause.onclick = () => { paused = !paused; updateMotion(); };
replay.onclick = () => {
  for (const animation of bridge.getAnimations({ subtree: true })) animation.currentTime = 0;
};
hold.onclick = () => pause.click();

const videos = document.querySelectorAll("video");
for (const video of videos) {
  const button = video.closest("article").querySelector(".play");
  button.hidden = false;
  button.onclick = async () => {
    if (!video.paused) return video.pause();
    video.scrollIntoView({ block: "nearest" });
    try {
      await video.play();
    } catch {
      button.textContent = "Retry playback";
    }
  };
  video.onplay = () => {
    videos.forEach(other => { if (other !== video) other.pause(); });
    button.classList.add("playing");
    button.textContent = "Pause demo";
  };
  video.onpause = () => {
    button.classList.remove("playing");
    button.textContent = "Play demo";
  };
}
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
const canvas = document.querySelector("footer canvas");
let visible = false;
const pen = canvas.getContext("2d");
let frame,
  previous,
  time = 1;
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
  const still = motion.matches || paused;
  if (!still && previous) time += Math.min(55, now - previous) / 1000;
  previous = now;
  const w = canvas.width,
    h = canvas.height;
  const scale = Math.min(w / 5.7, h / 3.9);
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
  if (!visible || !pen) return;
  if (!stars) seedSky();
  const ratio = Math.min(devicePixelRatio, 1.6);
  canvas.width = canvas.clientWidth * ratio;
  canvas.height = canvas.clientHeight * ratio;
  previous = 0;
  paint(performance.now());
}
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  renderHole();
}).observe(canvas);
window.addEventListener("resize", renderHole);
motion.addEventListener("change", updateMotion);
updateMotion();
