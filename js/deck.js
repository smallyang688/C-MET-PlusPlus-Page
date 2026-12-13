(() => {
  'use strict';
  const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
  const scenes=all('.scene'),panel=$('#panel'),exam=$('#exam-audio'),sample=$('#sample'),hear=$('#hear');
  const previous=$('#prev'),next=$('#next'),body=document.body;
  const setIcon=(target,icon)=>target.querySelector('use').setAttribute('href','#i-'+icon);
  const title=(button,label)=>button.querySelector('span').textContent=label;
  const hashTarget=()=>location.hash?document.getElementById(location.hash.slice(1)):null;
  const hashIndex=()=>Math.max(0,scenes.indexOf(hashTarget()?.closest('.scene')));
  const inlineFit=$('#sarcasm-inline');
  function readingFit(){
    if(presenting||!inlineFit||index!==2)return false;
    const box=inlineFit.getBoundingClientRect();
    return box.top<=innerHeight/2&&box.bottom>=innerHeight/2;
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let index=-1,presenting=false,noticeTimer,ab=-1;
  function notify(message){
    const t=$('#toast');t.textContent=message;t.style.display='block';clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>t.style.display='none',3000);
  }
  function pauseAll(except){
    // The three mascot demos form one player with at most one audible track.
    const group=except?.closest('.cast-grid');
    all('audio,video').forEach(el=>{if(el!==except&&!group?.contains(el)&&!el.paused)el.pause()});
  }
  function play(media){
    pauseAll(media);
    if(media.ended)media.currentTime=0;
    media.play().catch(err=>{if(err.name!=='AbortError')notify('Playback paused. Press play to try again.')});
  }
  function toggle(media){if(media.paused)play(media);else media.pause()}
  document.addEventListener('play',e=>pauseAll(e.target),true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseAll()});
  function modal(heading,content,cls=''){
    pauseAll();panel.className=cls;
    $('#modal-title').textContent=heading;
    $('.panel-content').innerHTML=content;
    if(!panel.open)panel.showModal();
  }
  panel.querySelector('.close').onclick=()=>panel.close();
  panel.addEventListener('close',()=>{
    if(panel.open)return;
    panel.querySelector('video')?.pause();
    $('.panel-content').replaceChildren();
  });
  panel.addEventListener('click',e=>{
    const r=panel.getBoundingClientRect();
    if(e.target===panel&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))panel.close();
  });

  const hints=[
    'Space to listen  ·  A–D to answer','Space to listen, then play the baseline',
    'Space for next step  ·  Drag to inspect','Space to toggle ESP  ·  Select a point to track it','Space to play or pause  ·  Drag to scrub',
    'Space to compare systems  ·  Select a dot to track it','Space to switch views','Space to compare both videos','Space to play A, then B, then reveal'
  ];
  const steps=scenes.map((s,i)=>{
    const link=document.createElement('a');
    link.href='#'+s.id;link.textContent=s.dataset.name;
    link.onclick=e=>{e.preventDefault();go(i)};
    $('#steps').append(link);return link;
  });
  function activate(n,force=false,fit=false){
    if(index===n&&!force)return;
    index=n;
    scenes.forEach((s,i)=>{
      s.classList.toggle('live',i===n);
      if(i===n)steps[i].setAttribute('aria-current','location');
      else steps[i].removeAttribute('aria-current');
    });
    $('.step-title').textContent='0'+index+' '+scenes[index].dataset.name;
    $('#prompt').textContent=hints[index];
    previous.disabled=index===0;
    next.title=index===8?'Back to the start':'Next section · →';
    next.setAttribute('aria-label',next.title);
    setIcon(next,index===8?'replay':'next');
    document.dispatchEvent(new CustomEvent('scenechange',{detail:{index,fit}}));
  }
  function go(n,update=true,fit=false,cast=false){
    if(n<0||n>=scenes.length)return;
    if(panel.open)panel.close();
    pauseAll();
    let target=n===7&&cast?$('#fig-mascots'):scenes[n];
    if(update){
      const url=new URL(location.href);
      if(fit&&!presenting){
        target=inlineFit;
        url.searchParams.delete('present');
        url.searchParams.delete('step');
      }
      url.hash=target.id;
      history.replaceState(null,'',url);
    }else{
      const anchor=hashTarget();
      if(target.contains(anchor))target=anchor;
    }
    if(n===0&&index!==0)$('#restart').click();
    if(n===8&&index!==8)resetFinal();
    if(n===1&&index!==1){
      if(sample.currentTime)sample.currentTime=0;
      if(old.currentTime)old.currentTime=0;
      pauseOnce=true;
      $('#before').hidden=false;
    }
    if(n===7&&index!==7)pair.currentTime=0;
    activate(n,true,fit);
    if(n===7)gallery.show(target.id==='fig-mascots');
    if(presenting||n===0)scrollTo(0,0);
    else target.scrollIntoView({block:'start'});
    if(presenting&&!reduced.matches)scenes[n].animate([{opacity:.3,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:240,easing:'ease-out'});
    if(document.activeElement?.matches('button,input,video'))document.activeElement.blur();
  }
  let scrollFrame=0;
  function readPosition(){
    scrollFrame=0;
    if(presenting)return;
    let n=0;
    scenes.forEach((s,i)=>{if(s.getBoundingClientRect().top<=innerHeight*.37)n=i});
    if(scrollY+innerHeight>=document.documentElement.scrollHeight-1)n=8;
    activate(n);
  }
  addEventListener('scroll',()=>{if(!presenting&&!scrollFrame)scrollFrame=requestAnimationFrame(readPosition)},{passive:true});
  const mediaObserver=new IntersectionObserver(entries=>{
    for(const e of entries)if(!e.isIntersecting)e.target.querySelectorAll('audio,video').forEach(m=>m.pause());
  });
  scenes.forEach(s=>mediaObserver.observe(s));
  previous.onclick=()=>go(index-1);
  next.onclick=()=>go((index+1)%scenes.length);
  addEventListener('hashchange',()=>go(hashIndex(),false));
  $('.brand').onclick=e=>{e.preventDefault();go(0)};
  $('#present').onclick=()=>{
    const fit=presenting?index===2&&$('#pipeline-viz').dataset.fit==='true':readingFit();
    const cast=index===7&&(presenting?gallery.active():gallery.centered()||location.hash==='#fig-mascots');
    presenting=body.classList.toggle('presenting');
    const button=$('#present');
    button.setAttribute('aria-pressed',presenting);
    setIcon(button,presenting?'book':'play');
    title(button,presenting?'Read article':'Present');
    go(index,true,fit,cast);
  };
  $('#theme').onclick=()=>{
    const html=document.documentElement,dark=html.dataset.theme!=='dark';
    html.dataset.theme=dark?'dark':'light';
    $('#theme').setAttribute('aria-pressed',dark);
    $('meta[name=theme-color]').content=dark?'#191a1d':'#ffffff';
    document.dispatchEvent(new CustomEvent('themechange'));
  };
  $('.step-title').onclick=()=>$('#overview').click();
  $('#overview').onclick=()=>{
    modal('Presentation outline',scenes.map((s,i)=>'<button class="jump '+(i===index?'current':'')+'" data-jump="'+i+'">0'+i+' '+s.dataset.name+'<span>'+s.dataset.time+'</span></button>').join('')+
    '<p>← → Navigate &nbsp; · &nbsp; 0–8 Jump to section &nbsp; · &nbsp; Space Interact<br>P Presentation mode &nbsp; · &nbsp; F Full screen &nbsp; · &nbsp; Esc Close</p><a href="appendix.html?v=22" target="_blank" rel="noopener">Supplementary experiments and character gallery ↗</a>');
    all('[data-jump]').forEach(b=>b.onclick=()=>go(+b.dataset.jump));
  };
  $('.pm-inputs')?.addEventListener('click',()=>{
    modal('Fig. 2 · C-MET input details',$('#pipeline-inputs').innerHTML,'pm-spec-panel');
    panel.scrollTop=0;
  });
  document.querySelector('.geo-info')?.addEventListener('click',()=>{
    modal('Fig. 5 · Reading the plot',`
      <p><b>One dot per pair.</b> Each pair has a neutral clip and an emotional take. We subtract the mean neutral expression from the mean expression of the actor and of the generated sequence. This gives a target and a predicted change, each with ten coefficients.</p>
      <p><b>One shared reference.</b> Each target points to the right, at 0°. A dot’s distance from neutral is the length of the predicted change. Its angle is the error relative to that pair’s target. This preserves length and angular error within a pair. Distances between dots do not measure similarity in ten dimensions.</p>
      <p><b>Reading the lines.</b> The purple ray shows mean angle and mean length. We average the individual angles, in degrees. The blue ray shows mean target length. Select a dot to see that pair’s rays and video classification. Select it again to return to the means.</p>
      <p><b>Reading the distributions.</b> Contours show where predictions cluster. The small plots show the distribution of angles and lengths. Blue marks the target lengths. Vertical ticks mark the means. The open circle and gray dashed curves keep the C-MET baseline visible. Motion between systems links the same pairs.</p>
      <p><b>Evaluation.</b> We recomputed expression changes on CPU for 300 CREMA-D development pairs, 60 per emotion, with ten target and ten neutral references per pair. Counts come from the original Emotion-FAN classifications of EDTalk videos.</p>
      <p>Motion controls add smoothing, prosody gating and constraints to the original connector. C-MET++ also uses the fine-tuned connector, ESP and a higher intensity. The comparison measures the combined effect.</p>
      <a href="https://github.com/smallyang688/C-MET-PlusPlus-Page/blob/main/js/direction-data.js" target="_blank" rel="noopener">Pair data ↗</a> &nbsp; <a href="https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/eval_cmetpp.py" target="_blank" rel="noopener">Evaluation code ↗</a>`);
    panel.scrollTop=0;
  });
  $('#method').onclick=()=>modal('Evaluation methods',`
    <p>We evaluated 1,546 CREMA-D pairs across five target emotions. Emotion-FAN achieves 82.92% accuracy on the real target videos. We use R3D-18 video features to compute FVD.</p>
    <p>All methods use EDTalk. The 5.30 percentage point gain compares two complete configurations. C-MET++ includes speech filtering, connector fine-tuning, prosody control, motion constraints and intensity scaling.</p>
    <p>We excluded test clips from the training pairs and ESP fitting, although speakers may overlap. We used test clips to estimate expression statistics and sampled references from the full speech pool. The 300 development pairs are a subset of the same test list.</p>
    <a href="https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/full1546_benchmark.json" target="_blank" rel="noopener">View evaluation data ↗</a>`);
  $('#fullscreen').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{notify('Use your browser’s full-screen command instead.')}
  };
  document.addEventListener('fullscreenchange',()=>{
    setIcon($('#fullscreen'),document.fullscreenElement?'compress':'expand');
    $('#fullscreen').setAttribute('aria-label',document.fullscreenElement?'Exit full screen':'Full screen');
  });

// The listening test can be run with only the keyboard.
  const broadcast=$('#broadcast'),options=all('#options button'),status=$('#exam-status');
  const description=status.textContent;
  broadcast.onclick=()=>toggle(exam);
  function audioUI(){
    const playing=!exam.paused;
    setIcon(broadcast,playing?'pause':exam.ended?'replay':'play');
    title(broadcast,playing?'Pause':exam.ended?'Replay':exam.currentTime?'Resume':'Play quiz');
  }
  ['play','pause','ended','emptied','loadedmetadata','seeked'].forEach(ev=>exam.addEventListener(ev,audioUI));
  function reaction(right){
    const file='assets/video/act0_'+(right?'right_doubao':'wrong_nailong');
    modal(right?'Correct! Here’s Doubao.':'Not quite. Here’s Nailong.',
      '<video playsinline controls preload="auto" poster="'+file+'_poster.jpg" src="'+file+'.mp4"></video>'+
      '<p><b>C &nbsp; Fission</b><br>Both modalities can express emotion. Timbre belongs to the voice, while identity and pose stay with the face.</p>'+
      '<nav><button class="pill swap">'+(right?'Hear Nailong':'Hear Doubao')+'</button><button class="pill solid proceed">Next clip →</button></nav>','reaction');
    play(panel.querySelector('video'));
    $('.swap').onclick=()=>reaction(!right);
    $('.proceed').onclick=()=>go(1);
  }
  options.forEach((b,i)=>b.onclick=()=>{
    exam.pause();
    options.forEach((el,k)=>{
      el.classList.toggle('correct',k===2);
      el.classList.toggle('wrong',k===i&&k!==2);
    });
    status.textContent='C · Fission separates shared emotion from voice timbre and facial identity.';
    $('#restart').hidden=false;
    reaction(i===2);
  });
  $('#restart').onclick=()=>{
    exam.pause();exam.currentTime=0;
    status.textContent=description;
    $('#restart').hidden=true;
    options.forEach(b=>b.classList.remove('correct','wrong'));audioUI();
  };

  const old=$('#old-clip'),failure=$('#failure');
  const bars=window.REFERENCE_PEAKS.map(height=>{
    const bar=document.createElement('i');bar.style.height=height*100+'%';$('#peaks').append(bar);return bar;
  });
  hear.onclick=()=>toggle(sample);
  function progress(){
    bars.forEach((bar,i)=>bar.classList.toggle('heard',i/bars.length<sample.currentTime/sample.duration));
    if(!sample.paused)requestAnimationFrame(progress);
  }
  sample.onplay=()=>{hear.classList.add('playing');setIcon(hear,'pause');progress()};
  sample.onpause=()=>{hear.classList.remove('playing');setIcon(hear,'play')};
  sample.onseeked=()=>{if(sample.paused)progress()};
  let pauseOnce=true;
  failure.onclick=()=>toggle(old);
  $('#before').onclick=()=>play(old);
  old.addEventListener('playing',()=>$('#before').hidden=true);
  function oldUI(){
    if(pauseOnce&&old.currentTime>=4){pauseOnce=false;old.pause()}
    title(failure,!old.paused?'Pause baseline':old.ended?'Replay baseline':old.currentTime?'Resume baseline':'Play baseline');
    setIcon(failure,old.paused?'play':'pause');
  }
  ['timeupdate','play','pause','ended'].forEach(ev=>old.addEventListener(ev,oldUI));
  // The paired demo is encoded as one synchronized video. No looping.
  const pair=$('#pair'),overlay=$('.overlay'),scrub=$('.timeline input'),pairControl=$('.timeline .toggle');
  [pair,overlay,pairControl].forEach(el=>el.onclick=()=>toggle(pair));
  const gallery=window.mountMascots({pair,modal,notify});
  function pairUI(){
    overlay.hidden=!pair.paused;
    setIcon(overlay,pair.ended?'replay':'play');
    setIcon(pairControl,pair.paused?'play':'pause');
    scrub.value=pair.duration?1000*pair.currentTime/pair.duration:0;
    $('.timeline output').textContent='0:0'+Math.round(pair.currentTime)+' / 0:09';
  }
  ['play','pause','timeupdate','ended'].forEach(ev=>pair.addEventListener(ev,pairUI));
  pair.addEventListener('ended',()=>{
    if(presenting&&index===7&&!gallery.active())$('#prompt').textContent='Space to play all three mascots';
  });
  scrub.oninput=()=>{if(pair.duration)pair.currentTime=pair.duration*(+scrub.value)/1000};

  const clips=['charisma_happy','sarcastic'],choice=all('[data-clip]'),video=$('#final-clip'),reveal=$('#reveal');
  const clipUrl=n=>'assets/video/slerp_doubao_'+clips[n]+'.mp4';
  function resetFinal(){
    ab=-1;video.pause();video.poster='assets/avatars/doubao.png';
    video.src=clipUrl(0);$('#ab-tag').textContent='A / B';
    reveal.hidden=false;reveal.setAttribute('aria-expanded','false');$('#answer').hidden=true;
    choice.forEach(btn=>{btn.setAttribute('aria-pressed','false');setIcon(btn,'play')});
    $('.film-progress').style.width='0%';
  }
  function listen(n){
    if(ab===n){toggle(video);return}
    video.pause();ab=n;
    video.poster=clipUrl(n).replace('.mp4','_poster.jpg');
    if(!video.src.endsWith(clipUrl(n)))video.src=clipUrl(n);
    video.currentTime=0;
    $('#ab-tag').textContent=n?'B':'A';
    choice.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===n)));play(video);
  }
  choice.forEach((el,i)=>el.onclick=()=>listen(i));
  video.onclick=()=>listen(Math.max(ab,0));
  function finalUI(){
    choice.forEach((el,i)=>setIcon(el,i!==ab?'play':video.ended?'replay':video.paused?'play':'pause'));
    $('.film-progress').style.width=(video.duration?video.currentTime/video.duration*100:0)+'%';
  }
  ['timeupdate','play','pause','ended'].forEach(ev=>video.addEventListener(ev,finalUI));
  reveal.onclick=()=>{
    reveal.hidden=true;reveal.setAttribute('aria-expanded','true');$('#answer').hidden=false;
  };

$('#again').onclick=resetFinal;
  function action(){
    if(window.methodAction?.(index))return;
    switch(index){
      case 0: broadcast.click();break;
      case 1: if(sample.ended||!old.paused)failure.click();else hear.click();break;
      case 2: $('#pipeline-viz').advance();break;
      case 3: $('#esp-toggle').click();break;
      case 4: $('#rhythm-toggle').click();break;
      case 5: {const g=$('#geometry-viz');g.setStage(+g.dataset.stage%3+1);break}
      case 6: {const a=all('#result-modes button');a[(a.findIndex(b=>b.getAttribute('aria-pressed')==='true')+1)%3].click();break}
      case 7:
        if(presenting?gallery.active():gallery.centered())gallery.toggle();
        else if(presenting&&pair.ended)gallery.open();
        else toggle(pair);
        break;
      case 8: if(ab===-1)listen(0);else if(!video.ended)toggle(video);else if(ab===0)listen(1);else if(!reveal.hidden)reveal.click();else listen(0);break;
    }
  }
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||e.repeat)return;
    const key=e.key.toLowerCase();
    if(panel.open){
      if(panel.classList.contains('reaction')){
        if(key==='arrowright'||key==='pagedown'){e.preventDefault();go(1)}
        if(key===' '){e.preventDefault();toggle(panel.querySelector('video'))}
      }
      return;
    }
    if(e.target.matches('textarea,select,input:not([type=range]),[contenteditable=true]'))return;
    const range=e.target.matches('input[type=range]');
    if(range&&(!presenting||e.target.matches(':focus-visible'))&&['ArrowLeft','ArrowRight','Home','End','PageUp','PageDown'].includes(e.key))return;
    if(['ArrowRight','PageDown','ArrowLeft','PageUp'].includes(e.key)){
      e.preventDefault();go(index+(['ArrowLeft','PageUp'].includes(e.key)?-1:1));return;
    }
    if(/^[0-8]$/.test(key))go(+key);
    else if(key==='home'){e.preventDefault();go(0)}
    else if(key==='end'){e.preventDefault();go(8)}
    else if(key==='p'||(presenting&&key==='escape'&&!document.fullscreenElement))$('#present').click();
    else if(key==='m')$('#overview').click();
    else if(key==='f')$('#fullscreen').click();
    else if(index===0&&/^[a-d]$/.test(key))options[key.charCodeAt(0)-97].click();
    else if(key===' '){
      if(!presenting&&e.target.matches('button:focus-visible'))return;
      e.preventDefault();
      if(readingFit())inlineFit.querySelector('.pm-play').click();
      else action();
    }
  });
  activate(hashIndex(),true);
  if(new URLSearchParams(location.search).get('present')==='1')$('#present').click();
  else if(location.hash)document.fonts.ready.then(()=>{if(!presenting)go(hashIndex(),false)});
})();
