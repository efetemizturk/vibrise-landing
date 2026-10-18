(function () {

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hexToRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
function rgba(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a.toFixed(3) + ')'; }

var LAYERS = [
  { n: 130, r: [0.40, 0.75], a: [0.24, 0.52], period: [4, 9] },
  { n: 40,  r: [0.75, 1.10], a: [0.50, 0.82], period: [5, 11] },
  { n: 8,   r: [1.10, 1.50], a: [0.80, 1.00], period: [7, 13], halo: 7 }
];
var TINTED = 0.18;
var TINT_MIX = 0.35;
var SHOOT_EVERY = [9, 22];
var SHOOT_FIRST = 3;

function mount(canvas, opts) {
  var ctx = canvas.getContext('2d');
  var rng = mulberry32(opts.seed || 7777);
  var W = 0, H = 0, dpr = 1, stars = [];
  var o = { bg: opts.bg || '#0B0B0E', base: hexToRgb(opts.star || '#E6EAFF'), tints: [[255, 255, 255], [255, 255, 255]], shoot: null };

  function build() {
    stars = [];
    var area = (W * H) / (393 * 852);
    LAYERS.forEach(function (L) {
      for (var i = 0, n = Math.round(L.n * area); i < n; i++) {
        stars.push({
          x: rng() * W, y: rng() * H,
          r: L.r[0] + rng() * (L.r[1] - L.r[0]),
          a: L.a[0] + rng() * (L.a[1] - L.a[0]),
          w: (Math.PI * 2) / (L.period[0] + rng() * (L.period[1] - L.period[0])),
          ph: rng() * Math.PI * 2, halo: L.halo || 0,
          tint: rng() < TINTED ? (rng() < 0.5 ? 1 : 2) : 0
        });
      }
    });
  }

  function resize() {
    var d = Math.min(window.devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === W && h === H && d === dpr) return;
    W = w; H = h; dpr = d;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    rng = mulberry32(opts.seed || 7777); build();
  }

  function launch(now) {
    var dir = rng() < 0.5 ? -1 : 1, ang = (0.32 + rng() * 0.30);
    o.shoot = {
      t0: now, dur: 900 + rng() * 400, len: 90 + rng() * 70, speed: 380 + rng() * 140,
      x: W * (dir > 0 ? 0.05 + rng() * 0.45 : 0.50 + rng() * 0.45), y: H * (0.04 + rng() * 0.40),
      dx: Math.cos(ang) * dir, dy: Math.sin(ang), tint: rng() < 0.5 ? 1 : 2
    };
    o.next = now + 1000 * (SHOOT_EVERY[0] + rng() * (SHOOT_EVERY[1] - SHOOT_EVERY[0]));
  }

  function drawShoot(now) {
    var s = o.shoot, k = opts.shootAt == null ? (now - s.t0) / s.dur : opts.shootAt;
    if (k >= 1) { o.shoot = null; return; }
    var fade = Math.min(1, k / 0.15) * Math.min(1, (1 - k) / 0.35);
    var travelled = s.speed * k * s.dur / 1000;
    var hx = s.x + s.dx * travelled, hy = s.y + s.dy * travelled;
    var tx = hx - s.dx * s.len, ty = hy - s.dy * s.len;
    var tail = mix([255, 255, 255], o.tints[s.tint - 1], 0.6);
    var g = ctx.createLinearGradient(hx, hy, tx, ty);
    g.addColorStop(0, rgba([255, 255, 255], 0.85 * fade));
    g.addColorStop(0.25, rgba(tail, 0.35 * fade));
    g.addColorStop(1, rgba(tail, 0));
    var nx = -s.dy, ny = s.dx, hw = 0.8;
    ctx.beginPath();
    ctx.moveTo(hx + nx * hw, hy + ny * hw); ctx.lineTo(tx, ty); ctx.lineTo(hx - nx * hw, hy - ny * hw);
    ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    var hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, 3.5);
    hg.addColorStop(0, rgba([255, 255, 255], 0.55 * fade)); hg.addColorStop(1, rgba([255, 255, 255], 0));
    ctx.fillStyle = hg; ctx.fillRect(hx - 4, hy - 4, 8, 8);
  }

  function frame(now) {
    resize();
    var t = opts.time == null ? now / 1000 : opts.time;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = o.bg; ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var tw = s.halo ? 0.75 + 0.25 * Math.sin(t * s.w + s.ph) : 0.55 + 0.45 * Math.sin(t * s.w + s.ph);
      var col = s.tint ? mix(o.base, o.tints[s.tint - 1], TINT_MIX) : o.base;
      if (s.halo) {
        var hg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.halo);
        hg.addColorStop(0, rgba(mix(o.base, o.tints[0], 0.5), 0.22 * tw));
        hg.addColorStop(1, rgba(o.tints[0], 0));
        ctx.fillStyle = hg; ctx.fillRect(s.x - s.halo, s.y - s.halo, s.halo * 2, s.halo * 2);
      }
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = rgba(col, s.a * tw); ctx.fill();
    }
    if (opts.time == null) {
      if (o.next == null) o.next = now + SHOOT_FIRST * 1000;
      if (!o.shoot && now >= o.next) launch(now);
    }
    if (o.pending) { o.pending = false; launch(now); }
    if (o.shoot) drawShoot(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  o.setColours = function (A, S, bg, star) {
    o.tints = [hexToRgb(A), hexToRgb(S)];
    if (bg) o.bg = bg;
    if (star) o.base = hexToRgb(star);
  };
  o.shootNow = function () { o.pending = true; };
  return o;
}

window.StarSky = { mount: mount };
})();
