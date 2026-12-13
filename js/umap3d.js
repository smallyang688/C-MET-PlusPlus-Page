/* Figure 3. A single perspective camera views two fitted 3D UMAPs. */
window.mountSpeechMap=function(esp,state){
  'use strict';
  state=state||{};
  const appendix=!!esp.closest('.fig-body');
  const {points,metrics,view_alignment}=window.KEYNOTE_DATA.umap;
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
      ${plot('3D UMAP of 341 speech clips. Drag or use arrow keys to rotate. Plus and minus zoom. Home resets the view.','role="img" tabindex="0"')}
<div class="sig-foot">
        <span id="sig-sample" aria-live="polite"></span>
        <div class="um-controls" role="group" aria-label="3D view">
          <button type="button" id="esp-spin" aria-pressed="false" aria-label="Start automatic rotation">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 6c3.2 1.1 5 2.8 5 5 0 3.4-4.5 6-10 6S2 14.4 2 11c0-2.4 2.4-4.5 6.4-5.4M5 3l4 2.5L6.5 10"/><circle cx="12" cy="11" r="2"/></svg>
            <span>Spin</span>
          </button>
          <button type="button" id="esp-out" aria-label="Zoom out" title="Zoom out"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>
          <button type="button" id="esp-in" aria-label="Zoom in" title="Zoom in"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button>
          <button type="button" id="esp-reset" aria-label="Reset view" title="Reset view"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8 8 0 1 1 2 8M4 4v6h6"/></svg></button>
        </div>
      </div>
    </div>
    <div class="sig-rail">
      <div>
        <div class="sig-title">Audio silhouette score ↑</div>
        <div class="sig-note">Cosine distance · 1,024D features</div>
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


  if(appendix){
    esp.querySelector('.sig-rail > div:last-child').innerHTML=
      '<div class="sig-title">Speaker silhouette</div><output id="esp-speaker"></output>'+
      '<div class="sig-note">Zero-shot Chinese prompts<br>Cosine 0.887 · Top-1 80.5%</div>';
  }
  const clamp = t=>Math.max(0,Math.min(t,1));
  const lerp = (a,b,t)=>a+(b-a)*t;
  const ease = t=>t*t*(3-2*t);
  function surface(root) {
    const canvas=root.querySelector('canvas'), ctx=canvas.getContext('2d'), tip=root.querySelector('.sig-tip');
    return {canvas,ctx,tip,w:0,h:0,
      fit(){
        const dpr=Math.min(2.5,Math.max(1.5,window.devicePixelRatio||1));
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
  const cloud=surface(esp);
  let ink,sub,paper,blue,mono,colors;
  function palette() {
    const props = getComputedStyle(esp.querySelector('.sig-stage'));
    const read = name=>props.getPropertyValue(name).trim();
    ink=read('--ink'); sub=read('--sub'); paper=read('--paper');
    blue=read('--blue');mono=read('--mono');
    colors=Object.fromEntries(Object.entries(classes).map(([k,[,v]])=>[k,read(v)]));
  }

  const onBtn=esp.querySelector('#esp-toggle'), keys=Array.from(esp.querySelectorAll('.sig-key'));
  const cells=esp.querySelectorAll('.sig-counts i');
// Match clips without using their emotion labels. Center each embedding
  // and apply one orthogonal transform to ESP. All three axes use one scale.
  const axes=['x','y','z'];
  function coordinates(key){
    const rows=points.map(p=>axes.map(a=>p[key+'_'+a]));
    const center=axes.map((_,i)=>rows.reduce((s,row)=>s+row[i],0)/rows.length);
    return rows.map(row=>row.map((v,i)=>v-center[i]));
  }
  const raw=coordinates('raw');
  const filtered=coordinates('esp').map(row=>axes.map((_,i)=>
    row.reduce((s,v,j)=>s+v*view_alignment[j][i],0)));
  const both=raw.concat(filtered);
  const center=axes.map((_,i)=>{
    const values=both.map(row=>row[i]);
    return (Math.min(...values)+Math.max(...values))/2;
  });
  const centered=row=>row.map((v,i)=>v-center[i]);
  const endpoints=both.map(centered);
  const dots=points.map((d,i)=>({d,a:endpoints[i],b:endpoints[i+points.length]}));
  const {sin,cos,min,max,abs,PI}=Math;
  const home={yaw:2.77,pitch:.81,zoom:1};
  const view={...home};
  let espOn=!!state.purified,mix=Number(espOn),fixed='',hover='',pinned=null,focusDot=null;
  let spin=false,drag=null,anim=0,last=0,visible=false,transition=null,intro=null;
  const canvas=cloud.canvas, spinBtn=esp.querySelector('#esp-spin');
  const resetBtn=esp.querySelector('#esp-reset'), zoomIn=esp.querySelector('#esp-in'),zoomOut=esp.querySelector('#esp-out');
  let camera;
  // Projection is calculated from both clouds together, so flipping the
  // switch never changes the scale, framing or viewing angle.
  function updateCamera(){
    const {w,h}=cloud;
    const cy=cos(view.yaw),sy=sin(view.yaw),cp=cos(view.pitch),sp=sin(view.pitch);
    function project(x,y,z){
      const away=sy*x+cy*y;
      const depth=sp*z-cp*away;
      const k=34/(34-depth);
      return [(cy*x-sy*y)*k,(cp*z+sp*away)*k,depth,k];
    }
    let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
    for(const row of endpoints){
      const [x,y]=project(...row);
      l=min(l,x);r=max(r,x);b=min(b,y);t=max(t,y);
    }
    const margin=w<440?17:24;
    const scale=min((w-2*margin)/(r-l),(h-2*margin)/(t-b))*view.zoom;
    camera=(x,y,z)=>{
      const [u,v,depth,k]=project(x,y,z);
      return [w/2+(u-(l+r)/2)*scale,h/2-(v-(b+t)/2)*scale,depth,k];
    };
  }
  function guides(c,w,h){
    // A faint base plane and rear grid give the moving point cloud depth.
    const z=view.pitch>=0?-5:5;
    const x=sin(view.yaw)>0?6:-6,y=cos(view.yaw)>0?6:-6;
    const segment=(a,b,alpha)=>{
      const [ax,ay]=camera(...a),[bx,by]=camera(...b);
      c.globalAlpha=alpha;
      line(c,ax,ay,bx,by,sub,.85);
    };
    c.save();
    for(let i=-6;i<=6;i+=2){
      const alpha=abs(i)===6?.32:.18;
      segment([i,-6,z],[i,6,z],alpha);
      segment([-6,i,z],[6,i,z],alpha);
      segment([i,y,z],[i,y,-z],.1*abs(cos(view.yaw)));
      segment([x,i,z],[x,i,-z],.1*abs(sin(view.yaw)));
    }
    for(let i=-5;i<=5;i+=2){
      segment([-6,y,i],[6,y,i],.1*abs(cos(view.yaw)));
      segment([x,-6,i],[x,6,i],.1*abs(sin(view.yaw)));
    }
    // Soften grid lines where the reference box passes out of view.
    c.globalAlpha=1;
    c.globalCompositeOperation='destination-in';
    const fade=c.createLinearGradient(0,0,0,h);
    for(const [p,color] of [[0,'transparent'],[.07,'black'],[.93,'black'],[1,'transparent']])fade.addColorStop(p,color);
    c.fillStyle=fade;c.fillRect(0,0,w,h);
    c.globalCompositeOperation='source-over';
    if(pinned){
      const [a,b,d]=pinned.xyz;
      c.setLineDash([3,3]);
      segment([a,b,d],[a,b,z],.85);
      c.setLineDash([]);
      const [u,v]=camera(a,b,z);
      dot(c,u,v,3,colors[pinned.d.emotion],paper);
    }
    c.restore();
  }
  function orientation(c,w,h){
    // The corner tripod turns with the camera, including during an ESP edit.
    const s=w<420?19:24,x=s+16,y=h-s-16;
    const [ox,oy]=camera(0,0,0);
    c.save();
    c.font='500 '+(w<420?10:11)+'px '+mono;
    c.textAlign='center';c.textBaseline='middle';
    const labels=[];
    for(let i=0;i<3;i++){
      const [u,v,d,k]=camera(+(i===0),+(i===1),+(i===2));
      const dx=(u-ox)/k,dy=(v-oy)/k;
      const size=Math.hypot(dx,dy);
      if(size<1)continue;
      const length=s*Math.sqrt(max(0,1-d*d));
      const a=dx/size,b=dy/size;
      const col=[blue,colors.FEA,colors.DIS][i];
      line(c,x,y,x+a*length,y+b*length,col,1.5);
      if(length>6){
        labels.push({i,col,dx:a,dy:b,d:length+9});
      }
    }
    const used=[];
    for(const {i,col,dx,dy,d} of labels.sort((a,b)=>b.d-a.d)){
      let a=x+dx*d,b=y+dy*d;
      if(used.some(([u,v])=>Math.hypot(u-a,v-b)<12)){a-=dy*12;b+=dx*12}
      used.push([a,b]);
      c.fillStyle=col;
      c.fillText(String(i+1),a,b);
    }
    dot(c,x,y,2.2,ink,paper);
    c.restore();
  }
  function drawCloud(){
    const {ctx:c,w,h}=cloud;
    if(!w||!h)return;
    if(!camera)updateCamera();
    c.clearRect(0,0,w,h);
    const radius=min(5.7,max(3.1,min(h/49,w/128)))*Math.sqrt(view.zoom);
    for(const p of dots){
      p.xyz=p.a.map((v,i)=>lerp(v,p.b[i],mix));
      const [x,y,z,k]=camera(...p.xyz);
      p.x=x;p.y=y;p.depth=z;p.r=radius*k*k;
    }
    guides(c,w,h);
    const selected=hover||fixed;
    dots.sort((a,b)=>a.depth-b.depth);
    for(const p of dots){
      c.globalAlpha=selected&&selected!==p.d.emotion ? .07 : pinned ? .48 : clamp(.83+.033*p.depth);
      dot(c,p.x,p.y,p.r,colors[p.d.emotion],paper,w<440?.55:.9);
    }
    c.globalAlpha=1;
    for(const p of new Set([pinned,focusDot])){
      if(!p)continue;
      const {x,y,r,d}=p;
      dot(c,x,y,r+2,colors[d.emotion],paper,1.3);
      c.beginPath();c.arc(x,y,r+4,0,2*PI);c.strokeStyle=ink;c.lineWidth=1.2;c.stroke();
      if(p===pinned){c.beginPath();c.arc(x,y,r+7,0,2*PI);c.stroke()}
    }
    orientation(c,w,h);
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
      : '3D UMAP · '+points.length+' clips';
    drawCloud();
  }
  keys.forEach(btn=>{
    btn.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')highlight(btn.dataset.key)});
    btn.addEventListener('pointerleave',()=>highlight(''));
    btn.addEventListener('click',()=>{pinned=null;fixed=fixed===btn.dataset.key?'':btn.dataset.key;highlight('')});
  });
function clearHover(){
    focusDot=null;cloud.tip.hidden=true;
  }
  function nearestSample(e){
    const [x,y]=cloud.position(e);
    let closest=Infinity,sample=null;
    // Pick the frontmost visible dot when projected discs overlap.
    for(let i=dots.length-1;i>=0;i--){
      const p=dots[i];
      if(fixed&&fixed!==p.d.emotion)continue;
      const distance=Math.hypot(x-p.x,y-p.y);
      if(distance<=p.r+.5)return p;
      if(distance<closest&&distance<(e.pointerType==='touch'?17:11)){
        closest=distance;sample=p;
      }
    }
    return sample;
  }
  function moveCamera(){
    camera=null;clearHover();drawCloud();
  }
  function schedule(){
    cancelAnimationFrame(anim);
    if(visible&&!document.hidden&&(spin||transition||intro)){
      last=performance.now();
      anim=requestAnimationFrame(tick);
    }
  }
  function tick(now){
    const dt=min(80,now-last);
    if(dt<1000/45){anim=requestAnimationFrame(tick);return}
    last=now;
    if(spin){view.yaw+=dt*.00020;camera=null}
    if(intro){
      intro.time+=dt;
      const remaining=1-ease(clamp(intro.time/3600));
      view.yaw=home.yaw-.63*remaining;
      view.pitch=home.pitch-.38*remaining;
      if(intro.time>=3600)intro=null;
      camera=null;
    }
    if(transition){
      transition.time+=dt;
      const amount=clamp(transition.time/1200);
      mix=lerp(transition.from,Number(espOn),ease(amount));
      if(amount===1){mix=Number(espOn);transition=null}
    }
    drawCloud();
    if(spin||transition||intro)anim=requestAnimationFrame(tick);
  }
  function setSpin(value){
    if(value&&!visible)visibility();
    intro=null;spin=value;clearHover();
    spinBtn.setAttribute('aria-pressed',String(spin));
    spinBtn.querySelector('span').textContent=spin?'Pause':'Spin';
    spinBtn.setAttribute('aria-label',spin?'Pause rotation':'Start automatic rotation');
    schedule();
  }
  function zoom(factor){
    view.zoom=max(.65,min(3.5,view.zoom*factor));
    zoomIn.disabled=view.zoom>=3.5;zoomOut.disabled=view.zoom<=.65;
    moveCamera();
  }
  function reset(){
    setSpin(false);
    Object.assign(view,home);
    zoom(1);
  }
  spinBtn.onclick=()=>setSpin(!spin);
  zoomIn.onclick=()=>zoom(1.25);zoomOut.onclick=()=>zoom(.8);
  resetBtn.onclick=reset;
  function rotate(yaw,pitch){
    view.yaw+=yaw;
    view.pitch=max(-1.48,min(1.48,view.pitch+pitch));
    moveCamera();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    setSpin(false);
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,moved:false};
    canvas.setPointerCapture(e.pointerId);
    drawCloud();
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag&&drag.id===e.pointerId){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<4)return;
      drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;
      rotate(dx*4/cloud.w,dy*3/cloud.h);
      return;
    }
    if(transition||spin||intro||e.pointerType!=='mouse')return;
    const sample=nearestSample(e);
    if(sample===focusDot)return;
    focusDot=sample;
    if(sample){
      const {x,y,d}=sample;
      cloud.show(x,y,'<b style="color:'+colors[d.emotion]+'">'+classes[d.emotion][0]+'</b> · Speaker '+d.speaker+'<br><span class="sig-mono">'+d.clip_id+'</span>');
    }else cloud.tip.hidden=true;
    drawCloud();
  });
  canvas.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return;
    if(!drag.moved){
      const p=nearestSample(e);
      pinned=p===pinned?null:p;
      clearHover();highlight('');
    }
    drag=null;
    if(document.body.classList.contains('presenting'))canvas.blur();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null});
  canvas.addEventListener('pointerleave',()=>{clearHover();drawCloud()});
  canvas.addEventListener('wheel',e=>{
    if((!document.body.classList.contains('presenting')&&!e.shiftKey)||!e.deltaY||e.ctrlKey)return;
    e.preventDefault();zoom(Math.exp(-max(-240,min(240,e.deltaY))*.0018));
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    const arrows={ArrowLeft:[-.13,0],ArrowRight:[.13,0],ArrowUp:[0,-.11],ArrowDown:[0,.11]};
    const key=e.key;
    if(arrows[key]){
      setSpin(false);rotate(...arrows[key]);
    }else if(key==='+'||key==='=')zoom(1.25);
    else if(key==='-')zoom(.8);
    else if(key==='Home')reset();
    else if(key===' ')onBtn.click();
    else return;
    e.preventDefault();e.stopPropagation();
  });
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
function showMetrics(){
    setMeter();
    if(!appendix){showCounts();return}
    const fmt=x=>(Math.round(x*1000)/1000).toFixed(3);
    esp.querySelector('#esp-score').textContent=fmt(espOn?after:before);
    esp.querySelector('#esp-speaker').textContent=fmt(espOn?metrics.speaker_silhouette_esp:metrics.speaker_silhouette_raw);
  }
  onBtn.addEventListener('click',()=>{
    espOn=!espOn;state.purified=espOn;
    onBtn.setAttribute('aria-checked',String(espOn));
    clearHover();intro=null;
    if(spin)setSpin(false);
    showMetrics();
    if(reduce.matches){mix=Number(espOn);transition=null;drawCloud()}
    else transition={from:mix,time:0};
    schedule();
  });
  function resize(){cloud.fit();camera=null;clearHover();drawCloud();visibility()}
  function theme(){palette();clearHover();drawCloud()}
  function motion(){
    if(reduce.matches){
      setSpin(false);transition=null;mix=Number(espOn);drawCloud();schedule();
    }
  }
  let first=true;
  function visibility(){
    // Layout may change twice in a single frame on a deep link into a slide.
    const {top,bottom,height}=canvas.getBoundingClientRect();
    visible=height>0&&min(innerHeight,bottom)-max(0,top)>=height*.14;
    if(visible&&first){
      first=false;
      if(!reduce.matches){intro={time:0};view.yaw=home.yaw-.63;view.pitch=home.pitch-.38;moveCamera()}
    }
    if(!visible){clearHover();drag=null}
    schedule();
  }
  const viewport=new IntersectionObserver(visibility,{threshold:[0,.15]});
  const watcher=new ResizeObserver(resize);
  onBtn.setAttribute('aria-checked',String(espOn));
  palette();highlight('');showMetrics();resize();
  viewport.observe(canvas);watcher.observe(canvas);
  document.fonts.ready.then(()=>{if(esp.isConnected)resize()});
  document.addEventListener('themechange',theme);
  document.addEventListener('visibilitychange',schedule);
  reduce.addEventListener('change',motion);
  // Appendix tabs and theme changes remount all figures.
  return ()=>{
    cancelAnimationFrame(anim);viewport.disconnect();watcher.disconnect();
    document.removeEventListener('themechange',theme);
    document.removeEventListener('visibilitychange',schedule);
    reduce.removeEventListener('change',motion);
  };
};
