(()=>{
  const esp = document.getElementById('esp-viz');
  const rhythm = document.getElementById('prosody-viz');
  if (!esp || !rhythm || !window.KEYNOTE_DATA) return;
  const {umap: {points, metrics}, prosody: P, full1546: {methods}} = window.KEYNOTE_DATA;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const classes = {
    ANG: ['Anger', '--anger'], DIS: ['Disgust', '--disgust'], FEA: ['Fear', '--violet'],
    HAP: ['Happiness', '--happy'], SAD: ['Sadness', '--blue']
  };
  const before = metrics.emotion_silhouette_raw, after = metrics.emotion_silhouette_esp;
  // Development set, not the held-out test aggregate. See runs/{cmet_1shot,trackA_1shot}/summary.json.
  const rawCount = 109, newCount = 113, total = 300;
  const plot = (label, attrs) => `<div class="sig-plot"><canvas aria-label="${label}" ${attrs}></canvas><div class="sig-tip" hidden></div></div>`;
  esp.innerHTML = `<div class="sig-stage">
    <div class="sig-graph">
      <div class="sig-head">
        <div class="sig-legend" role="group" aria-label="Select an emotion to highlight it. Select it again to clear.">
          ${Object.entries(classes).map(([key,[name,color]])=>`<button type="button" class="sig-key" data-key="${key}" style="--color:var(${color})" aria-pressed="false">${name}</button>`).join('')}
        </div>
        <button type="button" class="sig-switch" id="esp-toggle" role="switch" aria-checked="false" aria-label="Enable Emotion Subspace Purification">
          ESP<i aria-hidden="true"></i>
        </button>
      </div>
      ${plot('UMAP projection of one-shot speech vectors for five emotions','role="img"')}
      <div class="sig-foot"><span id="sig-sample"></span><span>Select a dot to track a clip</span></div>
    </div>
    <div class="sig-rail">
      <div>
        <div class="sig-title">Audio silhouette score ↑</div>
        <div class="sig-note">Cosine distance in feature space</div>
        <output id="esp-score" for="esp-toggle"></output>
        <div class="sig-meter" style="--raw:${before*100}%" aria-hidden="true"><i></i></div>
        <div class="sig-scale" aria-hidden="true"><span>0</span><span>0.5</span><span>1</span></div>
      </div>
      <div>
        <div class="sig-title">Correct video labels</div>
        <div class="sig-note">Dev set · 1-shot · ${total} pairs</div>
        <output id="esp-video" for="esp-toggle"></output>
        <div class="sig-counts" aria-hidden="true">${Array.from({length:total},(_,i)=>`<i${i<rawCount?' class="sig-correct"':''}></i>`).join('')}</div>
        <div class="sig-note" id="esp-outcome"></div>
      </div>
    </div>
  </div>`;

  function correlation(label, value) {
    const left = value < 0;
    return `<div class="sig-between"><span>${label}</span><span class="sig-number" style="color:var(${left?'--orange':'--blue'})">${left?'−':'+'}${Math.abs(value).toFixed(2)}</span></div>
      <div class="sig-corr" aria-hidden="true"><i class="${left?'sig-left':''}" style="--ratio:${Math.abs(value)}"></i></div>`;
  }
  function aggregate(label, key, format, color) {
    return `<div class="sig-compare"><span>${label}</span>
      <div class="sig-number">${format(methods.cmet_10shot[key])}</div><div class="sig-arrow">→</div>
      <div class="sig-number" style="color:var(${color})">${format(methods.trackB_10shot_noft[key])}</div>
    </div>`;
  }
  rhythm.innerHTML = `<div class="sig-stage">
    <div class="sig-graph">
      <div class="sig-head">
        <div class="sig-legend">
          <span class="sig-audio">Speech stress</span>
          <span class="sig-stroke sig-prev">C-MET</span>
          <span class="sig-stroke">Gated</span>
        </div>
        <button type="button" id="rhythm-toggle" class="sig-button"></button>
      </div>
      ${plot('Drag or use the arrow keys to compare speech stress and expression intensity',`tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="${P.num_frames-1}"`)}
      <div class="sig-foot"><span>Normalized separately<span class="sig-pc"> · Drag to inspect a frame</span></span>
        <span class="sig-mono"><span id="rhythm-time"></span> / ${(P.num_frames/P.fps).toFixed(2)} s</span></div>
    </div>
    <div class="sig-rail">
      <div class="sig-r">
        <div class="sig-title">Prosody vs. expression</div>
        <div class="sig-note">One clip · Pearson’s r</div>
        ${correlation('C-MET',P.pearson_r_vanilla)}
        ${correlation('Gated',P.pearson_r_cmetpp)}
        <div class="sig-scale" aria-hidden="true"><span>−1</span><span>0</span><span>+1</span></div>
      </div>
      <div>
        <div class="sig-title">C-MET → Post-processing</div>
        <div class="sig-note">Full set · 10-shot · 1,546 pairs</div>
        ${aggregate('Temporal jitter ↓','Temporal_Jitter_Acc', n=>n.toFixed(4),'--blue')}
        ${aggregate('Emotion accuracy ↑','Acc_emo_overall', n=>n.toFixed(2)+'%','--orange')}
      </div>
    </div>
  </div>`;

  const clamp = t=>Math.max(0,Math.min(t,1));
  const lerp = (a,b,t)=>a+(b-a)*t;
  const ease = t=>t*t*(3-2*t);
  function normalize(a) {
    const min=Math.min(...a), range=Math.max(...a)-min;
    return a.map(x=>(x-min)/(range||1));
  }
  function surface(root) {
    const canvas=root.querySelector('canvas'), ctx=canvas.getContext('2d'), tip=root.querySelector('.sig-tip');
    return {canvas,ctx,tip,w:0,h:0,
      fit(){
        const dpr=Math.min(2,window.devicePixelRatio||1);
        this.w=canvas.clientWidth; this.h=canvas.clientHeight;
        if(!this.w||!this.h)return;
        canvas.width=this.w*dpr; canvas.height=this.h*dpr;
        ctx.setTransform(dpr,0,0,dpr,0,0);
      },
      position(e){
        const r=canvas.getBoundingClientRect();
        return [(e.clientX-r.left)*this.w/r.width,(e.clientY-r.top)*this.h/r.height];
      },
      show(x,y,html){
        tip.innerHTML=html; tip.hidden=false;
        const left=x+12+tip.offsetWidth>this.w?x-12-tip.offsetWidth:x+12;
        tip.style.left=Math.max(0,Math.min(this.w-tip.offsetWidth,left))+'px';
        tip.style.top=Math.max(0,Math.min(this.h-tip.offsetHeight,y-tip.offsetHeight/2))+'px';
      }
    };
  }
  function line(c,x,y,x2,y2,color,width=1) {
    c.strokeStyle=color;c.lineWidth=width;
    c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();
  }
  function dot(c,x,y,r,color,outline,stroke=.8) {
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
    c.strokeStyle=outline;c.lineWidth=stroke;c.stroke();
  }
  const cloud=surface(esp), wave=surface(rhythm);
  let ink,sub,grid,bar,paper,blue,orange,mono,sans,colors;
  function palette() {
    const props = getComputedStyle(esp.querySelector('.sig-stage'));
    const read = name=>props.getPropertyValue(name).trim();
    // Resolve color-mix() against the page background, including in dark mode.
    ink=read('--ink'); sub=read('--sub'); paper=read('--paper');
    blue=read('--blue'); orange=read('--orange'); mono=read('--mono'); sans=read('--sans');
    grid=read('--sig-grid'); bar=read('--sig-bar');
    colors=Object.fromEntries(Object.entries(classes).map(([k,[,v]])=>[k,read(v)]));
  }

  const onBtn=esp.querySelector('#esp-toggle'), keys=Array.from(esp.querySelectorAll('.sig-key'));
  const cells=esp.querySelectorAll('.sig-counts i');
  const x1=normalize(points.map(p=>p.raw_x)), y1=normalize(points.map(p=>p.raw_y));
  const x2=normalize(points.map(p=>p.esp_x)), y2=normalize(points.map(p=>p.esp_y));
  const dots=points.map((d,i)=>({d,i,x:0,y:0}));
  let espOn=false, mix=0, cloudFrame=0, fixed='', hover='', focusDot=null, pinned=null;
  let scene=0;
  function drawCloud() {
    const {ctx:c,w,h}=cloud; if(!w||!h)return;
    c.clearRect(0,0,w,h);
    const small=w<450, radius=Math.min(5.8,Math.max(3.4,w/126));
    const left=small?22:26, bottom=h-21, pad=radius*2.7;
    c.font=`${small?10:12}px ${mono}`; c.fillStyle=sub; c.textAlign='left';
    c.fillText('UMAP 1 →',left+3,h-3);
    c.save();c.translate(left-8,bottom-3);c.rotate(-Math.PI/2);c.fillText('UMAP 2 →',0,0);c.restore();
    line(c,left,.5,left,bottom,grid);
    line(c,left,bottom,w,bottom,grid);
    const selected=hover||fixed;
    for(const p of dots){
      const {i,d}=p;
      p.x=lerp(left+pad,w-pad,lerp(x1[i],x2[i],mix));
      p.y=lerp(bottom-pad,pad,lerp(y1[i],y2[i],mix));
      c.globalAlpha=selected&&selected!==d.emotion ? .075 : pinned ? .55 : .9;
      dot(c,p.x,p.y,radius,colors[d.emotion],paper);
    }
    c.globalAlpha=1;
    for(const p of new Set([pinned,focusDot])) {
      if(!p)continue;
      const {x,y,d}=p;
      dot(c,x,y,radius+1.8,colors[d.emotion],paper,1.3);
      c.beginPath(); c.arc(x,y,radius+3.5,0,Math.PI*2); c.strokeStyle=ink; c.lineWidth=1; c.stroke();
      if(p===pinned){
        c.beginPath();c.arc(x,y,radius+7,0,Math.PI*2);c.stroke();
      }
    }
  }
  function highlight(key) {
    hover=key;
    const active=key||fixed;
    keys.forEach(b=>{
      b.setAttribute('aria-pressed',String(b.dataset.key===fixed));
      b.classList.toggle('sig-faded',!!active&&active!==b.dataset.key);
    });
    esp.querySelector('#sig-sample').textContent=pinned
      ? classes[pinned.d.emotion][0]+' · '+pinned.d.clip_id : active
      ? classes[active][0]+' · '+points.filter(p=>p.emotion===active).length+' clips'
      : points.length+' clips · Pick an emotion';
    drawCloud();
  }
  keys.forEach(btn=>{
    btn.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')highlight(btn.dataset.key)});
    btn.addEventListener('pointerleave',()=>highlight(''));
    btn.addEventListener('click',()=>{pinned=null;fixed=fixed===btn.dataset.key?'':btn.dataset.key;highlight('')});
  });
  function nearestSample(e) {
    const [x,y]=cloud.position(e);
    let nearest=169,sample=null;
    for(const p of dots){
      if(fixed&&fixed!==p.d.emotion)continue;
      const d=(x-p.x)**2+(y-p.y)**2;
      if(d<nearest){nearest=d;sample=p}
    }
    return sample;
  }
  cloud.canvas.addEventListener('click',e=>{
    const p=nearestSample(e);
    pinned=p===pinned?null:p;
    focusDot=null;cloud.tip.hidden=true;
    highlight('');
  });
  cloud.canvas.addEventListener('pointermove',e=>{
    if(mix!==Number(espOn))return;
    focusDot=nearestSample(e);
    if(focusDot){
      const {x,y,d}=focusDot;
      cloud.show(x,y,`<b style="color:${colors[d.emotion]}">${classes[d.emotion][0]}</b> · Speaker ${d.speaker}<br><span class="sig-mono">${d.clip_id}</span>`);
    }else cloud.tip.hidden=true;
    drawCloud();
  });
  cloud.canvas.addEventListener('pointerleave',()=>{focusDot=null;cloud.tip.hidden=true;drawCloud()});
  function showCounts() {
    const fmt=x=>(Math.round(x*1000)/1000).toFixed(3);
    esp.querySelector('#esp-score').innerHTML=espOn
      ? `<small>${fmt(before)} →</small><span class="sig-current">${fmt(after)}</span>` : fmt(before);
    esp.querySelector('#esp-video').innerHTML=espOn
      ? `<small>${rawCount} →</small><span class="sig-current">${newCount}</span>` : `${rawCount} <small>/ ${total}</small>`;
    esp.querySelector('#esp-outcome').innerHTML=espOn
      ? `<b>${newCount-rawCount} more correct</b> with ESP` : 'One square per pair';
    for(let i=rawCount;i<newCount;i++){
      cells[i].style.animationDelay=(i-rawCount)*80+'ms';
      cells[i].classList.toggle('sig-extra',espOn);
    }
  }
  function setMeter() {
    esp.querySelector('.sig-meter i').style.setProperty('--ratio',String(espOn?after:before));
  }
  onBtn.addEventListener('click',()=>{
    cancelAnimationFrame(cloudFrame);
    espOn=!espOn;
    onBtn.setAttribute('aria-checked',String(espOn));
    focusDot=null;cloud.tip.hidden=true;setMeter();
    const from=mix, start=performance.now();
    function transition(now) {
      const t=reduce.matches?1:clamp((now-start)/1080);
      mix=lerp(from,Number(espOn),ease(t));drawCloud();
      if(t<1)cloudFrame=requestAnimationFrame(transition);
      else showCounts();
    }
    transition(start);
  });

  const playBtn=rhythm.querySelector('#rhythm-toggle'), timeOut=rhythm.querySelector('#rhythm-time');
  const audio=normalize(P.audio_prosody), base=normalize(P.vanilla_exp_delta_mag), ours=normalize(P.cmetpp_exp_delta_mag);
  const n=P.num_frames, duration=n/P.fps;
  let running=false, dragging=false, cursor=null, time=0, waveFrame=0, previous=0;
  function drawWave() {
    const {ctx:c,w,h,canvas}=wave;if(!w||!h)return;
    c.clearRect(0,0,w,h);
    const t=cursor??time, frame=Math.min(n-1,Math.max(0,Math.floor(t*P.fps+1e-7)));
    const font=w<440?10:Math.min(14,Math.round(w/53)+1);
    const l=font*2.8,r=w-1.45*font, gap=font*2.4;
    const top=font*1.95, bottom=h-font*1.95, height=(bottom-top-gap)/2;
    const x=s=>lerp(l,r,s/duration), px=x(t), spacing=(r-l)/n;
    c.textBaseline='middle';
    const sec=t.toFixed(2);
    for(const [row,values,color,label] of [[0,base,orange,'C-MET'],[1,ours,blue,'Gated']]){
      const y=v=>top+height+row*(height+gap)-height*v;
      c.textAlign='left';c.fillStyle=color;c.font=`550 ${font+1}px ${sans}`;
      c.fillText(label,l,y(1)-font*1.15);
      c.font=`${font}px ${mono}`;c.textAlign='right';
      c.fillText(values[frame].toFixed(2),r,y(1)-font*1.15);
      for(const k of [0,.5,1]){
        line(c,l,y(k),r,y(k),grid);c.fillStyle=sub;
        c.fillText(k.toFixed(1),l-7,y(k));
      }
      for(let i=0;i<n;i++){
        const a=x(P.time_sec[i]);
        line(c,a,y(0),a,y(audio[i]),bar,Math.max(1,spacing*.73));
      }
      c.beginPath();c.lineJoin='round';
      values.forEach((v,i)=>{
        const a=x(P.time_sec[i]);
        if(row===0&&i>0)c.lineTo(a,y(values[i-1]));
        c.lineTo(a,y(v));
      });
      c.lineTo(r,y(values[n-1]));
      c.strokeStyle=color;c.lineWidth=row===0?2:2.5;
      if(row===0)c.setLineDash([5,3]);
      c.stroke();c.setLineDash([]);
      line(c,px,y(1)-3,px,y(0)+1,ink);
      const value=row===0?values[frame]:lerp(values[frame],values[Math.min(n-1,frame+1)],t*P.fps-frame);
      dot(c,px,y(value),4.6,color,paper,1.4);
    }
    c.fillStyle=sub;c.textAlign='center';
    for(let i=0;i<=duration;i++)c.fillText(i+'s',x(i),h-font*.62);
    wave.axis=[l,r];
    timeOut.textContent=sec;
    canvas.setAttribute('aria-valuenow',String(frame));
    canvas.setAttribute('aria-valuetext',`${sec} seconds, stress ${audio[frame].toFixed(2)}, C-MET ${base[frame].toFixed(2)}, gated ${ours[frame].toFixed(2)}`);
    if(cursor!==null)wave.show(px,h*.48,`Frame ${frame+1}<br>Stress ${audio[frame].toFixed(2)}<br>C-MET ${base[frame].toFixed(2)}<br>Gated ${ours[frame].toFixed(2)}`);
    else wave.tip.hidden=true;
  }
  function play(now){
    if(!running)return;
    // A frame already underway can predate the click that starts playback.
    const elapsed=Math.max(0,Math.min(.1,(now-previous)/1000));
    if(cursor===null)time=(time+elapsed)%duration;
    previous=now;
    if(cursor===null)drawWave();
    waveFrame=requestAnimationFrame(play);
  }
  function setPlaying(value) {
    cancelAnimationFrame(waveFrame);running=value;previous=performance.now();
    const path=value?'M4 3H10V21H4ZM14 3H20V21H14Z':'M5 3L21 12L5 21Z';
    playBtn.setAttribute('aria-label',value?'Pause animation':'Play animation');
    playBtn.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg><span>${value?'Pause':'Play'}</span>`;
    if(value)waveFrame=requestAnimationFrame(play);
  }
  playBtn.addEventListener('click',()=>{cursor=null;setPlaying(!running);drawWave()});
  function probe(e) {
    if(!wave.axis)return;
    const [x]=wave.position(e),[l,r]=wave.axis;
    cursor=Math.min(n-1,Math.round(clamp((x-l)/(r-l))*n))/P.fps;
    if(dragging)time=cursor;
    drawWave();
  }
  wave.canvas.addEventListener('pointermove',probe);
  wave.canvas.addEventListener('pointerdown',e=>{
    dragging=true;wave.canvas.setPointerCapture(e.pointerId);setPlaying(false);probe(e);
  });
  for(const ev of ['pointerup','pointercancel','pointerleave'])wave.canvas.addEventListener(ev,()=>{
    dragging=false;cursor=null;drawWave();
  });
  wave.canvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight',' '].includes(e.key))return;
    e.preventDefault();e.stopPropagation();cursor=null;
    if(e.key===' ')setPlaying(!running);
    else{
      setPlaying(false);
      const index=Math.floor(time*P.fps+1e-7)+(e.key==='ArrowLeft'?-1:1);
      time=Math.min(n-1,Math.max(0,index))/P.fps;
      drawWave();
    }
  });
  function resize() {
    cloud.fit();drawCloud();wave.fit();drawWave();
  }
  palette();highlight('');showCounts();setMeter();setPlaying(false);resize();
  const watcher=new ResizeObserver(resize);
  watcher.observe(cloud.canvas);watcher.observe(wave.canvas);
  document.fonts?.ready.then(resize);
  document.addEventListener('themechange',()=>{palette();drawCloud();drawWave()});
  document.addEventListener('scenechange',e=>{
    if(e.detail.index===scene)return;
    const prev=scene;scene=e.detail.index;
    if(scene!==4 && running)setPlaying(false);
    if(prev===4){dragging=false;cursor=null;wave.tip.hidden=true}
    if(prev===3){cloud.tip.hidden=true;focusDot=null;drawCloud()}
    if(scene===3){cloud.fit();drawCloud()}
    if(scene===4){
      wave.fit();drawWave();
      if(!reduce.matches)setPlaying(true);
    }
  });
})();
