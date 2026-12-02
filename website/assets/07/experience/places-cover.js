(() => {
  const canvas = document.getElementById("cover-air");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = {x:-999, y:-999, dx:0, dy:0};
  let points, width, height, frame = 0, last = 0, visible = true;
  function paint(time, step) {
    ctx.clearRect(0, 0, width, height);
    drawAirField(ctx, width, height, points, pointer, time, step);
    pointer.dx *= .8;
    pointer.dy *= .8;
  }
  function tick(time) {
    if (time - last >= 32) {
      paint(time, Math.min(2, (time-last)/33));
      last = time;
    }
    frame = requestAnimationFrame(tick);
  }
  function update() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && !reducedMotion.matches) frame = requestAnimationFrame(tick);
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const scale = Math.min(devicePixelRatio, 1.5);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    points = createAirPoints(width);
    paint(0, 1);
  }
  const cover = canvas.parentElement;
  cover.addEventListener("pointermove", e => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.dx = Math.min(30, Math.max(-30, e.movementX || 0));
    pointer.dy = Math.min(30, Math.max(-30, e.movementY || 0));
  });
  cover.addEventListener("pointerleave", () => {pointer.x = pointer.y = -999;});
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(cover);
  document.addEventListener("visibilitychange", update);
  reducedMotion.addEventListener("change", update);
  document.querySelector(".air-enter").addEventListener("click", e => {
    e.preventDefault();
    const places = document.getElementById("places");
    places.focus({preventScroll:true});
    places.scrollIntoView({behavior:reducedMotion.matches ? "instant" : "smooth"});
  });
  resize();
})();
