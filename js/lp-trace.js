/* Click-through lab notes for Figs. 7 and 9. Each quantitative mark is derived
   from the same local tables used in the report. Only matrix products and
   display geometry are evaluated in the browser. No model inference here. */
(() => {
  'use strict';
  const data = window.LP_STUDY;
  if (!data?.trace) return;
  const { read, write } = data.trace;
  const w = data.weights;
  const A = 'assets/edits/';
  const $ = (s, root = document) => root.querySelector(s);
  const all = (s, root = document) => Array.from(root.querySelectorAll(s));
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (n) => n.toLocaleString('en-US');
  const minus = (x) => String(x).replaceAll('-', '−');
  const exp = (n) => {
    if (n === 0) return '0';
    const [a, b] = n.toExponential(2).split('e');
    return `${minus(a)} × 10<sup>${minus(+b)}</sup>`;
  };
  const coefficient = (n) => (Math.abs(n) < 0.01 ? exp(n) : minus(n.toFixed(4)));
  const tabs = [
    ['probe', 'Probe', 'Which point moves the mouth?'],
    ['read', 'Read · M', 'From 63 values to six controls'],
    ['write', 'Write · W', 'How we wrote a gesture into W'],
    ['audit', 'Audit', 'Which weights changed?'],
  ];
  const portraits = [
    ['drive', 'Human'],
    ['nailong', 'Nailong'],
    ['naidan', 'Naidan'],
    ['naiwa', 'Naiwa'],
  ];
  // Measurements are in the original geometry units, before the action conversion.
  const signals = [
    ['Jaw opening', 'Lip gap / mouth width', 'jaw opening'],
    ['Mouth width', 'Mouth width / eye separation', 'mouth width'],
    ['Corner lift', 'Corner lift / mouth width', 'mouth corner lift'],
    ['Eye closure', 'Mean eyelid gap / eye width', 'eyelid opening'],
    ['Brow tilt', 'Brow height difference / eye separation', 'brow tilt'],
    ['Asymmetry', 'Corner height difference / mouth width', 'mouth asymmetry'],
  ];
  const raw = (file, label = 'Source data') =>
    `<a href="${A + file}.json" target="_blank" rel="noopener">${label} ↗</a>`;
  const next = (tab, name) =>
    `<button class="lt-next" data-follow="${tab}">${name} <span aria-hidden="true">→</span></button>`;
  const foot = (summary, body, follow) =>
    `<div class="lt-foot"><details><summary>${summary}</summary><div class="lt-more">${body}</div></details>${follow}</div>`;
  const tab = (id, panel) =>
    `<section class="lt-pane" role="tabpanel" id="lt-${id}" aria-labelledby="lt-tab-${id}" hidden>${panel}</section>`;
  const panelTabs = () =>
    `<div class="lt-tabs" role="tablist" aria-label="Follow the weight edit">${tabs.map(([id, label], j) => `<button type="button" id="lt-tab-${id}" data-view="${id}" role="tab" aria-controls="lt-${id}"><small>${pad(j + 1)}</small>${label}</button>`).join('')}</div>`;
  function probePlate() {
    return tab(
      'probe',
      `<div class="lt-layout">
      <div class="lt-plot">
        <div class="lt-top"><label for="lt-point">Point <output id="lt-point-value"></output></label>
        <button class="lt-text" id="lt-point-best">Peak mouth response ↺</button></div>
        <div class="lt-images">${portraits.map(([key, name]) => `<div><div class="lt-heat" data-face="${key}" role="img"></div><b>${name}</b></div>`).join('')}</div>
        <input class="lt-range" type="range" id="lt-point" min="0" max="20" step="1" aria-label="Implicit point, numbered from zero">
        <div class="lt-key"><span>00</span><span>Move one of 21 points</span><span>20</span></div>
        <div class="lt-response" id="lt-response" aria-live="polite"></div>
      </div>
      <div class="lt-method">
        <h4>Isolate one movement</h4>
        <p>LivePortrait fixes the count at 21 and learns where the points move. We held the crop, appearance and 20 other points fixed, then rendered at <b>y − 0.035</b> and <b>y + 0.035</b>.</p>
        <h4>Locate the change</h4>
        <p>We took the absolute RGB difference at each pixel. Warm colors show larger changes. We also inspected how much weight the warp assigned to that point near the mouth.</p>
        <div class="lt-result" id="lt-finding"></div>
      </div></div>
      ${foot(
        'Method and limitations',
        `<p>We used the original human renderer on aligned crops. The architecture fixes the point count. Training guides ten points with eye and lip landmarks. An index can influence several regions. See the <a href="https://arxiv.org/html/2407.03168v1#S3.SS2" target="_blank" rel="noopener">LivePortrait paper, section 3.2 ↗</a>.</p>
      <p>Four faces × 21 points × two offsets gave 168 renders here. The maps share a smoothed color scale. Scores use the unsmoothed mean absolute RGB difference in a fixed mouth box on a 0–255 scale. For these three mascots, a hand-marked reference defines that evaluation box only. The mask column averages the selected motion field’s blending weight in the mouth region over space and depth. ${raw('probe')}</p>`,
        next('read', 'Read the human gesture')
      )}`
    );
  }
  function mountProbe(panel) {
    const input = $('#lt-point', panel);
    const original = $('#lp-point');
    const best = data.probe.drive.mouth.indexOf(Math.max(...data.probe.drive.mouth));
    const images = all('.lt-heat', panel);
    for (const im of images) im.style.backgroundImage = `url("${A}probe/${im.dataset.face}-change.webp")`;
    input.value = original.value;
    function show() {
      const j = +input.value;
      $('#lt-point-value').textContent = pad(j);
      images.forEach((e, i) => {
        e.style.backgroundPosition = `${(100 * (j % 7)) / 6}% ${50 * Math.floor(j / 7)}%`;
        e.setAttribute('aria-label', `${portraits[i][1]} · response to point ${j}`);
      });
      $('#lt-response').innerHTML =
        `<div class="lt-tablehead"><span>Face</span><span>Mouth ΔRGB</span><span>Mask share</span></div>` +
        portraits
          .map(([key, name]) => {
            const v = data.probe[key];
            return `<div><b>${name}</b><span><i style="--amount:${(100 * v.mouth[j]) / 20}%"></i>${v.mouth[j].toFixed(2)}</span><span>${(v.mask[j] * 100).toFixed(1)}%</span></div>`;
          })
          .join('');
      const h = data.probe.drive.mouth[j],
        n = data.probe.nailong.mouth[j];
      $('#lt-finding').innerHTML =
        `<b>${j === best ? 'Why we chose point ' + pad(best) : 'Point ' + pad(j)}</b><p>${
          j === best
            ? `It gave the largest mouth response on this human frame. On Nailong the same nudge produced only ${Math.round((n / h) * 100)}% as much change. We followed that weak response back into the warp and looked for another way to carry the gesture.`
            : `The mouth changed by ${h.toFixed(2)} on the human and ${n.toFixed(2)} on Nailong. Point ${pad(best)} produced the strongest human mouth response in this test.`
        }</p>`;
      if (original.value !== input.value) {
        original.value = input.value;
        original.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    input.oninput = show;
    $('#lt-point-best').onclick = () => {
      input.value = best;
      show();
    };
    show();
  }
  function readPlate() {
    return tab(
      'read',
      `<div class="lt-layout">
      <div class="lt-plot">
        <div class="lt-top">
          <label for="lt-clip">Held-out video</label>
          <select id="lt-clip">${read.clips.map((c, i) => `<option value="${i}">${c.name} · ${c.frames} frames</option>`).join('')}</select>
        </div>
        <div id="lt-signal" class="lt-signal"></div>
        <div class="lt-legend"><span>Landmarks</span><span>63-value fit</span><output id="lt-r"></output></div>
        <div class="lt-rows" role="group" aria-label="Select one of the six edited output rows">
          ${read.rows.map((ex, i) => `<button data-row="${i}"><small>${pad(ex.row)}</small>${signals[i][0]}</button>`).join('')}
        </div>
        <div class="lt-coefficient" id="lt-coeff" aria-live="polite"></div>
      </div>
      <div class="lt-method">
        <h4>Where does the signal live?</h4>
        <p>We compared each original coordinate with facial measurements from 203 landmarks across ${fmt(read.calibrationFrames)} calibration frames. Select a cell to inspect its correlation.</p>
        <div class="lt-coords">
          <div class="lt-top"><span id="lt-selected"></span><button class="lt-text" id="lt-peak">Strongest |r| ↺</button></div>
          <div class="lt-coordplot">
            <div class="lt-axes"><span>x</span><span>y</span><span>z</span></div>
            <div id="lt-coordinate-grid" role="group" aria-label="Three coordinates for each of 21 points. Use the arrow keys to inspect a cell."></div>
          </div>
          <div class="lt-coordinate-legend"><span>00</span><span>05</span><span>10</span><span>15</span><span>20</span></div>
        </div>
        <h4>Rewrite the driver head</h4>
        <p>Ridge regression gave us a mix of all 63 values. We folded that map into the original matrix <i>P</i> and bias <i>b</i>, replacing the six lowest-norm rows of <code>M.detector.fc_exp</code>.</p>
        <div class="lt-equation"><span>Original</span><i>e = Ph + b</i>
        <span>Readout</span><i>a = Ae + c</i>
        <span>Folded in</span><i>a = <em>(AP)</em>h + <em>(Ab + c)</em></i></div>
        <div class="lt-result" id="lt-m-proof"></div>
      </div>
      </div>
      ${foot(
        'Which coefficients changed?',
        `<p>In a follow-up analysis we ranked the original coordinates by absolute Pearson correlation on the ${read.calibrationClips} calibration videos. For jaw opening, the peak is entry 58 = 3 × 19 + 1, the y component of point 19. It matches the index that produced the strongest human mouth response in Fig. 7. These tests measure different things. One measures correlation in the driver and the other measures the effect of moving a point in the renderer.</p>
      <p><code>M.detector.fc_exp.weight</code> maps a hidden vector h of length 768 to 63 expression entries. For control i, we copied row i of AP and entry i of Ab + c into the selected output row and bias. Six rows × 769 entries = ${fmt(w.changed.M)} edits. The row numbers are storage choices. We assigned row 20 to jaw opening. We kept the original source head.</p>
      <p>Each plot compares landmark geometry and its prediction before control scaling. Eye opening is inverted for closure. We adjusted corner lift for coarticulation. The selected example shows the largest absolute coefficient change in that row. A change of units can enlarge the new weights.</p>
      <p>The mix was calibrated on 18 videos. Each of the five held-out videos is shown separately. On 256 random hidden vectors the folded and explicit maps agreed to a relative L₂ error of ${exp(read.residual)}. That checks the algebra. ${raw('trace', 'Traces and coefficients')}</p>`,
        next('write', 'Write the gesture into W')
      )}`
    );
  }
  function mountRead() {
    const menu = $('#lt-clip');
    let current = 0;
    const buttons = all('.lt-rows button');
    const cells = $('#lt-coordinate-grid');
    const peak = (i) =>
      read.calibrationR[i].map(Math.abs).indexOf(Math.max(...read.calibrationR[i].map(Math.abs)));
    let selected = peak(0);
    const describe = (k) => `${pad(Math.floor(k / 3))}.${'xyz'[k % 3]}`;
    const coordinates = Array.from({ length: 63 }, (_, k) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.style.gridColumn = String(Math.floor(k / 3) + 1);
      button.style.gridRow = String((k % 3) + 1);
      button.onclick = () => pick(k);
      button.onkeydown = (e) => {
        const move = {
          ArrowLeft: k - 3,
          ArrowRight: k + 3,
          ArrowUp: k % 3 ? k - 1 : k,
          ArrowDown: k % 3 < 2 ? k + 1 : k,
          Home: 0,
          End: 62,
        }[e.key];
        if (move === undefined) return;
        e.preventDefault();
        if (move >= 0 && move < 63) {
          pick(move);
          coordinates[move].focus({ preventScroll: true });
        }
      };
      cells.append(button);
      return button;
    });
    function pick(k) {
      selected = k;
      const scores = read.calibrationR[current];
      const clip = read.clips[+menu.value],
        label = describe(k);
      const score = (r) => minus(r.toFixed(3));
      coordinates.forEach((button, j) => {
        button.tabIndex = j === k ? 0 : -1;
        button.setAttribute('aria-pressed', String(j === k));
        button.style.setProperty('--correlation', 0.065 + 0.935 * Math.abs(scores[j]));
        const str = `Point ${describe(j)} · entry ${j} · calibration r = ${score(scores[j])}`;
        button.title = str;
        button.setAttribute('aria-label', str);
      });
      $('#lt-selected').textContent = `${label} · e[${k}] · cal. r = ${score(scores[k])}`;
      $('#lt-m-proof').innerHTML =
        `<b>${clip.name} · held out of the fit</b><p>Point <strong>${label}</strong> alone gives <strong>r = ${score(clip.single[current][k])}</strong> for ${signals[current][2]}. The combined readout gives <strong>r = ${score(clip.r[current])}</strong>. We wrote that control into row <strong>${read.rows[current].row}</strong>.</p>`;
    }
    $('#lt-peak').onclick = () => pick(peak(current));
    function show() {
      const i = current,
        c = read.clips[+menu.value];
      const a = c.measured[i],
        b = c.fitted[i],
        ex = read.rows[i];
      const hi = Math.max(...a, ...b),
        lo = Math.min(...a, ...b);
      const y = (v) => 9 + (114 * (hi - v)) / Math.max(1e-9, hi - lo);
      const curve = (values) =>
        values
          .map((v, j) => `${j ? 'L' : 'M'}${((440 * j) / (a.length - 1)).toFixed(2)} ${y(v).toFixed(2)}`)
          .join('');
      const title = signals[i][1];
      const r = c.r[i].toFixed(3);
      buttons.forEach((el, k) => el.setAttribute('aria-pressed', String(i === k)));
      $('#lt-signal').innerHTML = `<div class="lt-feature">${title}</div>
      <div class="lt-spark"><div><span>${minus(hi.toFixed(2))}</span><span>${minus(lo.toFixed(2))}</span></div>
      <svg viewBox="0 0 440 132" preserveAspectRatio="none" role="img" aria-label="${title}, measured and predicted over ${c.frames} frames, Pearson correlation ${r}">
      ${[9, 47, 85, 123].map((t) => `<path class="grid" d="M0 ${t}H440"/>`).join('')}
      <path d="${curve(a)}" class="lt-observed"/><path d="${curve(b)}" class="lt-fitted"/></svg></div>
      <div class="lt-endpoints"><span>Frame 1</span><span>${fmt(c.frames)}</span></div>`;
      $('#lt-r').textContent = `r = ${r}`;
      $('#lt-coeff').innerHTML = `<span>Row ${ex.row} · largest weight change</span>
      <div><code>P[${ex.row}, ${ex.column}]</code><span>${coefficient(ex.before)} <i>→</i> <b>${coefficient(ex.after)}</b></span></div>
      <div><code>b[${ex.row}]</code><span>${coefficient(ex.oldBias)} <i>→</i> <b>${coefficient(ex.newBias)}</b></span></div>`;
      pick(selected);
    }
    buttons.forEach(
      (el, i) =>
        (el.onclick = () => {
          current = i;
          selected = peak(i);
          show();
        })
    );
    menu.onchange = show;
    show();
  }
  function writePlate() {
    return tab(
      'write',
      `<div class="lt-layout">
      <div class="lt-plot">
        <div class="lt-top"><label for="lt-direction">Direction <output id="lt-d-index"></output> / 28</label>
          <div class="lt-controls" role="group" aria-label="Test a basis direction or shift its channels">
          <button aria-pressed="true">Null space</button><button aria-pressed="false">Shift by one</button></div></div>
        <input type="range" min="1" max="28" step="1" id="lt-direction" class="lt-range" aria-label="Null-space direction">
        <div class="lt-graph-title"><b>Four sums over 32 channels</b></div>
        <div id="lt-sums" class="lt-sums"></div>
        <div class="lt-output" aria-live="polite"><span>Response <i>‖Cv‖₂</i></span><output id="lt-norm"></output></div>
        <p class="lt-small" id="lt-control-text"></p>
        <div class="lt-profile"><div class="lt-top"><b>Weight change along <span id="lt-profile-index"></span></b><small>64 groups</small></div>
          <svg viewBox="0 0 448 32" preserveAspectRatio="none" id="lt-strength" role="img"></svg>
          <div class="lt-coefficient" id="lt-tap" aria-live="polite"></div></div>
      </div>
      <div class="lt-method">
        <h4>Find what the projection misses</h4>
        <p>Point 19 barely moved Nailong’s mouth. We traced motion estimation to four sums of 32 channels. SVD of this projection <i>C</i> revealed <b>28 directions</b> that cancel in all four sums.</p>
        <div class="lt-eq-wide"><i>Cv = 0</i><span>⇒</span><i>C(f + <em>v</em>) = Cf</i></div>
        <h4>Replace one part of a convolution</h4>
        <p>We write six controls near the eyes and mouth before the paths split. After sampling, we replace the response of <code>W.third.conv.weight</code> along those directions with a reader trained on synthetic pairs.</p>
        <div class="lt-fold"><i>K′ =</i><span><i>K(I − UUᵀ)</i><small>Kept</small></span><i>+</i><span><i>HUᵀ</i><small>Rewritten</small></span></div>
        <div class="lt-result"><b>Check the motion estimate</b><p>On ${write.portraits} portraits, the compressor output changed by <strong>${exp(w.check.compressor_rel)}</strong> on average, versus <strong>${w.check.rotated_control_rel.toFixed(3)}</strong> after a random rotation. This relative error is local to the compressor.</p></div>
      </div></div>
      ${foot(
        'See the rank-28 weight edit',
        `<p><b>Follow the two paths in Fig. 9.</b> We used the two fixed-pose Nailong probes from Fig. 10 at full edit strength. Only jaw opening varied. At the mouth centre, the upper branch gives the same four values to three decimals. The mean absolute difference across the two sampling grids is ${exp(data.warp.flowMAE)} in normalized coordinates. The lower branch carries all 32 channels. Projecting its sampled features onto the mouth’s jaw direction gives <strong>${data.warp.jawAfterSampling.map(x => x.toFixed(3)).join(' and ')}</strong> for closed and open inputs. These values measure the encoded signal before the reader. Fig. 10 shows how the rendered mouth responds. ${raw('warp','Paired measurements')}</p>
        <p>We reshaped <code>W.dense_motion_network.compress.weight</code> into <i>C</i>, a 4 × 32 matrix. Its singular values were ${write.singular.map((n) => n.toFixed(3)).join(', ')}. The remaining 28 right singular vectors form a basis <i>N</i> with <i>CN = 0</i>. The chart adds the 32 terms of each row of <i>C</i> times the selected unit vector. “Shift by one” circularly shifts its channels at fixed length. The separate six-portrait check uses a random orthogonal rotation of the full feature edits.</p>
        <p>We combined <i>N</i> with a depth profile to make a 512 × 28 basis <i>U</i> after sampling. We correct for the original depth sampler with an input basis <i>V</i>. At each eye and the mouth, six actions, two coordinates and a constant form nine localized fields. Relative mouth width adds the 28th. For each spatial position, we overwrite only these modes with the shared code <i>z</i>.</p>
        <div class="lt-eq-wide"><i>f′ = f + V(38z − Vᵀf) / s</i></div>
        <p>Here <i>V = N ⊗ (Tᵀd)</i> uses the depth sampler <i>T</i> and unit depth profile <i>d</i>. The scale <i>s = ‖Tᵀd‖²</i> normalizes the write. We used signal gain 38.</p>
        <div class="lt-eq-wide"><i>K′ = K(I − UUᵀ) + <em>H Uᵀ</em></i></div>
        <p>For each 3 × 3 kernel position, <i>K</i> maps 512 inputs to 256 outputs. The first term preserves its action outside <i>U</i>. <i>H</i> contains the learned reader after folding in the signal and normalization scales. We wrote the sum into the existing kernel. The input-axis update has measured rank ${w.rank}. Its relative residual outside this subspace is ${exp(write.orthogonalResidual)}.</p>
        <p>Each copper line on the W.third ribbon in Fig. 9 matches one basis vector. Line width represents the norm of the projected weight change in 64 groups of filters. The bends are schematic. For the selected direction we show the filter and 3 × 3 position with the largest change in response, computed as the 512 weights dotted with the corresponding column of <i>U</i> before and after editing. The shift control only affects the four sums above. Fig. 10 tests the whole kernel update. ${raw('trace', 'Vectors')} · ${raw('weights', 'Weight statistics')}</p>`,
        next('kernel', 'Undo the kernel in Fig. 10')
      )}`
    );
  }
  // Four rows times one unit vector. The cyclic shift is a deterministic
  // counterfactual with the same norm, separate from the image-level test.
  const pathsFor = (vector) =>
    write.compress.map((row) => {
      const sums = [0];
      for (let j = 0; j < 32; j++) sums.push(sums[j] + row[j] * vector[j]);
      return sums;
    });
  const rotated = (vector) => [vector[vector.length - 1], ...vector.slice(0, -1)];
  function mountWrite(atlas, origin) {
    const dir = $('#lt-direction');
    const controls = all('.lt-controls button');
    dir.value = Math.max(1, atlas.direction + 1);
    let shift = false;
    function paint() {
      const j = +dir.value - 1,
        tag = pad(j + 1);
      const normal = write.directions[j],
        control = rotated(normal);
      const pair = [pathsFor(normal), pathsFor(control)];
      const sums = pair[+shift];
      const norm = Math.hypot(...sums.map((a) => a[32]));
      const amp = Math.max(...pair.flat(2).map(Math.abs));
      const y = (value) => 90 - (77 * value) / amp;
      const x = (i) => 8 + (434 * i) / 32;
      const paths = sums
        .map((row, k) => {
          const d = row.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join('');
          return `<g class="lt-c${k}"><path d="${d}" class="lt-series"/><circle cx="${x(32)}" cy="${y(row[32])}" r="3.2"/></g>`;
        })
        .join('');
      controls.forEach((b, i) => b.setAttribute('aria-pressed', String(!!i === shift)));
      $('#lt-d-index').textContent = tag;
      $('#lt-norm').innerHTML = norm > 0.001 ? norm.toFixed(5) : exp(norm);
      $('#lt-control-text').textContent = shift
        ? 'We shifted the same 32 entries by one channel. The length stays fixed, but the four sums no longer cancel.'
        : 'Each line accumulates one row’s dot product with the chosen direction. All four finish near zero. Try shifting the entries by one channel.';
      const which = shift ? 'shifted' : 'null';
      $('#lt-sums').innerHTML =
        `<div class="lt-sum-axis"><span>+${amp.toFixed(2)}</span><span>0</span><span>−${amp.toFixed(2)}</span></div>
      <svg viewBox="0 0 450 180" preserveAspectRatio="none" role="img" aria-label="Row sums of C times ${which} direction ${tag}. Output norm ${norm.toPrecision(4)}.">
       ${[0, 8, 16, 24, 32].map((m) => `<path class="grid" d="M${x(m)} 13V167"/>`).join('')}
       <path class="grid" d="M8 13H442 M8 167H442"/><path class="lt-zero" d="M8 90H442"/>
       ${paths}</svg><div class="lt-sum-end">${[0, 8, 16, 24, 32].map((m) => `<span>${m}</span>`).join('')}</div>`;
      $('#lt-profile-index').textContent = `v${tag}`;
      const example = write.examples[j];
      $('#lt-tap').innerHTML = `<div><span>Filter ${example.channel} · tap (${example.y}, ${example.x})</span>
         <span>${coefficient(example.before)} <i>→</i> <b>${coefficient(example.after)}</b></span></div>`;
      const profile = w.projected.map((r) => r[j]);
      const strength = $('#lt-strength');
      strength.setAttribute(
        'aria-label',
        `Magnitude of the kernel update projected on the original basis direction ${j + 1}, in 64 filter groups.`
      );
      strength.innerHTML = profile
        .map((v, k) => {
          const h = Math.max(0.6, (31 * v) / 255);
          return `<rect x="${k * 7}" width="5.9" y="${32 - h}" height="${h}" opacity="${0.45 + (0.55 * v) / 255}"/>`;
        })
        .join('');
    }
    dir.oninput = () => {
      paint();
      if (origin === 'map') atlas.select('W', +dir.value - 1);
    };
    controls.forEach(
      (el, i) =>
        (el.onclick = () => {
          shift = !!i;
          paint();
        })
    );
    paint();
  }
  function auditPlate(detector) {
    const labels = { D: 'Detector', F: 'Appearance', M: 'Driver head', W: 'Warping', G: 'Generator' };
    const ways = { D: 'Supervised', F: 'Frozen', M: 'Fit + fold', W: 'Algebra + fit', G: 'Supervised' };
    const total = (o) => Object.values(o).reduce((x, y) => x + y, 0);
    const count = total(w.changed);
    return tab(
      'audit',
      `<div class="lt-layout lt-audit">
      <div class="lt-plot">
        <div class="lp-inspect-box" id="lp-edits"><label for="lp-choose-layer">Browse ${Object.keys(w.edits).length} changed tensors</label>
          <select id="lp-choose-layer"></select><output></output>
          <canvas width="766" height="140" role="img"></canvas>
          <p>L₂ norms of each tensor and the update. The six driver rows change units, so their norms can grow.</p>
        </div>
        <div class="lt-ledger"><div><b>Module</b><b>Method</b><b>Entries changed</b></div>
          ${Object.keys(labels)
            .map(
              (key) =>
                `<div><span><i>${key}</i> ${labels[key]}</span><span>${ways[key]}</span><span>${fmt(w.changed[key])}</span></div>`
            )
            .join('')}
        </div>
        <div class="lt-total"><strong>${((100 * count) / total(w.totals)).toFixed(2)}%</strong> of stored floating-point values changed</div>
      </div><div class="lt-method">
        <h4>What we edited directly</h4>
        <p>We used a language model to design the point test, inspect tensors and implement two algebraic operations. We folded a fitted map into <button data-follow="read" class="lt-text">six rows of M</button> and replaced how one convolution reads <button data-follow="write" class="lt-text">28 directions in W</button>.</p>
        <h4>What required training</h4>
        <p>We trained two SCRFD heads on synthetic faces. We also trained the reader, <code>W.fourth</code> and parts of G, including SPADE conditioning, upsampling and RGB output layers. F stayed frozen.</p>
        ${detector}
        <p class="lt-small">Single-view scores before and after. Dots show the fused landmarks used for alignment.</p>
      </div></div>
      ${foot(
        'Counting changes and checking drift',
        `<p>We compared ${fmt(total(w.totals))} floating-point entries, including biases and buffers. ${fmt(count)} differ. Keys and tensor shapes are unchanged. This percentage measures parameter changes only. The inference path also writes the shared spatial code into the feature volume.</p>
       <p>SCRFD uses the trained stride-16 and stride-32 heads. We require two consistent views above the 0.65 threshold across three scales and their mirrors. The diagram samples ${w.graph.length} matrices and convolution tensors.</p>
       <p>On 15 portraits detected by the original system, unconditional reconstruction with the edited W and G averaged 0.894 SSIM against the original. Restoring W and G brought that figure back to 1.000. ${raw('weights', 'Weight audit')} · ${raw('detection', 'Detection data')}</p>`,
        next('probe', 'Start at the point test')
      )}`
    );
  }
  window.mountLPTrace = ({ api, atlas, detector, layerChooser }) => {
    const panel = $('#panel');
    // The sticky tab bar follows the actual heading height, including wrapped headings.
    const header = $('.panel-title', panel);
    function placeTabs() {
      if (panel.open && panel.classList.contains('lt-panel'))
        panel.style.setProperty('--lt-title', header.getBoundingClientRect().height + 'px');
    }
    new ResizeObserver(placeTabs).observe(header);
    const pointButton = $('#lp-probe-how'),
      moduleButton = $('#lp-edit-how'),
      auditButton = $('[data-note="weights"]');
    const valid = (key) => tabs.some((t) => t[0] === key);
    function open(initial, origin = 'map') {
      api.modal(
        tabs.find((t) => t[0] === initial)[2],
        panelTabs() + probePlate() + readPlate() + writePlate() + auditPlate(detector),
        'lp-modal lt-panel'
      );
      const tablist = all('.lt-tabs button', panel);
      const built = new Set();
      function select(id, focus = true) {
        if (id === 'kernel') {
          api.goTo('fig-kernel');
          return;
        }
        if (!valid(id)) return;
        tabs.forEach(([name, , title], i) => {
          const active = name === id;
          const btn = tablist[i];
          btn.setAttribute('aria-selected', String(active));
          btn.tabIndex = active ? 0 : -1;
          $('#lt-' + name, panel).hidden = !active;
          if (active) $('#modal-title', panel).textContent = title;
        });
        if (!built.has(id)) {
          if (id === 'probe') mountProbe(panel);
          if (id === 'read') mountRead();
          if (id === 'write') mountWrite(atlas, origin);
          if (id === 'audit')
            layerChooser(
              {
                D: 'D.bbox_head.stride_cls.(16, 16).weight',
                G: 'G.conv_img.0.weight',
                M: 'M.detector.fc_exp.weight',
              }[atlas.module]
            );
          built.add(id);
        }
        if (origin === 'map') {
          if (id === 'read') atlas.select('M');
          if (id === 'write') atlas.select('W', +$('#lt-direction').value - 1);
        }
        placeTabs();
        panel.scrollTop = 0;
        if (focus) $('#lt-tab-' + id).focus({ preventScroll: true });
      }
      tablist.forEach((btn, i) => {
        btn.onclick = () => select(btn.dataset.view);
        btn.onkeydown = (e) => {
          const index = {
            Home: 0,
            End: tabs.length - 1,
            ArrowLeft: (i + tabs.length - 1) % tabs.length,
            ArrowRight: (i + 1) % tabs.length,
          }[e.key];
          if (index === undefined) return;
          e.preventDefault();
          select(tabs[index][0]);
        };
      });
      for (const b of all('[data-follow]', panel)) b.onclick = () => select(b.dataset.follow);
      for (const detail of all('.lt-foot details', panel)) {
        detail.addEventListener('toggle', () => {
          if (!detail.open || detail.closest('[hidden]') || !panel.open) return;
          const top = $('.lt-tabs', panel).getBoundingClientRect().bottom + 15;
          const y = detail.getBoundingClientRect().top;
          if (y > top) panel.scrollTop += y - top;
        });
      }
      select(initial, false);
    }
    pointButton.onclick = () => open('probe', 'points');
    moduleButton.onclick = () => open({ M: 'read', W: 'write' }[atlas.module] || 'audit');
    auditButton.onclick = () => open('audit');
    // Links to a plate also select its module on the underlying diagram.
    // Defer until the deck has restored the section (its go() closes dialogs).
    const url = new URL(location.href),
      plate = url.searchParams.get('trace');
    if (valid(plate) && ['#fig-mascots', '#fig-weight-edit'].includes(url.hash)) {
      addEventListener(
        'load',
        () =>
          document.fonts.ready.then(() =>
            requestAnimationFrame(() => {
              if (panel.open || location.hash !== url.hash) return;
              open(plate, url.hash === '#fig-mascots' ? 'points' : 'map');
              const here = new URL(location.href);
              here.searchParams.delete('trace');
              history.replaceState(history.state, '', here);
            })
          ),
        { once: true }
      );
    }
  };
})();
