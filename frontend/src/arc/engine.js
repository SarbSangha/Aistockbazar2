/* ARC-1: the robot in the hero video, ported from the original guide.js and companion.js.

   The Blender camera projects the print, antenna, eyes and grippers for each of the
   162 video frames (track, grips). This engine draws the chosen picture onto the print
   the robot holds, animates the eyes and effects, and flies the robot out of the header
   to sit beside the page as you scroll (silhouettes cut it out of the frame).

   It works on the DOM that <Movie> and <Companion> render (fixed ids) and never on
   React state: React tells it what to show through the returned API, and it calls
   back through `hooks`. */
import { iconSvg } from '../icons';

const W = 1068, H = 712, FRAMES = 162, FPS = 18;
// The canvases hold twice the pixels of the 1068 x 712 scene coordinates, so the robot and the
// print it holds stay sharp on large and high-density screens. All drawing still uses scene units.
const SCALE = 2;
const sharpen = (ctx) => { ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0); ctx.imageSmoothingQuality = 'high'; return ctx; };

export function createArcEngine({ track, grips, silhouettes }, hooks) {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  let alive = true;
  const cleanups = [];
  const on = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    cleanups.push(() => target.removeEventListener(type, fn, opts));
  };
  const frame = (fn) => requestAnimationFrame((t) => { if (alive) fn(t); });

  const v = $('#hero video'), pause = $('#pause'), held = $('#held');
  const printLayer = $('#print'), fx = $('#signals'), pen = sharpen(printLayer.getContext('2d')), glow = sharpen(fx.getContext('2d'));
  const launcher = $('#ask'), cue = $('#cue'), movie = $('.movie');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dialogOpen = () => hooks.modalOpen() || hooks.guideOpen();
  const prints = () => hooks.prints();
  let motion = null; // the flight controller, defined below

  /* ---------------- video playback ---------------- */
  let auto = !reduced.matches, visible = true;
  const playing = () => (motion ? motion.playing() : visible);
  function playIcon(isOn) {
    pause.innerHTML = iconSvg(isOn ? 'pause' : 'play');
    pause.setAttribute('aria-label', isOn ? 'Pause video' : 'Play video');
  }
  function sync() {
    if (auto && playing() && !dialogOpen() && !document.hidden) {
      v.play().catch(() => { if (v.paused) playIcon(false); });
    } else v.pause();
  }
  on(v, 'playing', () => playIcon(true));
  on(v, 'pause', () => playIcon(false));
  on(pause, 'click', () => { auto = v.paused; sync(); });
  on(reduced, 'change', () => { auto = !reduced.matches; sync(); });
  on(document, 'visibilitychange', sync);
  const videoSeen = new IntersectionObserver((e) => { visible = e[0].isIntersecting; sync(); });
  videoSeen.observe(v);
  cleanups.push(() => videoSeen.disconnect());
  playIcon(auto);
  sync();

  /* ---------------- the print the robot holds ---------------- */
  const cache = new Map();
  const still = new Image();
  still.onload = () => { if (alive && v.readyState < 2) paint(); };
  still.src = '/arc/cover.jpg';
  const photo = (x) => {
    if (!cache.has(x.code)) {
      const img = new Image();
      img.onload = () => { if (alive && x === picked) paint(); };
      img.src = x.src;
      cache.set(x.code, img);
    }
    return cache.get(x.code);
  };
  let frameIndex = 0, picked = null, photoReady = false, over = false, scanned = 0, replyTimer = 0;
  const showFrame = () => Math.min(FRAMES - 1, Math.floor(v.currentTime * FPS));
  function path(context, points) {
    context.beginPath();
    points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
    context.closePath();
  }
  // Match the photographed surface, then restore the hands from the same decoded frame.
  function paint() {
    if (v.readyState < 2) frameIndex = 0;
    const [a, b, c, d] = track[frameIndex];
    const natural = prints()[Math.floor(frameIndex / 54 + 0.46) % 3];
    const img = picked && photo(picked);
    const base = v.readyState >= 2 ? v : still;

    photoReady = !!(img && img.naturalWidth && (base === v || still.naturalWidth));
    const flying = motion?.flying();
    const looking = (flying || motion?.tracking()) && (base === v || still.naturalWidth);
    printLayer.hidden = !(photoReady || looking);
    if (looking && !photoReady) pen.drawImage(base, 0, 0, W, H);
    if (photoReady) {
      pen.drawImage(base, 0, 0, W, H);
      const w = img.naturalWidth, h = img.naturalHeight, sw = Math.min(w, h * 1.485), sh = sw / 1.485;
      pen.save(); path(pen, [a, b, c, d]); pen.clip();
      // Average opposite directions to approximate the short perspective projection.
      const dx = (b[0] - a[0] + c[0] - d[0]) / 2, dy = (b[1] - a[1] + c[1] - d[1]) / 2;
      const ex = (d[0] - a[0] + c[0] - b[0]) / 2, ey = (d[1] - a[1] + c[1] - b[1]) / 2;
      pen.transform(dx, dy, ex, ey, a[0], a[1]);
      pen.drawImage(img, (w - sw) / 2, (h - sh) / 2, sw, sh, -0.038, -0.046, 1.076, 1.092);
      const shine = pen.createLinearGradient(0, 0, 0.9, 1);
      shine.addColorStop(0, '#fff1cc21'); shine.addColorStop(0.65, '#00000000'); shine.addColorStop(1, '#0d0a1518');
      pen.fillStyle = shine; pen.fillRect(-0.05, -0.05, 1.1, 1.1);
      if (!v.paused && !reduced.matches && performance.now() - scanned < 700) {
        const y = (performance.now() - scanned) / 700;
        const sweep = pen.createLinearGradient(0, y - 0.2, 0, y + 0.02);
        sweep.addColorStop(0, '#fff0'); sweep.addColorStop(0.91, '#ffea8c60'); sweep.addColorStop(0.93, '#fffde1cf'); sweep.addColorStop(1, '#fff0');
        pen.fillStyle = sweep; pen.fillRect(0, 0, 1, 1);
      }
      pen.restore();
      for (const outline of grips[frameIndex]) {
        pen.save(); path(pen, outline); pen.clip(); pen.drawImage(base, 0, 0, W, H); pen.restore();
      }
    }
    const active = photoReady ? picked : natural;
    if (active) {
      held.dataset.view = active.code;
      held.setAttribute('aria-label', 'View ' + active.title + ' held by ARC-1');
    }
    held.hidden = a[1] > 552 || !active;
    if (flying) motion.isolate(frameIndex);
    if (looking) drawEffects(performance.now());
  }
  const tick = (_, meta) => {
    if (!alive) return;
    if (playing()) { frameIndex = Math.min(FRAMES - 1, Math.round(meta.mediaTime * FPS)); paint(); }
    v.requestVideoFrameCallback(tick);
  };
  if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(tick);
  else {
    const fallback = () => {
      if (playing() && !v.paused && frameIndex !== showFrame()) { frameIndex = showFrame(); paint(); }
      frame(fallback);
    };
    frame(fallback);
  }
  function refresh() { if (!motion?.flying()) frameIndex = showFrame(); paint(); if (reduced.matches) drawEffects(0); }
  on(v, 'loadeddata', refresh); on(v, 'seeked', refresh);
  on(v, 'pause', () => { if (!motion?.flying()) refresh(); });
  on(held, 'pointerenter', (e) => { if (e.pointerType === 'mouse') { over = true; v.pause(); } });
  on(held, 'pointerleave', () => { over = false; sync(); });
  on(held, 'focus', () => v.pause()); on(held, 'blur', sync); on(held, 'pointerdown', () => v.pause());
  on(held, 'click', () => held.dataset.view && hooks.onView(held.dataset.view));
  for (const b of $$('#shelf [data-view]')) on(b, 'click', () => hooks.onView(b.dataset.view));
  function offer(item) {
    if (picked?.code !== item?.code) scanned = performance.now();
    picked = item;
    if (!motion?.flying() && item && v.readyState >= 1 && track[frameIndex][0][1] > 520) v.currentTime = 0;
    paint();
  }
  refresh();

  /* ---------------- glow, rings, dust and hearts ---------------- */
  const dots = Array.from({ length: 26 }, (_, i) => [135 + Math.random() * 860, Math.random() * H, 0.65 + Math.random() * 1.55, 7 + Math.random() * 20, i]);
  let delight = -5000;
  function drawEffects(time) {
    const [a, b, , d, tip, left, right] = track[frameIndex], t = time / 1000;
    glow.clearRect(0, 0, W, H);
    glow.save();
    motion?.drawGaze(glow, frameIndex, left, right);
    const halo = glow.createRadialGradient(...tip, 0, ...tip, 39);
    halo.addColorStop(0, '#fff8bce0'); halo.addColorStop(0.4, '#ffc52c44'); halo.addColorStop(1, '#ffba0000');
    glow.fillStyle = halo; glow.fillRect(tip[0] - 40, tip[1] - 40, 80, 80);
    const ring = (t / 2.8) % 1;
    if (!reduced.matches && auto && !motion?.flying()) {
      for (const r of [ring, ring + 0.22]) {
        if (r > 0.92) continue;
        glow.strokeStyle = 'rgba(255,207,88,' + 0.56 * (1 - r / 0.92) + ')'; glow.lineWidth = 1.8;
        glow.beginPath(); glow.arc(...tip, 17 + r * 46, 0, Math.PI * 2); glow.stroke();
      }
      for (const [x, y, r, s, i] of dots) {
        if (x > 310 && x < 740) continue;
        glow.fillStyle = 'rgba(255,210,96,' + (0.48 + 0.3 * Math.sin(t * 1.8 + i)) + ')';
        glow.beginPath(); glow.arc(x + 9 * Math.sin(i + t * 0.33), (y + H - ((t * s) % H)) % H, r, 0, Math.PI * 2); glow.fill();
      }
    }
    const age = (time - delight) / 1150;
    if (age >= 0 && age < 1 && !reduced.matches) {
      for (let i = 0; i < 6; i++) {
        const z = (age - i * 0.053) * 1.4;
        if (z < 0 || z >= 1) continue;
        glow.save();
        glow.translate((i % 2 ? left : right)[0] + (i % 2 ? -1 : 1) * (148 + z * (65 + i * 12)), (left[1] + right[1]) / 2 + 40 - z * 195 + 19 * i);
        glow.rotate((i % 2 ? -0.3 : 0.3) + z * 0.12); glow.scale(1.32 - z * 0.4, 1.32 - z * 0.4); glow.globalAlpha = Math.sin(z * Math.PI);
        glow.fillStyle = i % 3 ? '#ffcb27' : '#fff5cc'; glow.fill(new Path2D('M0 12C-30 -5 -11 -20 0 -9C11 -20 30 -5 0 12')); glow.restore();
      }
    }
    if (!motion?.flying() && (picked || over) && a[1] < 540) {
      glow.save();
      const w = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.hypot(d[0] - a[0], d[1] - a[1]);
      glow.translate(...a); glow.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      glow.strokeStyle = '#ffcf38'; glow.lineWidth = 3; glow.shadowColor = '#ffba00'; glow.shadowBlur = 8;
      for (const i of [-1, 1]) for (const j of [-1, 1]) {
        const x = i < 0 ? -14 : w + 14, y = j < 0 ? -14 : h + 14;
        glow.beginPath(); glow.moveTo(x - i * 21, y); glow.lineTo(x, y); glow.lineTo(x, y - j * 21); glow.stroke();
      }
      glow.restore();
    }
    glow.restore();
  }
  let animation = 0, last = 0;
  function animate(t) {
    if (motion?.flying() || reduced.matches || !visible || document.hidden || dialogOpen()) { animation = 0; return; }
    if (t - last > 15) { drawEffects(t); last = t; }
    animation = frame(animate);
  }
  function restart() {
    if (!animation && !reduced.matches) animation = frame(animate);
    else if (reduced.matches) drawEffects(0);
  }
  const effectsSeen = new IntersectionObserver((entries) => { if (entries[0].isIntersecting) restart(); });
  effectsSeen.observe(v);
  cleanups.push(() => effectsSeen.disconnect());
  on(document, 'visibilitychange', restart); on(reduced, 'change', restart);
  restart();

  /* ---------------- talking ---------------- */
  let greeting = 0;
  const say = (text) => {
    clearTimeout(replyTimer);
    const bubble = $('#speech'); bubble.textContent = text; bubble.hidden = false;
    replyTimer = setTimeout(() => { bubble.hidden = true; }, 3600);
  };
  on($('#hello'), 'click', () => {
    delight = performance.now();
    say(['Hi! Tap the print to open it.', 'Try “Kerala” in the search bar.', 'I can pick by mood. Tap Ask ARC-1.', 'I keep your favourites in Saved.'][greeting++ % 4]);
  });
  cleanups.push(() => clearTimeout(replyTimer));

  /* ---------------- flight: one pair of canvases travels between the movie and the page ---------------- */
  motion = flight();

  function flight() {
    const glass = new Image(), engine = new Image(), vault = $('#vault');
    const air = $('#air'), shelf = $('#shelf'), jet = $('#jet'), baseLayer = $('#engine').getContext('2d');
    const small = matchMedia('(max-width:740px)');
    const pointer = { x: 0, y: 0, active: false }, large = { x: 0, y: 0 };
    const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
    const loaded = (img) => img.complete && img.naturalWidth > 0;
    const tracking = () => loaded(glass) && !reduced.matches;
    let mode = 'home', focusItem = null, carry = null, savedUntil = 0, lastTime = 0, previousScroll = scrollY;
    let travelY = 0, travelX = 0, velocity = 0, lean = 0, goalY = 0, goalX = 0, dirty = true, first = true, frozen = false;
    let lastEyePaint = -1, highlighted = null, heroBox, ratio = 1, sx = 0, sy = 0, buttonW = 0, buttonH = 0;
    const paths = [];
    let flying = false, locked = false, leave = false, progress = 0, blend = 0, handed = null;
    let origin = 0, sceneWidth = 0, screenX = 0, screenY = 0, screenScale = 1;
    const mix = (a, b, u) => a + (b - a) * u;
    const ease = (x) => { const u = clamp(x); return u * u * (3 - 2 * u); };
    function look(gaze, cx, cy, span, dt) {
      const dx = pointer.active ? pointer.x - cx : 0, dy = pointer.active ? pointer.y - cy : 0;
      const length = Math.hypot(dx, dy, span);
      const speed = 1 - Math.exp(-dt / 73);
      gaze.x += (dx / length - gaze.x) * speed;
      gaze.y += (dy / length - gaze.y) * speed;
    }
    function leds(p, L, R, gaze, blink, away) {
      const angle = Math.atan2(R[1] - L[1], R[0] - L[0]), unit = Math.hypot(R[0] - L[0], R[1] - L[1]) / 136;
      const dx = gaze.x * (32 + away * 2), dy = gaze.y * 17;
      const height = (54 + away * 5) * (1 - 0.13 * Math.abs(gaze.x)) * blink;
      const width = 30 + away * 7;
      p.save(); p.translate((L[0] + R[0]) / 2, (L[1] + R[1]) / 2); p.rotate(angle); p.scale(unit, unit);
      for (const k of [-1, 1]) {
        p.save();
        p.translate(68 * k + dx, dy);
        // Keep the outer eye above the cheek lights as it looks down.
        p.translate(0, -Math.max(0, dy) * Math.max(0, k * gaze.x) * 0.7);
        const shade = p.createLinearGradient(0, -25, 0, 25); shade.addColorStop(0, '#ffe8ad'); shade.addColorStop(0.48, '#fff9d3'); shade.addColorStop(1, '#ffe59a');
        p.fillStyle = shade; p.shadowColor = '#ffc241ae'; p.shadowBlur = 7 + away * 3;
        p.beginPath(); p.roundRect(-width / 2, -height / 2, width, height, Math.min(width, height) / 2); p.fill(); p.restore();
      }
      p.restore();
    }
    function drawGaze(p, i, L, R) {
      if (!tracking() || !heroBox) return;
      const now = performance.now(), dt = clamp(now - lastEyePaint, 1, 60); lastEyePaint = now;
      const zoom = flying ? screenScale : ratio;
      look(large, (flying ? screenX : sx) + (L[0] + R[0]) * 0.5 * zoom, (flying ? screenY : sy) + (L[1] + R[1]) * 0.5 * zoom, 115 - blend * 55, dt);
      [L, R].forEach(([x, y], k) => {
        const tile = 2 * i + k;
        p.drawImage(glass, (tile % 18) * 64, Math.floor(tile / 18) * 90, 64, 90, Math.round(x) - 32, Math.round(y) - 45, 64, 90);
      });
      const phase = (i / 54 + 0.46) % 1;
      const blink = flying && locked ? 1 - 0.91 * clamp(1 - Math.abs((now % 3860) - 3690) / 100) : v.paused ? 1 : 1 - 0.92 * clamp(1 - Math.abs(phase - 0.216) / 0.039);
      leds(p, L, R, large, blink, blend);
    }
    function setPointer(x, y) {
      if (reduced.matches) return;
      pointer.x = x; pointer.y = y; pointer.active = true;
    }
    on(document, 'pointermove', (e) => { if (e.pointerType !== 'touch') setPointer(e.clientX, e.clientY); }, { passive: true });
    on(document, 'pointerdown', (e) => {
      setPointer(e.clientX, e.clientY);
      if (e.pointerType === 'touch') setTimeout(() => { if (pointer.x === e.clientX && pointer.y === e.clientY) pointer.active = false; }, 1400);
    }, { passive: true });
    on(document.documentElement, 'pointerleave', () => { pointer.active = false; });
    on(window, 'blur', () => { pointer.active = false; });
    on(document, 'focusin', (e) => {
      if (e.target.matches?.(':focus-visible')) {
        const r = e.target.getBoundingClientRect(); setPointer(r.left + r.width / 2, r.top + r.height / 2);
      }
    });
    function hold(item) {
      if (item?.code === carry?.code) return;
      carry = item;
      if (item?.src) photo(item);
      dirty = true;
    }
    const labels = { home: 'Ask ARC-1', archive: 'Ask ARC-1', collections: 'Pick a set', pricing: 'Plan finder', licensing: 'Licence help', footer: 'Back to top' };
    const signs = { pricing: { code: 'plan', mark: '₹' }, licensing: { code: 'licence', mark: '✓' }, footer: { code: 'top', mark: 'TOP' }, love: { code: 'saved', mark: '♥' } };
    const sectionNames = { home: 'image finder', archive: 'image finder', collections: 'collection picker', pricing: 'plan finder', licensing: 'licence help', footer: 'back to top' };
    function context() {
      const hovered = highlighted;
      let item = null, label = labels[mode];
      if (mode === 'archive') {
        if (hovered?.matches('.tile')) item = hooks.getItem(hovered.querySelector('.pic').dataset.view);
        if (!item) item = focusItem;
      } else if (mode === 'collections') {
        const index = hovered?.matches('.set') ? Number(hovered.dataset.set) : 0;
        item = hooks.setCover(index);
      } else if (mode === 'pricing') {
        const article = hovered?.closest('article');
        const amount = article?.querySelector('strong')?.textContent;
        item = amount ? { code: 'amount' + amount, mark: amount } : signs.pricing;
      } else if (mode === 'licensing' || mode === 'footer') item = signs[mode];
      if (savedUntil > performance.now()) { label = 'Saved!'; item = signs.love; }
      launcher.classList.toggle('just-saved', label === 'Saved!');
      if (cue.textContent !== label) cue.textContent = label;
      launcher.setAttribute('aria-label', mode === 'home' || mode === 'archive' ? 'Ask ARC-1' : 'ARC-1 ' + sectionNames[mode]);
      launcher.title = mode === 'home' || mode === 'archive' ? 'Ask ARC-1' : label;
      launcher.setAttribute('aria-haspopup', mode === 'footer' ? 'false' : 'dialog');
      hold(item);
    }
    const sectionFor = (el) => el?.closest?.('#grid .tile,#sets .set,.plans article,#licensing details');
    function watch(e) {
      const card = sectionFor(e.target);
      // Keep the selected section active while the pointer crosses the gutter.
      if (!card || highlighted === card || dialogOpen()) return;
      highlighted = card; dirty = true;
    }
    on(document, 'pointerover', watch); on(document, 'focusin', watch);
    on(document, 'pointerout', (e) => { if (!e.relatedTarget) { highlighted = null; context(); } });
    // Keep the exact movie pixels, including any print selected in search.
    const plate = document.createElement('canvas');
    plate.width = W * SCALE; plate.height = 972 * SCALE;
    const imageLayer = sharpen(plate.getContext('2d'));
    let progressAtLoad = false, lastPrint = '', floatStart = 0, lastPaint = -1;
    function isolate(i) {
      const [, , c, d] = track[i];
      if (!locked) {
        const outline = (paths[i] ??= new Path2D(silhouettes[i]));
        pen.save(); pen.globalCompositeOperation = 'destination-in'; pen.fill(outline, 'evenodd'); pen.restore();
        imageLayer.clearRect(0, 0, W, 972);
        imageLayer.drawImage(engine, (i % 12) * 308, Math.floor(i / 12) * 132, 308, 132, 227, 706, 616, 264);
        imageLayer.drawImage(printLayer, 0, 0, W, H);
        baseLayer.clearRect(0, 0, 308, 132);
        baseLayer.drawImage(engine, (i % 12) * 308, Math.floor(i / 12) * 132, 308, 132, 0, 0, 308, 132);
        jet.style.left = 534 + 12 * Math.sin((i * Math.PI) / 81) + 'px';
        jet.style.top = 702 - 7 * Math.sin((i * Math.PI) / 27) + 'px';
        jet.hidden = Math.max(c[1], d[1]) > 706;
        // Finish raising a lowered print before holding this pose for browsing.
        if (!auto || v.readyState < 2 || Math.max(c[1], d[1]) < 689 || performance.now() - floatStart > 1700) {
          locked = true; v.pause();
        }
      } else redraw();
    }
    function redraw() {
      pen.clearRect(0, 0, W, H);
      pen.drawImage(plate, 0, 0, W, 972);
      const item = handed;
      if (!item) return;
      const [a, b, c, d] = track[frameIndex];
      const pic = item.src ? photo(item) : null;
      if (pic && !loaded(pic)) return;
      const update = (p) => {
        p.save(); path(p, [a, b, c, d]); p.clip();
        p.transform((b[0] - a[0] + c[0] - d[0]) / 2, (b[1] - a[1] + c[1] - d[1]) / 2,
          (d[0] - a[0] + c[0] - b[0]) / 2, (d[1] - a[1] + c[1] - b[1]) / 2, ...a);
        if (pic) {
          const sw = Math.min(pic.width, pic.height * 1.485), sh = sw / 1.485;
          p.drawImage(pic, (pic.width - sw) / 2, (pic.height - sh) / 2, sw, sh, -0.04, -0.05, 1.08, 1.1);
        } else {
          p.fillStyle = '#ffcc32'; p.fillRect(-0.05, -0.05, 1.1, 1.1);
          p.scale(1 / 260, 1 / 174); p.textAlign = 'center'; p.textBaseline = 'middle';
          p.fillStyle = item.code === 'saved' ? '#a72033' : '#111418';
          p.font = 'bold ' + (item.mark.length > 4 ? 56 : item.mark.length > 2 ? 74 : 124) + 'px Arial,sans-serif';
          p.fillText(item.mark, 130, 94, 244);
        }
        p.restore();
        for (const outline of grips[frameIndex]) {
          p.save(); path(p, outline); p.clip(); p.drawImage(plate, 0, 0, W, 972); p.restore();
        }
      };
      update(pen);
      if (Math.max(c[1], d[1]) > 706) {
        baseLayer.save(); baseLayer.setTransform(0.5, 0, 0, 0.5, -113.5, -353);
        update(baseLayer); baseLayer.restore();
      }
    }
    function depart(t) {
      flying = true; locked = false; floatStart = t; handed = null; lastPrint = '';
      travelX = goalX; travelY = goalY;
      screenX = sx; screenY = sy + scrollY - origin; screenScale = ratio;
      // Move the original DOM nodes out of the header's clipping rectangle.
      air.append(printLayer, fx);
      movie.classList.add('departed');
      air.hidden = false; over = false;
      if (document.activeElement === held || document.activeElement === $('#hello')) document.activeElement.blur();
      if (!printLayer.hidden && (v.readyState >= 2 || still.naturalWidth)) isolate(frameIndex);
      else paint();
      if (!locked) sync();
    }
    function land() {
      flying = false; locked = false; handed = null; lastPrint = '';
      movie.insertBefore(printLayer, $('#hello')); movie.insertBefore(fx, $('#hello'));
      air.hidden = true; movie.classList.remove('departed'); shelf.inert = true;
      launcher.inert = true; launcher.style.opacity = '0';
      refresh(); sync(); restart();
    }
    const rect = (s) => $(s).getBoundingClientRect();
    const refreshPosition = () => { dirty = true; };
    function measure() {
      dirty = false;
      const width = document.documentElement.clientWidth, height = innerHeight;
      heroBox = movie.getBoundingClientRect();
      const contain = getComputedStyle(v).objectFit === 'contain';
      ratio = (contain ? Math.min : Math.max)(heroBox.width / W, heroBox.height / H);
      sx = heroBox.left + (heroBox.width - W * ratio) * 0.5; sy = heroBox.top + (heroBox.height - H * ratio) * 0.5;
      sceneWidth = width;
      if (scrollY <= 12) leave = false;
      else if (scrollY >= clamp(heroBox.height * 0.14, 32, 86)) leave = true;
      if (!flying) origin = clamp(leave ? previousScroll : scrollY, 0, clamp(heroBox.height * 0.14, 32, 86));
      const archive = rect('#archive'), setsBox = rect('#collections'), pricing = rect('#pricing'), lic = rect('#licensing'), foot = rect('footer');
      const pos = height * 0.52;
      let newMode = 'home';
      if (leave) newMode = 'archive';
      if (setsBox.top < pos && setsBox.bottom > 0) newMode = 'collections';
      if (pricing.top < pos) newMode = 'pricing';
      if (lic.top < height * 0.61 || foot.top < height - 10) newMode = 'licensing';
      if (foot.top < height * 0.67) newMode = 'footer';
      if (location.hash === '#pricing' && pricing.top < height * 0.28 && lic.top > height * 0.36) newMode = 'pricing';
      if (!highlighted?.isConnected) highlighted = null;
      if (highlighted) {
        const box = highlighted.getBoundingClientRect();
        if (box.bottom < 0 || box.top > height) highlighted = null;
        else if (highlighted.matches('.tile') && newMode !== 'home') newMode = 'archive';
        else if (highlighted.matches('article')) newMode = 'pricing';
        else if (highlighted.matches('details')) newMode = 'licensing';
        else if (highlighted.matches('.set') && newMode !== 'home') newMode = 'collections';
      }
      if (!leave) newMode = 'home';
      if (mode !== newMode) { mode = newMode; dirty = true; }
      if (mode === 'archive') {
        let nearest = 1e9, choice = null;
        for (const img of $$('#grid .pic')) {
          const b = img.getBoundingClientRect();
          if (b.bottom < 0 || b.top > height) continue;
          const dist = Math.abs(b.top + b.height / 2 - pos);
          if (dist < nearest) { nearest = dist; choice = hooks.getItem(img.dataset.view); }
        }
        focusItem = choice;
      }
      context();
      buttonW = launcher.offsetWidth; buttonH = launcher.offsetHeight;
      const mobile = width <= 960, edge = small.matches ? 7 : 12;
      const pageFraction = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - height));
      const margin = width - archive.right + parseFloat(getComputedStyle($('#archive')).paddingRight);
      goalX = mobile ? -edge : -Math.max(2, (margin - buttonW) / 2);
      const lane = { home: 0.92, archive: 0.27 + 0.52 * pageFraction, collections: 0.41, pricing: 0.56, licensing: 0.7, footer: 0.78 };
      const anchor = mobile ? 0.66 + 0.18 * pageFraction : mode === 'home' ? lane.archive : lane[mode];
      goalY = height * anchor - buttonH / 2;
      if (!mobile && mode !== 'home') {
        const zone = mode === 'archive' ? archive : mode === 'collections' ? setsBox : mode === 'pricing' ? { top: pricing.top, bottom: lic.top } : mode === 'licensing' ? lic : foot;
        goalY = clamp(goalY, Math.min(zone.top + 10, height * 0.62), Math.max(zone.top + 10, zone.bottom - buttonH - 8));
      }
      if (mobile) {
        const boxes = $$('#grid .like,.tools button,.trends button,#pause,#askHere,#search,.intro p,.intro h1,#found button,summary,#more,footer a,#sets span,.plans strong,.note,#licensing p,.plans p,.pic span')
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.right > width + goalX - buttonW - 5 && r.left < width + goalX + 5 && r.width > 0 && r.bottom > 0 && r.top < height);
        const free = (y) => y >= 6 && y + buttonH < height - 5 && !boxes.some((b) => b.top < y + buttonH + 4 && b.bottom > y - 4);
        const spots = [goalY, ...boxes.flatMap((b) => [b.top - buttonH - 6, b.bottom + 6])].filter(free);
        if (spots.length) goalY = spots.sort((a, b) => Math.abs(a - goalY) - Math.abs(b - goalY))[0];
      }
      goalY = clamp(goalY, 5, Math.max(5, height - buttonH - 6));
      launcher.style.visibility = height < 470 && document.activeElement?.tagName === 'INPUT' ? 'hidden' : '';
      if (first || reduced.matches) { travelX = goalX; travelY = goalY; }
      if (first && scrollY > heroBox.height * 0.8) progressAtLoad = true;
      first = false;
    }
    function fly(t, dt, delta) {
      const rate = reduced.matches ? 1 : 1 - Math.exp(-dt / 115);
      velocity += (clamp((delta * 12) / dt, -14, 14) - velocity) * rate;
      if (!frozen || reduced.matches) {
        travelX = mix(travelX, goalX, rate);
        travelY = mix(travelY, goalY, rate);
        if (!reduced.matches && blend > 0.96) travelY = clamp(travelY - clamp(delta * 0.115, -21, 21), 6, Math.max(6, innerHeight - buttonH - 4));
      }
      // Follow a reversible arc, anchored to the frame's centre, even on a page jump.
      blend = ease(progress);
      const bow = Math.sin(Math.PI * blend);
      const edgeX = sceneWidth + travelX - buttonW * 0.5;
      if (!leave) origin = mix(origin, Math.max(0, scrollY), 1 - Math.exp(-dt / 61));
      const dockY = sy + scrollY - origin;
      const finish = buttonW / 576;
      const phone = small.matches;
      const shrink = phone ? 1 - Math.pow(1 - blend, 1.58) : blend;
      screenScale = mix(ratio, finish, shrink) + ratio * (phone ? 0.023 : 0.055) * Math.sin(Math.PI * 2 * blend);
      const bob = reduced.matches ? 0 : Math.sin(t / 690) * 3.2;
      const cx = mix(sx + 534 * ratio, edgeX, blend) + bow * Math.min(phone ? 68 : 42, sceneWidth * (phone ? 0.155 : 0.035));
      const cy = mix(dockY + 355 * ratio, travelY + buttonW * 0.6 + bob, blend) - bow * Math.min(phone ? 95 : 56, heroBox.height * (phone ? 0.29 : 0.104));
      screenX = cx - 534 * screenScale; screenY = cy - 355 * screenScale;
      const pitch = reduced.matches ? 0 : clamp(velocity * 0.57 + large.x * 2.4, -9, 9);
      lean = mix(lean, pitch, rate);
      const tilt = blend * lean + bow * 7;
      air.style.transform = 'translate3d(' + cx.toFixed(2) + 'px,' + cy.toFixed(2) + 'px,0) rotate(' + tilt.toFixed(2) + 'deg) scale(' + screenScale.toFixed(6) + ') translate(-534px,-355px)';
      const unveil = ease(progress / 0.35);
      const crop = Math.max(0, (heroBox.top - sy) / ratio);
      const bottom = 260 + Math.max(0, (sy + H * ratio - heroBox.bottom) / ratio);
      air.style.clipPath = unveil >= 1 ? 'none' : 'inset(' + crop * (1 - unveil) + 'px 0 ' + bottom * (1 - unveil) + 'px)';
      air.style.setProperty('--lift', String(unveil));
      const fan = ease((blend - 0.24) / 0.64);
      shelf.style.setProperty('--fan', String(fan));
      shelf.inert = fan < 0.96;
      const ready = ease((progress - 0.75) / 0.25);
      launcher.style.transform = 'translate3d(' + travelX.toFixed(1) + 'px,' + travelY.toFixed(1) + 'px,0)';
      launcher.style.opacity = String(ready);
      launcher.inert = ready < 0.88;
      if (locked) {
        const next = blend > 0.93 ? (picked && mode === 'archive' && heroBox.bottom > 100 && !highlighted ? picked : carry) : null;
        const key = (next?.code ?? '') + (next?.src ? loaded(photo(next)) : '');
        if (key !== lastPrint) {
          handed = next; lastPrint = key; redraw();
          if (!next) baseLayer.drawImage(engine, (frameIndex % 12) * 308, Math.floor(frameIndex / 12) * 132, 308, 132, 0, 0, 308, 132);
        }
      }
      if (!locked && t - floatStart > 1800) { locked = true; v.pause(); }
      if ((!reduced.matches && t - lastEyePaint > 14) || lastPaint !== frameIndex) { drawEffects(t); lastPaint = frameIndex; }
    }
    function run(t) {
      const dt = clamp(t - lastTime, 1, 50); lastTime = t;
      if (!document.hidden && !dialogOpen()) {
        if (savedUntil && savedUntil < t) { savedUntil = 0; context(); }
        if (dirty) measure();
        const delta = scrollY - previousScroll; previousScroll = scrollY;
        if (leave && !flying && loaded(engine) && loaded(vault) && (v.readyState >= 2 || loaded(still))) depart(t);
        if (flying) {
          progress = reduced.matches || progressAtLoad ? Number(leave) : clamp(progress + (leave ? dt / 830 : -dt / 720));
          progressAtLoad = false;
          if (progress === 0) land();
          else fly(t, dt, delta);
        }
      }
      frame(run);
    }
    on(launcher, 'pointerenter', (e) => { if (e.pointerType === 'mouse') frozen = true; });
    on(launcher, 'pointerleave', () => { frozen = false; });
    on(window, 'scroll', () => {
      frozen = false; dirty = true;
      if (!highlighted?.matches(':hover,:focus-within')) highlighted = null;
    }, { passive: true });
    on(window, 'hashchange', refreshPosition);
    on(window, 'resize', refreshPosition);
    const sizeObserver = new ResizeObserver(refreshPosition);
    for (const el of $$('main,header,.movie,#archive,#licensing,.plans,#collections')) sizeObserver.observe(el);
    cleanups.push(() => sizeObserver.disconnect());
    on(document, 'focusout', refreshPosition);
    on(reduced, 'change', () => { pointer.active = false; dirty = true; refresh(); });
    glass.onload = () => { if (alive) { dirty = true; refresh(); } };
    engine.onload = refreshPosition;
    if (!loaded(vault)) on(vault, 'load', refreshPosition);
    glass.src = '/arc/visor.webp'; engine.src = '/arc/base.webp';
    frame(run);
    on(launcher, 'click', () => {
      if (mode === 'footer') window.scrollTo({ top: 0, behavior: reduced.matches ? 'instant' : 'smooth' });
      else hooks.onAssist(mode);
    });

    return {
      tracking, drawGaze, isolate,
      flying: () => flying,
      playing: () => (flying ? !locked : visible),
      saved() { savedUntil = performance.now() + 1450; context(); },
      archiveChanged() { highlighted = null; dirty = true; },
      sectionsChanged: refreshPosition,
      land() { if (flying) land(); },
    };
  }

  return {
    /** Put an image on the robot's print (null: back to the video's own prints). */
    offer,
    /** Little hearts and a ring: a reaction to the visitor. */
    delight() { delight = performance.now(); },
    say,
    /** A save or unsave happened; `button` gets a bounce. */
    fileChanged(isOn, button) {
      if (!reduced.matches) {
        button?.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.23)' }, { transform: 'scale(1)' }], { duration: 300 });
        if (isOn) delight = performance.now();
      }
      if (isOn) motion.saved();
    },
    archiveChanged() { motion.archiveChanged(); },
    /** Call when a dialog opens or closes, or the page layout changes. */
    dialogsChanged() { sync(); restart(); motion.sectionsChanged(); },
    get reduced() { return reduced.matches; },
    destroy() {
      motion.land();
      alive = false;
      v.pause();
      cleanups.forEach((fn) => fn());
    },
  };
}
