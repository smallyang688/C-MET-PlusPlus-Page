// The plot and radio level meter use the same recorded audio.
(() => {
  const $=s=>document.querySelector(s), reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const audio=$('#exam-audio'), seek=$('#seek'), subtitle=$('#subtitle');
  const signal=$('#signal'), graph=signal.getContext('2d'), plate=document.createElement('canvas');
  const radio=$('#radio'), speaker=$('#radio-speaker'), needle=$('#radio-needle'), meter=$('#radio-meter path');
  const {min,max,round}=Math;
  const time=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  const transcript=[
    [0,'《致爱丽丝》'],[3.75,'多模态学习随堂听力测验，现在开始。'],
    [8.90,'假设有一段说话视频，'],[11.10,'和一段野生音频。'],[13.29,'我们想只把音频里的情绪，'],
    [16.07,'迁移到说话人脸上。'],[18.35,'请问，最核心负责分离'],[21.33,'跨模态共享信息与模态私有信息的，'],
    [25.59,'是哪一条路线？'],[27.37,'请作答。']
  ];
  const tracks=window.EXAM_TRACKS.map((a,i)=>{
    const decode=data=>Uint8Array.from(atob(data),v=>v.charCodeAt(0));
    return {...a,env:decode(a.envelope),bands:decode(a.bands),
      parts:i?[[0,'铃声'],[3.75,'开场'],[8.90,'第六讲'],[21.11,'情境'],[41.97,'提问与选项']]:
              [[0,'铃声'],[3.75,'开场'],[8.90,'情境'],[18.35,'提问']]};
  });
  let track=tracks[0],sw=0,sh=0,active=false,frame=0,prev=-100;
  let colors;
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
      if(sw<440&&track===tracks[1]&&i===1)return;
      if(i===0&&sw<350)label='铃';
      if(sw<350&&i===parts.length-1)label='提问';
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
    const length=round(track.duration);
    const elapsed=time(audio.ended?length:s)+' / '+time(length);
    seek.setAttribute('aria-valuetext',elapsed);
    tune(s,r);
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
    audio.src='assets/audio/'+(i?'act0_exam_teacher_cosyvoice2':'exam-short')+'.wav?v=5';
    $('#length').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
    audio.load();plot();
  });
  // The dial shows playback progress. The bars sample recent envelope values.
  const resting=meter.getAttribute('d');
  function tune(s,r){
    const playing=!audio.paused&&!audio.ended;
    radio.classList.toggle('playing',playing);
    const label='收音机 · '+(playing?'暂停听力':audio.ended?'重播听力':'播放听力');
    if(radio.getAttribute('aria-label')!==label)radio.setAttribute('aria-label',label);
    const moving=playing&&!reduce.matches;
    const i=Math.floor(s*100);
    const level=offset=>(track.env[i-offset]||0)/255;
    needle.setAttribute('transform','translate('+(162+r*68)+')');
    speaker.setAttribute('r',moving?43+level(0)*3:44.8);
    meter.setAttribute('d',moving?Array.from({length:7},(_,j)=>
      'M'+(160+j*5)+' 163v-'+(1+round(10*level(3*(6-j))))).join(''):resting);
  }
  radio.onclick=()=>$('#broadcast').click();
  function resize(){
    const style=getComputedStyle(document.documentElement);
    colors=Object.fromEntries(['ink','paper','sub','blue','violet','orange'].map(k=>[k,style.getPropertyValue('--'+k).trim()]));
    [sw,sh]=fit(signal);plot();
  }
  function loop(now){
    if(!active||document.hidden||audio.paused)return;
    if(now-prev>=32){prev=now;paintTime()}
    frame=requestAnimationFrame(loop);
  }
  function run(){
    cancelAnimationFrame(frame);
    if(!active||document.hidden)return;
    paintTime();
    if(!audio.paused)frame=requestAnimationFrame(loop);
  }
  const observer=new ResizeObserver(resize);
  observer.observe(signal);
  audio.addEventListener('play',run);
  document.addEventListener('scenechange',ev=>{active=ev.detail.index===0;run()});
  document.addEventListener('themechange',resize);
  document.addEventListener('visibilitychange',run);
  reduce.addEventListener('change',run);
  document.fonts.ready.then(resize);
  resize();
})();
