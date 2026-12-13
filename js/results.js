// Full CREMA-D evaluation, kept separate from the dev300 ablation.
(() => {
  const root = document.querySelector('.results');
  const source = window.KEYNOTE_DATA?.full1546;
  if (!root || !source) return;
  const methods = source.methods;
  const body = root.querySelector('#results-body');
  const buttons = root.querySelectorAll('#result-modes [data-mode]');
  const orig1 = methods.cmet_1shot, orig10 = methods.cmet_10shot;
  const ours1 = methods.cmetpp_final_1shot, ours10 = methods.cmetpp_final_10shot;
  const labels = {ANG:'Anger', DIS:'Disgust', FEA:'Fear', HAP:'Happiness', SAD:'Sadness'};
  const f = (v,n=2) => Number.isFinite(v) ? v.toFixed(n) : '—';
  const signed = val => (val > 0 ? '+' : '−') + f(Math.abs(val));
  const colour = isOurs => isOurs ? 'res-ours' : 'res-old';

  let reference = 10;
  function overall() {
    const rows = [
      [orig1, 'C-MET', 1], [orig10, 'C-MET', 10],
      [ours1, 'C-MET++', 1], [ours10, 'C-MET++', 10]
    ];
    // Grid extends to 60% to give each row an identical, zero-based scale.
    const max = Math.ceil(Math.max(...rows.map(([m])=>m.Acc_emo_overall))/20)*20;
    return `<div class="res-overall">
      <div class="res-bars" data-max="${max}" style="--base:${orig10.Acc_emo_overall/max*100}%">
        ${rows.map(([m,label,shots],i) => `
          <div data-row="${i}" class="res-row ${colour(i>=2)}">
            <div>${label}<span>${shots}-shot</span></div>
            <div class="res-lane"><div class="res-fill" style="width:${m.Acc_emo_overall/max*100}%;--i:${i}"></div></div>
            <strong>${f(m.Acc_emo_overall)}%</strong>
          </div>`).join('')}
        <div class="res-scale">${[0,1,2,3].map(i=>'<span>'+f(max*i/3,0)+'%</span>').join('')}</div>
      </div>
      <div class="res-insight">
        <strong>C-MET++ with one shot</strong>
        <div class="res-sub">Compare against C-MET</div>
        <div class="res-toggle" role="group" aria-label="Choose a C-MET baseline">
          <button type="button" data-base="1">1-shot</button><button type="button" data-base="10">10-shot</button>
        </div>
        <div class="res-equation" aria-live="polite"></div>
        <div class="res-sub">The dashed line marks baseline accuracy.</div>
      </div>
    </div>`;
  }

  function compare(n) {
    reference = n;
    const base = n===1 ? orig1 : orig10;
    const rate = base.Acc_emo_overall;
    const ours = ours1.Acc_emo_overall;
    const bars = body.querySelector('.res-bars');
    bars.style.setProperty('--base', (rate / +bars.dataset.max * 100) + '%');
    body.querySelectorAll('[data-base]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.base === n));
    body.querySelectorAll('[data-row]').forEach(row => row.classList.toggle('res-mark', +row.dataset.row === (n===1?0:1) || row.dataset.row==='2'));
    body.querySelector('.res-equation').innerHTML = `<span>${f(ours)}%</span> − ${f(rate)}%<br><b>${signed(ours-rate)}</b> <span class="res-units">percentage points</span>`;
  }

  function emotions() {
    return `<div class="res-breakdown">
      <div class="res-legend">
        <span class="res-old">C-MET</span>
        <span class="res-ours">C-MET++</span>
        <span>10-shot for both</span>
      </div>
      <div class="res-duels">
        ${Object.entries(labels).map(([code,name],i)=>{
          const before = orig10.Acc_emo_per_class[code];
          const after = ours10.Acc_emo_per_class[code];
          const delta = after-before;
          return `<div class="res-duel">
            <div>${name}</div>
            <div class="res-pair">
              ${[before,after].map((score,k)=>`<div class="${colour(k)}">
                <div class="res-fill" style="width:${score}%;--i:${i}">
                  <span>${f(score)}%</span>
                </div></div>`).join('')}
            </div>
            <div class="res-diff ${delta<0?'res-drop':''}">${signed(delta)}<span title="percentage points"> pp</span></div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }

  function table() {
    const rows = [
      ['Real video', source.gt_upper_bound],
      ['Neutral reconstruction', methods.edtalk_neu],
      ['C-MET', orig1, 1],
      ['C-MET', orig10, 10],
      ['Post-processing', methods.trackB_10shot_noft, 10],
      ['C-MET++', ours1, 1],
      ['C-MET++', ours10, 10]
    ];
    return `<div class="res-scroll" tabindex="0" aria-label="Full benchmark results. Scroll horizontally to see all metrics."><table>
      <thead><tr><th scope="col">Method</th><th scope="col">Accuracy ↑</th>
      ${Object.values(labels).map(k=>`<th scope="col">${k}</th>`).join('')}
      <th scope="col">FID ↓</th><th scope="col">FVD-R3D18 ↓</th>
      <th scope="col">Jitter ↓</th><th scope="col">Prosody r ↑</th></tr></thead>
      <tbody>${rows.map(([name,m,k])=>`<tr class="${m===ours1||m===ours10?'res-best':''}">
        <th scope="row">${name}${k?`<span class="res-shot">${k}-shot</span>`:''}</th><td>${f(m.Acc_emo_overall)}%</td>
        ${Object.keys(labels).map(k=>`<td>${f(m.Acc_emo_per_class[k])}%</td>`).join('')}
        <td>${f(m.FID)}</td><td>${f(m.FVD_R3D18)}</td>
        <td>${f(m.Temporal_Jitter_Acc,3)}</td><td>${f(m.Mean_Prosody_Corr,3)}</td>
      </tr>`).join('')}</tbody>
    </table></div>`;
  }
  const views = {score:overall, class:emotions, table};
  function show(mode) {
    buttons.forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.mode === mode));
    body.innerHTML = views[mode]();
    root.dataset.mode = mode;
    if(mode==='score') {
      compare(reference);
      body.querySelectorAll('[data-base]').forEach(b=>b.addEventListener('click',()=>compare(+b.dataset.base)));
    }
  }
  buttons.forEach(btn=>btn.addEventListener('click',()=>show(btn.dataset.mode)));
  let visited = false;
  document.addEventListener('scenechange',()=>{
    if(visited || !root.closest('.scene.live')) return;
    visited = true;
    if (root.dataset.mode !== 'table') show(root.dataset.mode);
  });
  show('score');
})();
