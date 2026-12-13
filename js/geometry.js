/* Emotion edit in the local 2D plane. Only the original angle and lengths are
   measured. The two later vectors illustrate the operations, not projections. */
(() => {
  const root = document.getElementById('geometry-viz');
  if (!root) return;

  // Acc_emo_overall in cmet_pp/runs/{cmet_10shot,trackB_10shot_opt,
  // cmetpp_final_10shot}/summary.json (dev300, not the 1,546-pair table).
  const steps = [
    ['Predict', 'Too far in the wrong direction', 'For anger, the two vectors are nearly perpendicular. C-MET predicts 2.2 times the observed change.', 44.00, 'C-MET'],
    ['Shrink', 'Closer to neutral', 'Smoothing and limiting the motion reduce jitter. The shorter arrow still points away from the target.', 37.33, 'Post-processing'],
    ['Realign', 'Retrain the connector', 'Peak frames teach direction and magnitude. Distillation helps preserve the response to subtle tones.', 55.33, 'C-MET++']
  ];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const angleRad = d => d * Math.PI / 180;
  const origin = [246, 314];
  const at = (a, r) => [origin[0] + r * Math.cos(angleRad(a)), origin[1] + r * Math.sin(angleRad(a))];
  const arc = (a, b, r) => 'M' + at(a,r) + ' A' + r + ' ' + r + ' 0 0 1 ' + at(b,r);
  const gt = -123, gtLength = 146;
  const first = gt + 86.7;
  const states = [[first, gtLength * 4.58 / 2.12], [first, 135], [gt + 9, 168]];
  const arrow = (a,r) => 'M' + origin + ' L' + at(a,r);
  const head = (a,r) => 'translate(' + at(a,r) + ') rotate(' + a + ')';
  const triangle = 'M0 0 L-22 -8 L-17 0 L-22 8Z';
  root.innerHTML = `
  <div class="geo-top">
    <div role="group" aria-label="Choose a stage" class="geo-actions">${steps.map(([name],i) =>
      '<button type="button"><span>' + (i+1) + '</span>' + name + '</button>').join('')}
    </div>
    <button type="button" class="geo-replay" aria-label="Replay this step">
      <svg width="15" height="15" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65"><path d="M4 3V8H9 M4 8A6.5 6.5 0 1 1 4 13"/></svg><span>Replay</span>
    </button>
  </div>
  <div class="geo-plot">
    <svg viewBox="10 34 620 340" role="img" aria-label="Anger in expression space. Blue shows the target direction. Purple shows the prediction.">
      <defs>
        <pattern id="geo-grid" width="69" height="69" patternUnits="userSpaceOnUse" x="39" y="38">
          <path d="M69 0H0V69" stroke="var(--rule)" fill="none" stroke-width="1.4"/>
        </pattern>
      </defs>
      <rect width="615" x="18" y="40" height="303" fill="url(#geo-grid)"/>
      <line x1="29" x2="608" y1="314" y2="314" stroke="var(--rule)" stroke-width="1.5"/>
      <g class="geo-angle">
        <path d="${arc(gt,first,76)} L${origin} Z" fill="var(--violet)" opacity=".08"/>
        <path d="${arc(gt,first,76)}" stroke="var(--sub)" stroke-width="1.7" fill="none"/>
        <text x="263" y="203" text-anchor="middle" fill="var(--ink)" class="geo-math" font-size="27">θ ≈ 86.7°</text>
      </g>
      <g class="geo-trace" fill="var(--sub)">
        <path d="${arrow(...states[0])}" stroke="var(--sub)" stroke-width="2" stroke-dasharray="5 7"/>
        <path d="${triangle}" transform="${head(...states[0])}"/>
        <text x="517" y="113" font-size="19">Original</text>
      </g>
      <g fill="var(--blue)">
        <path d="${arrow(gt,gtLength)}" class="geo-beam" stroke="var(--blue)"/>
        <path d="${triangle}" transform="${head(gt,gtLength)}"/>
        <text x="149" y="172" font-size="22" text-anchor="end" font-weight="600">Target</text>
        <text x="149" y="205" font-size="23" class="geo-math" text-anchor="end">‖Δv‖ = 2.12</text>
      </g>
      <g fill="var(--violet)">
        <path class="geo-drift" stroke="var(--violet)" stroke-width="1.9" stroke-dasharray="4 6" fill="none"/>
        <path class="geo-pred geo-beam" stroke="var(--violet)"/>
        <path class="geo-tip" d="${triangle}"/>
        <g class="geo-tag">
          <text font-size="22" font-weight="600" class="geo-pred-label"></text>
          <text class="geo-math geo-norm" x="-4" y="32" font-size="23">‖Δv̂‖ = 4.58</text>
        </g>
      </g>
      <circle cx="246" cy="314" r="8" fill="var(--ink)" stroke="var(--paper)" stroke-width="3"/>
      <text x="246" y="352" font-size="20" fill="var(--sub)" text-anchor="middle">Neutral face</text>
    </svg>
    <div class="geo-caption">Anger in 2D · Steps 2 and 3 are schematic</div>
  </div>
  <div class="geo-panel">
    <div class="geo-note" aria-live="polite" aria-atomic="true">
      <div class="geo-head"></div><div class="geo-copy"></div>
    </div>
    <div class="geo-result">
      <div class="geo-scope">5-class accuracy <span>300 dev pairs · 10-shot</span></div>
      ${steps.map(([,,,,method], i) => `<div class="geo-row"><span>${method}</span><div><i style="width:${steps[i][3]}%"></i></div><b>${steps[i][3].toFixed(2)}%</b></div>`).join('')}
    </div>
  </div>`;
  const el = cls => root.querySelector('.geo-' + cls);
  const buttons = Array.from(el('actions').children);
  const coords = (e,xy) => e.setAttribute('transform', 'translate(' + xy + ')');
  let frame = 0;
  let current = {a: first, r: 0};
  function render({a, r}, stage, progress) {
    el('pred').setAttribute('d', arrow(a,r));
    el('tip').setAttribute('transform',head(a,r));
    const point = at(a,r);
    const label = el('tag');
    coords(label,[point[0]+12,point[1]+(stage === 2 ? 27 : -16)]);
    label.style.opacity = Math.max(0, 2*progress-1);
    el('angle').style.opacity = Math.min(1, Math.max(0, (a-gt-12)/65));
    el('drift').setAttribute('d', stage===3 ? arc(a,first,160) : '');
  }

  function setStage(n, enter = false) {
    if (!steps[n-1]) return;
    cancelAnimationFrame(frame);
    const [, title, text] = steps[n-1];
    const [a, r] = states[n-1];
    const from = enter ? (n===1 ? {a:first,r:0} : {a:states[n-2][0],r:states[n-2][1]}) : {...current};
    const t0 = performance.now();
    root.dataset.stage = n;
    buttons.forEach((b,i) => b.setAttribute('aria-pressed',n===i+1));
    el('head').textContent = title;
    el('copy').textContent = text;
    root.querySelectorAll('.geo-row').forEach((row,i)=>row.classList.toggle('is-current',n===i+1));
    el('pred-label').textContent = ['Predicted','Shortened','Fine-tuned'][n-1];
    if (!reduceMotion.matches) {
      el('note').animate([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],{duration:420,easing:'ease-out'});
    }
    const draw = time => {
      const raw = reduceMotion.matches ? 1 : Math.max(0, Math.min(1,(time-t0)/(n===3 ? 1100 : 820)));
      const t = raw*raw*(3-2*raw);
      current = {a:from.a+(a-from.a)*t,r:from.r+(r-from.r)*t};
      render(current, n, t);
      if(raw < 1) frame = requestAnimationFrame(draw);
    };
    draw(t0);
  }
  root.setStage = setStage;
  buttons.forEach((btn,i)=>btn.addEventListener('click',()=>setStage(i+1,i===0)));
  const replay = () => setStage(Number(root.dataset.stage),true);
  el('replay').addEventListener('click',replay);
  let visited = false;
  document.addEventListener('scenechange', e=>{
    if (e.detail.index !== 5 || visited) return;
    visited = true;
    replay();
  });
  setStage(1,true);
})();
