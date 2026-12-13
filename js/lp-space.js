/* Two rotatable plates. Three.js supplies the 3D camera and transforms.
   We draw the projected geometry as ink strokes at display resolution.
   Rendering is demand-driven, so a page at rest never animates. */
(() => {
  'use strict';
  const T = window.LP3D;
  const { cos, sin, PI } = Math;
  const clamp = (a, l, h) => Math.min(h, Math.max(l, a));
  const mix = (a, b, t) => a + t * (b - a);
  const p = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const move = (o, x = 0, y = 0, z = 0) => p(o.x + x, o.y + y, o.z + z);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const distance = (x, y, q) => (x - q.x) ** 2 + (y - q.y) ** 2;
  function inks(node) {
    const css = getComputedStyle(node);
    const get = (k) => css.getPropertyValue('--fig-' + k).trim();
    return {
      paper: get('paper'),
      type: get('type'),
      sub: get('sub'),
      line: get('line'),
      cold: get('cold'),
      hot: get('hot'),
      clay: get('clay'),
      wash: get('wash'),
      sheets: [get('person'), get('hot'), get('grass'), get('iris')],
    };
  }
  function drawLine(g, pts, color, width, alpha = 1, closed = false, fill = null, fillAlpha = 1) {
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let j = 1; j < pts.length; j++) g.lineTo(pts[j].x, pts[j].y);
    if (closed) g.closePath();
    if (fill) {
      g.fillStyle = fill;
      g.globalAlpha = fillAlpha;
      g.fill();
    }
    if (width > 0 && color) {
      g.strokeStyle = color;
      g.lineWidth = width;
      g.globalAlpha = alpha;
      g.stroke();
    }
  }
  function circle(g, q, r, color, a = 1) {
    g.beginPath();
    g.arc(q.x, q.y, r, 0, 2 * PI);
    g.fillStyle = color;
    g.globalAlpha = a;
    g.fill();
  }
  function stage(node, kind, pose) {
    const canvas = node.querySelector('canvas');
    const g = canvas.getContext('2d', { alpha: true });
    if (!g) throw Error('Canvas unavailable');
    const pivot = new T.Group(),
      camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.05, 100);
    camera.position.set(0, 0, 20);
    camera.updateMatrixWorld(true);
    const projectMatrix = camera.projectionMatrix.clone();
    let width = 0,
      height = 0,
      ratio = 1,
      ink = inks(node),
      visible = false,
      raf = 0,
      grab,
      x = pose[0],
      y = pose[1],
      wishX = x,
      wishY = y;
    const api = { node, canvas, g, request };
    function request() {
      if (!raf && visible && !document.hidden && width > 0 && height > 0) raf = requestAnimationFrame(frame);
    }
    function frame() {
      raf = 0;
      if (!visible || document.hidden || width <= 0 || height <= 0) return;
      let a = grab || reduced.matches ? 1 : 0.23;
      x = mix(x, wishX, a);
      y = mix(y, wishY, a);
      if (Math.abs(x - wishX) < 0.0003) x = wishX;
      if (Math.abs(y - wishY) < 0.0003) y = wishY;
      pivot.rotation.set(x, y, 0, 'YXZ');
      pivot.updateMatrixWorld(true);
      // Preserve the relative scale of the architecture in wide and tall presentation windows.
      const isNet = kind === 'network';
      let scale = isNet
        ? Math.min(width / 10.9, height / 4.12)
        : Math.min(width / 2.36, (height - 30) / 2.03);
      const halfWidth = width / (2 * scale),
        halfHeight = height / (2 * scale);
      camera.left = -halfWidth;
      camera.right = halfWidth;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      camera.updateProjectionMatrix();
      projectMatrix
        .copy(camera.projectionMatrix)
        .multiply(camera.matrixWorldInverse)
        .multiply(pivot.matrixWorld);
      const m = projectMatrix.elements;
      const toScreen = (u) => ({
        x: (1 + m[0] * u.x + m[4] * u.y + m[8] * u.z + m[12]) * width * 0.5,
        y: (1 - m[1] * u.x - m[5] * u.y - m[9] * u.z - m[13]) * height * 0.5 - (isNet ? 0 : 9),
        z: -(m[2] * u.x + m[6] * u.y + m[10] * u.z),
      });
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, width, height);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      api.draw?.({ g, width, height, toScreen, scale, ink });
      g.globalAlpha = 1;
      if (x !== wishX || y !== wishY) request();
    }
    function size() {
      const box = node.getBoundingClientRect();
      if (box.width <= 0 || box.height <= 0) return;
      width = box.width;
      height = box.height;
      // Oversample the thin engraved lines even on a non-retina projector.
      ratio = clamp(window.devicePixelRatio || 1, 1.65, 2.6);
      let sw = Math.round(width * ratio),
        sh = Math.round(height * ratio);
      if (canvas.width !== sw || canvas.height !== sh) {
        canvas.width = sw;
        canvas.height = sh;
      }
      request();
    }
    const home = node.closest('figure').querySelector('[data-home="' + node.id + '"]');
    function reset() {
      wishX = pose[0];
      wishY = pose[1] + Math.round((y - pose[1]) / (2 * PI)) * 2 * PI;
      request();
    }
    api.reset = reset;
    if (home) home.onclick = reset;
    function coords(ev) {
      const b = canvas.getBoundingClientRect();
      return [ev.clientX - b.left, ev.clientY - b.top];
    }
    canvas.addEventListener('pointerdown', (ev) => {
      if (grab || ev.button !== 0) return;
      grab = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, rx: x, ry: y, drag: false };
      canvas.setPointerCapture(ev.pointerId);
    });
    canvas.addEventListener('pointermove', (ev) => {
      if (!grab) {
        canvas.style.cursor = api.hit?.(...coords(ev)) >= 0 ? 'pointer' : 'grab';
        return;
      }
      if (grab.id !== ev.pointerId) return;
      const dx = ev.clientX - grab.x,
        dy = ev.clientY - grab.y;
      if (dx * dx + dy * dy < 12 && !grab.drag) return;
      grab.drag = true;
      canvas.style.cursor = 'grabbing';
      wishX = clamp(grab.rx + (dy * 2.18) / height, -1.43, 1.43);
      wishY = grab.ry + (dx * 3.05) / Math.min(width, 820);
      request();
    });
    function finish(ev) {
      if (grab?.id !== ev.pointerId) return;
      if (ev.type === 'pointerup' && !grab.drag) {
        const id = api.hit?.(...coords(ev));
        if (id >= 0) api.click?.(id);
      }
      grab = null;
      canvas.style.cursor = 'grab';
      request();
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      canvas.addEventListener(name, finish);
    canvas.addEventListener('keydown', (ev) => {
      if (!['Home', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(ev.key)) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.key === 'Home') {
        reset();
        return;
      }
      wishX = clamp(wishX + (ev.key === 'ArrowUp' ? -0.14 : ev.key === 'ArrowDown' ? 0.14 : 0), -1.43, 1.43);
      wishY += ev.key === 'ArrowLeft' ? -0.19 : ev.key === 'ArrowRight' ? 0.19 : 0;
      request();
    });
    new ResizeObserver(size).observe(node);
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) size();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }).observe(node);
    new MutationObserver(() => {
      ink = inks(node);
      request();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    document.addEventListener('visibilitychange', request);
    document.fonts?.ready.then(request);
    size();
    return api;
  }
  const samples = (n, fn) => Array.from({ length: n }, (_, j) => fn(j / (n - 1), j));
  function bezier(a, b, u, v) {
    return samples(36, (t) => {
      const d = 1 - t;
      return p()
        .addScaledVector(a, d * d * d)
        .addScaledVector(u, 3 * t * d * d)
        .addScaledVector(v, 3 * t * t * d)
        .addScaledVector(b, t * t * t);
    });
  }

  // A schematic layout. Only the weight samples, the changed rows and the 28
  // projected kernel profiles carry numerical meaning.
  function network(node, w, choose, sample, inspect) {
    let zoomed = false,
      jaw = 1,
      zoomProgress = 0,
      changeTime = -Infinity;
    // Crossfading the photograph is deliberately avoided. A short indicator on
    // the feature path follows a new jaw input; the measured weights stay still.
    const instant = () => reduced.matches || !node.closest('figure').offsetHeight;
    const routeLabels = Array.from(node.querySelectorAll('#lp-path-labels [data-place]'));
    const view = stage(node, 'network', [-0.195, -0.286]);
    const ids = ['D', 'F', 'M', 'W', 'G'];
    const hubs = [p(-4.52, 0.01), p(-2.91, 0.84), p(-2.92, -0.84), p(2.47, -0.58), p(4.43, 0.01)];
    const tables = ids.map((k) => w.graph.filter((x) => x.n[0] === k));
    const buttons = Array.from(node.querySelectorAll('#lp-node-labels button'));
    let focus = 3,
      traced = -1,
      anchors = [],
      radius = [];
    const clips = [];
    function volume(index, bank, slices, span, a, b, slant) {
      for (let j = 0; j < slices; j++) {
        const u = j / (slices - 1),
          side = mix(a, b, u);
        const rows = bank.slice(
          Math.floor((j * bank.length) / slices),
          Math.floor(((j + 1) * bank.length) / slices)
        );
        const plane = (h, z) => move(hubs[index], span * (u - 0.5) - slant * side * z, h * side, z * side);
        const corners = [plane(-1, -1), plane(-1, 1), plane(1, 1), plane(1, -1)];
        const dots = [],
          guides = [];
        for (let k = 0; k < rows.length; k++) {
          const item = rows[k],
            sig = item.c ? item.b : item.a;
          const z = (2 * (k + 0.5)) / rows.length - 1;
          sig.forEach((n, l) => {
            dots.push([plane(1 - ((l + 0.5) * 2) / sig.length, z), n, !!item.c]);
          });
        }
        for (let k = 1; k <= 3; k++) {
          let t = k * 0.5 - 1;
          guides.push([plane(-1, t), plane(1, t)], [plane(t, -1), plane(t, 1)]);
        }
        clips.push({
          index,
          center: plane(0, 0),
          corners,
          dots,
          guides,
          edited: rows.filter((r) => r.c).length / rows.length,
          side,
        });
      }
    }
    volume(0, tables[0].slice().reverse(), 5, 0.83, 0.73, 0.42, 0.25);
    volume(1, tables[1], 4, 0.71, 0.395, 0.51, 0.31);
    volume(4, tables[4], 6, 1.04, 0.39, 0.82, 0.33);
    // M is drawn as elliptical weight profiles ending at the six rewritten rows.
    const tube = [];
    const stream = tables[2].slice(0, -1);
    const rings = stream.map((row, j) => {
      const t = j / (stream.length - 1),
        r = 0.36 - 0.12 * t + 0.017 * cos(t * PI * 6);
      return row.a.map((f, k) => {
        const m = (k * PI * 2) / row.a.length,
          a = r * (0.65 + 0.39 * f);
        return move(hubs[2], -0.56 + t * 0.83 - a * cos(m) * 0.32, a * sin(m), a * cos(m));
      });
    });
    for (let j = 0; j < rings.length; j += 5) tube.push([...rings[j], rings[j][0]]);
    for (let i = 0; i < rings[0].length; i++) tube.push(rings.map((row) => row[i]));
    const gate = (h, t) => move(hubs[2], 0.49 - 0.244 * t, 0.47 - h * 0.94, 0.49 * t);
    const shutter = w.motion.after.map((row, i) => ({
      changed: w.motion.rows.includes(i),
      pts: row.map((a, j) => [gate(i / 62, (2 * j) / (row.length - 1) - 1), a / 255]),
    }));
    const tile = [gate(0, -1), gate(0, 1), gate(1, 1), gate(1, -1)];
    // The two routes see the same encoded volume. Flow uses C·f, and the
    // sampler reads f directly. The curved update lives downstream of sampling.
    const raw = w.projected;
    const ribbons = Array.from({ length: 28 }, (_, i) => {
      const q = (2 * i) / 27 - 1;
      return samples(raw.length, (t, j) => {
        const theta = PI * (1.22 * t - 0.19);
        const envelope = 0.15 + 0.57 * sin(PI * t * 0.83) ** 1.12;
        const a = q * envelope;
        return {
          v: p(
            1.29 + 2.15 * t + 0.11 * a * sin(theta),
            -0.79 + 0.61 * t + 0.29 * sin(t * PI * 2) + a * cos(theta) + 0.09 * (1 - q * q) * sin(PI * t * 2),
            a * sin(theta) + 0.32 * sin(PI * t)
          ),
          a: raw[j][i] / 255,
        };
      });
    });

    // The appearance and six edited M rows meet on a shared 32-channel sheet.
    const paths = [];
    function link(a, b, du, dv, hot = false, emph = false) {
      paths.push({ curve: bezier(a, b, a.clone().add(du), b.clone().add(dv)), hot, emph });
    }
    const inlet = (q, z = 0) => p(-1.46 - 0.18 * z, 0.43 * q, 0.3 * z);
    for (let j = -3; j <= 3; j++) {
      const q = j / 3;
      for (const s of [-1, 1]) {
        const a = move(hubs[0], 0.36, 0.21 * q + s * 0.15, -0.14 * q);
        const b = move(hubs[s === 1 ? 1 : 2], s === 1 ? -0.34 : -0.56, s === 1 ? 0.3 * q : 0.24 * q, 0.1 * q);
        link(a, b, p(0.48, 0, 0.11), p(-0.34, 0, 0.1), false, j === 0);
      }
      link(
        move(hubs[1], 0.31, 0.28 * q, 0.1 * q),
        inlet(0.48 + 0.4 * q),
        p(0.55, 0, 0.12),
        p(-0.45, 0, 0.17),
        false,
        j === 0
      );
      link(
        ribbons[Math.round((q + 1) * 13.5)].at(-1).v,
        move(hubs[4], -0.55, -0.27 * q, 0.16 * q),
        p(0.34, 0, 0),
        p(-0.29, 0, 0),
        false,
        j === 0
      );
    }
    w.motion.rows
      .slice()
      .sort((a, b) => a - b)
      .forEach((id, j) => {
        const a = gate(id / 62, -1);
        link(a, inlet(-0.12 - j * 0.143), p(0.29, 0, 0.03), p(-0.32, 0, -0.02), true, true);
      });

    // Five scales in the dense-motion hourglass, followed by a sampling grid.
    // The grid and the surfaces are schematic. The input dots and 28 projected
    // kernel curves encode actual measurements, with a fixed visual scale.
    const retained = tables[3].filter((l) => !l.c);
    const neck = (t, phi) => {
      const r = 0.113 + 0.265 * (0.5 + 0.5 * cos(2 * PI * t)) ** 0.81;
      return p(-0.63 + 1.035 * t + 0.12 * r * cos(phi), 0.86 + r * sin(phi), r * cos(phi));
    };
    const hourglass = Array.from({ length: 20 }, (_, j) => samples(36, (t) => neck(t, (2 * PI * j) / 20)));
    const hoops = samples(11, (t) => samples(40, (r) => neck(t, 2 * PI * r)));
    const plane = (u, v) =>
      p(
        1.19 + 0.425 * u - 0.086 * v,
        0.88 + 0.341 * v + 0.051 * sin(u * PI) * cos(v * PI * 0.6),
        0.38 * u + 0.08 * cos(v * PI)
      );
    const gridLines = samples(10, (t) => [
      samples(21, (u) => plane(u * 2 - 1, t * 2 - 1)),
      samples(21, (v) => plane(t * 2 - 1, v * 2 - 1)),
    ]).flat();
    const linesIn = samples(4, (t) => {
      const q = 2 * t - 1;
      return bezier(
        inlet(0.19 + 0.64 * t),
        p(-0.6, 0.86 + q * 0.25, q * 0.09),
        p(-1.07, 0.15 + q * 0.145),
        p(-1.16, 0.86 + q * 0.25, 0.11)
      );
    });
    const linesOut = samples(7, (t) => {
      const q = 2 * t - 1;
      return bezier(
        p(0.36, 0.86 + q * 0.27),
        plane(-0.95, q * 0.85),
        p(0.59, 0.86 + 0.18 * q),
        p(0.57, 0.86 + 0.19 * q)
      );
    });
    // Fine contour lines suggest a 32-channel feature volume. They are
    // schematic, unlike the twenty-eight measured strokes on the reader.
    const features = samples(13, (r, i) => {
      const q = r * 2 - 1;
      return samples(62, (t) => {
        const k = Math.min(1, t * 2.52);
        const s = k * k * (3 - 2 * k);
        const pulse = Math.sin(PI * t);
        const offset = q * (0.11 + 0.25 * pulse);
        return p(
          -1.46 + 2.71 * t,
          -0.25 - 0.54 * s + 0.088 * sin(PI * 3 * t) * pulse + offset * cos(1.04 * PI * t - 0.2),
          0.19 * pulse + offset * sin(1.04 * PI * t - 0.2)
        );
      });
    });
    const leaf = [inlet(1, -1), inlet(1, 1), inlet(-1, 1), inlet(-1, -1)];
    const points = samples(32, (_, i) =>
      inlet(0.87 - (1.74 * Math.floor(i / 4)) / 7, ((i % 4) / 3) * 1.54 - 0.77)
    );
    const joint = p(1.22, -0.79);
    const warpTargets = [
      inlet(0),
      neck(0.5, 0),
      plane(0, 0),
      features[6][32],
      joint,
      ribbons[13][32],
      ribbons[13][56],
    ];
    let targets = [], routeHits = [];
    function drawFork({ g, toScreen: pr, ink, scale }) {
      const size = clamp(scale / 85, 0.54, 1.5),
        strong = focus === 3 ? 1 : 0.8;
      const stroke = (path, tone = ink.cold, wide = 0.85, a = 0.57) =>
        drawLine(g, path.map(pr), tone, wide, a * strong);
      for (const line of linesIn) stroke(line, ink.cold, 1.02, 0.78);
      for (const line of linesOut) stroke(line, ink.cold, 0.79, 0.54);
      hourglass.forEach((row, j) =>
        stroke(row, ink.cold, 0.78, 0.39 + 0.3 * retained[j % retained.length].a[4])
      );
      hoops.forEach((ring, j) =>
        stroke(ring, ink.cold, j === 0 || j === 10 ? 1.25 : 0.72, j === 0 || j === 10 ? 0.82 : 0.5)
      );
      gridLines.forEach((line, j) =>
        stroke(line, ink.cold, j < 2 || j > 17 ? 1.18 : 0.79, j < 2 || j > 17 ? 0.92 : 0.57)
      );
      const mark = pr(plane(0, 0)),
        c = pr(joint),
        r = clamp(scale * 0.065, 3.1, 7);
      circle(g, mark, r * 0.9, ink.paper);
      circle(g, mark, r * 0.51, ink.cold);
      // Only the grid travels down this arrow. The stored appearance rejoins here.
      const a = pr(plane(0, -1)),
        dx = c.x - a.x,
        dy = c.y - a.y,
        len = Math.hypot(dx, dy);
      if (len > 3 * r) {
        const to = (d, w = 0) => ({ x: c.x - (dx * d + dy * w) / len, y: c.y - (dy * d - dx * w) / len });
        const tip = to(1.85 * r);
        drawLine(g, [to(len - r * 0.72), tip], ink.cold, 1.23, 0.86);
        drawLine(g, [to(3.2 * r, r * 0.8), tip, to(3.2 * r, -r * 0.8)], ink.cold, 1.22, 0.95);
      }
      for (let j = 0; j < features.length; j++) {
        stroke(
          features[j],
          j % 3 === 0 ? ink.hot : ink.cold,
          j % 3 === 0 ? 1.18 : 0.76,
          j % 3 === 0 ? 0.83 : 0.45
        );
      }
      for (let k = 2; k >= 0; k--) {
        const sheet = leaf.map((v) => move(v, -0.055 * k, 0.022 * k, 0));
        drawLine(g, sheet.map(pr), ink.cold, 0.88, 0.89, true, k ? ink.wash : ink.paper, 1);
      }
      const data = sample.encoded[jaw];
      points.forEach((v, j) => {
        const amp = clamp(Math.abs(data[j]) / 6, 0, 1);
        circle(g, pr(v), (0.82 + amp * 1.03) * size * (zoomed ? 1.42 : 0.9), ink.hot, 0.32 + 0.68 * amp);
      });
      drawRibbon({ g, toScreen: pr, ink, scale });
      circle(g, c, r + 1.1, ink.paper);
      g.strokeStyle = ink.cold;
      g.lineWidth = 1.13;
      g.globalAlpha = 1;
      g.beginPath();
      g.arc(c.x, c.y, r, 0, 2 * PI);
      g.stroke();
      circle(g, c, r * 0.5, ink.hot);
    }
    function drawVolume(el, scr) {
      const { toScreen: pr, g, ink, scale } = scr,
        sel = focus === el.index;
      const size = clamp(scale / 83, 0.45, 1.37);
      const col = el.edited > 0.5 ? ink.hot : ink.cold;
      drawLine(
        g,
        el.corners.map(pr),
        col,
        sel ? 1.25 : 0.96,
        0.88,
        true,
        el.edited > 0.5 ? ink.clay : ink.wash,
        0.9
      );
      for (const a of el.guides) drawLine(g, a.map(pr), col, 0.48, 0.27);
      const rad = clamp((el.side * scale) / 50, 0.54, 1.8);
      for (const [v, a, edit] of el.dots) {
        const shade = edit ? ink.hot : ink.cold;
        circle(g, pr(v), rad * (0.43 + 0.68 * a) * size ** 0.2, shade, (0.16 + 0.72 * a) * (sel ? 1 : 0.89));
      }
    }
    function drawMotion({ g, toScreen: pr, ink, scale }) {
      for (const path of tube) drawLine(g, path.map(pr), ink.cold, 0.79, focus === 2 ? 0.63 : 0.4);
      drawLine(g, tile.map(pr), ink.cold, 1, 0.87, true, ink.wash, 0.97);
      for (const row of shutter) {
        const first = pr(row.pts[0][0]),
          last = pr(row.pts.at(-1)[0]);
        drawLine(
          g,
          [first, last],
          row.changed ? ink.hot : ink.cold,
          row.changed ? 1.45 : 0.64,
          row.changed ? 0.99 : 0.32
        );
        if (scale > 60)
          for (let k = 0; k < row.pts.length; k += 3) {
            const [v, a] = row.pts[k];
            circle(g, pr(v), row.changed ? 0.73 : 0.55, row.changed ? ink.hot : ink.cold, 0.24 + 0.61 * a);
          }
      }
    }
    function drawRibbon({ g, toScreen: pr, ink, scale }) {
      const lines = ribbons.map((row) => row.map((it) => pr(it.v)));
      const strut = [];
      for (let j = 0; j < lines[0].length - 1; j++) {
        const quads = [lines[0][j], lines[0][j + 1], lines[27][j + 1], lines[27][j]];
        drawLine(g, quads, null, 0, 0, true, ink.clay, 0.48);
      }
      // Width responds to measured amplitude. Use ordinary ink compositing, no glow.
      for (let i = 0; i < 28; i++) {
        const row = lines[i];
        for (let j = 1; j < row.length; j++) {
          const a = (ribbons[i][j].a + ribbons[i][j - 1].a) / 2;
          const depth = (row[j].z + row[j - 1].z) * 0.5;
          strut.push({ a, depth, pts: [row[j - 1], row[j]] });
        }
      }
      strut.sort((a, b) => a.depth - b.depth);
      for (const s of strut) {
        const thick = 0.49 + s.a * 2.05;
        drawLine(
          g,
          s.pts,
          ink.hot,
          thick * clamp(scale / 99, 0.45, 1.14),
          (0.58 + 0.4 * s.a) * (traced >= 0 ? 0.32 : focus === 3 ? 1 : 0.83)
        );
      }
      for (const j of [0, 9, 18, 27, 36, 45, 54, 63]) {
        const edge = j === 0 || j === 63;
        drawLine(
          g,
          lines.map((l) => l[j]),
          ink.hot,
          edge ? 1.12 : 0.65,
          edge ? 0.86 : 0.35
        );
      }
      if (traced >= 0) {
        const path = lines[traced];
        drawLine(g, path, ink.paper, 4.5, 0.94);
        for (let l = 1; l < path.length; l++) {
          drawLine(g, [path[l - 1], path[l]], ink.hot, 1.6 + 2.7 * ribbons[traced][l].a, 1);
        }
        for (const q of [path[0], path.at(-1)]) {
          circle(g, q, 4, ink.paper);
          circle(g, q, 2.65, ink.hot);
        }
      }
    }
    // Compute a screen-space envelope per module. Keep names outside the ink,
    // including in the edge-on views in which the module centres coincide.
    const hulls = ids.map(() => []);
    for (const layer of clips) hulls[layer.index].push(...layer.corners);
    for (const strand of tube) hulls[2].push(...strand);
    hulls[2].push(...tile);
    for (let j = 0; j < 28; j += 3) hulls[3].push(...ribbons[j].map((s) => s.v));
    function placeLabels(scr) {
      const { width, height, scale, toScreen: pr, g, ink } = scr;
      const placed = positionRoutes(scr);
      if (zoomed) return;
      const rects = buttons.map((b) => ({ u: b.offsetWidth * 0.5, h: b.offsetHeight * 0.5 }));
      const boxes = hulls.map((rows) => {
        let l = Infinity,
          t = Infinity,
          r = -Infinity,
          b = -Infinity;
        for (const point of rows) {
          const q = pr(point);
          l = Math.min(l, q.x);
          r = Math.max(r, q.x);
          t = Math.min(t, q.y);
          b = Math.max(b, q.y);
        }
        return { l, r, t, b };
      });
      for (const i of [1, 2, 3, 0, 4]) {
        const { u, h } = rects[i],
          a = anchors[i],
          b = boxes[i];
        const above = i === 1;
        const gap = clamp(scale * 0.08, 3, 9);
        const tx = clamp(a.x, u + 4, width - u - 4);
        const top = b.t - h - gap,
          bot = b.b + h + gap;
        const ty = above ? top : width < 480 && (i === 2 || i === 3) ? height - h - 5 : bot;
        let best = Infinity,
          at = { x: tx, y: ty };
        function consider(px, py, penalty = 0) {
          const x = clamp(px, u + 3, width - u - 3),
            y = clamp(py, h + 3, height - h - 3);
          if (placed.some((m) => Math.abs(m.x - x) < m.u + u + 2 && Math.abs(m.y - y) < m.h + h + 2)) return;
          let score = (x - tx) ** 2 + 1.12 * (y - ty) ** 2 + penalty;
          if (score >= best) return;
          for (let k = 0; k < 5; k++) {
            const m = boxes[k];
            const ox = Math.min(x + u, m.r) - Math.max(x - u, m.l);
            const oy = Math.min(y + h, m.b) - Math.max(y - h, m.t);
            if (ox > 0 && oy > 0) score += ox * oy * (k === i ? 18 : 9);
          }
          if (score < best) {
            best = score;
            at = { x, y };
          }
        }
        const endPlate = width < 480 && ((i === 0 && a.x < 0.2 * width) || (i === 4 && a.x > 0.8 * width));
        if (endPlate) consider(i === 0 ? u + 4 : width - u - 4, bot + 2, -180);
        consider(tx, ty);
        if (best > 1) {
          for (const slot of [top, bot, a.y, h + 3, height - h - 3]) {
            for (const px of [tx, b.l - u - gap, b.r + u + gap]) consider(px, slot);
          }
          for (const pos of placed) {
            for (const sign of [-1, 1]) {
              consider(pos.x + sign * (pos.u + u + 4), ty);
              consider(tx, pos.y + sign * (pos.h + h + 3));
            }
          }
        }
        if (!Number.isFinite(best) || best > 2800) {
          for (let x = u + 3; x <= width - u; x += Math.max(9, u * 0.54)) {
            for (let y = h + 3; y <= height - h; y += h) consider(x, y, 240);
          }
        }
        const { x, y } = at;
        // A short leader is necessary only when a label is moved away from its module.
        const dx = clamp(x, b.l, b.r),
          dy = clamp(y, b.t, b.b);
        if ((dx - x) ** 2 + (dy - y) ** 2 > (24 + h) ** 2 || Math.abs(tx - x) > u + 24) {
          const start = { x: clamp(a.x, x - u + 6, x + u - 6), y: clamp(a.y, y - h + 2, y + h - 2) };
          const end = { x: mix(dx, a.x, 0.08), y: mix(dy, a.y, 0.08) };
          const tone = i === focus ? ink.hot : ink.cold;
          drawLine(g, [start, end], tone, 0.8, 0.64);
          circle(g, end, 1.6, tone, 0.92);
        }
        placed.push({ x, y, u, h });
        const el = buttons[i];
        el.style.left = x + 'px';
        el.style.top = y + 'px';
      }
    }

    function positionRoutes({ width, height, toScreen: pr, scale }) {
      const narrow = width < 520 || scale < 60;
      const slots = {
        flow: p(-0.15, zoomed ? 1.62 : 1.57),
        features: p(-0.12, zoomed ? -1.53 : -1.52),
        input: p(-1.54, 0.88),
        grid: p(zoomed ? 2.43 : 2.23, 0.95),
        reader: p(2.7, -1.47),
        sample: p(0.84, -0.275),
        hourglass: p(-0.13, 0.46),
      };
      const placed = [];
      // Remove redundant labels where a short or rotated view cannot separate them.
      const edgeOn = Math.abs(pr(p(1, 0, 0)).x - pr(p(0, 0, 0)).x) < scale * 0.55;
      for (const el of routeLabels) {
        const key = el.dataset.place;
        const dest = pr(slots[key]);
        if (
          (edgeOn && !['features', 'flow'].includes(key)) ||
          (height < 298 && key === 'hourglass') ||
          (height < 252 && key === 'sample') ||
          (height < 218 && key === 'input')
        ) {
          el.style.visibility = 'hidden';
          continue;
        }
        const u = el.offsetWidth * 0.5,
          h = el.offsetHeight * 0.5;
        if (!u) continue;
        let x = clamp(dest.x, u + 4, width - u - 4),
          y = clamp(dest.y, h + 4, height - h - 4);
        if (zoomed && narrow && key === 'input') y = Math.max(h + 5, pr(p(-1.55, 0.57)).y - h - 2);
        if (zoomed && key === 'input') x = clamp(x - 6, u + 4, width - u - 4);
        if (!zoomed && key === 'grid')
          x = clamp(Math.max(x, pr(p(1.7, 0.96)).x + u + 5), u + 4, width - u - 4);
        if (key === 'flow' && zoomed) y = Math.min(y, Math.max(h + 4, pr(p(-0.17, 1.35)).y - h));
        if (zoomed && key === 'features')
          y = Math.max(y, Math.min(height - h - 3, pr(p(-0.12, -1.19)).y + h));
        if (zoomed && key === 'sample' && width < 670) {
          el.style.visibility = 'hidden';
          continue;
        }
        if (zoomed && key === 'flow' && narrow) y = h + 3;
        const collision = () =>
          placed.some((m) => Math.abs(x - m.x) < u + m.u + 3 && Math.abs(y - m.y) < h + m.h + 2);
        if (collision() && (key === 'flow' || key === 'features'))
          y = key === 'flow' ? h + 3 : height - h - 3;
        el.style.visibility = collision() ? 'hidden' : '';
        el.style.left = x + 'px';
        el.style.top = y + 'px';
        if (!collision()) placed.push({ x, y, u, h });
      }
      routeHits = placed.slice();
      return placed;
    }
    view.draw = (scr) => {
      node.classList.add('plotted');
      const { width, height, scale, g, ink, toScreen } = scr;
      const stretch = clamp((height - 43) / (scale * 3.59), 0.88, 1.61);
      const widen = clamp(width / (scale * 11.12), 1, 1.54);
      const end = Number(zoomed);
      zoomProgress = instant() || Math.abs(zoomProgress - end) < 0.006 ? end : mix(zoomProgress, end, 0.24);
      const pr = (v) =>
        toScreen(
          p(
            mix(v.x, (v.x - 0.96) * 1.88, zoomProgress) * widen,
            v.y * stretch,
            v.z * (1 + 0.4 * zoomProgress)
          )
        );
      const plate = { ...scr, toScreen: pr };
      anchors = hubs.map(pr);
      targets = warpTargets.map(pr);
      radius = [0.76, 0.6, 0.57, 0.81, 0.93].map((t) => Math.max(16, t * scale));
      if (zoomed) {
        drawFork(plate);
      } else {
        for (const { curve, hot, emph } of paths)
          drawLine(
            g,
            curve.map(pr),
            hot ? ink.hot : ink.cold,
            emph ? 1.06 : 0.78,
            hot ? 0.85 : emph ? 0.68 : 0.38
          );
        const parts = clips.map((el) => ({ z: pr(el.center).z, fn: () => drawVolume(el, plate) }));
        parts.push(
          { z: anchors[2].z, fn: () => drawMotion(plate) },
          { z: anchors[3].z, fn: () => drawFork(plate) }
        );
        parts.sort((a, b) => a.z - b.z).forEach((x) => x.fn());
      }
      if (zoomProgress !== end) view.request();
      const t = (performance.now() - changeTime) / 630;
      if (!reduced.matches && t >= 0 && t < 1) {
        const track = features[6];
        const dot = pr(track[Math.round(t * (track.length - 1))]);
        const amount = sin(t * PI);
        circle(g, dot, 5.2, ink.paper, amount);
        circle(g, dot, 3.35, ink.hot, amount);
        view.request();
      }
      placeLabels(plate);
    };
    view.hit = (x, y) => {
      if (zoomed) return -1;
      if (routeHits.some((m) => Math.abs(x - m.x) < m.u + 4 && Math.abs(y - m.y) < m.h + 5)) return 3;
      if (targets.some((a) => distance(x, y, a) < radius[3] ** 2 * 0.57)) return 3;
      let best = 1,
        id = -1;
      anchors.forEach((a, i) => {
        const score = distance(x, y, a) / radius[i] ** 2;
        if (score < best) {
          best = score;
          id = i;
        }
      });
      return id;
    };
    view.click = (i) => {
      if (i === 3 && focus === 3 && !zoomed) inspect();
      else choose(ids[i]);
    };
    return {
      probe(index) {
        if (jaw !== index && node.classList.contains('plotted')) changeTime = performance.now();
        jaw = index;
        view.request();
      },
      zoom(value) {
        if (zoomed === value) return;
        zoomed = value;
        changeTime = -Infinity;
        if (!node.classList.contains('plotted')) zoomProgress = Number(value);
        if (value) view.reset();
        view.request();
      },
      trace(i) {
        traced = i;
        view.request();
      },
      focus(key) {
        traced = -1;
        focus = ids.indexOf(key);
        buttons.forEach((el, i) => el.setAttribute('aria-pressed', String(focus === i)));
        view.request();
      },
    };
  }

  // One shared, measured PCA space. No per-face centering in screen space.
  function surface(node, record, choose) {
    const view = stage(node, 'surface', [-0.418, -0.42]);
    const n = record.n;
    const pts = record.coords.map((face) => face.map((a) => p(a[0] + 0.057, a[1] - 0.09, a[2] + 0.075)));
    let sample = 0,
      solo = -1,
      screen = [];
    view.hit = (x, y) => {
      let best = 23 * 23,
        selected = -1;
      for (const { row } of screen)
        row.forEach((v, i) => {
          const d = distance(x, y, v);
          if (d < best) {
            best = d;
            selected = i;
          }
        });
      return selected;
    };
    view.click = choose;
    view.draw = ({ g, width, scale, toScreen: pr, ink }) => {
      const base = -0.622;
      const stroke = clamp(scale / 207, 0.63, 1.28);
      const paper = ink.paper;
      const a = pr(p(-0.89, base, -0.89));
      const b = pr(p(-0.89, 0.7, -0.89));
      drawLine(g, [a, b], ink.line, 1, 0.84);
      const ground = (x, z) => pr(p(x, base, z));
      for (let j = -4; j <= 4; j++) {
        const k = j * 0.2225;
        drawLine(
          g,
          [ground(k, -0.89), ground(k, 0.89)],
          ink.line,
          j === 0 ? 0.9 : 0.66,
          j === 0 ? 0.93 : 0.6
        );
        drawLine(
          g,
          [ground(-0.89, k), ground(0.89, k)],
          ink.line,
          j === 0 ? 0.9 : 0.66,
          j === 0 ? 0.93 : 0.6
        );
      }
      // A small orientation key follows the same camera as the measured mesh.
      // Its fixed origin leaves the samples and the four touch targets unobstructed.
      if (width > 370) {
        const o = pr(p()),
          base = { x: 52, y: 48 };
        const ends = [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1],
        ].map((xyz, i) => {
          const q = pr(p(...xyz)),
            u = (q.x - o.x) / scale,
            v = (q.y - o.y) / scale;
          return {
            x: base.x + u * 25,
            y: base.y + v * 25,
            z: q.z,
            l: Math.hypot(u, v),
            label: 'PC' + (i + 1),
          };
        });
        g.font = '10px "JetBrains Mono",monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const occupied = [];
        for (const q of ends.sort((u, v) => v.l - u.l)) {
          drawLine(g, [base, q], ink.sub, 0.9, 0.84);
          circle(g, q, 1.5, ink.sub, 0.82);
          const x = q.x + ((q.x - base.x) * 0.47) / Math.max(q.l, 0.27);
          const y = q.y + ((q.y - base.y) * 0.32) / Math.max(q.l, 0.27);
          if (q.l < 0.3 || occupied.some((a) => Math.abs(a.x - x) < 24 && Math.abs(a.y - y) < 12)) continue;
          g.fillStyle = paper;
          g.globalAlpha = 0.96;
          g.fillRect(x - 9.5, y - 6, 19, 12);
          g.fillStyle = ink.sub;
          g.globalAlpha = 1;
          g.fillText(q.label, x, y);
          occupied.push({ x, y });
        }
        circle(g, base, 1.9, ink.sub);
      }
      screen = pts
        .map((face, i) => ({ row: face.map(pr), i, tint: ink.sheets[i] }))
        .filter((sh) => solo < 0 || sh.i === solo);
      const stack = [];
      for (const { row, i, tint } of screen) {
        for (let y = 0; y < n - 1; y++) {
          for (let x = 0; x < n - 1; x++) {
            const j = x + y * n,
              quad = [row[j], row[j + 1], row[j + n + 1], row[j + n]];
            stack.push({ quad, tint, z: quad.reduce((a, o) => a + o.z, 0) * 0.25, x, y });
          }
        }
      }
      stack.sort((a, b) => a.z - b.z);
      const focused = solo !== -1;
      for (const { quad, tint, x, y } of stack) {
        drawLine(g, quad, null, 0, 0, true, tint, focused ? 0.145 : 0.066);
        const edges = [y === 0, x === n - 2, y === n - 2, x === 0];
        for (let k = 0; k < 4; k++) {
          if (k > 1 && !edges[k]) continue;
          drawLine(
            g,
            [quad[k], quad[(k + 1) % 4]],
            tint,
            stroke * (edges[k] ? 1.46 : 0.94),
            edges[k] ? 0.94 : focused ? 0.74 : 0.5
          );
        }
      }
      for (const { row, tint } of screen) {
        row.forEach((a, i) => circle(g, a, stroke * (focused ? 1.62 : 1.3), tint, focused ? 0.97 : 0.76));
      }
      for (const { row, tint, i } of screen) {
        const q = pts[i][sample];
        g.setLineDash([2.5, 3.5]);
        drawLine(g, [row[sample], ground(q.x, q.z)], tint, 0.93, 0.72);
        g.setLineDash([]);
      }
      for (const { row, tint } of screen) {
        const t = row[sample],
          r = clamp(5.4 * stroke, 4, 7);
        circle(g, t, r + 1.35, paper);
        circle(g, t, r, tint);
        circle(g, t, r * 0.47, paper);
      }
    };
    return {
      set(i, key) {
        sample = i;
        solo = key;
        view.request();
      },
    };
  }
  window.LPVisuals = { network, surface };
})();
