/* Scene 2. Signal routing and face motion are schematic, not a live inference. */
(() => {
  const host = document.getElementById('pipeline-viz');
  if (!host) return;
  host.innerHTML = `
    <div class="pm-graph"><canvas role="img" aria-label="原版 C-MET。参考语音和中性语音的情绪编码相减，连接器将 1024 维差向量映射为 10 维表情变化。原始语音经 Audio2Lip 驱动口型。两路由 EDTalk 合成。"></canvas></div>
    <div class="pm-controls">
      <div role="group" aria-label="单独观察信号通路" class="pm-mode">
        <button type="button" style="--ink:#eef6ff" aria-pressed="true">两路合成</button>
        <button type="button" style="--ink:var(--cyan)" aria-pressed="false">只看表情</button>
        <button type="button" style="--ink:var(--purple)" aria-pressed="false">只看口型</button>
      </div>
      <div class="pm-explain" aria-live="polite"></div>
    </div>`;
  const cv = host.querySelector('canvas');
  const ctx = cv.getContext('2d');
  const buttons = [...host.querySelectorAll('button')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const styles = getComputedStyle(host);
  const cyan = styles.getPropertyValue('--cyan').trim() || '#54f5ec';
  const purple = styles.getPropertyValue('--purple').trim() || '#ac91ff';
  const sans = styles.getPropertyValue('--sans').trim() || 'sans-serif';
  const mono = styles.getPropertyValue('--mono').trim() || 'monospace';
  const { exp, cos, sin, PI, hypot, max, min } = Math;
  const {v:vertices, f:triangles} = window.FACE;
  const edges = new Map();
  for(const [a,b,c] of triangles) for(const [u,v] of [[a,b],[b,c],[c,a]]) {
    edges.set(min(u,v)*vertices.length+max(u,v), [u,v]);
  }
  const eyebrow=[[46,53,52,65,55],[285,295,282,283,276]];
  const eyes=[[33,160,159,158,133,153,145,144,33],[362,385,386,387,263,373,374,380,362]];
  const lips=[61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146,61];
  const mouth=[78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95,78];
  const desc=[
    '原声决定<b style="color:var(--purple)">口型</b>，参考语音提供<b style="color:var(--cyan)">表情方向</b>。身份与姿态来自源视频。',
    'emotion2vec 分别编码目标和中性语音，两者相减得到情绪方向。',
    '原声直接驱动嘴唇，保留原来的台词与说话节奏。'
  ];
  let mode=0, gainE=1, gainL=1, active=false, last=0, handle=0, time=0, mobile=false;
  let width=0,height=0;
  function line(x1,y1,x2,y2,color,weight=1,alpha=1){
    ctx.save();
    ctx.globalAlpha*=alpha;
    ctx.strokeStyle=color;
    ctx.lineWidth=weight;
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
    ctx.restore();
  }
  function label(x,y,str,color,size=19,align='center',monospaced=false){
    if (mobile) {
      if (str==='目标编码 − 中性编码') str='目标 − 中性';
      if (str==='原台词与发音节奏') str='台词与节奏';
      size=monospaced?23:size>=22?32:26;
    }
    ctx.textAlign=align;
    ctx.fillStyle=color;
    ctx.font=(monospaced?'500 ':'600 ')+size+'px '+(monospaced?mono:sans);
    ctx.fillText(str,x,y);
  }
  function dot(x,y,r,color){
    ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(x,y,r,0,PI*2);ctx.fill();
  }
  function glow(x,y,r,color,opacity){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'transparent');
    ctx.save();ctx.globalAlpha*=opacity;ctx.fillStyle=g;
    ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
  }

  // A short pulse trail makes the direction visible even across curved paths.
  function flow(x1,y1,x2,y2,color,offset=0) {
    const dx=x2-x1, mid=(x2+x1)/2;
    const at=t=>[x1+dx*(1.5*t-1.5*t*t+t*t*t),y1+(y2-y1)*t*t*(3-2*t)];
    ctx.save();ctx.strokeStyle=color;ctx.lineWidth=1.5;ctx.globalAlpha*=.47;
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.bezierCurveTo(mid,y1,mid,y2,x2,y2);ctx.stroke();ctx.restore();
    const period=max(.7,hypot(dx,y2-y1)/185);
    const pct=(time/period+offset)%1;
    const [x,y]=at(pct);
    const [tx,ty]=at(max(0,pct-.32));
    const g=ctx.createLinearGradient(tx,ty,x,y);g.addColorStop(0,'transparent');g.addColorStop(1,color);
    ctx.strokeStyle=g;ctx.lineWidth=2.8;ctx.beginPath();
    for(let i=0;i<=20;i++)ctx.lineTo(...at(max(0,pct-.32+i*.016)));
    ctx.stroke();
    glow(x,y,15,color,.65);dot(x,y,2.8,'white');
    if(dx>60){line(x2-11,y2-6,x2-2,y2,color,2);line(x2-11,y2+6,x2-2,y2,color,2);}
  }

  function wave(x,y,c,phase){
    ctx.save();ctx.translate(x,y);
    const play=(time*.36+phase)%1;
    for(let i=0;i<=64;i++){
      const u=i/64;
      const peak=(m,s)=>exp(-((u-m)**2)/s);
      const env=.04+.5*peak(.12,.001)+peak(.28,.002)+.3*peak(.45,.001)+.7*peak(.65,.003)+.45*peak(.83,.001);
      const a=2+env*37*(.69+.3*sin(i*7.26+time*3+phase*22)+.18*sin(i*.6));
      line(i*3.25,-a,i*3.25,a,c,2.1,.55+.45*peak(play,.012));
    }
    glow(play*208,0,42,c,.22);
    ctx.restore();
  }

  // Sparse cross-sections of the audio and expression feature vectors.
  function connector(y){
    const a=368,b=645;
    for(let i=0;i<29;i++){
      const s=(i/28-.5)*95, h=((i*7)%10-4.5)*8;
      const ctrl=[a,y+s,a+120,y+s,b-116,y+h,b,y+h];
      ctx.save();ctx.strokeStyle=cyan;ctx.globalAlpha*=.15+.12*sin(time*2+i)**2;
      ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(ctrl[0],ctrl[1]);ctx.bezierCurveTo(...ctrl.slice(2));ctx.stroke();ctx.restore();
      const u=(time*.53+i*.21)%1;
      const px=a+3*u*(1-u)**2*120+3*(1-u)*u*u*(b-a-116)+(b-a)*u**3;
      const py=y+s+(h-s)*u*u*(3-2*u);
      dot(px,py,1.8,cyan);
      dot(a,y+s,1.4,cyan);
    }
    for(let i=0;i<10;i++)dot(b,y+(i-4.5)*8,2.7,cyan);
    glow(a,y,55,cyan,.12);glow(b,y,44,cyan,.18);
    label(507,y-60,'跨模态连接器','#e7faff',22);
    label(507,y+73,'Connector_exp',cyan,17,'center',true);
  }
  function phonemes(y) {
    for (const [i,base] of [.1,1,.4].entries()) {
      const px=422+i*84;
      const h=5+base*13+4*sin(time*4-i*1.4),w=27-base*7;
      ctx.save();ctx.translate(px,y);
      ctx.strokeStyle=purple;ctx.lineWidth=2.3;ctx.beginPath();
      ctx.moveTo(-w,0);
      ctx.bezierCurveTo(-w*.4,-h-8,-w*.32,-h,0,-h*.8);
      ctx.bezierCurveTo(w*.34,-h,w*.42,-h-8,w,0);
      ctx.bezierCurveTo(w*.4,h*1.67,-w*.4,h*1.67,-w,0);ctx.stroke();
      ctx.beginPath();ctx.ellipse(0,0,w*.78,h*.57,0,0,2*PI);ctx.stroke();
      glow(0,0,38,purple,.18+.14*sin(time*3-i*2));
      ctx.restore();
    }
    label(507,y-55,'口型预测','#f3efff',22);
    label(507,y+63,'Audio2Lip',purple,17,'center',true);
  }
  function drawPath(e){
    const y=e?98:278,c=e?cyan:purple;
    ctx.save();
    ctx.globalAlpha=.2+.8*(e?gainE:gainL);
    wave(10,y,c,e ? .21 : .72);
    label(10,y-56,e?'参考语音':'视频原声',c,24,'left');
    label(10,y+67,e?'目标编码 − 中性编码':'原台词与发音节奏','#b8c6dd',18,'left');
    flow(224,y,347,y,c,.1);
    if(e){
      label(281,y-19,'1024 维',c,18);
      connector(y);
    } else {
      phonemes(y);
    }
    const dst=mobile?828:862;
    flow(664,y,dst,y,c,.44);
    label(748,y-23,e?'表情变化':'口型变化',c,22);
    label(748,y+35,e?'10 维':'20 维','#c4d1e4',18);
    if(!mobile)flow(dst+8,y,e?984:1018,e?102:233,c,.16);
    ctx.restore();
  }
  function face(){
    const t=time;
    const smile=gainE*(.5+.46*sin(t*2.4));
    const say=gainL*(.45*sin(t*10)+.25*sin(t*17)+.18);
    const yaw=-.09+sin(t*1.3)*.07;
    const pts=vertices.map(([x,y,z])=>{
      const brow=exp(-((y-4.6)**2)*1.1-((Math.abs(x)-3)**2)/8);
      const corner=exp(-((y+4.3)**2)*.7-((Math.abs(x)-2.5)**2)*.9);
      const lip=exp(-((y+4.25)**2)*.5-x*x*.24);
      const upper=y>-4.24;
      const xx=x+.12*x*corner*smile;
      const yy=y+.75*smile*corner+.63*brow*smile+say*(upper ? .44 : -.88)*lip;
      return [xx*cos(yaw)+(z-2)*sin(yaw),yy,z];
    });
    ctx.save();ctx.translate(1062,158);
    glow(0,-55,162,cyan,.08+.07*gainE);glow(0,77,143,purple,.06+.12*gainL);
    ctx.scale(16.6,-16.6);
    const tint=ctx.createLinearGradient(0,7,0,-7);
    tint.addColorStop(0,'#6e95ab');tint.addColorStop(.16,gainE>.2?cyan:'#b2cedf');
    tint.addColorStop(.46,'#7595bb');tint.addColorStop(.77,gainL>.2?purple:'#b2cedf');
    tint.addColorStop(1,'#748eb9');
    ctx.strokeStyle=tint;ctx.lineWidth=.052;ctx.globalAlpha=.43;
    ctx.beginPath();
    for(const [u,v] of edges.values()){
      ctx.moveTo(pts[u][0],pts[u][1]);ctx.lineTo(pts[v][0],pts[v][1]);
    }
    ctx.stroke();
    ctx.globalAlpha=.86;
    ctx.fillStyle=tint;ctx.beginPath();
    for(const [x,y,z] of pts){ctx.moveTo(x+.074,y);ctx.arc(x,y,.074,0,2*PI);}
    ctx.fill();
    function highlight(indexes,color,strength){
      ctx.save();ctx.globalAlpha=.14+strength*.86;
      ctx.strokeStyle=color;ctx.lineWidth=.14;
      ctx.shadowColor=color;ctx.shadowBlur=7;
      ctx.beginPath();for(const i of indexes)ctx.lineTo(pts[i][0],pts[i][1]);ctx.stroke();ctx.restore();
    }
    for(const chain of [...eyebrow,...eyes]) highlight(chain,cyan,gainE);
    highlight(lips,purple,gainL);highlight(mouth,purple,gainL);
    ctx.restore();
    label(1062,351,'EDTalk 合成示意','#bdcce1',18);
  }

  function draw(){
    if(!width || !height) return;
    ctx.clearRect(0,0,width,height);
    ctx.save();
    ctx.lineCap='round';ctx.lineJoin='round';
    if(mobile){
      const r=min(width/845,height/782);
      ctx.translate((width-845*r)/2,0);
      ctx.scale(r,r);
      drawPath(true);drawPath(false);
      ctx.translate(420,399);ctx.scale(1.03,1.03);ctx.translate(-1062,0);face();
    }else{
      const r=min(width/1220,height/375);
      ctx.translate((width-1220*r)/2,(height-375*r)/2);
      ctx.scale(r,r);
      drawPath(true);drawPath(false);face();
    }
    ctx.restore();
  }
  function resize(){
    const b=cv.getBoundingClientRect();
    width=b.width;height=b.height;
    mobile=matchMedia('(max-width:760px)').matches;
    const dpr=max(1.5,min(devicePixelRatio,2.5));
    cv.width=Math.round(width*dpr);cv.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);draw();
  }
  function tick(ms) {
    if(!active||document.hidden||reduced.matches){handle=0;return;}
    if(ms-last>28){
      time+=min(60,ms-last)/1000;
      last=ms;
      gainE+=((mode===2?0:1)-gainE)*.19;
      gainL+=((mode===1?0:1)-gainL)*.19;
      draw();
    }
    handle=requestAnimationFrame(tick);
  }
  function play(){
    if(handle)cancelAnimationFrame(handle);
    handle=0;
    if(!active||document.hidden)return;
    resize();
    if(!reduced.matches)handle=requestAnimationFrame(tick);
  }
  function choose(n){
    mode=n;
    buttons.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===n)));
    host.querySelector('.pm-explain').innerHTML=desc[n];
    if(reduced.matches||!active){gainE=n===2?0:1;gainL=n===1?0:1;draw();}
  }
  buttons.forEach((b,i)=>b.addEventListener('click',()=>choose(i)));
  document.addEventListener('scenechange',e=>{active=e.detail.index===2;play();});
  document.addEventListener('visibilitychange',play);
  reduced.addEventListener('change',play);
  new ResizeObserver(resize).observe(cv);
  choose(0);
})();
