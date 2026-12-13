// Play the existing appendix videos together. Curves follow each clip's clock.
window.mountMascots=function(options){
  'use strict';
  const {pair,modal,notify}=options;
  const root=document.querySelector('#fig-mascots'),scene=root.closest('.scene');
  const $=q=>root.querySelector(q);
  const tabs=scene.querySelectorAll('.cast-nav button');
  const slider=$('.cast-controls input'),play=$('.cast-play'),clock=$('output');
  const fps=25, tracks=window.MASCOT_DATA;
  const names=[['nailong','Nailong','Joy'],['naiwa','Naiwa','Anger'],['naidan','Naidan','Sadness']];
  const icons='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="sound" d="M16 8q4 4 0 8M19 5q7 7 0 14"/><path class="mute" d="m16 10 5 5m-5 0 5-5"/></svg>';
  const duration=Math.max(...names.map(([id])=>tracks[id].speech.length))/fps;
  slider.max=duration*fps;
  const time=t=>'0:'+String(Math.floor(t)).padStart(2,'0');
  function card([id,name,mood]){
    const info=window.KEYNOTE_DATA.cross_domain[id],data=tracks[id];
    const box=document.createElement('div');
    box.className='cast-item';
    box.innerHTML='<div class="cast-label"><strong>'+name+'</strong><span>'+mood+'</span></div>'+
      '<div class="cast-frame"><video muted playsinline preload="metadata" aria-label="'+name+' · '+mood+'" poster="'+info.demo_mp4.replace('.mp4','_poster.jpg')+'" src="'+info.demo_mp4+'"></video>'+
      '<button class="cast-audio" type="button" aria-pressed="false" aria-label="Listen to '+name+'" title="Listen to '+name+'">'+icons+'</button></div>'+
      '<canvas role="img" aria-label="'+name+' · Speech rhythm and expression strength over time"></canvas>'+
      '<button class="cast-compare" type="button" aria-label="Compare renderers for '+name+'">Compare<span> with EDTalk</span> ↗</button>';
    $('.cast-grid').append(box);
    const video=box.querySelector('video'),audio=box.querySelector('.cast-audio');
    video.muted=true;
    audio.onclick=()=>{
      const enable=video.muted;
      for(const item of items){
        const on=item.video===video&&enable;
        item.video.muted=!on;item.audio.setAttribute('aria-pressed',String(on));
      }
      if(enable&&!running())start();
    };
    video.onclick=toggle;
    box.querySelector('.cast-compare').onclick=()=>{
      pause();
      modal(name+' · '+mood,'<video playsinline controls preload="metadata" src="'+info.compare_mp4+'" poster="'+info.compare_poster+'"></video>'+
        '<p>Left, direct EDTalk. Right, the hand-built character rig. Both use C-MET++ motion signals. The right-hand version uses an emotion preset and the edit strength.</p>'+
        '<p>Similarity to the source image (CLIP-I) &nbsp; <b>'+info.edtalk_direct_clip_i.toFixed(4)+' → '+info.cmetpp_clip_i.toFixed(4)+'</b>. This score measures appearance only.</p>','cast-dialog');
      const comparison=document.querySelector('#panel video');
      comparison.play().catch(()=>{ /* Native controls remain available. */ });
    };
    // Each filled region has height equal to its weighted contribution.
    const canvas=box.querySelector('canvas'),ctx=canvas.getContext('2d');
    const speech=data.speech.map(x=>.65*x),total=speech.map((x,i)=>x+.35*data.edit[i]);
    const last=total.length-1;
    const cache=document.createElement('canvas'),c=cache.getContext('2d');
    let ink,paper;
    function paint(){
      const w=canvas.width,h=canvas.height;
      if(!w||!h)return;
      const n=Math.min(last,Math.max(0,Math.round(video.currentTime*fps)));
      const px=n*w/last,py=h-5-total[n]*(h-10);
      ctx.clearRect(0,0,w,h);ctx.drawImage(cache,0,0);
      ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(px,2);ctx.lineTo(px,h);ctx.stroke();
      ctx.fillStyle=ink;ctx.beginPath();ctx.arc(px,py,6,0,Math.PI*2);ctx.fill();ctx.strokeStyle=paper;ctx.stroke();
    }
    function build(){
      if(!canvas.clientWidth)return;
      const w=cache.width=canvas.width=canvas.clientWidth*2,h=cache.height=canvas.height=canvas.clientHeight*2;
      const st=getComputedStyle(root),color=k=>st.getPropertyValue('--'+k).trim();
      ink=color('ink');paper=color('paper');
      const y=v=>h-5-v*(h-10);
      c.strokeStyle=color('rule');c.lineWidth=1;
      for(const v of [0,.5,1]){c.beginPath();c.moveTo(0,y(v));c.lineTo(w,y(v));c.stroke()}
      function curve(values){
        c.beginPath();values.forEach((v,i)=>c.lineTo(w*i/last,y(v)));
      }
      for(const [v,k] of [[total,'violet'],[speech,'cast-teal']]){
        curve(v);c.lineTo(w,h-5);c.lineTo(0,h-5);c.closePath();c.fillStyle=color(k);c.fill();
      }
      curve(total);c.strokeStyle=ink;c.lineWidth=2.5;c.stroke();paint();
    }
    new ResizeObserver(build).observe(canvas);
    document.addEventListener('themechange',build);
    video.addEventListener('seeked',paint);
    return {video,audio,paint};
  }
  const items=names.map(card),videos=items.map(item=>item.video);
  const running=()=>videos.some(v=>!v.paused&&!v.ended);
  const finished=()=>videos.every(v=>v.ended);
  const elapsed=()=>Math.min(duration,Math.max(...videos.map(v=>v.currentTime)));
  let frame=0,dragging=false,resume=false;
  function draw(){
    const t=elapsed();
    if(!dragging)slider.value=t*fps;
    clock.textContent=time(t)+' / '+time(duration);
    for(const item of items)item.paint();
    frame=running()?requestAnimationFrame(draw):0;
  }
  function update(){
    const mode=running()?'pause':finished()?'replay':'play';
    play.querySelector('use').setAttribute('href','#i-'+mode);
    play.querySelector('span').textContent=mode==='pause'?'Pause':mode==='replay'?'Replay':'Play all';
    if(!frame)draw();
  }
  function seek(t){
    for(const v of videos)v.currentTime=Math.min(t,Number.isFinite(v.duration)?v.duration:t);
    update();
  }
  function pause(){videos.forEach(v=>v.pause());update()}
  function start(){
    pair.pause();
    if(finished()||elapsed()>=duration-.04)seek(0);
    videos.forEach(v=>{
      if(v.ended)return;
      v.play().catch(err=>{if(err.name!=='AbortError')notify('Playback paused. Try Play all again.')});
    });
    update();
  }
  function toggle(){if(running())pause();else start()}
  play.onclick=toggle;
  for(const v of videos)for(const event of ['play','pause','ended','loadedmetadata'])v.addEventListener(event,update);
  slider.onpointerdown=()=>{dragging=true;resume=running();pause()};
  slider.oninput=()=>seek(Number(slider.value)/fps);
  const release=()=>{if(dragging&&resume)start();dragging=resume=false};
  for(const e of ['pointerup','pointercancel'])window.addEventListener(e,release);
  new IntersectionObserver(entries=>{if(!entries[0].isIntersecting&&running())pause()}).observe(root);

  const active=()=>scene.dataset.cast==='on';
  function show(on){
    if(on)pair.pause();else pause();
    scene.dataset.cast=on?'on':'off';
    tabs.forEach((el,i)=>el.setAttribute('aria-pressed',String(Boolean(i)===on)));
    if(document.body.classList.contains('presenting')){
      document.querySelector('#prompt').textContent=on?'Space to play or pause  ·  Select a speaker for sound':
        pair.ended?'Space to play all three mascots':'Space to compare Doubao  ·  Then Space for mascots';
    }
  }
  function select(on){
    show(on);
    const url=new URL(location.href);url.hash=on?root.id:scene.id;history.replaceState(null,'',url);
    scrollTo(0,0);
  }
  function open(){select(true);seek(0);start()}
  tabs[0].onclick=()=>select(false);
  tabs[1].onclick=()=>select(true);
  function centered(){
    const b=root.getBoundingClientRect();return b.top<innerHeight/2&&b.bottom>innerHeight/2;
  }
  document.addEventListener('scenechange',()=>{
    if(scene.classList.contains('live')||!document.body.classList.contains('presenting'))return;
    if(running())pause();
    for(const {video,audio} of items){
      video.muted=true;audio.setAttribute('aria-pressed','false');
    }
  });
  return {show,active,centered,toggle,open};
};
