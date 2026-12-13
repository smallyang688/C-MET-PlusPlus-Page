/* The public study uses static, audited outputs. All interactions work from file:// as well. */
(() => {
  'use strict';
  const $ = (q, r = document) => r.querySelector(q);
  const all = (q, r = document) => Array.from(r.querySelectorAll(q));
  const D = window.LP_STUDY,
    A = 'assets/edits/';
  const names = { drive: 'Human', human: 'Human', nailong: 'Nailong', naidan: 'Naidan', naiwa: 'Naiwa' };
  const colors = ['person', 'hot', 'grass', 'iris'].map((k) => 'var(--fig-' + k + ')');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const small = matchMedia('(max-width: 740px)');
  const set = (el, yes) => el.setAttribute('aria-pressed', String(yes));
  const icon = (el, key) => $('use', el).setAttribute('href', '#i-' + key);
  const pad = (n) => String(n).padStart(2, '0');
  const pct = (a, b) => (100 * a) / Math.max(1, b);
  const highlight = (el) => el.style.setProperty('--p', pct(+el.value, +el.max) + '%');
  const sprite = (node, index, n, m) => {
    node.style.backgroundPosition = pct(index % n, n - 1) + '% ' + pct(Math.floor(index / n), m - 1) + '%';
  };
  const bitmap = (el, file) => {
    el.style.backgroundImage = 'url("' + A + file + '")';
  };
  function near(el, task, margin = '450px') {
    if (!('IntersectionObserver' in window)) return task();
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          obs.disconnect();
          task();
        }
      },
      { rootMargin: margin }
    );
    obs.observe(el);
  }
  function watch(el, onHide) {
    if (!('IntersectionObserver' in window)) return;
    const obs = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) onHide();
    });
    obs.observe(el);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) onHide();
    });
  }
  function timed(button, ms, paint, labels) {
    let raf = 0,
      phase = 0;
    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      icon(button, 'play');
      button.setAttribute('aria-label', labels[0]);
    }
    function toggle() {
      if (raf) {
        stop();
        return;
      }
      const start = performance.now();
      icon(button, 'pause');
      button.setAttribute('aria-label', labels[1]);
      function step(t) {
        const p = Math.min(1, Math.max(0, (t - start) / ms));
        if (phase !== p) {
          phase = p;
          paint(p);
        }
        if (p < 1) raf = requestAnimationFrame(step);
        else stop();
      }
      raf = requestAnimationFrame(step);
    }
    button.onclick = toggle;
    watch(button.closest('.scene'), stop);
    return stop;
  }

  function probe() {
    const input = $('#lp-point'),
      output = $('#lp-pick');
    const grid = $('#lp-probes');
    const panels = Object.entries(D.probe).map(([key, record]) => {
      const frame = document.createElement('section');
      frame.innerHTML =
        '<img alt="' +
        names[key] +
        ' aligned crop" loading="lazy" width="360" height="360" src="' +
        A +
        'probe/' +
        key +
        '.webp"><div class="lp-heat" role="img"></div><div><span>' +
        names[key] +
        '</span><output></output></div>';
      grid.append(frame);
      const heat = $('.lp-heat', frame),
        num = $('output', frame);
      near(grid, () => bitmap(heat, 'probe/' + key + '-change.webp'));
      return (j) => {
        sprite(heat, j, 7, 3);
        num.textContent = record.mouth[j].toFixed(2);
        heat.setAttribute(
          'aria-label',
          names[key] + ', point ' + j + ', mouth RGB difference ' + num.textContent
        );
      };
    });
    const bars = Array.from({ length: 21 }, () => $('#lp-ticks').appendChild(document.createElement('i')));
    const show = () => {
      const j = +input.value;
      output.textContent = pad(j);
      highlight(input);
      panels.forEach((fn) => fn(j));
      bars.forEach((b, i) => b.classList.toggle('on', i === j));
      input.setAttribute('aria-valuetext', 'Point ' + j + ' of 0 through 20');
    };
    input.oninput = show;
    $('#lp-best').onclick = () => {
      input.value = 19;
      show();
    };
    show();
    return () => {
      input.value = (+input.value + 1) % 21;
      show();
    };
  }

  function sweep() {
    const input = $('#lp-blend'),
      btn = $('#lp-roll'),
      bodies = $('#lp-kernels');
    const toggle = all('#lp-jaw-temper button');
    let open = true;
    const series = D.sweep.rows.map((track) => {
      const item = document.createElement('div');
      item.className = 'lp-sample';
      const values = track.area.map(([c, o]) => o - c);
      const points = values.map((d, i) => [i * 7.4, 60 - d * 1.28]);
      const path = 'M' + points.map(([x, y]) => x.toFixed(2) + ',' + y.toFixed(2)).join('L');
      item.innerHTML =
        '<div class="lp-frame" role="img"></div><div class="lp-sweep-stat"><span>' +
        names[track.name] +
        '</span><output></output></div>' +
        '<svg class="lp-chart" aria-hidden="true" viewBox="-5 0 306 69">' +
        '<path d="M0 60H296M0 34.4H296M0 8.8H296" stroke="var(--rule)" stroke-dasharray="2 3" fill="none"/>' +
        '<path d="' +
        path +
        'L296 60H0Z" fill="var(--blue)" opacity=".085"/>' +
        '<path d="' +
        path +
        '" fill="none" stroke="var(--blue)" stroke-width="1.65"/>' +
        '<line y1="3" y2="64" stroke="var(--ink)" opacity=".45" stroke-dasharray="2 2"/>' +
        '<circle r="4.5" fill="var(--blue)" stroke="var(--paper)" stroke-width="1.5"/></svg>';
      bodies.append(item);
      const tile = $('.lp-frame', item),
        dot = $('circle', item),
        marker = $('line', item),
        num = $('output', item);
      near(item, () => bitmap(tile, 'sweep/' + track.name + '.webp'));
      return (j) => {
        const [x, y] = points[j];
        sprite(tile, j + (open ? 0 : D.sweep.offset), ...D.sweep.atlas);
        tile.setAttribute(
          'aria-label',
          names[track.name] +
            ', ' +
            (open ? 'open' : 'closed') +
            ' jaw input, update ' +
            Math.round((j / 40) * 100) +
            ' percent'
        );
        num.textContent = (values[j] > 0 ? '+' : '') + values[j].toFixed(1) + ' pp';
        dot.setAttribute('cx', x);
        dot.setAttribute('cy', y);
        marker.setAttribute('x1', x);
        marker.setAttribute('x2', x);
      };
    });
    function show() {
      highlight(input);
      const j = +input.value;
      const value = (j / 40).toFixed(3).replace(/(\.\d\d)0$/, '$1');
      $('#lp-lambda').textContent = value;
      input.setAttribute('aria-valuetext', 'Lambda ' + value);
      series.forEach((fn) => fn(j));
      toggle.forEach((b, k) => set(b, k === Number(!open)));
    }
    const stop = timed(
      btn,
      4500,
      (p) => {
        input.value = Math.round((1 - Math.cos(p * Math.PI)) * 20);
        show();
      },
      ['Replay weight sweep', 'Pause weight sweep']
    );
    input.oninput = () => {
      stop();
      show();
    };
    toggle.forEach(
      (b, k) =>
        (b.onclick = () => {
          open = k === 0;
          show();
        })
    );
    show();
    return () => btn.click();
  }

  function sheets() {
    const record = D.manifold,
      n = record.n,
      box = $('#lp-faces'),
      surface = $('#lp-surface');
    const gap = $('#lp-gap'),
      lid = $('#lp-lid'),
      play = $('#lp-path');
    let key = -1,
      renderer;
    const photos = record.names.map((name, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.setProperty('--dotColor', colors[i]);
      btn.title = 'Isolate ' + names[name] + ' · select again for all';
      btn.innerHTML = '<span class="lp-frame"></span><span class="lp-dot">' + names[name] + '</span>';
      btn.onclick = () => {
        key = key === i ? -1 : i;
        update();
      };
      box.append(btn);
      near(box, () => bitmap(btn.firstChild, 'manifold/' + name + '.webp'));
      return btn;
    });
    $('#lp-variance').textContent = (record.ratio.reduce((a, b) => a + b, 0) * 100).toFixed(1) + '% variance';
    function update() {
      const j = Number(gap.value),
        k = Number(lid.value),
        ix = j + n * k;
      const level = [j / (n - 1), (k / (n - 1)) * record.grid[1][3]];
      [gap, lid].forEach((node, i) => {
        highlight(node);
        const v = level[i].toFixed(2);
        $('#' + node.id + '-now').textContent = v;
        node.setAttribute('aria-valuetext', v);
      });
      photos.forEach((btn, i) => {
        sprite(btn.firstChild, ix, n, n);
        set(btn, key === i);
      });
      renderer?.set(ix, key);
    }
    const stop = timed(
      play,
      8000,
      (p) => {
        gap.value = Math.round(6 + 5.9 * Math.sin(p * Math.PI * 6));
        lid.value = Math.round(6 - 6 * Math.cos(p * Math.PI * 4));
        update();
      },
      ['Trace a gesture', 'Pause gesture']
    );
    gap.oninput = lid.oninput = () => {
      stop();
      update();
    };
    update();
    return {
      action: () => play.click(),
      attach(factory) {
        renderer = factory(surface, record, (index) => {
          stop();
          gap.value = index % n;
          lid.value = Math.floor(index / n);
          update();
        });
        update();
      },
    };
  }

  /* The little matrix under the model view is numerical, not a texture. */
  function drawProfile(canvas, key, traced = -1) {
    const ctx = canvas.getContext('2d'),
      w = canvas.width,
      h = canvas.height;
    const weights = D.weights;
    ctx.clearRect(0, 0, w, h);
    const style = getComputedStyle(canvas);
    const tone = (k) => style.getPropertyValue('--fig-' + k).trim();
    const fixed = tone('cold'),
      changedInk = tone('hot');
    if (key === 'D') {
      const scores = Object.values(D.detection);
      scores.forEach((sample, i) => {
        const y = 15 + i * 54;
        ctx.font = '20px Inter,sans-serif';
        ctx.fillStyle = tone('type');
        ctx.fillText(['Nailong', 'Naidan', 'Naiwa'][i], 0, y + 18);
        ctx.fillStyle = fixed;
        ctx.fillRect(97, y + 2, 260 * sample.before, 7);
        ctx.fillStyle = changedInk;
        ctx.fillRect(97, y + 17, 260 * sample.after, 8);
        ctx.fillStyle = tone('type');
        ctx.font = '20px monospace';
        ctx.fillText(sample.after.toFixed(3), 375, y + 22);
      });
      ctx.strokeStyle = tone('sub');
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      ctx.moveTo(266, 2);
      ctx.lineTo(266, h - 9);
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    let rows;
    if (key === 'W') rows = weights.projected.map((row) => row.map((x) => x / 255));
    if (key === 'M') rows = weights.motion.after.map((row) => row.map((x) => x / 255));
    if (key === 'G' || key === 'F')
      rows = weights.graph.filter((l) => l.n[0] === key).map((l) => (l.c ? l.b : l.a));
    // Each column is a slice along the model's layer or output-channel index.
    let dx = w / rows.length,
      dy = h / rows[0].length;
    rows.forEach((r, i) => {
      let changed =
        key === 'W' ||
        (key === 'M' ? weights.motion.rows.includes(i) : weights.graph.filter((l) => l.n[0] === key)[i]?.c);
      ctx.fillStyle = changed ? changedInk : fixed;
      r.forEach((v, j) => {
        ctx.globalAlpha = Math.min(1, 0.04 + Math.pow(v, 0.8) * (changed ? 1.22 : 0.83));
        if (traced >= 0 && j !== traced) ctx.globalAlpha *= 0.43;
        ctx.fillRect(i * dx, j * dy, dx - 0.8, dy - 0.55);
      });
    });
    ctx.globalAlpha = 1;
    if (traced >= 0) {
      ctx.strokeStyle = tone('type');
      ctx.lineWidth = 1.75;
      ctx.strokeRect(1, traced * dy + 0.45, w - 2, dy - 0.9);
    }
  }
  function weightMap() {
    const figure = $('#fig-weight-edit .lp-atlas');
    const buttons = all('.lp-blocknav button', figure);
    const scopes = all('[data-scope]', figure),
      jaws = all('[data-w-jaw]', figure);
    const portrait = $('.lp-jaw-picture', figure),
      sample = D.warp;
    const query = new URL(location.href).searchParams;
    let inside = query.get('view') === 'warp',
      jaw = query.get('jaw') === 'closed' ? 0 : 1;
    const info = {
      D: [
        'SCRFD · stride 16 / 32',
        'Find five points on a new face.',
        'We trained two detection heads on synthetic faces. The bars show single-view scores against a 0.65 threshold.',
      ],
      F: [
        'appearance_feature_extractor · 32 × 16 × 64 × 64',
        'Keep the appearance encoder intact.',
        'The original encoder supplies the character’s appearance. We add expression information after this step.',
      ],
      M: [
        'M.detector.fc_exp.weight · 63 × 768',
        'Rewrite six of 63 rows.',
        'We could predict six measurements from 63 expression values. We folded those predictions into six driver rows.',
      ],
      W: [
        'W.third.conv.weight · 256 × 512 × 3 × 3',
        'One grid, two expressions.',
        'The upper path computes a grid from four sums. The lower path samples all 32 channels and reads the expression.',
      ],
      G: [
        'W.fourth → G · SPADE → RGB',
        'Turn a gesture into pixels.',
        'We trained selected SPADE layers, upsampling blocks and the RGB output on synthetic pairs. All portraits share them.',
      ],
    };
    let mode = 'W',
      renderer,
      traced = -1;
    const [coefficient, exponent] = sample.flowMAE.toExponential(2).split('e');
    const gridError =
      coefficient +
      ' × 10' +
      Array.from(exponent, (n) => (n === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(n)])).join('');
    const updateProbe = () => {
      const value = sample.jawAfterSampling[jaw].toFixed(3);
      const four = sample.compressed[jaw].map((x) => x.toFixed(3).replace('-', '−')).join('  ');
      jaws.forEach((el, i) => set(el, i === jaw));
      sprite(portrait, D.sweep.steps - 1 + (jaw ? 0 : D.sweep.offset), ...D.sweep.atlas);
      portrait.setAttribute('aria-label', 'Nailong · ' + (jaw ? 'open' : 'closed') + ' jaw · edited kernel');
      $('#lp-four-sums').textContent = four;
      $('#lp-grid-err').textContent = 'MAE ' + gridError;
      $('#lp-w-inlet').textContent = 'Jaw input ' + jaw;
      $('#lp-transported').textContent = 'Jaw code ' + sample.jawBeforeSampling[jaw].toFixed(3);
      const output = $('#lp-w-probe');
      output.title =
        'At fixed pose, the grid error compares both jaw settings. The jaw signal is measured at the mouth after sampling.';
      output.innerHTML =
        '<span>Grid MAE <b>' + gridError + '</b></span><span>Jaw recovered <b>' + value + '</b></span>';
      output.setAttribute(
        'aria-label',
        'Grid mean absolute difference between the two inputs ' +
          gridError +
          '. Four compressor values at the mouth, rounded to three decimals, ' +
          four +
          '. Jaw recovered after sampling, ' +
          value
      );
      renderer?.probe(jaw);
    };
    function toggleScope(zoom) {
      inside = zoom;
      figure.dataset.view = inside ? 'warp' : 'model';
      scopes.forEach((el, i) => set(el, i === Number(inside)));
      renderer?.zoom(inside);
      if (mode === 'W') {
        $('#lp-numbers').textContent = inside ? 'How the signal gets through' : info.W[1];
        $('#lp-explain').textContent = inside
          ? 'We used 28 directions that cancel in all four sums. The edited convolution reads the gesture after sampling.'
          : info.W[2];
      }
    }
    near(figure, () => bitmap(portrait, 'sweep/' + sample.portrait + '.webp'), '800px');
    scopes.forEach(
      (el, i) =>
        (el.onclick = () => {
          if (mode !== 'W' && i) choose('W');
          toggleScope(!!i);
        })
    );
    jaws.forEach(
      (el, i) =>
        (el.onclick = () => {
          jaw = i;
          updateProbe();
        })
    );
    const matrix = $('#lp-matrix');
    const enable = (enabled) => {
      if (enabled) {
        matrix.tabIndex = 0;
        matrix.setAttribute('role', 'slider');
        matrix.setAttribute('aria-orientation', 'vertical');
        matrix.setAttribute('aria-valuemin', '0');
        matrix.setAttribute('aria-valuemax', '28');
        matrix.setAttribute('aria-label', 'Trace a direction of the kernel update');
        matrix.title = 'Pick a row to trace one direction. Select it again to show all 28.';
      } else {
        for (const a of [
          'tabindex',
          'role',
          'aria-valuemax',
          'aria-valuemin',
          'aria-valuenow',
          'aria-valuetext',
          'aria-orientation',
          'title',
        ])
          matrix.removeAttribute(a);
        matrix.setAttribute(
          'aria-label',
          mode === 'D'
            ? 'Original and edited detection scores'
            : 'Measured tensor profile for ' + info[mode][0]
        );
      }
    };
    function trace(index) {
      traced = index;
      drawProfile(matrix, mode, index);
      if (mode === 'W' && renderer) {
        const expert = $('#lp-tensor');
        const msg = index < 0 ? 'All 28 directions' : 'Direction ' + pad(index + 1) + ' of 28';
        matrix.setAttribute('aria-valuenow', String(index + 1));
        matrix.setAttribute('aria-valuetext', msg);
        expert.textContent = index < 0 ? info.W[0] : 'W.third.conv.weight · ' + msg;
        renderer.trace(index);
      }
    }
    matrix.onclick = (ev) => {
      if (mode !== 'W' || !renderer) return;
      const b = matrix.getBoundingClientRect();
      const wanted = Math.max(0, Math.min(27, Math.floor(((ev.clientY - b.top) * 28) / b.height)));
      trace(wanted === traced ? -1 : wanted);
    };
    matrix.onkeydown = (ev) => {
      if (mode !== 'W' || !renderer) return;
      const k = ev.key;
      if (!['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'Home', 'End', 'Escape', ' '].includes(k))
        return;
      ev.preventDefault();
      ev.stopPropagation();
      if (k === 'Escape' || k === 'Home' || k === ' ') trace(-1);
      else if (k === 'End') trace(27);
      else trace(Math.min(27, Math.max(-1, traced + (['ArrowDown', 'ArrowRight'].includes(k) ? 1 : -1))));
    };
    function choose(k) {
      if (k !== 'W' && inside) toggleScope(false);
      mode = k;
      figure.dataset.module = k;
      const [layer, num, explain] = info[k];
      buttons.forEach((b) => set(b, b.dataset.mod === k));
      $('#lp-tensor').textContent = layer;
      $('#lp-numbers').textContent = num;
      $('#lp-explain').textContent = explain;
      $('#lp-edit-how').textContent = {
        D: 'Check the detections',
        F: 'See what stayed fixed',
        M: 'How we rewrote M',
        W: 'How we edited W',
        G: 'See the trained layers',
      }[mode];
      $('#lp-focus-count').textContent =
        D.weights.changed[k].toLocaleString('en-US') +
        ' of ' +
        D.weights.totals[k].toLocaleString('en-US') +
        ' scalars changed';
      renderer?.focus(k);
      if (k === 'W') toggleScope(inside);
      enable(k === 'W' && renderer);
      trace(-1);
    }
    buttons.forEach(
      (b) =>
        (b.onclick = () => {
          if (b.dataset.mod === 'W' && mode === 'W') {
            toggleScope(true);
            scopes[1].focus({ preventScroll: true });
          } else choose(b.dataset.mod);
        })
    );
    choose(mode);
    updateProbe();
    new MutationObserver(() => drawProfile(matrix, mode, traced)).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return {
      get module() {
        return mode;
      },
      get direction() {
        return traced;
      },
      select(key, row = -1) {
        if (mode !== key) choose(key);
        if (key === 'W' && row >= 0) trace(row);
      },
      action: () => {
        if (mode !== 'W') choose('W');
        jaws[1 - jaw].click();
      },
      attach(factory) {
        renderer = factory($('#lp-network'), D.weights, choose, sample, () => scopes[1].click());
        const row = traced;
        choose(mode);
        updateProbe();
        if (row >= 0) trace(row);
      },
    };
  }
  function loadScript(path) {
    return new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = path;
      tag.onload = resolve;
      tag.onerror = reject;
      document.head.append(tag);
    });
  }
  let spaceScripts;
  function bootGraphics(atlas, manifold) {
    for (const [id, controller, key] of [
      ['lp-network', atlas, 'network'],
      ['lp-surface', manifold, 'surface'],
    ]) {
      const node = document.getElementById(id);
      near(
        node,
        () => {
          spaceScripts ||= loadScript('js/vendor/three-lp.min.js?v=32').then(() =>
            loadScript('js/lp-space.js?v=34')
          );
          spaceScripts
            .then(() => {
              if (!window.LPVisuals) throw Error('Missing renderer');
              controller.attach(window.LPVisuals[key]);
            })
            .catch(() => {
              node.classList.add('is-still');
              node.style.setProperty('--lp-static', 'url("' + A + 'fallback-' + key + '.webp?v=34")');
              if (key === 'network')
                node.style.setProperty('--lp-zoom-still', 'url("' + A + 'fallback-warp.webp?v=34")');
            });
        },
        '550px'
      );
    }
  }

  function theatre(api) {
    const data = D.cast,
      ids = Object.keys(data.cast),
      rows = ids.length / data.cols;
    const roster = $('#lp-cast'),
      wall = $('#lp-wall'),
      take = $('#lp-take');
    const takeButtons = all('button', take);
    const playing = $('#lp-comparison'),
      ensemble = $('#lp-ensemble');
    const count = ids.length;
    let current = 0,
      extra = false,
      zoom = null,
      returnFocus;
    function closeZoom() {
      if (!zoom) return false;
      zoom.classList.remove('lp-zoomed');
      const button = $('.lp-zoom', zoom);
      icon(button, 'expand');
      button.setAttribute('aria-label', 'Expand video');
      document.body.classList.remove('lp-has-zoom');
      zoom = null;
      returnFocus?.focus({ preventScroll: true });
      return true;
    }
    function enlarge(node) {
      if (closeZoom()) return;
      zoom = node;
      returnFocus = document.activeElement;
      const btn = $('.lp-zoom', node);
      icon(btn, 'compress');
      btn.setAttribute('aria-label', 'Close enlarged video');
      node.classList.add('lp-zoomed');
      document.body.classList.add('lp-has-zoom');
      btn.focus({ preventScroll: true });
    }
    function createPlayer(node, wall = false) {
      const v = $('video', node),
        playBtn = $('.lp-play', node),
        seek = $('input', node),
        text = $('output', node);
      const wave = $('.lp-wave canvas', node),
        ctx = wave.getContext('2d');
      const mini = $('.lp-mobile-film', node),
        miniCtx = mini?.getContext('2d');
      const poster = new Image();
      let track = data.tracks.one,
        waiting = 0,
        target = '',
        frame = 0,
        ticking = 0,
        usePoster = true;
      let blobURL, fetching;
      function clock(time) {
        const sec = Math.round(time);
        return Math.floor(sec / 60) + ':' + pad(sec % 60);
      }
      function repaint() {
        if (!mini || !small.matches) return;
        const img = !usePoster && v.readyState >= 2 ? v : poster;
        if (img === poster && (!poster.complete || !poster.naturalWidth)) return;
        const edge = img === poster ? poster.naturalHeight : v.videoHeight;
        const size = mini.height / 2;
        if (edge <= 0) return;
        for (let i = 0; i < 4; i++)
          miniCtx.drawImage(
            img,
            edge * i,
            0,
            edge,
            edge,
            size * (i % 2),
            size * Math.floor(i / 2),
            size,
            size
          );
      }
      function transport() {
        const current = waiting || v.currentTime || 0,
          duration = track.frames / 25;
        const f = Math.min(1, current / duration);
        seek.value = Math.round(1000 * f);
        text.textContent = clock(current) + ' / ' + clock(duration);
        seek.setAttribute('aria-valuetext', current.toFixed(2) + ' seconds of ' + duration.toFixed(2));
        const { width: w, height: h } = wave;
        const audio = track.audio,
          step = w / audio.length;
        ctx.clearRect(0, 0, w, h);
        const dark = document.documentElement.dataset.theme === 'dark';
        audio.forEach((amplitude, i) => {
          const height = Math.max(4, (amplitude / 100) * (h - 4));
          ctx.fillStyle =
            i / audio.length < f ? (dark ? '#7de7d2' : '#0b8176') : dark ? '#59728d' : '#acb9c6';
          ctx.fillRect(Math.round(step * i), 0.5 * (h - height), step * 0.55, height);
        });
        ctx.fillStyle = dark ? '#c4fff0' : '#172e36';
        ctx.fillRect(f * (w - 3), 0, 3, h);
        icon(playBtn, v.ended ? 'replay' : v.paused ? 'play' : 'pause');
        playBtn.setAttribute(
          'aria-label',
          (v.ended ? 'Replay ' : v.paused ? 'Play ' : 'Pause ') + (wall ? 'ensemble' : 'comparison')
        );
      }
      function draw() {
        transport();
        repaint();
      }
      function tick() {
        if (v.paused || v.ended) return;
        usePoster = false;
        draw();
        if (v.requestVideoFrameCallback) frame = v.requestVideoFrameCallback(tick);
        else ticking = requestAnimationFrame(tick);
      }
      function stop() {
        if (frame) v.cancelVideoFrameCallback?.(frame);
        if (ticking) cancelAnimationFrame(ticking);
        frame = ticking = 0;
      }
      function activate() {
        const url = blobURL || target;
        if (v.getAttribute('src') !== url) {
          v.src = url;
          v.load();
        }
      }
      function position(t) {
        waiting = Math.max(0, Math.min(track.frames / 25 - 0.001, t));
        usePoster = false;
        activate();
        if (v.readyState >= 1) {
          // Basic classroom HTTP servers sometimes lack byte ranges. Only the selected
          // clip is materialized as a seekable blob, and only when someone scrubs it.
          if (
            waiting > 0 &&
            !blobURL &&
            location.protocol.startsWith('http') &&
            v.seekable.length &&
            v.seekable.end(0) === 0
          ) {
            if (!fetching) {
              const request = new AbortController(),
                path = target;
              fetching = request;
              fetch(path, { signal: request.signal, cache: 'force-cache' })
                .then((response) => {
                  if (!response.ok) throw Error('Video unavailable');
                  return response.blob();
                })
                .then((blob) => {
                  if (request !== fetching || path !== target) return;
                  const resume = !v.paused;
                  blobURL = URL.createObjectURL(blob);
                  fetching = null;
                  activate();
                  if (resume) api.play(v);
                })
                .catch((e) => {
                  if (e.name !== 'AbortError') {
                    fetching = null;
                    waiting = 0;
                    api.notify('Seeking is unavailable on this server.');
                  }
                });
            }
            transport();
            return;
          }
          v.currentTime = waiting;
          waiting = 0;
        }
        transport();
      }
      function toggle() {
        activate();
        usePoster = false;
        api.toggle(v);
      }
      function mount(file, record, seconds = 0, run = false) {
        const next = A + file + '.mp4';
        if (next === target && !seconds && !run) return;
        const change = next !== target;
        if (change) {
          fetching?.abort();
          fetching = null;
          v.pause();
          stop();
          v.removeAttribute('src');
          v.load();
          if (blobURL) URL.revokeObjectURL(blobURL);
          blobURL = null;
        }
        track = record;
        target = next;
        waiting = seconds;
        usePoster = !seconds;
        const still = A + file + '.webp';
        v.poster = still;
        if (mini && small.matches) poster.src = still;
        if (seconds > 0.001) position(seconds);
        if (run) {
          activate();
          usePoster = false;
          api.play(v);
        }
        draw();
      }
      poster.onload = repaint;
      small.addEventListener('change', () => {
        if (small.matches && mini) poster.src = v.poster;
        repaint();
      });
      playBtn.onclick = toggle;
      if (!wall) {
        v.onclick = toggle;
        if (mini) mini.onclick = toggle;
      }
      $('.lp-zoom', node).onclick = () => enlarge(node);
      seek.oninput = () => position((+seek.value * track.frames) / 25000);
      v.addEventListener('loadedmetadata', () => {
        if (waiting) position(waiting);
        transport();
      });
      v.addEventListener('playing', () => {
        stop();
        tick();
      });
      v.addEventListener('pause', () => {
        stop();
        draw();
      });
      v.addEventListener('error', () => {
        if (v.getAttribute('src')) api.notify('Video unavailable. Try the play control again.');
      });
      ['ended', 'timeupdate', 'canplay', 'seeked', 'play', 'loadeddata'].forEach((evt) =>
        v.addEventListener(evt, draw)
      );
      document.addEventListener('themechange', transport);
      return { mount, toggle, video: v, activate };
    }
    const comp = createPlayer(playing),
      chorus = createPlayer(ensemble, true),
      triple = createPlayer($('#lp-triple'));
    triple.mount('directions', D.directions);
    ensemble.style.setProperty('--cols', data.cols);
    ensemble.style.setProperty('--rows', rows);
    $('#lp-howmany').textContent = count;
    chorus.mount('wall', data.tracks.one);
    function choose(ix, story = false, fromWall = false) {
      const source = fromWall ? chorus.video : comp.video;
      const idx = (ix + count) % count,
        n = ids[idx];
      const active = !source.paused && !source.ended;
      let t = source.ended ? 0 : source.currentTime;
      const hasStory = !!data.stories[n];
      if (story !== extra || story || (fromWall && source.ended)) t = 0;
      if (fromWall) {
        closeZoom();
        api.goTo('fig-transfer');
        t = source.ended ? 0 : source.currentTime;
      }
      current = idx;
      extra = hasStory && story;
      const name = data.cast[n].title;
      $('#lp-name').textContent = name;
      $('#lp-count').textContent = pad(idx + 1) + ' / ' + count;
      take.hidden = !hasStory;
      $('#lp-take-single').hidden = hasStory;
      takeButtons.forEach((b, i) => set(b, !!i === extra));
      $('#lp-take-note').textContent = extra
        ? 'This character line uses the mean ' + data.stories[n] + ' direction from MEAD.'
        : 'One reference, the same line as Doubao.';
      all('button', roster).forEach((b, i) => set(b, idx === i));
      if (small.matches && document.body.classList.contains('presenting')) {
        const selected = roster.children[idx];
        roster.scrollLeft =
          selected.offsetLeft - roster.offsetLeft + (selected.offsetWidth - roster.clientWidth) / 2;
      }
      const clip = n + (extra ? '-story' : '');
      const track = data.tracks[extra ? n : 'one'];
      comp.mount('compare/' + clip, track, t, active);
    }
    ids.forEach((n, i) => {
      const title = data.cast[n].title;
      const btn = document.createElement('button');
      btn.title = title;
      btn.setAttribute('aria-label', 'Compare ' + title);
      btn.innerHTML =
        '<img width="132" height="132" loading="lazy" alt="" src="' + A + 'thumb/' + n + '.webp">';
      btn.onclick = () => choose(i);
      roster.append(btn);
      const tile = document.createElement('button');
      tile.setAttribute('aria-label', 'Open comparison for ' + title);
      tile.innerHTML = '<span>' + title + '</span>';
      tile.onclick = () => choose(i, false, true);
      wall.append(tile);
    });
    $('#lp-back').onclick = () => choose(current - 1);
    $('#lp-forward').onclick = () => choose(current + 1);
    takeButtons.forEach(
      (b, i) =>
        (b.onclick = () => {
          if (extra !== !!i) choose(current, !!i);
        })
    );
    choose(0);
    document.addEventListener('scenechange', () => {
      if (zoom && !zoom.closest('.scene').classList.contains('live')) closeZoom();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || !zoom) return;
      const a = all('button,input', zoom).filter((b) => !b.disabled);
      if (e.shiftKey && document.activeElement === a[0]) {
        e.preventDefault();
        a.at(-1).focus();
      } else if (!e.shiftKey && document.activeElement === a.at(-1)) {
        e.preventDefault();
        a[0].focus();
      }
    });
    return { compare: comp.toggle, triple: triple.toggle, ensemble: chorus.toggle, closeZoom };
  }
  // A single tensor at a time keeps the visual explanation compact.
  function layerChooser(preferred = 'W.third.conv.weight') {
    const mount = $('#lp-edits');
    if (!mount) return;
    const pairs = Object.entries(D.weights.edits);
    const idx = Math.max(
      0,
      pairs.findIndex(([name]) => name === preferred)
    );
    const list = $('select', mount);
    const labels = {
      D: 'Detector',
      M: 'Expression head',
      W: 'Warping module',
      G: 'Generator',
    };
    for (const [k, label] of Object.entries(labels)) {
      const group = document.createElement('optgroup');
      group.label = label;
      pairs.forEach(([name], i) => {
        if (name[0] !== k) return;
        const o = document.createElement('option');
        o.value = i;
        o.textContent = name;
        group.append(o);
      });
      list.append(group);
    }
    function update() {
      const [name, z] = pairs[+list.value];
      const number = (x) => (x >= 10 ? x.toFixed(1) : x < 0.01 ? x.toExponential(2) : x.toFixed(3));
      const hi = Math.max(z.l2_before, z.l2_after, z.l2_delta);
      const canvas = $('canvas', mount),
        g = canvas.getContext('2d');
      const width = canvas.width;
      g.clearRect(0, 0, width, canvas.height);
      const hue =
        document.documentElement.dataset.theme === 'dark'
          ? ['#a4babf', '#ed9873', '#94b3a7']
          : ['#536469', '#b55030', '#548476'];
      const title = ['Original', 'Edited', 'Change'];
      const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
      const values = [z.l2_before, z.l2_after, z.l2_delta];
      values.forEach((t, i) => {
        const y = 14 + i * 43;
        g.fillStyle = ink;
        g.font = '22px Inter, sans-serif';
        g.fillText(title[i], 0, y + 17);
        g.fillStyle = hue[i];
        g.fillRect(124, y, Math.max(1, ((width - 260) * t) / hi), 19);
        g.fillStyle = ink;
        g.font = '22px monospace';
        g.fillText(number(t), width - 122, y + 17);
      });
      canvas.setAttribute(
        'aria-label',
        name + ' L2 norms. ' + title.map((t, i) => t + ' ' + number(values[i])).join(', ')
      );
      $('output', mount).textContent =
        z.shape.join(' × ') + '  ·  ' + z.changed.toLocaleString('en-US') + ' changed';
    }
    list.value = idx;
    list.onchange = update;
    update();
  }

  function retestPanel() {
    const d = D.retest;
    if (!d) return '<p>Each selected face is paired with the one-shot track and three MEAD drives.</p>';
    const group = d.summary.all;
    const labels = ['One-shot', 'Happy', 'Angry', 'Sad'];
    const cards = d.names
      .map((name, i) => {
        const row = d.summary[name];
        const r = row.r[2],
          control = row.shifted[2];
        const bar = (value) =>
          '<i style="--base:' +
          (value < 0 ? Math.max(0, 10 + value * 90) : 10) +
          '%;--fill:' +
          Math.min(90, Math.abs(value) * 90) +
          '%"></i>';
        return (
          '<div><strong>' +
          labels[i] +
          '</strong><div>' +
          bar(r) +
          bar(control) +
          '</div><output>' +
          r.toFixed(3) +
          '</output></div>'
        );
      })
      .join('');
    return (
      '<div class="lp-test-numbers"><div><strong>' +
      group.pairs +
      '</strong> videos</div><div><strong>' +
      group.frames.toLocaleString('en-US') +
      '</strong> frames</div><div><strong>' +
      group.r[2].toFixed(3) +
      '</strong> median r</div></div>' +
      '<p>We ran all 24 selected faces with four human drives. The three extra drives share one recording. No portrait or driver was removed from this follow-up.</p>' +
      '<div class="lp-ret-key"><span>Aligned</span><span>Shifted by one second</span></div><div class="lp-ret-bars">' +
      cards +
      '</div>' +
      '<p>Each bar shows the median Pearson correlation between the human lip gap and a darkness measure inside the character’s mouth. Shifting the output by one second gives a median of ' +
      group.shifted[2].toFixed(3) +
      ' across the 96 videos.</p>' +
      '<p>This tests mouth timing within a curated set. It cannot measure emotional fidelity or estimate the success rate on arbitrary portraits. <a href="' +
      A +
      'retest.json" target="_blank" rel="noopener">Per-video measurements ↗</a></p>'
    );
  }
  function notes(api, atlas) {
    const detector =
      '<div class="lp-det-row">' +
      Object.entries(D.detection)
        .map(
          ([id, r]) =>
            '<div><img src="' +
            A +
            'detect/' +
            id +
            '.webp" alt="' +
            names[id] +
            '"><svg viewBox="0 0 512 512" aria-hidden="true">' +
            r.points
              .map(
                ([x, y]) =>
                  '<circle cx="' +
                  x +
                  '" cy="' +
                  y +
                  '" r="8" fill="#83ffcd" stroke="#143741" stroke-width="4"/>'
              )
              .join('') +
            '</svg><strong>' +
            names[id] +
            '</strong>' +
            r.before.toFixed(3) +
            ' → ' +
            r.after.toFixed(3) +
            '</div>'
        )
        .join('') +
      '</div>';
    const details = {
      retest: ['Does it follow another performance?', retestPanel()],
      sweep: [
        'A one-kernel intervention',
        '<p>For every portrait, we compute <code>K(λ) = K₀ + λ ΔK</code> in the original 256 × 512 × 3 × 3 convolution. We run 41 real forward passes per jaw state, stepping by 0.025. The new control encoding, head pose, other weights and other five actions are fixed.</p>' +
          '<p>We compare jaw input 1 with jaw input 0. A single region is defined by the predicted mouth center and interocular distance. We subtract the fraction of pixels below grayscale 135 in the closed-jaw image from the same fraction in the open-jaw image. Shadows and dark colors can also change the score.</p>' +
          '<p>At λ = 0 we have reverted this kernel only. See the original LivePortrait comparison for the complete baseline. <a href="' +
          A +
          'sweep.json" target="_blank" rel="noopener">Raw curves ↗</a></p>',
      ],
      pca: [
        'How to read the four sheets',
        '<p>Each dot is a new forward pass. We vary jaw opening from 0 to 1 and eye squeeze from 0 to 0.377, the highest value observed in this one-shot clip. The other four controls and pose stay fixed.</p>' +
          '<p>We drive stock LivePortrait on the human stand-in using a covariance-weighted inverse of the calibrated action map. On the three characters, the edited model reads the same six action values.</p>' +
          '<p>We extract aligned grayscale patches from both eyes and the mouth, subtract each identity’s average, and normalize each identity’s response matrix by its Frobenius norm. One PCA fit on all 676 samples supplies the displayed axes. Each mesh connects neighboring control settings. A shared origin follows from centering.</p>' +
          '<p>The plot compares response shapes under a shared intervention. It cannot tell us how close the unedited face distributions are. <a href="' +
          A +
          'manifold.json" target="_blank" rel="noopener">Projected coordinates ↗</a></p>',
      ],
      compare: [
        'What is held fixed?',
        '<p><strong>Human driver.</strong> C-MET++ animates a human stand-in. The two LivePortrait branches use the same driver sequence, automatic source crop, pose motion and compositing window. The first reference frame is omitted from playback.</p>' +
          '<p><strong>C-MET.</strong> The original connector, five-frame feedback and direct EDTalk output. It shares the source portrait, audio and emotion reference. It does not consume the stand-in.</p>' +
          '<p><strong>Original LP.</strong> We give the original renderer the edited detector’s crop so the comparison can be made even on a missed face. We use relative human expression motion at 1.25×, shared pose at 0.78× and original stitching.</p>' +
          '<p><strong>Edited LP.</strong> Six expression readouts, a spatial null-space encoding and the edited convolution and generator. This comparison includes the new control path. Figure 10 isolates the kernel alone.</p>' +
          '<p>Each system is pre-rendered at 25 fps. These are curated examples with no individual rig or weight optimization. The three character lines use MEAD directions. The wall uses only the one-shot track.</p>',
      ],
    };
    if (window.mountLPTrace) window.mountLPTrace({ api, atlas, detector, layerChooser });
    else {
      // Keep the tensor inspector and all other figures usable on a partial load.
      $('#lp-probe-how').hidden = $('#lp-edit-how').hidden = true;
      $('[data-note="weights"]').onclick = () => {
        api.modal(
          'Weight audit',
          '<div class="lp-inspect-box" id="lp-edits"><label for="lp-choose-layer">Browse 65 changed tensors</label><select id="lp-choose-layer"></select><output></output><canvas width="766" height="140" role="img"></canvas></div>' +
            detector,
          'lp-modal'
        );
        layerChooser();
        $('#panel').scrollTop = 0;
      };
    }
    all('[data-note]:not([data-note="weights"])').forEach(
      (b) =>
        (b.onclick = () => {
          const [title, body] = details[b.dataset.note];
          api.modal(title, body, 'lp-modal');
          $('#panel').scrollTop = 0;
        })
    );
  }
  // Switching from a single slide back to the full article restores canvases
  // above the current figure. Hold the selected chapter heading in place for
  // that layout pass, ending immediately if the reader starts navigating.
  function keepChapterPosition() {
    let wasPresenting = document.body.classList.contains('presenting');
    let cancel = () => {};
    const body = document.body;
    new MutationObserver(() => {
      const presenting = body.classList.contains('presenting');
      if (presenting === wasPresenting) return;
      wasPresenting = presenting;
      cancel();
      const target = document.querySelector('.scene.lp.live');
      if (presenting || !target || location.hash !== '#' + target.id) return;
      const controller = new AbortController();
      const pin = () => {
        if (
          controller.signal.aborted ||
          body.classList.contains('presenting') ||
          location.hash !== '#' + target.id
        )
          return;
        const top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
        if (Math.abs(target.getBoundingClientRect().top - top) > 1.25)
          target.scrollIntoView({ block: 'start', behavior: 'instant' });
      };
      const observer = new ResizeObserver(pin);
      const timeout = setTimeout(() => cancel(), 540);
      cancel = () => {
        clearTimeout(timeout);
        observer.disconnect();
        controller.abort();
      };
      for (const event of ['wheel', 'touchstart', 'keydown', 'pointerdown', 'hashchange'])
        window.addEventListener(event, cancel, { capture: true, passive: true, signal: controller.signal });
      observer.observe(document.querySelector('#deck'));
      requestAnimationFrame(pin);
    }).observe(body, { attributes: true, attributeFilter: ['class'] });
  }
  window.mountLPChapter = (api) => {
    const inspect = probe(),
      animate = sweep(),
      atlas = weightMap(),
      manifold = sheets(),
      video = theatre(api);
    keepChapterPosition();
    bootGraphics(atlas, manifold);
    notes(api, atlas);
    const actions = {
      'fig-mascots': inspect,
      'fig-clean': () => api.goTo('fig-weight-edit'),
      'fig-weight-edit': atlas.action,
      'fig-kernel': animate,
      'fig-manifold': manifold.action,
      'fig-transfer': video.compare,
      'fig-directions': video.triple,
      'fig-cast': video.ensemble,
    };
    return { action: (id) => actions[id]?.(), closeZoom: video.closeZoom };
  };
})();
