/* Emotion edit in the local 2D plane. Only the original angle and lengths are
   measured. The two later vectors illustrate the operations, not projections. */
(() => {
  const root = document.getElementById('geometry-viz');
  if (!root) return;

  // Acc_emo_overall in cmet_pp/runs/{cmet_10shot,trackB_10shot_opt,
  // cmetpp_final_10shot}/summary.json (dev300, not the 1,546-pair table).
  const steps = [
    ['原始预测', '方向偏了，幅度也过大', '愤怒的预测方向与演员的实际变化几乎垂直，预测幅度约为真实幅度的 2.2 倍。', 44.00, 'C-MET'],
    ['缩短', '更接近中性，仍不像愤怒', '只做平滑和幅度约束，表情更稳。可箭头缩短以后，方向依然偏离目标。', 37.33, '仅后处理'],
    ['转向', '让连接器重新学会方向', '用表情峰值帧同时校准方向和幅度，再通过知识蒸馏保留模型对复杂语气的响应。', 55.33, 'C-MET++']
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
  const ticks = Array.from({length:81}, (_,i)=>{
    const angle = -180 + i*2.25;
    return 'M' + at(angle,i%5 ? 269 : 262) + 'L' + at(angle,273);
  }).join(' ');
  root.innerHTML = `
  <div class="geo-plot">
    <svg viewBox="0 0 656 406" role="img" aria-label="愤怒表情的变化方向示意图。青色代表真实变化，紫色代表模型预测。">
      <defs>
        <pattern id="geo-grid" width="32" height="32" patternUnits="userSpaceOnUse" x="22" y="26">
          <path d="M32 0H0V32" stroke="#9db9df" stroke-opacity=".16" fill="none"/>
          <circle r="1.6" fill="#a1e4fe" opacity=".25"/>
        </pattern>
        <radialGradient id="geo-falloff">
          <stop offset=".3" stop-color="white"/><stop offset="1" stop-color="black"/>
        </radialGradient>
        <mask id="geo-mask"><rect width="656" height="406" fill="url(#geo-falloff)"/></mask>
        <radialGradient id="geo-sweep" cx="0" cy="0" r="245" gradientUnits="userSpaceOnUse"
            gradientTransform="translate(246 314)">
          <stop stop-color="var(--purple)" stop-opacity=".68"/><stop offset="1" stop-color="var(--purple)" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="geo-glow">
          <stop stop-color="var(--purple)" stop-opacity=".35"/><stop offset="1" stop-color="var(--purple)" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="656" height="406" fill="url(#geo-grid)" mask="url(#geo-mask)"/>
      <g stroke="#7494b5" fill="none">
        <path d="M12 314 H640 M246 16 V389" stroke-opacity=".35" stroke-dasharray="2 5"/>
        <path d="${ticks}" stroke-opacity=".43"/>
        <path d="${arc(-177,-2,222)} ${arc(-179,-1,146)}" stroke-opacity=".33" stroke-dasharray="4 6"/>
      </g>
      <g class="geo-angle">
        <path d="${arc(gt,first,245)} L${origin} Z" fill="url(#geo-sweep)" opacity=".52"/>
        <path d="${arc(gt,first,76)}" stroke="#d5d4fc" stroke-width="1.8" fill="none"/>
        <text x="270" y="205" text-anchor="middle" fill="white" font-size="27" font-weight="600" class="geo-digits">86.7°</text>
      </g>
      <g class="geo-trace" fill="var(--purple)">
        <path d="${arrow(...states[0])}" stroke="currentColor" stroke-width="2" stroke-dasharray="5 7"/>
        <path d="${triangle}" transform="${head(...states[0])}"/>
        <text x="517" y="113" font-size="18">原始预测</text>
      </g>
      <g fill="var(--cyan)">
        <path d="${arrow(gt,gtLength)}" class="geo-beam" stroke="var(--cyan)"/>
        <path d="${triangle}" transform="${head(gt,gtLength)}"/>
        <text x="146" y="168" font-size="22" text-anchor="end" font-weight="600">真实愤怒</text>
        <text x="145" y="194" font-size="18" class="geo-digits" text-anchor="end">2.12</text>
      </g>
      <g fill="var(--purple)">
        <path class="geo-drift" stroke="var(--purple)" stroke-width="2" stroke-dasharray="4 6" fill="none"/>
        <path class="geo-pred geo-beam" stroke="var(--purple)"/>
        <path class="geo-tip" d="${triangle}"/>
        <circle class="geo-flare" r="50" fill="url(#geo-glow)"/>
        <g class="geo-tag">
          <text font-size="22" font-weight="600" class="geo-pred-label"></text>
          <text class="geo-digits geo-norm" y="25" font-size="18">4.58</text>
        </g>
      </g>
      <circle cx="246" cy="314" r="14" fill="#060910" stroke="#94a9c1"/>
      <circle cx="246" cy="314" r="6" fill="white"/>
      <text x="246" y="356" font-size="20" fill="#eef6ff" text-anchor="middle">中性脸</text>
    </svg>
    <div class="geo-caption">愤怒样本 · 10 维表情变化的二维示意</div>
  </div>
  <div class="geo-panel">
    <div role="group" aria-label="查看三个处理阶段" class="geo-actions">${steps.map(([name],i) =>
      '<button type="button"><span>' + ['①','②','③'][i] + '</span>' + name + '</button>').join('')}
    </div>
    <div class="geo-note" aria-live="polite" aria-atomic="true">
      <div class="geo-head"></div><div class="geo-copy"></div>
    </div>
    <div class="geo-result">
      <div class="geo-scope">五类情绪准确率 <span>开发集 300 对 · 10-shot</span></div>
      <div class="geo-readout"><strong class="geo-value"></strong><span class="geo-method"></span></div>
    </div>
  </div>`;
  const el = cls => root.querySelector('.geo-' + cls);
  const buttons = Array.from(el('actions').children);
  const coords = (e,xy) => e.setAttribute('transform', 'translate(' + xy + ')');
  let frame = 0;
  let current = {a: first, r: 0, value: 0};
  function render({a, r, value}, stage, progress) {
    el('pred').setAttribute('d', arrow(a,r));
    el('tip').setAttribute('transform',head(a,r));
    const point = at(a,r);
    el('flare').setAttribute('cx',point[0]);
    el('flare').setAttribute('cy',point[1]);
    const label = el('tag');
    coords(label,[point[0]+12,point[1]+(stage === 2 ? 27 : -16)]);
    label.style.opacity = Math.max(0, 2*progress-1);
    el('angle').style.opacity = Math.min(1, Math.max(0, (a-gt-12)/65));
    el('drift').setAttribute('d', stage===3 ? arc(a,first,160) : '');
    el('value').textContent = value.toFixed(2) + '%';
  }

  function setStage(n, enter = false) {
    if (!steps[n-1]) return;
    cancelAnimationFrame(frame);
    const [, title, text, score, method] = steps[n-1];
    const [a, r] = states[n-1];
    const from = enter ? {a:first, r:0, value:score} : {...current};
    const t0 = performance.now();
    root.dataset.stage = n;
    buttons.forEach((b,i) => b.setAttribute('aria-pressed',n===i+1));
    el('head').textContent = title;
    el('copy').textContent = text;
    el('method').textContent = method;
    el('pred-label').textContent = ['原始预测','缩短后','微调后'][n-1];
    if (!reduceMotion.matches) {
      el('note').animate([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],{duration:420,easing:'ease-out'});
    }
    const draw = time => {
      const raw = reduceMotion.matches ? 1 : Math.max(0, Math.min(1,(time-t0)/(n===3 ? 1100 : 820)));
      const t = raw*raw*(3-2*raw);
      current = {a:from.a+(a-from.a)*t,r:from.r+(r-from.r)*t,value:from.value+(score-from.value)*t};
      render(current, n, t);
      if(raw < 1) frame = requestAnimationFrame(draw);
    };
    draw(t0);
  }
  root.setStage = setStage;
  buttons.forEach((btn,i)=>btn.addEventListener('click',()=>setStage(i+1,i===0)));
  document.addEventListener('scenechange', e=>{
    if(e.detail.index === 5) setStage(1,true);
    else cancelAnimationFrame(frame);
  });
  setStage(1,true);
})();
