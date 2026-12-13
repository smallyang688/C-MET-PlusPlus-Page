/* A schematic of measured tensor profiles, and a separate sample-for-sample PCA mesh.
 * Render only while visible. The two scenes share controls, not coordinates. */
(() => {
  'use strict';
  const T = window.LP3D,
    TAU = 2 * Math.PI,
    s = Math.sin,
    c = Math.cos;
  const sq = (x) => x * x,
    mix = (x, y, t) => x + (y - x) * t;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  function seed(n) {
    return () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }
  const palette = new Map();
  const rgb = (color) => {
    if (Array.isArray(color)) return color;
    if (!palette.has(color))
      palette.set(
        color,
        [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16) / 255)
      );
    return palette.get(color);
  };
  function paint(a, b, f) {
    const u = rgb(a),
      v = rgb(b);
    return u.map((x, i) => mix(x, v[i], f));
  }
  const attrs = (g, name, values, n) => g.setAttribute(name, new T.Float32BufferAttribute(values, n));
  const ice = '#88e0ff',
    blue = '#739fff',
    pearl = '#eef9ff',
    mint = '#6cf5dc',
    amber = '#ff9f4e',
    yellow = '#ffe4a5';
  function stage(node, space, pose) {
    const canvas = node.querySelector('canvas');
    const renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
      preserveDrawingBuffer: true,
    });
    renderer.setClearColor(0, 0);
    const scene = new T.Scene(),
      main = new T.Group();
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 75);
    camera.position.set(0, 0, 18);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    scene.add(main);
    const params = {
      time: { value: 0 },
      selected: { value: -1 },
      ratio: { value: 1 },
      exposure: { value: 1 },
    };
    let width = 0,
      height = 0,
      raf = 0,
      visible = false,
      dirty = true,
      last = 0,
      grab = null,
      interacted = false;
    let pitch = pose[0],
      yaw = pose[1],
      wantX = pitch,
      wantY = yaw;
    let mouseInside = false;
    function sizing() {
      const r = node.getBoundingClientRect();
      if (!r.width || !r.height) return;
      width = r.width;
      height = r.height;
      const pixel = Math.min(2, Math.max(1, devicePixelRatio || 1));
      renderer.setPixelRatio(pixel);
      renderer.setSize(width, height, false);
      const ar = width / height;
      const view =
        space === 'network'
          ? [Math.max(10.65, ar * 3.75), Math.max(3.95, (10.6 / ar) * 0.925)]
          : [Math.max(2.32, ar * 1.97), Math.max(2.02, 2.3 / ar)];
      camera.left = -view[0] / 2;
      camera.right = -camera.left;
      camera.top = view[1] / 2;
      camera.bottom = -camera.top;
      camera.updateProjectionMatrix();
      params.ratio.value =
        pixel *
        (space === 'network'
          ? clamp(Math.min(width / 925, height / 370), 0.46, 1.35)
          : clamp(width / 470, 0.8, 1.35));
      params.exposure.value = space === 'network' ? clamp(Math.min(width / 850, height / 310), 0.45, 1) : 1;
      request();
    }
    function point(p) {
      const n = p.clone().applyMatrix4(main.matrixWorld).project(camera);
      return [((n.x + 1) * width) / 2, ((1 - n.y) * height) / 2, n.z];
    }
    function request() {
      dirty = true;
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
    }
    function frame(ms) {
      raf = 0;
      if (!visible || document.hidden || !width || !height) return;
      const running = !reduced.matches && space === 'network' && !grab;
      const targetFPS = grab ? 60 : running ? 30 : 45;
      if (last && ms - last < 1000 / targetFPS - 2 && !dirty) {
        raf = requestAnimationFrame(frame);
        return;
      }
      const t = ms * 0.001;
      const ease = reduced.matches ? 1 : grab?.id != null ? 0.74 : 0.19;
      pitch = mix(pitch, wantX, ease);
      yaw = mix(yaw, wantY, ease);
      const drifting = running && !interacted && !mouseInside;
      main.rotation.order = 'YXZ';
      main.rotation.x = pitch + (drifting ? 0.026 * s(t * 0.39) : 0);
      main.rotation.y = yaw + (drifting ? 0.061 * s(t * 0.25) : 0);
      main.updateMatrixWorld(true);
      params.time.value = reduced.matches ? 0 : t;
      api.after?.(point, width, height);
      renderer.render(scene, camera);
      dirty = false;
      last = ms;
      if (running || Math.abs(wantX - pitch) > 0.0008 || Math.abs(wantY - yaw) > 0.0008)
        raf = requestAnimationFrame(frame);
    }
    const home = document.querySelector('[data-home="' + node.id + '"]');
    function reset() {
      wantX = pose[0];
      wantY = pose[1];
      interacted = false;
      request();
    }
    if (home) home.onclick = reset;
    canvas.addEventListener('pointerenter', () => {
      mouseInside = true;
    });
    canvas.addEventListener('pointerleave', () => {
      mouseInside = false;
      if (!grab) api.hover?.(null);
    });
    canvas.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || grab) return;
      grab = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, p: pitch, q: yaw, drag: false };
      canvas.setPointerCapture(ev.pointerId);
    });
    function coords(ev) {
      const r = canvas.getBoundingClientRect();
      return [ev.clientX - r.left, ev.clientY - r.top];
    }
    canvas.addEventListener('pointermove', (ev) => {
      if (!grab) {
        if (api.hover) api.hover(coords(ev), point);
        return;
      }
      if (ev.pointerId !== grab.id) return;
      const dx = ev.clientX - grab.x,
        dy = ev.clientY - grab.y;
      if (dx * dx + dy * dy < 12 && !grab.drag) return;
      grab.drag = true;
      interacted = true;
      wantY = grab.q + (dx / Math.min(720, width)) * 3.3;
      wantX = clamp(grab.p + (dy / height) * 2.2, -1.48, 1.48);
      request();
    });
    const finish = (ev) => {
      if (!grab || ev.pointerId !== grab.id) return;
      if (ev.type === 'pointerup' && !grab.drag) api.click?.(coords(ev), point);
      grab = null;
      request();
    };
    ['pointercancel', 'pointerup', 'lostpointercapture'].forEach((name) =>
      canvas.addEventListener(name, finish)
    );
    canvas.addEventListener('keydown', (ev) => {
      if (ev.key === 'Home') {
        reset();
        ev.preventDefault();
        return;
      }
      if (!ev.key.startsWith('Arrow')) return;
      interacted = true;
      wantY += ev.key === 'ArrowLeft' ? -0.16 : ev.key === 'ArrowRight' ? 0.16 : 0;
      wantX = clamp(
        wantX + (ev.key === 'ArrowUp' ? -0.14 : ev.key === 'ArrowDown' ? 0.14 : 0),
        -1.48,
        1.48
      );
      ev.preventDefault();
      request();
    });
    const api = { node, canvas, scene, main, camera, params, request, point };
    const resize = new ResizeObserver(sizing);
    resize.observe(node);
    const vision = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) {
        sizing();
        request();
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    vision.observe(node);
    document.addEventListener('visibilitychange', request);
    reduced.addEventListener('change', request);
    canvas.addEventListener('webglcontextrestored', request);
    sizing();
    return api;
  }

  /* Alpha and size use measured profile amplitudes. The traveling highlight is illustrative. */
  function geometry(field) {
    const pos = [],
      col = [],
      meta = [],
      extra = [];
    function put(p, color, opacity, size = 1, id = -1, t = -1, weight = 0) {
      pos.push(p.x, p.y, p.z);
      col.push(...rgb(color));
      meta.push(opacity, size, id, t);
      extra.push(weight);
    }
    function segment(p, q, color, a, id = -1, t = -1, t2 = -1) {
      put(p, color, a, 1, id, t);
      put(q, color, a, 1, id, t2);
    }
    function draw(kind = 'dots', into = field.main, glow = true) {
      if (!pos.length) return;
      const g = new T.BufferGeometry();
      attrs(g, 'position', pos, 3);
      attrs(g, 'aInk', col, 3);
      attrs(g, 'aData', meta, 4);
      attrs(g, 'aHot', extra, 1);
      const circles = kind === 'dots';
      const mat = new T.ShaderMaterial({
        uniforms: {
          uTime: field.params.time,
          uSelect: field.params.selected,
          uRatio: field.params.ratio,
          uExposure: field.params.exposure,
        },
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: glow ? T.AdditiveBlending : T.NormalBlending,
        vertexShader: [
          'attribute vec3 aInk; attribute vec4 aData; attribute float aHot;',
          'uniform float uTime,uSelect,uRatio,uExposure; varying vec4 vColor;',
          'void main(){',
          'vec4 mv=modelViewMatrix*vec4(position,1.0);',
          'float selected=step(abs(aData.z-uSelect),0.1);',
          'float local=step(-0.5,aData.z);',
          'float wave=fract(aData.w-uTime*.21);',
          'float pulse=pow(max(0.0,1.0-abs(wave-.48)*12.0),3.0)*step(0.0,aData.w);',
          'float depth=clamp(1.0+(mv.z+18.0)*.10,.55,1.48);',
          'float alpha=aData.x*(1.0+selected*.41*local+2.4*pulse);',
          'vec3 shade=mix(aInk,vec3(1.,.89,.64),aHot*selected*.24);',
          'vColor=vec4(shade,min(1.,alpha*depth*uExposure));',
          'gl_Position=projectionMatrix*mv;',
          'gl_PointSize=max(1.0,aData.y*uRatio*depth*(1.0+selected*.13*local+pulse*.85));',
          '}',
        ].join('\n'),
        fragmentShader: circles
          ? 'varying vec4 vColor; void main(){float r=length(gl_PointCoord-.5)*2.0; if(r>1.) discard; float d=1.-smoothstep(.26,1.,r);gl_FragColor=vec4(vColor.rgb,vColor.a*d);}'
          : 'varying vec4 vColor;void main(){gl_FragColor=vColor;}',
      });
      const obj = circles ? new T.Points(g, mat) : new T.LineSegments(g, mat);
      obj.frustumCulled = false;
      into.add(obj);
      return obj;
    }
    return { put, segment, draw };
  }
  function spline(data, p, q, midA, midB, col, alpha, steps, id = -1, animate = false, rnd = null) {
    const p0 = p.clone().add(midA),
      p1 = q.clone().add(midB);
    let prev = p;
    const offset = rnd ? rnd() * 0.36 : 0;
    for (let j = 1; j <= steps; j++) {
      const u = j / steps,
        t = 1 - u;
      const cur = vec()
        .addScaledVector(p, t * t * t)
        .addScaledVector(p0, 3 * t * t * u)
        .addScaledVector(p1, 3 * t * u * u)
        .addScaledVector(q, u * u * u);
      data.segment(
        prev,
        cur,
        col,
        alpha,
        id,
        animate ? u + offset : -1,
        animate ? u + 1 / steps + offset : -1
      );
      prev = cur;
    }
  }

  function network(node, w, select) {
    const v = stage(node, 'network', [0.055, -0.065]);
    const dots = geometry(v),
      lines = geometry(v),
      soft = geometry(v),
      stars = geometry(v),
      random = seed(61389);
    const noise = () => (random() - 0.5) * 2,
      rnd = (x = 1) => noise() * x;
    const modules = ['D', 'F', 'M', 'W', 'G'];
    const centers = [
      vec(-4.06, 0.05, 0.05),
      vec(-1.92, 0.98, -0.09),
      vec(-1.8, -0.95, 0.03),
      vec(1.07, 0.02, 0.01),
      vec(3.93, 0.015, 0.1),
    ];
    const subs = ['Detect', 'Appearance', 'Read', 'Warp', 'Decode'];
    const radius = [0.92, 0.67, 0.75, 1.29, 0.96];
    const allNodes = modules.map((k) => w.graph.filter((t) => t.n[0] === k));
    const labels = centers.map((_, i) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.innerHTML = '<i>' + modules[i] + '</i> ' + subs[i];
      el.onclick = () => select(modules[i]);
      el.setAttribute('aria-label', 'Inspect ' + subs[i].toLowerCase());
      node.querySelector('#lp-node-labels').append(el);
      return el;
    });
    function addPoint(i, p, level, hot, k, t = -1) {
      const a = hot
        ? paint(amber, yellow, level * 0.68)
        : paint(i === 1 ? mint : i === 2 ? blue : ice, pearl, level * 0.44);
      const size = (hot ? 2.35 : 1.8) + level * 0.9;
      dots.put(p, a, (hot ? 0.36 : 0.18) + level * (hot ? 0.53 : 0.47), size, i, t, hot ? 1 : 0);
      if (k % 23 === 0) soft.put(p, a, (hot ? 0.044 : 0.025) + level * 0.019, size * 4.3, i);
    }
    // Tiny background context. No numeric interpretation is attached to the stars.
    for (let j = 0; j < 1800; j++)
      stars.put(
        vec(rnd(6), rnd(2.75), rnd(2)),
        j % 4 ? ice : pearl,
        0.09 + random() * 0.27,
        random() * 1.6 + 0.45
      );
    function offset(i, x, y, z) {
      return centers[i].clone().add(vec(x, y, z));
    }
    // D and F. The weight banks form translucent, folded cross-sections.
    for (const idx of [0, 1]) {
      const layers = allNodes[idx],
        sz = idx === 0 ? 0.77 : 0.53;
      const count = idx === 0 ? 6 : 4;
      for (let group = 0; group < count; group++) {
        const u = group / (count - 1),
          side = sz * (idx === 0 ? 1.07 - 0.42 * u : 0.76 + 0.28 * u);
        function xyz(y, z) {
          return offset(
            idx,
            (u - 0.5) * (idx === 0 ? 1.15 : 1.23) + z * 0.33 + y * 0.095,
            y + z * 0.125,
            z + 0.06 * s(u * TAU)
          );
        }
        const corners = [xyz(-side, -side), xyz(-side, side), xyz(side, side), xyz(side, -side)];
        for (let i = 0; i < 4; i++)
          lines.segment(corners[i], corners[(i + 1) % 4], idx ? mint : ice, 0.28, idx);
        for (let j = 0; j < 14; j++) {
          const y = ((2 * j) / 13 - 1) * side;
          lines.segment(xyz(-side, y), xyz(side, y), idx ? mint : ice, 0.048, idx);
          lines.segment(xyz(y, -side), xyz(y, side), idx ? mint : ice, 0.048, idx);
        }
      }
      // Preserve profile order within a layer. SCRFD stores its head parameters first.
      layers.forEach((layer, i) => {
        const u = idx ? i / (layers.length - 1) : 1 - i / (layers.length - 1);
        const side = sz * (idx ? 0.76 + 0.28 * u : 1.07 - 0.42 * u);
        const xx = (u - 0.5) * (idx ? 1.23 : 1.15);
        const sequence = layer.c ? layer.b : layer.a;
        const nr = idx === 0 ? 3 : 6;
        for (let row = 0; row < nr; row++) {
          const z = side * (((row + random()) / nr) * 2 - 1);
          let last;
          sequence.forEach((amp, j) => {
            const y = side * ((j / (sequence.length - 1)) * 2 - 1);
            const p = offset(
              idx,
              xx + z * 0.33 + y * 0.095 + 0.04 * (amp - 0.5),
              y + z * 0.125,
              z + 0.06 * s(u * TAU)
            );
            addPoint(idx, p, amp, layer.c, j + row * 7, u * 0.66 + row * 0.13);
            if (last && row === 0) lines.segment(last, p, layer.c ? amber : ice, 0.13, idx);
            last = p;
          });
        }
      });
    }
    // The M backbone is a stream of filters. It terminates at the 63-row readout.
    const stream = allNodes[2];
    stream.slice(0, -1).forEach((l, i) => {
      const u = i / (stream.length - 1),
        xx = -0.9 + u * 1.45;
      const scale = 0.37 + 0.14 * s(u * TAU * 1.3) + 0.1 * c(u * TAU * 3);
      for (let ring = 0; ring < 2; ring++) {
        let prev;
        l.a.forEach((amp, j) => {
          const theta = (TAU * j) / l.a.length + u * TAU * 0.9 + ring * 0.09;
          const r = scale * (0.5 + amp * 0.43 + ring * 0.19);
          const p = offset(2, xx + 0.29 * r * c(theta), r * s(theta) + 0.09 * s(4 * u), r * c(theta));
          addPoint(2, p, amp, false, i * 2 + j, u + ring * 0.28);
          if (prev && i % 4 === 0) lines.segment(prev, p, blue, 0.14, 2);
          prev = p;
        });
      }
    });
    const gate = (i, j) =>
      offset(2, 0.82 + 0.36 * (j - 0.5), 0.577 - (i / 62) * 1.15 + 0.139 * (j - 0.5), 0.98 * (j - 0.5));
    w.motion.after.forEach((row, i) => {
      const changed = w.motion.rows.includes(i);
      row.forEach((n, j) => {
        const p = gate(i, j / 47);
        if (changed || j % 2 === 0)
          dots.put(
            p,
            changed ? yellow : ice,
            0.18 + (n / 255) * 0.69,
            changed ? 2.9 : 1.65,
            2,
            -1,
            changed ? 1 : 0
          );
      });
      if (changed) {
        lines.segment(gate(i, 0), gate(i, 1), amber, 0.76, 2);
        for (let a = 0; a < 4; a++) {
          const start = gate(i, 0.25 * random() + 0.73),
            r = i * 0.43 + a * 0.16;
          const end = offset(3, -0.84, 0.6 * s(r), 0.5 * c(r));
          spline(
            lines,
            start,
            end,
            vec(0.9, rnd(0.3), -0.23),
            vec(-0.66, rnd(0.27), -0.15),
            a % 2 ? amber : yellow,
            0.28,
            24,
            2,
            true,
            random
          );
        }
      }
    });

    // W. One strand per null direction, colored by the associated kernel update norm.
    // A trefoil is a display layout, not a claim about the topology of the trained function.
    function spine(t) {
      const radius = 0.77 + 0.28 * c(3 * t + 0.18);
      return offset(3, radius * c(2 * t + 0.49) * 1.04, radius * s(2 * t + 0.49), 0.54 * s(3 * t + 0.18));
    }
    function cable(t, a, d) {
      const core = spine(t),
        tan = spine(t + 0.001)
          .sub(spine(t - 0.001))
          .normalize();
      const normal = vec(0, 0, 1).cross(tan).normalize();
      const bi = tan.clone().cross(normal);
      return core.addScaledVector(normal, c(a) * d).addScaledVector(bi, s(a) * d);
    }
    const tubeCount = 28;
    for (let i = 0; i < tubeCount; i++) {
      const a = (TAU * i) / tubeCount,
        hot = i % 7 > 2 && i % 7 < 6;
      let prev;
      const k = i * 0.73;
      for (let j = 0; j <= 256; j++) {
        const q = j / 256,
          t = q * TAU;
        const amp = w.projected[Math.floor(j / 4) % 64][i] / 255;
        const n = Math.abs(w.basis[Math.floor(j / 8) % 32][i]);
        const d = 0.157 + 0.07 * amp + 0.024 * n;
        const p = cable(t, a + t * 3, d);
        const color = hot ? paint(amber, yellow, amp) : paint('#3471bf', mint, 0.32 + 0.51 * amp);
        if (prev) lines.segment(prev, p, color, 0.18 + amp * 0.2, 3, q + k, q + k + 0.004);
        prev = p;
        dots.put(p, color, 0.25 + amp * 0.56, 1.7 + amp * 1.3, 3, q + k, hot ? 1 : 0);
        if (j % 6 === 0) {
          const q2 = cable(t, a + t * 3 + 0.34, d + 0.014);
          lines.segment(p, q2, hot ? yellow : ice, 0.11, 3);
        }
        if (j % 12 === 0) soft.put(p, color, 0.052, 15, 3);
        if (j % 2 === 0)
          dots.put(
            cable(t, a + t * 3 + rnd(0.55), d + 0.09 * random()),
            hot ? yellow : ice,
            0.25,
            1.8,
            3,
            q + k
          );
      }
    }
    allNodes[3].forEach((layer, i) => {
      let prev;
      const data = layer.c ? layer.b : layer.a;
      for (let j = 0; j <= 72; j++) {
        const t = (j / 72) * TAU,
          amp = data[Math.floor(j / 3) % data.length];
        const p = cable(t, i * 1.877 + t + i * 0.04, 0.09 + amp * 0.036);
        if (prev) lines.segment(prev, p, layer.c ? amber : ice, 0.16, 3);
        prev = p;
      }
    });
    // G fans out from the 3D volume to successive 2D image scales.
    allNodes[4].forEach((layer, i, bank) => {
      const u = i / (bank.length - 1),
        extent = 0.41 + 0.53 * u;
      const data = layer.c ? layer.b : layer.a;
      for (let j = 0; j < 3; j++) {
        const depth = (j / 3 + u * 0.2 - 0.4) * 1.65;
        let prev;
        data.forEach((amp, h) => {
          const t = h / (data.length - 1) - 0.5;
          const y = extent * (2 * t);
          const z = extent * (depth + 0.2 * c(u * TAU + t * 3.3));
          const p = offset(
            4,
            (u - 0.5) * 1.32 + 0.21 * z + 0.24 * c(y * 2.13 + u * 0.3) - 0.1,
            y + z * 0.14,
            z
          );
          addPoint(4, p, amp, layer.c, i + h * 3 + j, u * 0.73 + j * 0.21);
          if (prev && (i % 5 === 1 || layer.c)) lines.segment(prev, p, layer.c ? amber : mint, 0.13, 4);
          prev = p;
        });
      }
    });
    // A sampled bank of transfer curves communicates high-level signal routing.
    const bridges = [
      [0, 1, [0.87, 0.42, -0.22], [-0.64, -0.05, 0.18], ice, 60],
      [0, 2, [0.88, -0.06, 0.26], [-0.76, 0.02, -0.27], blue, 58],
      [1, 3, [1.19, 0.17, 0.22], [-0.88, 0.75, 0.09], mint, 86],
      [2, 3, [0.88, 0.05, 0.2], [-0.87, -0.33, 0.15], ice, 51],
      [3, 4, [0.78, 0.71, -0.22], [-0.82, 0.12, 0.18], amber, 72],
      [3, 4, [0.67, -0.58, 0.29], [-0.82, -0.2, -0.08], ice, 60],
    ];
    bridges.forEach(([a, b, p0, p1, color, n], index) => {
      for (let j = 0; j < n; j++) {
        const d = centers[a].clone().add(vec(0.29 + rnd(0.12), rnd(radius[a] * 0.55), rnd(0.68)));
        const e = centers[b].clone().add(vec(-0.31 + rnd(0.13), rnd(radius[b] * 0.61), rnd(0.71)));
        if (a === 3) d.copy(cable(index === 4 ? 0.07 : 2.81, random() * TAU, 0.192));
        if (b === 3) e.copy(cable((a === 1 ? 4.12 : 1.87) + rnd(0.15), random() * TAU, 0.19));
        const major = j % 9 === 0;
        const dv = vec(...p0).add(vec(rnd(0.21), rnd(0.25), rnd(0.3)));
        const ev = vec(...p1).add(vec(rnd(0.19), rnd(0.28), rnd(0.3)));
        spline(lines, d, e, dv, ev, color, major ? 0.174 : 0.051, 22, -1, true, random);
        if (major) {
          const curve = new T.CatmullRomCurve3([
            d,
            d.clone().addScaledVector(dv, 0.43),
            e.clone().addScaledVector(ev, 0.35),
            e,
          ]);
          for (let k = 0; k <= 32; k++) {
            const u = k / 32;
            dots.put(
              curve.getPoint(u),
              paint(color, pearl, random() * 0.5),
              random() * 0.6 + 0.18,
              1.7 + random(),
              -1,
              u + j * 0.13
            );
          }
        }
      }
    });
    stars.draw();
    soft.draw();
    lines.draw('lines');
    dots.draw();
    const anchor = [
      offset(0, -0.04, -1.17, 0),
      offset(1, 0.03, 0.8, 0),
      offset(2, 0, -0.72, 0),
      offset(3, 0.12, -1.52, 0),
      offset(4, 0.01, -1.22, 0),
    ];
    function near(pt, toScreen) {
      let best = Infinity,
        idx = -1;
      centers.forEach((p, i) => {
        const [x, y] = toScreen(p);
        const dist = sq(pt[0] - x) + sq(pt[1] - y);
        if (dist < best) {
          best = dist;
          idx = i;
        }
      });
      return best < sq(Math.min(95, node.clientWidth / 10)) ? idx : -1;
    }
    v.click = (pt, map) => {
      const i = near(pt, map);
      if (i !== -1) select(modules[i]);
    };
    v.after = (toScreen, width, height) => {
      const taken = [];
      labels.forEach((label, i) => {
        const [x, y] = toScreen(anchor[i]);
        const half = label.offsetWidth / 2,
          lx = clamp(x, half + 5, width - half - 5);
        let ly = clamp(y, 15, height - 15);
        for (const p of taken) {
          if (Math.abs(lx - p.x) < half + p.h + 3 && Math.abs(ly - p.y) < 27)
            ly = clamp(p.y + (p.y < height / 2 ? 28 : -28), 15, height - 15);
        }
        label.style.left = lx + 'px';
        label.style.top = ly + 'px';
        taken.push({ x: lx, y: ly, h: half });
      });
    };
    return {
      focus(name) {
        const index = modules.indexOf(name);
        v.params.selected.value = index;
        labels.forEach((lab, i) => lab.setAttribute('aria-pressed', String(i === index)));
        v.request();
      },
    };
  }

  function surface(node, record, colors, choose) {
    const v = stage(node, 'surface', [-0.42, -0.42]);
    const n = record.n,
      rand = seed(3381),
      stars = geometry(v),
      floor = geometry(v);
    const pos = record.coords.map((face) => face.map((p) => vec(p[0] + 0.057, p[1] - 0.09, p[2] + 0.075)));
    for (let j = 0; j < 570; j++)
      stars.put(
        vec(rand() * 3 - 1.5, rand() * 2.2 - 1.1, rand() * 2 - 1),
        ice,
        rand() * 0.25 + 0.05,
        0.9 + rand() * 0.9
      );
    stars.draw();
    for (let k = -5; k <= 5; k++) {
      const col = k ? '#80bce5' : '#a4c9f3',
        t = k * 0.19;
      floor.segment(vec(-1, -0.625, t), vec(1, -0.625, t), col, k ? 0.086 : 0.23);
      floor.segment(vec(t, -0.625, -1), vec(t, -0.625, 1), col, k ? 0.07 : 0.19);
    }
    floor.segment(vec(-0.95, -0.625, -0.95), vec(-0.95, 0.675, -0.95), ice, 0.2);
    floor.draw('lines');
    const sheets = pos.map((array, index) => {
      const group = new T.Group();
      v.main.add(group);
      const ink = colors[index],
        wires = geometry(v),
        dots = geometry(v);
      const vertices = [],
        faces = [];
      for (let i = 0; i < array.length; i++) {
        const pt = array[i];
        const col = i % n,
          row = Math.floor(i / n),
          edge = col === 0 || col === n - 1 || row === 0 || row === n - 1;
        vertices.push(pt.x, pt.y, pt.z);
        if (col < n - 1) wires.segment(pt, array[i + 1], ink, row === 0 || row === n - 1 ? 0.8 : 0.41);
        if (row < n - 1) wires.segment(pt, array[i + n], ink, col === 0 || col === n - 1 ? 0.82 : 0.28);
        if (col < n - 1 && row < n - 1) faces.push(i, i + 1, i + n, i + n, i + 1, i + n + 1);
        dots.put(pt, ink, edge ? 0.97 : 0.77, edge ? 3.8 : 2.85);
      }
      const surface = new T.BufferGeometry();
      attrs(surface, 'position', vertices, 3);
      surface.setIndex(faces);
      const fill = new T.MeshBasicMaterial({
        color: ink,
        transparent: true,
        opacity: 0.078,
        depthWrite: false,
        depthTest: false,
        side: T.DoubleSide,
      });
      const mesh = new T.Mesh(surface, fill);
      mesh.renderOrder = -2;
      group.add(mesh);
      wires.draw('lines', group);
      dots.draw('dots', group);
      const cursor = new T.Group();
      v.main.add(cursor);
      const focus = geometry(v);
      focus.put(vec(), ink, 0.32, 43);
      focus.put(vec(), ink, 0.77, 22);
      focus.put(vec(), ink, 1, 14);
      focus.put(vec(), pearl, 1, 7);
      const beacon = focus.draw('dots', cursor);
      beacon.renderOrder = 9;
      const trail = new T.BufferGeometry();
      attrs(trail, 'position', new Float32Array(6), 3);
      const drop = new T.Line(
        trail,
        new T.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.46, depthTest: false })
      );
      drop.frustumCulled = false;
      group.add(drop);
      return { group, fill, cursor, drop };
    });
    let active = -1;
    function closest(point, project) {
      let best = 28 * 28,
        nearest = -1;
      pos.forEach((row, j) => {
        if (active >= 0 && j !== active) return;
        row.forEach((p, k) => {
          const screen = project(p);
          const d = sq(point[0] - screen[0]) + sq(point[1] - screen[1]);
          if (d < best) {
            best = d;
            nearest = k;
          }
        });
      });
      return nearest;
    }
    v.click = (pt, project) => {
      const j = closest(pt, project);
      if (j !== -1) choose(j);
    };
    return {
      set(j, key) {
        active = key;
        sheets.forEach((m, i) => {
          const point = pos[i][j];
          m.cursor.position.copy(point);
          m.group.visible = m.cursor.visible = key === -1 || i === key;
          m.fill.opacity = key < 0 ? 0.074 : 0.195;
          const line = m.drop.geometry.getAttribute('position');
          line.setXYZ(0, point.x, point.y, point.z);
          line.setXYZ(1, point.x, -0.625, point.z);
          line.needsUpdate = true;
        });
        v.request();
      },
    };
  }
  window.LPVisuals = { network, surface };
})();
