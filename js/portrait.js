// The track plot uses PCM samples from the selected recording. The neighbouring
// paper model is an illustration: its jaw follows energy, not an inferred emotion.
(() => {
  const $=s=>document.querySelector(s), reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const audio=$('#exam-audio'), seek=$('#seek'), subtitle=$('#subtitle');
  const signal=$('#signal'), graph=signal.getContext('2d'), plate=document.createElement('canvas');
  const canvas=$('#portrait'), ctx=canvas.getContext('2d');
  const {min,max,round,sin,cos,abs,exp}=Math;
  const time=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  const transcript=[
    [0,'《致爱丽丝》'],[3.75,'多模态学习随堂听力测验，现在开始。'],[8.64,'请注意，本次突击抽查，'],
    [12.08,'助教事先并没有看过卷子。'],[14.90,'请听第一题。'],[16.82,'现在，假设有一段说话视频，'],
    [19.53,'和一段野生音频。'],[21.72,'我们想只把音频里的情绪，'],[24.50,'迁移到说话人脸上。'],
    [26.78,'请问，最核心负责分离'],[29.76,'跨模态共享信息与模态私有信息的，'],[34.02,'是哪一条路线？'],[35.80,'请作答。']
  ];
  const tracks=window.EXAM_TRACKS.map((a,i)=>{
    const decode=data=>Uint8Array.from(atob(data),v=>v.charCodeAt(0));
    return {...a,env:decode(a.envelope),bands:decode(a.bands),
      parts:i?[[0,'铃声'],[3.75,'第六讲'],[28.71,'情境'],[49.57,'提问与选项']]:
              [[0,'铃声'],[3.75,'考前提示'],[16.82,'情境'],[26.78,'提问']]};
  });
  let track=tracks[0],width=0,height=0,sw=0,sh=0,active=false,frame=0,prev=-100;
  let colors,volume=0,turn=0,aim=0;
  const fit=el=>{
    const w=el.clientWidth,h=el.clientHeight,d=min(2,window.devicePixelRatio||1);
    if(!w||!h)return [0,0];
    el.width=round(w*d);el.height=round(h*d);
    el.getContext('2d').setTransform(el.width/w,0,0,el.height/h,0,0);
    return [w,h];
  };
  function plot(){
    if(!sw||!sh)return;
    const {env,bands,bins,rows,duration,parts}=track;
    plate.width=signal.width;plate.height=signal.height;
    const g=plate.getContext('2d');
    g.setTransform(plate.width/sw,0,0,plate.height/sh,0,0);
    const top=sh*.51, mid=sh*.305,base=sh-21,dx=sw/bins,dy=(base-top)/rows;
    const chime=parts[1][0]/duration;
    const color=i=>i<chime?colors.orange:colors.blue;
    // Pair the actual waveform with a 26-band short-time magnitude spectrum.
    for(let i=0;i<bins;i++){
      g.fillStyle=color(i/bins);
      for(let j=0;j<rows;j++){
        const a=bands[i*rows+j]/255;
        g.globalAlpha=.035+.89*a**2.3;
        g.fillRect(i*dx,base-(j+1)*dy,dx-.1,max(.6,dy-.23));
      }
    }
    g.globalAlpha=1;
    const bars=round(sw/2.65);
    for(let i=0;i<bars;i++){
      const v=Math.max(...env.subarray(Math.floor(i*env.length/bars),Math.ceil((i+1)*env.length/bars)))/255;
      const high=max(.8,sh*.17*v);
      g.fillStyle=color(i/bars);g.fillRect(sw*i/bars,mid-high,sw/bars*.64,2*high);
    }
    g.font=(sw<400?'10':'11')+'px Inter,"PingFang SC",sans-serif';
    g.textBaseline='top';
    parts.forEach(([t,label],i)=>{
      const x=sw*t/duration;
      g.fillStyle=i?colors.sub:colors.orange;
      if(i===0&&sw<350)label='铃';
      if(sw<350&&i===3)label='提问';
      g.fillText(label,x+1,0);
      if(i){
        g.globalAlpha=.35;
        g.fillRect(x,17,.8,base-17);
        g.globalAlpha=1;
      }
    });
    g.fillStyle=colors.sub;g.font='10.5px "JetBrains Mono",monospace';
    const unit=(duration>50?10:5)*(sw<410?2:1);
    for(let t=0;t<=duration;t+=unit){
      const x=sw*t/duration;
      g.textAlign=t?'center':'left';
      g.fillText(time(t),x,base+7);
      g.fillRect(x,base+1,1,3);
    }
    paintTime();
  }
  function paintTime(){
    const s=audio.currentTime||0,r=min(1,s/track.duration),x=r*sw;
    if(sw&&sh){
      graph.clearRect(0,0,sw,sh);
      graph.drawImage(plate,0,0,sw,sh);
      if(s>0&&r<1){
        graph.fillStyle=colors.paper;graph.globalAlpha=.42;graph.fillRect(x,15,sw-x,sh-36);
        graph.globalAlpha=1;graph.fillStyle=colors.ink;graph.fillRect(x,14,1.5,sh-31);
        graph.beginPath();graph.moveTo(x-4,14);graph.lineTo(x+4,14);graph.lineTo(x,20);graph.fill();
      }
    }
    seek.value=round(r*1000);
    seek.setAttribute('aria-valuetext',time(s)+' / '+time(track.duration));
    const elapsed=time(s)+' / '+time(track.duration);
    if($('#clock').textContent!==elapsed)$('#clock').textContent=elapsed;
    let text='请听录音，选出正确答案。';
    if(s>0||!audio.paused){
      text=track===tracks[0]?transcript.filter(c=>s>=c[0]).pop()[1]:track.parts.filter(c=>s>=c[0]).pop()[1];
      if(audio.ended)text='请作答。';
    }
    if(subtitle.textContent!==text)subtitle.textContent=text;
    subtitle.classList.toggle('on',s>0);
  }
  seek.oninput=()=>{audio.currentTime=track.duration*seek.value/1000;paintTime()};
  for(const ev of ['timeupdate','ended','loadedmetadata','seeked','pause'])audio.addEventListener(ev,paintTime);
  $('#length').querySelectorAll('button').forEach((button,i)=>button.onclick=()=>{
    if(track===tracks[i])return;
    track=tracks[i];audio.pause();
    audio.src='assets/audio/'+(i?'act0_exam_teacher_cosyvoice2':'exam-short')+'.wav';
    $('#length').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
    audio.load();plot();
  });
  // Cut the canonical mesh with parallel planes. The resulting isolines follow
  // the cheeks, brow and lips as the head turns. Each vertex is articulated
  // before projection so a gap opens between the lip boundaries.
  const normal=(x,c,w)=>exp(-(((x-c)/w)**2));
  const mesh=FACE.v.map(([x,y,z])=>{
    const jaw=1/(1+exp(6*(y+4.28)))*normal(x,0,5.5);
    const lip=normal(x,0,2.25)*normal(y,-4.54,.6);
    const brow=normal(y,3.8,.65)*normal(abs(x),3,1.8);
    return {x,y:y+.5,z:z-3.1,jaw,lip,brow,px:0,py:0,depth:0};
  });
  const surface=FACE.f.map(([a,b,c])=>[mesh[a],mesh[b],mesh[c]]);
  for(const tri of surface){
    const [a,b,c]=tri;
    const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z;
    const u=c.x-a.x,v=c.y-a.y,w=c.z-a.z;
    const X=y*w-v*z,Y=z*u-x*w,Z=x*v-y*u;
    const key=(-.41*X+.61*Y+.68*Z)/Math.hypot(X,Y,Z);
    tri.shade=Math.min(.8,.055+.53*(1-key)**1.42);
  }
  const cuts=[];
  for(let k=-8.6;k<=8.8;k+=.34){
    for(const t of surface){
      const ends=[];
      for(let j=0;j<3;j++){
        const a=t[j],b=t[(j+1)%3];
        if((a.y<k)!==(b.y<k))ends.push([a,b,(k-a.y)/(b.y-a.y)]);
      }
      if(ends.length===2)cuts.push({t,ends});
    }
  }
  function face(now){
    if(!width||!height)return;
    const t=reduce.matches?0:now*.001;
    const level=reduce.matches||audio.paused?0:track.env[Math.floor(audio.currentTime*100)]/255||0;
    volume+=(level-volume)*.42;turn+=(aim-turn)*.09;
    const yaw=-.69+.13*sin(t*.66)+turn*.4, pitch=-.08+.03*cos(t*.65)+.043*volume;
    const a=cos(yaw),b=sin(yaw),d=sin(pitch),e=cos(pitch),s=min(height/18.85,width/16.4);
    ctx.clearRect(0,0,width,height);
    for(const m of mesh){
      const y=m.y+volume*(.43*m.brow-.9*m.jaw-.48*m.lip),z=m.z-.25*m.jaw*volume;
      const depth=z*a-m.x*b;
      m.depth=depth*e+y*d;
      const f=s*39/(39-m.depth);
      m.px=width*.525+f*(m.x*a+z*b);m.py=height*.485-f*(y*e-depth*d);
    }
    const path=(u,v,w)=>{
      ctx.moveTo(u.px,u.py);ctx.lineTo(v.px,v.py);ctx.lineTo(w.px,w.py);ctx.closePath();
    };
    ctx.beginPath();
    for(const tri of surface){
      const [u,v,w]=tri;
      tri.visible=(v.px-u.px)*(w.py-u.py)<(w.px-u.px)*(v.py-u.py);
      if(tri.visible)path(u,v,w);
    }
    ctx.strokeStyle=ctx.fillStyle=colors.blue;
    ctx.globalAlpha=.046;ctx.fill();
    ctx.globalAlpha=.11;ctx.lineWidth=.55;ctx.stroke();
    for(const tri of surface){
      if(!tri.visible)continue;
      ctx.beginPath();path(...tri);
      ctx.globalAlpha=tri.shade;
      ctx.fill();
    }
    ctx.beginPath();
    for(const line of cuts){
      if(!line.t.visible)continue;
      const [[a,b,f],[c,d,g]]=line.ends;
      ctx.moveTo(a.px+f*(b.px-a.px),a.py+f*(b.py-a.py));
      ctx.lineTo(c.px+g*(d.px-c.px),c.py+g*(d.py-c.py));
    }
    ctx.lineWidth=width<150?.33:.62;ctx.globalAlpha=.56;ctx.stroke();
    const strokes=[
      [70,63,105,66,107],[336,296,334,293,300],
      [33,160,158,133,153,144,33],[362,385,387,263,373,380,362],
      [61,37,0,267,291,314,17,84,61],[78,82,13,312,308,317,14,87,78]
    ];
    ctx.lineJoin='round';ctx.globalAlpha=.98;
    strokes.forEach((ids,i)=>{
      ctx.beginPath();ctx.strokeStyle=i<4?colors.ink:colors.violet;
      ctx.globalAlpha=i===5?.95:.67;
      ctx.lineWidth=max(.7,s*(i<2?.125:.075));
      for(const id of ids)ctx.lineTo(mesh[id].px,mesh[id].py);
      ctx.stroke();
      if(i===2||i===3){
        const eye=ids.map(id=>mesh[id]);
        const left=eye[0],right=eye[3];
        const x=(left.px+right.px)*.5,y=(eye[2].py+eye[4].py)*.5;
        ctx.save();ctx.clip();ctx.fillStyle=colors.ink;
        ctx.beginPath();ctx.ellipse(x,y,abs(right.px-left.px)*.19,s*.43,0,0,Math.PI*2);ctx.fill();
        ctx.restore();
      }
      if(i===5){ctx.fillStyle=colors.violet;ctx.globalAlpha=.4+.42*volume;ctx.fill()}
    });
    ctx.globalAlpha=1;
  }
  function resize(){
    const style=getComputedStyle(document.documentElement);
    colors=Object.fromEntries(['ink','paper','sub','blue','violet','orange'].map(k=>[k,style.getPropertyValue('--'+k).trim()]));
    [width,height]=fit(canvas);[sw,sh]=fit(signal);plot();face(performance.now());
  }
  function loop(now){
    if(!active||document.hidden)return;
    if(now-prev>=32&&!document.querySelector('dialog[open]')){
      prev=now;
      if(!reduce.matches)face(now);
      if(!audio.paused)paintTime();
    }
    if(!reduce.matches||!audio.paused)frame=requestAnimationFrame(loop);
  }
  function run(){cancelAnimationFrame(frame);if(active&&!document.hidden)frame=requestAnimationFrame(loop)}
  const observer=new ResizeObserver(resize);
  observer.observe(signal);observer.observe(canvas);
  canvas.onpointermove=ev=>{if(!reduce.matches)aim=ev.offsetX/width-.5};
  canvas.onpointerleave=()=>aim=0;
  audio.addEventListener('play',run);
  document.addEventListener('scenechange',ev=>{active=ev.detail.index===0;run()});
  document.addEventListener('themechange',resize);
  document.addEventListener('visibilitychange',run);
  reduce.addEventListener('change',run);
  document.fonts.ready.then(resize);
  resize();
})();
