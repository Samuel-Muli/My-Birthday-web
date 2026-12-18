(() => {
  const canvas = document.querySelector("#confetti");
  const sky = document.querySelector("#sky");
  const system = matchMedia("(prefers-reduced-motion: reduce)");
  const reduce = document.querySelector("#reduce");
  let frame;
  function stop() {
    cancelAnimationFrame(frame);
    canvas.width = 0;
  }
  function apply() {
    document.body.classList.toggle("reduced", reduce.checked);
    document.body.classList.toggle("motion", !reduce.checked);
    if (reduce.checked) stop();
  }
  function sync() {
    reduce.checked = system.matches || !globalThis.BIRTHDAY?.theme?.motion;
    apply();
  }
  reduce.addEventListener("change", apply);
  system.addEventListener("change", sync);
  sync();
  for (let i = 0; i < 32; i++) {
    const star = document.createElement("i");
    star.style.left = Math.random() * 99 + "%";
    star.style.top = Math.random() * 87 + "%";
    star.style.animationDelay = -Math.random() * 8 + "s";
    sky.append(star);
  }

  function celebrate() {
    stop();
    if (reduce.checked) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const palette = ["#ffdb95", "#ff977b", "#a2d8ff", "#fcf3d9", "#adadff"];
    const pieces = Array.from({length: Math.min(135, innerWidth / 5)}, (_, i) => ({
      x: Math.random() * canvas.width, y: -Math.random() * canvas.height * .8,
      speed: .34 + Math.random() * .23, angle: Math.random() * 6, color: palette[i % palette.length],
    }));
    const start = performance.now();
    function draw(now) {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of pieces) {
        ctx.save();
        ctx.translate(p.x + Math.sin(t * 2 + p.angle) * 35, p.y + canvas.height * p.speed * t);
        ctx.rotate(t * 3 + p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-3, -5, 6 * Math.cos(p.angle + t * 5), 11);
        ctx.restore();
      }
      if (t < 5.5) frame = requestAnimationFrame(draw);
      else stop();
    }
    frame = requestAnimationFrame(draw);
  }
  globalThis.BirthdayEffects = { celebrate, stop };
})();
