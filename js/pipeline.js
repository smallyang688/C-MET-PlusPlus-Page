/* An explanatory forward pass. The feature slices and motions are illustrative. */
(() => {
  const root = document.getElementById('pipeline-viz');
  if (!root) return;

  const steps = [
    ['语音作差', 'Δa = E(目标) − E(中性)', '用同一个情绪编码器提取两组特征。减去中性基准后，两组共有的成分会抵消，差值保留了语气变化，也可能残留音色差异。'],
    ['跨模态映射', 'Δa ∈ ℝ¹⁰²⁴ → Δv ∈ ℝ¹⁰', '连接器结合当前中性表情和前一段的表情变化，每 5 帧预测一次。语音里的情绪方向被转换成每帧 10 维的表情增量。'],
    ['叠加表情', 'vₜ′ = vₜ + Δvₜ', '把预测的增量加回源视频的表情。观察眉毛和嘴角的变化，人物身份与头部姿态依然来自源视频。'],
    ['口型同步', 'ℓₜ = Audio2Lip(原声)', '原版 C-MET 直接用视频原声驱动口型。EDTalk 将口型与改过的表情一起合成，所以换语气时，台词仍然跟着原声走。']
  ];
  const icon = path => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${path}" fill="currentColor"/></svg>`;
  root.innerHTML = `
    <div class="pm-toolbar">
      <div role="group" aria-label="按步骤查看 C-MET 的推理过程" class="pm-steps">
        ${steps.map(([name],i)=>`<button type="button"><span>${i+1}</span>${name}</button>`).join('')}
      </div>
      <div class="pm-actions">
        <button type="button" class="pm-play"></button>
        <button type="button" class="pm-replay">${icon('M8 2a6 6 0 1 1-5.9 7h1.65A4.4 4.4 0 1 0 5 4.8L7 7H1V1l2.7 2.7A6 6 0 0 1 8 2') }重播</button>
      </div>
    </div>
    <canvas class="pm-graph" role="img" aria-label="C-MET 推理示意。参考语音的情绪差值由连接器映射为表情增量，加回源视频的表情。视频原声经 Audio2Lip 提供口型。两路由 EDTalk 合成。"></canvas>
    <div class="pm-foot">
      <div class="pm-progress"></div><div class="pm-formula"></div>
      <div class="pm-explain"></div>
    </div>`;

  const cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
  const play = root.querySelector('.pm-play');
  const buttons = [...root.querySelectorAll('.pm-steps button')];
  const progress = root.querySelector('.pm-progress');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const {v:vertices,f:triangles}=window.FACE;
  const {PI, sin, cos, exp, min, max, abs} = Math;
  const edges = new Map();
  for (const [a,b,c] of triangles) for (const [u,v] of [[a,b],[b,c],[c,a]]) {
    edges.set(min(u,v)*vertices.length+max(u,v),[u,v]);
  }
  const brows = [[46,53,52,65,55],[285,295,282,283,276]];
  const eyes = [[33,160,159,158,133,153,145,144,33],[362,385,386,387,263,373,374,380,362]];
  const lips = [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146,61];
  const mouth = [78,191,80,81,82,13,312,311,310,415,308,324,318,402,317,14,87,178,88,95,78];
  const target = [.9,.4,.62,.1,.9,.65,.2,.79];
  const neutral = [.9,.08,.62,.75,.1,.65,.57,.14];
  const delta = target.map((v,i)=>v-neutral[i]);
  const expression = [.84,.1,.5,.3,.8,.07,.64,.1,.9,.45];
  let width, height, mobile, ink, sub, paper, rule, blue, purple, mono, sans;
  let step=0, t=0, running=!reduce.matches, inView=false, raf=0, last=0;
  const duration=5700;
  const clip=x=>min(1,max(0,x));
  function ease(x){ x=clip(x);return x*x*(3-2*x); }
  function theme(){
    const style=getComputedStyle(root), css=k=>style.getPropertyValue('--'+k).trim();
    [ink,sub,rule,blue,purple,mono,sans]=['ink','sub','rule','blue','violet','mono','sans'].map(css);
    draw();
  }
  function opacity(alpha,cb){ctx.save();ctx.globalAlpha*=alpha;cb();ctx.restore();}
  function line(x,y,X,Y,c,w=1){
    ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();
    ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();
  }
  function dot(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,PI*2);ctx.fill();}
  function label(x,y,str,c=ink,size=14,align='center',face=sans,bold=true){
    ctx.font=(bold?'600 ':'400 ')+size+'px '+face;
    ctx.fillStyle=c;ctx.textAlign=align;ctx.fillText(str,x,y);
  }
  function signal(x,y,X,Y,c,p){
    const m=(x+X)/2;
    ctx.strokeStyle=c;ctx.lineWidth=1.2;
    ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(m,y,m,Y,X,Y);ctx.stroke();
    if(X-x>25){
      line(X-5,Y-3,X,Y,c,1.2);line(X-5,Y+3,X,Y,c,1.2);
    }
    if(p>0&&p<1)dot(x+(X-x)*(1.5*p-1.5*p*p+p*p*p),y+(Y-y)*ease(p),3.8,c);
  }
  function operator(x,y,c,plus=false){
    ctx.beginPath();ctx.arc(x,y,11,0,2*PI);ctx.lineWidth=1.4;ctx.strokeStyle=c;ctx.stroke();
    line(x-5,y,x+5,y,c,1.8);
    if(plus)line(x,y-5,x,y+5,c,1.8);
  }
  function wave(x,y,c,str,offset){
    label(x,y-20,str,c,14,'left');
    for(let i=0;i<36;i++){
      const peak=exp(-((i-10-offset)**2)/14)+.72*exp(-((i-23+offset)**2)/24)+.3*exp(-((i-31)**2)/6);
      const h=1.2+peak*14*(.7+.29*sin(i*5.85+offset));
      line(x+2.45*i,y-h,x+2.45*i,y+h,c,1.65);
    }
  }
  function cell(x,y,w,h,c,level){
    ctx.fillStyle=c;ctx.globalAlpha*=clip(level);
    ctx.beginPath();ctx.roundRect(x,y,w,h,1);ctx.fill();
  }
  function row(x,y,values,c,fade){
    values.forEach((v,i)=>opacity(delta[i]===0?1-.76*fade:1,()=>{
      cell(x+i*9,y-8,7,16,c,.14+.8*v);
    }));
  }
  function col(x,y,values,c,p){
    values.forEach((v,i)=>{
      const cy=y+9*(i-(values.length-1)/2)-3.5;
      opacity(.16+.84*ease(p*2-i/values.length),()=>cell(x-6,cy,12,7,c,.13+.8*abs(v)));
    });
  }
  function reference(){
    const c=blue, base=step===0?t:1;
    const k=step===0?ease(t*3):1;
    wave(6,52,c,'目标语音',0);wave(6,117,sub,'中性语音',5);
    label(151,23,'emotion2vec',sub,12,'center',mono,false);
    for(const [i,y] of [52,117].entries()){
      const color=i?sub:c;
      signal(98,y,111,y,color,0);
      row(116,y,i?neutral:target,color,k);
      signal(193,y,226,84,color,step===0?(t*3)%1:0);
    }
    operator(238,84,c);
    signal(250,84,278,84,c,step===0?(t*3+.5)%1:0);
    col(293,84,delta,c,base*3);
    label(292,26,'情绪差',blue);
    label(292,148,'1024 维',sub,13);
  }
  function connector(){
    const p=step===1?t:step>1?1:0;
    const x1=307, x2=458;
    for(let i=0;i<18;i++){
      const y1=84+((i%8)-3.5)*9,y2=84+((i*7%10)-4.5)*9;
      const u=(p*2.55+i*.17)%1;
      opacity(.21,()=>line(x1,y1,x2,y2,blue));
      if(step===1)dot(x1+u*(x2-x1),y1+u*(y2-y1),2,blue);
    }
    label(379,23,'连接器',ink,15);
    label(379,169,'Connector_exp',sub,12,'center',mono,false);
    col(472,84,expression,blue,p*2.8);
    label(472,26,'表情增量',blue);
    label(472,148,'10 维',sub,13);
    signal(486,84,543,84,blue,step===1?(p*2.5)%1:0);
  }
  function compose(){
    const p=step===2?t:step>2?1:0;
    label(555,27,'原始表情',ink);
    line(555,37,555,70,ink,1.15);
    line(551,64,555,70,ink,1.1);line(555,70,559,64,ink,1.1);
    if(step===2)dot(555,37+33*((p*2.4)%1),3,ink);
    operator(555,84,blue,true);
    signal(567,84,733,84,blue,step===2?(p*2.4+.58)%1:0);
    label(640,67,'编辑后表情',blue);
  }
  function audio(){
    wave(6,213,purple,'视频原声',-3);
    const p=step===3?t:0;
    signal(100,213,296,213,purple,step===3?(p*3)%1:0);
    label(199,196,'Audio2Lip',purple,14,'center',mono);
    for(let i=0;i<4;i++){
      const x=321+i*41, h=6+4*sin(i*1.9-p*PI*10);
      ctx.beginPath();ctx.ellipse(x,213,14-h*.4,h,0,0,2*PI);
      ctx.lineWidth=1.6;ctx.strokeStyle=purple;ctx.stroke();
      ctx.beginPath();ctx.ellipse(x,213,10-h*.34,h*.46,0,0,2*PI);ctx.stroke();
    }
    signal(469,213,755,166,purple,step===3?(p*3+.46)%1:0);
    label(550,182,'口型 · 20 维',purple,14);
  }
  function face(cx,cy,scale){
    const smile=step<2?0:step===2?ease(t*3.6)*(.83+.17*sin(t*PI*4)):.82;
    const say=step===3 ? .55*sin(PI*18*t)+.25*sin(PI*34*t)+.29 : 0;
    const pts=vertices.map(([x,y,z])=>{
      const brow=exp(-((y-4.6)**2)*1.1-((abs(x)-3)**2)/8);
      const corner=exp(-((y+4.3)**2)*.7-((abs(x)-2.5)**2)*.9);
      const lip=exp(-((y+4.25)**2)*.5-x*x*.24);
      return [x+.095*x*corner*smile-.10*(z-2),y+.8*smile*corner+.83*brow*smile+say*(y>-4.24 ? .44 : -.88)*lip];
    });
    ctx.save();ctx.translate(cx,cy);ctx.scale(scale,-scale);
    opacity(.31,()=>{
      ctx.strokeStyle=sub;ctx.lineWidth=.054;ctx.beginPath();
      for(const [u,v] of edges.values()){ctx.moveTo(...pts[u]);ctx.lineTo(...pts[v]);}
      ctx.stroke();
    });
    function highlight(chain,c){
      ctx.strokeStyle=c;ctx.lineWidth=.17;ctx.beginPath();
      for(const i of chain)ctx.lineTo(...pts[i]);ctx.stroke();
    }
    for(const path of [...brows,...eyes])highlight(path,step>=2?blue:sub);
    for(const path of [lips,mouth])highlight(path,step===3?purple:sub);
    for(const i of [61,291])dot(...pts[i],.225,step>=2?blue:sub);
    ctx.restore();
  }
  function draw(){
    if(!width||!height)return;
    ctx.clearRect(0,0,width,height);
    ctx.lineCap='round';ctx.lineJoin='round';
    ctx.save();
    if(!mobile){
      ctx.scale(width/920,height/256);
      opacity(step===0?1:.72,reference);
      opacity(step===1?1:.72,connector);
      opacity(step===2?1:.72,compose);
      opacity(step===3?1:.73,audio);
      line(0,161,240,161,rule);
      line(511,161,705,161,rule);
      face(818,113,10.8);
      label(818,244,'EDTalk 合成示意',sub,13);
    }else{
      ctx.scale(width/420,height/235);
      if(step===0){
        ctx.translate(10,11);ctx.scale(1.22,1.22);reference();
      }else if(step===1){
        ctx.scale(1.16,1.16);ctx.translate(-260,14);connector();
        col(293,84,delta,blue,1);
        label(292,26,'情绪差',blue);label(292,148,'1024 维',sub,13);
        operator(555,84,blue,true);label(555,27,'原始表情',ink);line(555,37,555,72,ink);
      }else if(step===2){
        ctx.translate(-459,0);
        col(488,84,expression,blue,1);label(494,155,'表情增量',blue);
        signal(502,84,543,84,blue,0);compose();face(792,109,10);
      }else{
        wave(5,100,purple,'视频原声',-3);
        signal(102,100,245,149,purple,(t*3)%1);label(165,95,'Audio2Lip',purple,14,'center',mono);
        label(167,163,'口型 · 20 维',purple,14);face(320,107,11);
      }
    }
    ctx.restore();
    progress.style.transform='scaleX('+((step+t)/4)+')';
  }
  function refresh(){
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(step===i)));
    root.querySelector('.pm-foot').classList.toggle('pm-lips',step===3);
    root.querySelector('.pm-formula').textContent=steps[step][1];
    root.querySelector('.pm-explain').textContent=steps[step][2];
    play.innerHTML=running?icon('M3 2h3v12H3zM10 2h3v12h-3z')+'暂停':icon('M4 2l10 6-10 6z')+'播放';
    draw();
  }
  function tick(now){
    if(!inView||!running||document.hidden)return;
    const diff=now-last;
    if(diff>=32){
      t+=min(diff,100)/duration;last=now;
      if(t>=1){
        t=0;step=(step+1)%4;refresh();
      }else draw();
    }
    raf=requestAnimationFrame(tick);
  }
  function schedule(){
    cancelAnimationFrame(raf);
    if(inView&&running&&!document.hidden){last=performance.now();raf=requestAnimationFrame(tick);}
  }
  function resize(){
    width=cv.clientWidth;height=cv.clientHeight;mobile=width<=680;
    const dpr=max(1.5,min(devicePixelRatio,2.5));
    cv.width=Math.round(width*dpr);cv.height=Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);draw();
  }
  function select(i,autoplay=false){
    step=i;t=autoplay?0:.47;running=autoplay;refresh();schedule();
  }
  root.advance=()=>select((step+1)%4);
  buttons.forEach((b,i)=>b.addEventListener('click',()=>select(i)));
  play.addEventListener('click',()=>{running=!running;refresh();schedule();});
  root.querySelector('.pm-replay').addEventListener('click',()=>select(0,true));
  document.addEventListener('scenechange',e=>{inView=e.detail.index===2;schedule();});
  document.addEventListener('themechange',theme);
  document.addEventListener('visibilitychange',schedule);
  reduce.addEventListener('change',()=>select(step,!reduce.matches));
  new ResizeObserver(resize).observe(cv);
  if(!running)t=.47;
  theme();refresh();
})();
