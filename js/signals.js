// CREMA-D: animate only paired samples and observed trajectories. All axes in
// each UMAP projection are fitted separately. In-between frames are illustrative.
(() => {
  const D = window.KEYNOTE_DATA;
  const esp = document.getElementById("esp-viz");
  const rhythm = document.getElementById("prosody-viz");
  if (!esp || !rhythm || !D) return;
  const { points, metrics } = D.umap, P = D.prosody;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const colors = {
    ANG: ["愤怒","#ff806e"], DIS: ["厌恶","#ffce65"], FEA: ["恐惧","#b69aff"],
    HAP: ["开心","#54f5ec"], SAD: ["悲伤","#5e9cff"]
  };
  const plot = (aria, more="") => `<div class="sig-plot"><canvas aria-label="${aria}" ${more}></canvas><div class="sig-tip" hidden></div></div>`;
  esp.innerHTML = `<div class="sig-stage">
    <div class="sig-graph">
      <div class="sig-head">
        <div class="sig-legend" aria-label="按情绪高亮样本">
        ${Object.entries(colors).map(([key,[name,color]])=>`<button type="button" class="sig-key" data-key="${key}" style="--color:${color}" aria-pressed="false">${name}</button>`).join("")}
        </div><span class="sig-count sig-mono">UMAP　N = ${points.length}</span>
      </div>
      ${plot("CREMA-D 单条语音的情绪差向量，UMAP 二维投影",'role="img"')}
      <div class="sig-foot"><span>每个点代表一条语音</span><span>独立投影 · 过渡为示意</span></div>
    </div>
    <div class="sig-rail">
      <button type="button" id="esp-toggle" class="sig-switch" aria-label="ESP 情绪提纯" role="switch" aria-checked="false">
        <span>ESP 情绪提纯</span><span class="sig-toggle-state sig-mono"><span id="esp-state">OFF</span><i></i></span>
      </button>
      <div>
        <div class="sig-label">音频情绪轮廓系数 ↑</div>
        <div class="sig-stat" id="esp-score"></div>
        <div class="sig-note" id="esp-change"></div>
      </div>
      <div class="sig-rule"></div>
      <div>
        <div class="sig-label">视频情绪识别正确数</div>
        <div class="sig-stat" id="esp-video"></div>
        <div class="sig-note" id="esp-outcome" aria-live="polite"></div>
        <div class="sig-esp-grid" aria-hidden="true">${Array.from({length:300},(_,i)=>'<i class="'+(i<109?"lit":"")+'"></i>').join("")}</div>
      </div>
    </div>
  </div>`;

  const refs = D.full1546.methods;
  const rBase = P.pearson_r_vanilla, rNew = P.pearson_r_cmetpp;
  function rBar(name,value){
    const hot = value>0, width = 50*Math.abs(value);
    const color = hot ? "#54f5ec" : "#ff907e";
    return `<div><div class="sig-stat"><small>${name}</small><span style="color:${color}">${hot?"+":"−"}${Math.abs(value).toFixed(2)}</span></div>
      <div class="sig-level"><i style="color:${color};width:${width}%;left:${hot?50:50-width}%;transform-origin:${hot?"left":"right"};"></i></div></div>`;
  }
  rhythm.innerHTML = `<div class="sig-stage">
    <div class="sig-graph">
      <div class="sig-head">
        <div class="sig-legend">
          <span class="sig-key sig-bars" style="--color:var(--sig-violet)">语音重音</span>
          <span class="sig-key sig-dash" style="--color:var(--sig-rose)">原版表情</span>
          <span class="sig-key sig-curve" style="--color:var(--sig-mint)">韵律门控</span>
        </div>
        <button type="button" class="sig-button" id="rhythm-toggle"></button>
      </div>
      ${plot("查看语音重音与表情变化的逐帧曲线",`tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="${P.num_frames-1}"`)}
      <div class="sig-foot"><span>各曲线独立归一化<span class="sig-pc"> · 拖动查看逐帧幅度</span></span>
        <span class="sig-mono"><span id="rhythm-time" class="sig-num"></span> / ${(P.num_frames/P.fps).toFixed(2)} s</span>
      </div>
    </div>
    <div class="sig-rail">
      <div class="sig-group">
        <div><div class="sig-label">韵律与表情的相关性</div>
        <div class="sig-note">单段示例 · Pearson r</div></div>
        ${rBar("原版",rBase)}
        <div>${rBar("韵律门控",rNew)}
        <div class="sig-rulers sig-mono"><span>−1</span><span>0</span><span>+1</span></div></div>
      </div>
      <div class="sig-rule"></div>
      <div>
        <div class="sig-small-title">仅加后处理 · 10-shot</div>
        <div class="sig-stat sig-delta"><small>${refs.cmet_10shot.Acc_emo_overall}%</small><span data-bad>→ ${refs.trackB_10shot_noft.Acc_emo_overall}%</span></div>
        <div class="sig-note">视频情绪准确率 · 1,546 对</div>
      </div>
    </div>
  </div>`;
  const clamp = x => Math.min(1,Math.max(0,x));
  const ease = x => x*x*(3-2*x);
  const lerp = (a,b,t)=>a+(b-a)*t;
  const norm = arr => {
    const low=Math.min(...arr), range=Math.max(...arr)-low;
    return arr.map(v=>(v-low)/(range||1));
  };
  function surface(root) {
    const canvas=root.querySelector("canvas"), ctx=canvas.getContext("2d"), tip=root.querySelector(".sig-tip");
    return { canvas,ctx,tip,w:0,h:0,
      fit() {
        const dpr=Math.min(2,window.devicePixelRatio||1);
        this.w=canvas.clientWidth;this.h=canvas.clientHeight;
        if(!this.w||!this.h)return;
        canvas.width=this.w*dpr;canvas.height=this.h*dpr;
        ctx.setTransform(dpr,0,0,dpr,0,0);
      },
      position(e){
        const rect=canvas.getBoundingClientRect();
        return [(e.clientX-rect.left)*this.w/rect.width,(e.clientY-rect.top)*this.h/rect.height];
      },
      show(x,y,content){
        tip.innerHTML=content;tip.hidden=false;
        tip.style.left=Math.max(0,Math.min(this.w-tip.offsetWidth,x+14+tip.offsetWidth>this.w?x-14-tip.offsetWidth:x+14))+"px";
        tip.style.top=Math.max(0,Math.min(this.h-tip.offsetHeight,y-tip.offsetHeight*.5))+"px";
      }
    }
  }
  const cloud=surface(esp), wave=surface(rhythm);
  const onBtn=esp.querySelector("#esp-toggle"), playBtn=rhythm.querySelector("#rhythm-toggle");
  const keys=Array.from(esp.querySelectorAll(".sig-key"));
  const dotCells=esp.querySelectorAll(".sig-esp-grid i");
  const score = esp.querySelector("#esp-score"), video=esp.querySelector("#esp-video");
  const before=metrics.emotion_silhouette_raw, after=metrics.emotion_silhouette_esp;
  const rawX=norm(points.map(p=>p.raw_x)), rawY=norm(points.map(p=>p.raw_y));
  const newX=norm(points.map(p=>p.esp_x)), newY=norm(points.map(p=>p.esp_y));
  const dots = points.map((p,i)=>({p,i,color:colors[p.emotion][1],x:0,y:0}));
  const energy=norm(P.audio_prosody), base=norm(P.vanilla_exp_delta_mag), ours=norm(P.cmetpp_exp_delta_mag);
  let scene=0, raf=0, espOn=false, espMix=0, startMix=0, start=0, focusKey="", lockedKey="", focusDot=null;
  let running=false, time=0, lastNow=0, dragging=false, hovering=null, duration=P.num_frames/P.fps, hold=0;
  function drawLine(c,x,y,a,b,col,width=1){
    c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();
  }
  function circle(c,x,y,r,col){
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  function drawCloud(reveal=1){
    const {ctx:c,w,h}=cloud;if(!w||!h)return;
    c.clearRect(0,0,w,h);
    const r=Math.max(2.85, Math.min(w/164,h/68,7.6));
    const padX=r*3.2,padY=r*3;
    for(let i=0;i<=10;i++)drawLine(c,(w-1)*i/10+.5,0,(w-1)*i/10+.5,h,"#adc3ec16");
    for(let i=0;i<=6;i++)drawLine(c,0,(h-1)*i/6+.5,w,(h-1)*i/6+.5,"#adc3ec16");
    for(let i=1;i<10;i+=2)for(let j=1;j<6;j+=2){
      const x=w*i/10,y=h*j/6;
      drawLine(c,x-2,y,x+2,y,"#a2c1f04a");drawLine(c,x,y-2,x,y+2,"#a2c1f04a");
    }
    const sel=focusKey||lockedKey;
    for(const dot of dots){
      const i=dot.i;
      const alpha=ease(clamp((reveal-.43*rawX[i])/.57));
      const x=lerp(padX,w-padX,lerp(rawX[i],newX[i],espMix));
      const y=lerp(h-padY,padY,lerp(rawY[i],newY[i],espMix));
      dot.x=x;dot.y=y;
      c.globalAlpha=alpha*((sel&&sel!==dot.p.emotion) ? .08 : 1);
      if(espMix>0&&espMix<1){
        const oldMix=clamp(espMix+(espOn?-1:1)*Math.min(.12,espMix,1-espMix));
        const oldX=lerp(padX,w-padX,lerp(rawX[i],newX[i],oldMix));
        const oldY=lerp(h-padY,padY,lerp(rawY[i],newY[i],oldMix));
        drawLine(c,x,y,oldX,oldY,dot.color+"82",1.4)
      }
      circle(c,x,y,r*2.55,dot.color+"0c");
      circle(c,x,y,r*1.58,dot.color+"17");
      circle(c,x,y,r*(.55+.45*alpha),dot.color+"d5");
      c.lineWidth=.85;c.strokeStyle="#050a1490";c.stroke();
    }
    c.globalAlpha=1;
    if(focusDot) {
      const {x,y,color}=focusDot;circle(c,x,y,r*1.3,color);c.lineWidth=2;c.strokeStyle="#fff";c.stroke();
    }
  }
  function highlight(key){
    focusKey=key;
    keys.forEach(b=>{
      b.classList.toggle("sig-inactive",!!(key||lockedKey)&&(key||lockedKey)!==b.dataset.key);
      b.setAttribute("aria-pressed",String(b.dataset.key===lockedKey));
    });
    drawCloud();
  }
  keys.forEach(btn=>{
    btn.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse")highlight(btn.dataset.key)});
    btn.addEventListener("pointerleave",()=>highlight(""));
    btn.addEventListener("click",()=>{lockedKey=lockedKey===btn.dataset.key?"":btn.dataset.key;highlight("")});
  });
  cloud.canvas.addEventListener("pointermove",e=>{
    if(espMix!==Number(espOn))return;
    const [x,y]=cloud.position(e);
    let nearest=225;focusDot=null;
    for(const dot of dots){
      if(lockedKey&&dot.p.emotion!==lockedKey)continue;
      const d=(dot.x-x)**2+(dot.y-y)**2;
      if(d<nearest){nearest=d;focusDot=dot}
    }
    if(focusDot){
      const {x,y,p,color}=focusDot;
      cloud.show(x,y,`<span style="color:${color}">${colors[p.emotion][0]}</span> · 说话人 ${p.speaker}<br><span class="sig-mono">${p.clip_id}</span>`);
    }else cloud.tip.hidden=true;
    drawCloud();
  });
  cloud.canvas.addEventListener("pointerleave",()=>{focusDot=null;cloud.tip.hidden=true;drawCloud()});
  // 300 × 36.33% and 300 × 37.67% (runs/cmet_1shot and runs/trackA_1shot).
  function metricsUpdate(){
    const a=(Math.round(before*1000)/1000).toFixed(3),b=after.toFixed(3);
    score.innerHTML=espOn?`<small>${a} →</small><span data-end>${b}</span>`:`<span>${a}</span>`;
    video.innerHTML=espOn?'<small>109 →</small><span data-end>113</span>':'109 <small>/ 300</small>';
    esp.querySelector("#esp-change").textContent=espOn?"同类更聚集 · 系数提高 "+((after/before-1)*100).toFixed(1)+"%":"原始特征 · 数值越高越易区分";
    esp.querySelector("#esp-outcome").textContent=espOn?"300 对开发样本 · 只多认对 4 条":"300 对开发样本 · 原版 1-shot";
    for(let i=109;i<113;i++)dotCells[i].classList.toggle("extra",espOn);
  }
  metricsUpdate();
  onBtn.addEventListener("click",()=>{
    espOn=!espOn;startMix=espMix;start=performance.now();
    onBtn.setAttribute("aria-checked",String(espOn));esp.querySelector("#esp-state").textContent=espOn?"ON":"OFF";
    lockedKey="";focusDot=null;cloud.tip.hidden=true;highlight("");
    window.cancelAnimationFrame(raf);
    const run=now=>{
      const t=reduce.matches?1:clamp((now-start)/1250);
      espMix=lerp(startMix,Number(espOn),ease(t));
      drawCloud();
      if(t<1&&scene===3)raf=requestAnimationFrame(run);
      else metricsUpdate();
    };
    run(start);
  });
  function updatePlay(){
    const icon=running?"M4 3H10V21H4ZM14 3H20V21H14Z":"M5 3L21 12L5 21Z";
    playBtn.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg>${running?"暂停":"播放"}`;
  }
  function drawWave(){
    const {ctx:c,w,h,canvas}=wave;if(!w||!h)return;
    c.clearRect(0,0,w,h);
    const t=hovering===null?time:hovering;
    const frame=Math.min(P.num_frames-1,Math.round(t*P.fps));
    const textSize=w<450?11:Math.min(17,Math.max(13,w/61));
    const l=textSize*2.8,r=w-textSize*1.25,top=18,b=h-textSize*1.87;
    const x=s=>lerp(l,r,s/duration),y=v=>lerp(b,top,v);
    const px=x(t);
    c.font=textSize+'px "JetBrains Mono",monospace';c.textBaseline="middle";
    for(let k=0;k<=4;k++){
      const py=y(k/4);
      drawLine(c,l,py,r,py,"#b3ceff22");
      c.fillStyle="#a2b3cd";c.textAlign="right";
      if(k%2===0)c.fillText((k/4).toFixed(1),l-9,py);
    }
    for(let i=0;i<=7;i++){
      drawLine(c,x(i),top,x(i),b,"#b3ceff16");
      c.fillStyle="#a2b3cd";c.textAlign="center";c.fillText(i+"s",x(i),h-textSize*.55);
    }
    const g=c.createLinearGradient(0,top,0,b);
    g.addColorStop(0,"#b396ffcc");g.addColorStop(1,"#9979ff2c");
    const spacing=(r-l)/P.num_frames;
    for(let i=0;i<P.num_frames;i++){
      const a=x(P.time_sec[i]);drawLine(c,a,b,a,y(energy[i]),g,Math.max(1,spacing*.65));
    }
    c.save();
    const makePath=(data,paint,width,stepped=false)=>{
      c.beginPath();
      data.forEach((v,i)=>{
        const a=x(P.time_sec[i]);
        if(stepped&&i>0)c.lineTo(a,y(data[i-1]));
        c.lineTo(a,y(v));
      });
      c.lineJoin="round";c.strokeStyle=paint;c.lineWidth=width;c.stroke();
    };
    makePath(energy,"#b8a1ffb5",1.3);
    c.setLineDash([6,5]);makePath(base,"#ff907e",2.2,true);c.setLineDash([]);
    c.shadowBlur=10;c.shadowColor="#4df3ed70";
    makePath(ours,"#54f5ec",w<450?2:3);
    c.restore();
    const glow=c.createLinearGradient(px-64,0,px,0);
    glow.addColorStop(0,"#54f5ec00");glow.addColorStop(1,"#54f5ec22");c.fillStyle=glow;
    c.fillRect(Math.max(l,px-64),top,Math.min(64,px-l),b-top);
    drawLine(c,px,top-9,px,b+4,"#ebfaffac",1.4);
    for(const [series,color] of [[base,"#ff907e"],[energy,"#beadff"],[ours,"#54f5ec"]]){
      const i=Math.min(frame,Math.floor(t*P.fps),P.num_frames-1), next=Math.min(P.num_frames-1,i+1);
      const value=series===base?series[i]:lerp(series[i],series[next],t*P.fps-i);
      const py=y(value);circle(c,px,py,9,color+"40");circle(c,px,py,4.5,color);c.lineWidth=1.3;c.strokeStyle="#fff";c.stroke();
    }
    wave.axis=[l,r];
    const sec=t.toFixed(2);
    rhythm.querySelector("#rhythm-time").textContent=sec;
    canvas.setAttribute("aria-valuenow",String(frame));canvas.setAttribute("aria-valuetext",sec+" 秒");
    if(hovering!==null)wave.show(px,h*.53,`<b class="sig-mono">${sec} s</b><br>语音重音　${energy[frame].toFixed(2)}<br>原版表情　${base[frame].toFixed(2)}<br>韵律门控　${ours[frame].toFixed(2)}`);
    else wave.tip.hidden=true;
  }
  function play(now){
    if(scene!==4||!running)return;
    if(hovering===null&&now>hold)time+=Math.min(.1,(now-lastNow)/1000);
    lastNow=now;
    if(hovering!==null){raf=requestAnimationFrame(play);return}
    if(time>=duration){time=0;hold=now+300}
    drawWave();raf=requestAnimationFrame(play);
  }
  function setRunning(status){
    cancelAnimationFrame(raf);running=status;updatePlay();lastNow=performance.now();
    if(status)raf=requestAnimationFrame(play);
  }
  playBtn.addEventListener("click",()=>{hovering=null;setRunning(!running);drawWave()});
  function probe(e){
    if(!wave.axis)return;
    const [x]=wave.position(e),[l,r]=wave.axis;
    hovering=Math.min(P.num_frames-1,Math.round(clamp((x-l)/(r-l))*P.num_frames))/P.fps;
    if(dragging)time=hovering;
    drawWave();
  }
  wave.canvas.addEventListener("pointermove",probe);
  wave.canvas.addEventListener("pointerdown",e=>{
    dragging=true;wave.canvas.setPointerCapture(e.pointerId);setRunning(false);probe(e);
  });
  for(const ev of ["pointerup","pointercancel","pointerleave"])wave.canvas.addEventListener(ev,()=>{
    dragging=false;hovering=null;drawWave();
  });
  wave.canvas.addEventListener("keydown",e=>{
    if(!["ArrowLeft","ArrowRight"," "].includes(e.key))return;
    e.preventDefault();e.stopPropagation();hovering=null;
    if(e.key===" ")setRunning(!running);
    else{
      setRunning(false);
      time=Math.min(duration-1/P.fps,Math.max(0,time+(e.key==="ArrowLeft"?-1:1)/P.fps));
      drawWave();
    }
  });
  function resize(){
    if(scene===3){cloud.fit();drawCloud()}
    if(scene===4){wave.fit();drawWave()}
  }
  const watcher=new ResizeObserver(resize);watcher.observe(cloud.canvas);watcher.observe(wave.canvas);
  document.addEventListener("scenechange",e=>{
    cancelAnimationFrame(raf);scene=e.detail.index;hovering=null;dragging=false;
    cloud.tip.hidden=true;focusDot=null;
    rhythm.querySelectorAll(".sig-level i").forEach(el=>el.classList.toggle("sig-run",scene===4));
    if(scene===3){
      cloud.fit();espMix=Number(espOn);metricsUpdate();
      const since=performance.now();
      const appear=now=>{
        const t=reduce.matches?1:clamp((now-since)/930);
        drawCloud(t);
        if(t<1&&scene===3)raf=requestAnimationFrame(appear);
      };
      appear(since);
    }
    if(scene===4){
      wave.fit();time=reduce.matches?3.4:0;hold=0;drawWave();setRunning(!reduce.matches);
    }
  });
})();
