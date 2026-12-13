/* Extra article figures: audio stability (3a) and expression retention (5a). */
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
            <strong>与类平均方向的余弦相似度</strong>
            <span class="xp-legend"><span class="xp-key">原始</span><span class="xp-key xp-b">ESP 提纯</span></span>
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
            <div class="xp-ticks">${shots.map((n,i)=>`<button type="button" aria-label="各抽 ${n} 条参考" style="left:${pct(x(i))}">${n}</button>`).join('')}</div>
          </div>
          <div class="xp-current"><label for="xp-k">拖动滑块，改变参考条数</label><output for="xp-k"></output></div>
        </div>
        <div class="xp-note">
          <strong></strong>
          <div class="xp-values">
            <div><span class="xp-key">原始</span><b></b></div>
            <div><span class="xp-key xp-b">ESP 提纯</span><b></b></div>
            <div><span>差值</span><b></b></div>
          </div>
          <div class="xp-explain">每次各抽同样多的目标语音和中性语音，比较两种方法得到的情绪方向。</div>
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
      const label='目标和中性各 '+shots[i]+' 条';
      const [a,b]=values.map(row=>row[i]);
      slider.setAttribute('aria-valuetext',label+'，原始 '+fmt(a)+'，ESP '+fmt(b));
      root.querySelector('output').textContent=label;
      ticks.forEach((btn,k)=>btn.setAttribute('aria-pressed',String(k===i)));
      nums[0].textContent=fmt(a);nums[1].textContent=fmt(b);
      nums[2].textContent=(b>a?'+':'')+fmt(b-a);
      root.querySelector('.xp-note strong').textContent=[
        '单条参考的增益最大','两条参考，差距缩小','三条参考，提纯仍有帮助',
        '五条参考，两者趋近','十条参考，原始略高'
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

  function retention(root,data){
    const words={
      angry:'愤怒',contempt:'轻蔑',disgusted:'厌恶',fear:'恐惧',happy:'开心',sad:'悲伤',surprised:'惊讶',
      sarcastic:'讽刺',charismatic:'魅力',empathetic:'共情',envious:'嫉妒',romantic:'浪漫',desirous:'渴望'
    };
    const basic=data.basic_emotions, keys=data.ood_order.filter(k=>data.ood_emotions[k]);
    const ticks=[-.5,0,.5,1];
    const x=value=>pct((value+.5)/1.5);
    root.innerHTML=`
      <div class="seg" role="group" aria-label="选择一种扩展语气">
        ${keys.map(k=>`<button type="button" lang="zh" title="${k}">${words[k]}</button>`).join('')}
      </div>
      <div class="xp-grid">
        <div class="xp-matrix" role="table" aria-label="与七种基本表情的余弦相似度">
          <div class="xp-row" role="row">
            <span role="columnheader">表情</span>
            <div class="xp-scale" aria-hidden="true">${ticks.map(t=>`<i style="left:${x(t)}">${t===0?'0':fmt(t,1)}</i>`).join('')}</div>
            <span class="xp-key" role="columnheader">微调前</span>
            <span class="xp-key xp-b" role="columnheader">微调后</span>
          </div>
          ${basic.map(k=>`<div class="xp-row" role="row">
            <span role="rowheader">${words[k]}</span>
            <div class="xp-lane" aria-hidden="true">
              ${ticks.map(t=>`<i style="left:${x(t)}"></i>`).join('')}
              <div class="xp-bar"></div>
              <div class="xp-mark"></div><div class="xp-mark xp-b"></div>
            </div>
            <output role="cell"></output><output role="cell"></output>
          </div>`).join('')}
        </div>
        <div class="xp-note">
          <div class="xp-ret-value">
            <span>微调前后的方向余弦</span>
            <strong class="xp-score"></strong>
          </div>
          <svg class="xp-angle" viewBox="0 0 230 66" aria-hidden="true">
            <path class="xp-wedge" fill="var(--blue)" opacity=".09"/>
            <g stroke-width="1.75" fill="none">
              <path d="M7 45H219M212 41L219 45L212 49" stroke="var(--violet)"/>
              <g class="xp-arm" stroke="var(--blue)"><path d="M7 45H219M212 41L219 45L212 49"/></g>
            </g>
            <circle cx="7" cy="45" r="3" fill="var(--ink)"/>
            <text x="8" y="24" fill="var(--sub)" font-family="var(--mono)" font-size="13"></text>
            <text x="170" y="12" fill="var(--blue)" font-family="var(--sans)" font-size="12" text-anchor="end">微调后</text>
            <text x="219" y="63" fill="var(--violet)" font-family="var(--sans)" font-size="12" text-anchor="end">微调前</text>
          </svg>
          <div class="xp-explain" aria-live="polite"></div>
        </div>
      </div>`;
    const buttons=[...root.querySelectorAll('button')];
    const rows=[...root.querySelectorAll('.xp-lane')].map(lane=>({
      row:lane.parentElement,marks:lane.querySelectorAll('.xp-mark'),
      bar:lane.querySelector('.xp-bar'),nums:lane.parentElement.querySelectorAll('output')
    }));
    const arm=root.querySelector('.xp-arm'), wedge=root.querySelector('.xp-wedge');
    const angleLabel=root.querySelector('.xp-angle text');
    const anim=tween(540);
    let selected=null, current, currentAngle;
    function select(j){
      if(j===selected)return;
      const first=selected===null;
      selected=j;
      const key=keys[j], d=data.ood_emotions[key], cosine=d.b3_retention_cos;
      const target=basic.map(k=>[d.visual_sims_vanilla[k],d.visual_sims_cmetpp[k]]);
      const angle=Math.acos(cosine)*180/Math.PI;
      const sorted=basic.slice().sort((a,b)=>d.visual_sims_cmetpp[b]-d.visual_sims_cmetpp[a]);
      root.querySelector('.xp-score').textContent=fmt(cosine);
      root.querySelector('.xp-explain').textContent=`微调后，“${words[key]}”与${words[sorted[0]]}、${words[sorted[1]]}的方向最接近。两根箭头表示“${words[key]}”本身在微调前后的方向，夹角约 ${fmt(angle,1)}°。`;
      buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===j)));
      rows.forEach(({row,nums},i)=>{
        row.classList.toggle('xp-best',basic[i]===sorted[0]);
        nums.forEach((el,k)=>{el.textContent=fmt(target[i][k]);});
      });
      const from=current, initial=currentAngle;
      function paint(u){
        current=target.map((pair,i)=>pair.map((v,k)=>u===1?v:lerp(from[i][k],v,u)));
        currentAngle=u===1?angle:lerp(initial,angle,u);
        current.forEach(([a,b],i)=>{
          const {bar,marks}=rows[i];
          marks[0].style.left=x(a);marks[1].style.left=x(b);
          bar.style.left=x(Math.min(a,b));bar.style.width=pct(Math.abs(a-b)/1.5);
        });
        const theta=currentAngle*Math.PI/180;
        arm.setAttribute('transform',`rotate(${-currentAngle} 7 45)`);
        wedge.setAttribute('d',`M7 45H219L${7+212*Math.cos(theta)} ${45-212*Math.sin(theta)}Z`);
        angleLabel.textContent=fmt(currentAngle,1)+'°';
      }
      if(first)paint(1);else anim(paint);
    }
    buttons.forEach((btn,i)=>btn.addEventListener('click',()=>select(i)));
    select(0);
  }

  const s=document.getElementById('stability'), r=document.getElementById('retention');
  if(s)stability(s);
  if(r&&window.KEYNOTE_DATA?.zeroshot_anatomy)retention(r,window.KEYNOTE_DATA.zeroshot_anatomy);
})();
