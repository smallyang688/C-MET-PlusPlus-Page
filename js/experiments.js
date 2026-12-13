/* Audio stability (Fig. 3a). */
(() => {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const pct=x=>100*x+'%';
  const lerp=(a,b,u)=>a+(b-a)*u;
  const clamp=(x,min,max)=>Math.min(max,Math.max(x,min));
  const fmt=(x,k=4)=>x.toFixed(k).replace('-','−');
  function tween(ms){
    let frame=0;
    return paint=>{
      cancelAnimationFrame(frame);
      if(reduced.matches){paint(1);return;}
      const start=performance.now();
      function tick(now){
        const t=clamp((now-start)/ms,0,1);
        paint(1-(1-t)**3);
        if(t<1)frame=requestAnimationFrame(tick);
      }
      frame=requestAnimationFrame(tick);
    };
  }

  function stability(root){
    // Audio feature-space results only. See cmet_pp/track_a/artifacts/shot_curve_feature.json.
    const shots=[1,2,3,5,10];
    const values=[
      [.8649,.9330,.9535,.9743,.9868],
      [.9488,.9701,.9742,.9805,.9843]
    ];
    const x=i=>i/(shots.length-1);
    const y=v=>(1-v)/.15;
    const curves=values.map((row,k)=>{
      const pts=row.map((v,i)=>(x(i)*100)+','+(y(v)*100)).join(' L');
      return `<path class="xp-line-${k}" d="M${pts}"/>`;
    }).join('');
    const dots=values.map((row,k)=>row.map((v,i)=>
      `<i class="xp-dot${k?' xp-b':''}" style="left:${pct(x(i))};top:${pct(y(v))}"></i>`
    ).join('')).join('');
    root.innerHTML=`
      <div class="xp-grid">
        <div>
          <div class="xp-head">
            <strong>Cosine similarity to the class mean direction</strong>
            <span class="xp-legend"><span class="xp-key">Raw</span><span class="xp-key xp-b">ESP</span></span>
          </div>
          <div class="xp-shotbox" aria-hidden="true">
            ${[1,.95,.90,.85].map(v=>`<div class="xp-iy" style="top:${pct(y(v))}"><span>${fmt(v,2)}</span></div>`).join('')}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">${curves}</svg>
            ${dots}
            <i class="xp-guide"></i><i class="xp-dot xp-selected"></i><i class="xp-dot xp-b xp-selected"></i>
            <div class="xp-hit"></div>
          </div>
          <div class="xp-slider">
            <input id="xp-k" type="range" min="0" max="4" step="1" value="0">
            <div class="xp-ticks">${shots.map((n,i)=>`<button type="button" aria-label="Use ${n} ${n===1?'clip':'clips'} per class" style="left:${pct(x(i))}">${n}</button>`).join('')}</div>
          </div>
          <div class="xp-current"><label for="xp-k">Drag to change the shot count</label><output for="xp-k"></output></div>
        </div>
        <div class="xp-note">
          <strong></strong>
          <div class="xp-values">
            <div><span class="xp-key">Raw</span><b></b></div>
            <div><span class="xp-key xp-b">ESP</span><b></b></div>
            <div><span>Difference</span><b></b></div>
          </div>
          <div class="xp-explain">Each trial uses equal numbers of target and neutral clips to estimate the emotion direction.</div>
        </div>
      </div>`;
    const slider=root.querySelector('input'), hit=root.querySelector('.xp-hit');
    const ticks=[...root.querySelectorAll('button')], guide=root.querySelector('.xp-guide');
    const markers=[...root.querySelectorAll('.xp-selected')];
    const nums=root.querySelectorAll('.xp-values b');
    const animate=tween(390);
    let selected=-1, index=0;
    function select(i){
      if(selected===i)return;
      selected=i;
      slider.value=String(i);
      const label=shots[i]+' target + '+shots[i]+' neutral';
      const [a,b]=values.map(row=>row[i]);
      slider.setAttribute('aria-valuetext',label+', raw '+fmt(a)+', ESP '+fmt(b));
      root.querySelector('output').textContent=label;
      ticks.forEach((btn,k)=>btn.setAttribute('aria-pressed',String(k===i)));
      nums[0].textContent=fmt(a);nums[1].textContent=fmt(b);
      nums[2].textContent=(b>a?'+':'')+fmt(b-a);
      root.querySelector('.xp-note strong').textContent=[
        'ESP helps most at one shot','The gap narrows at two shots','ESP still helps at three shots',
        'The estimates converge at five shots','Raw features lead at ten shots'
      ][i];
      const from=index;
      animate(u=>{
        index=lerp(from,i,u);
        const j=Math.min(Math.floor(index),shots.length-2);
        guide.style.left=pct(x(index));
        markers.forEach((dot,k)=>{
          const row=values[k];
          dot.style.left=pct(x(index));
          dot.style.top=pct(y(lerp(row[j],row[j+1],index-j)));
        });
      });
    }
    slider.addEventListener('input',()=>select(Number(slider.value)));
    ticks.forEach((btn,i)=>btn.addEventListener('click',()=>select(i)));
    function scrub(e){
      const r=guide.parentElement.getBoundingClientRect();
      select(clamp(Math.round((e.clientX-r.left)/r.width*(shots.length-1)),0,shots.length-1));
    }
    hit.addEventListener('pointerdown',e=>{hit.setPointerCapture(e.pointerId);scrub(e)});
    hit.addEventListener('pointermove',e=>{if(hit.hasPointerCapture(e.pointerId))scrub(e)});
    select(0);
  }

  const s=document.getElementById('stability');
  if(s)stability(s);
})();
