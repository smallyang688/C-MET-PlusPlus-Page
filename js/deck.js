(() => {
  'use strict';
  const $=selector=>document.querySelector(selector), all=selector=>[...document.querySelectorAll(selector)];
  const scenes=all('.scene'), previous=$('#prev'), next=$('#next'), sample=$('#sample'), hear=$('#hear'), panel=$('#panel');
  const currentChapter=()=>scenes.findIndex(el=>'#'+el.id===location.hash)+1 || 1;
  const setIcon=(target,icon)=>target.querySelector('use').setAttribute('href','#i-'+icon);
  let index=0,noticeTimer,ab=-1,played=false;
  function notify(message){
    const t=$('#toast');t.textContent=message;t.style.display='block';clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>t.style.display='none',3000);
  }
  function pauseAll(){all('audio,video').forEach(el=>el.pause())}
  function play(media){
    if(media.ended)media.currentTime=0;
    media.play().catch(err=>{if(err.name!=='AbortError')notify('播放未开始，请再点一次播放按钮。')});
  }
  function toggle(media){if(media.paused)play(media);else media.pause()}
  function modal(title,content,cls=''){
    pauseAll();panel.className=cls;
    $('.panel-title h3').textContent=title;
    $('.panel-content').innerHTML=content;panel.showModal();
  }
  panel.querySelector('.close').onclick=()=>panel.close();
  panel.addEventListener('close',()=>{panel.querySelector('video')?.pause();$('.panel-content').replaceChildren()});
  panel.addEventListener('click',event=>{
    const r=panel.getBoundingClientRect();
    if(event.target===panel&&(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom))panel.close();
  });
  const steps=scenes.map((el,i)=>{
    const btn=document.createElement('button');
    btn.textContent=el.dataset.name;
    btn.setAttribute('aria-label',(i+1)+' · '+el.dataset.name);
    btn.title=el.dataset.time+'  '+el.dataset.name;
    btn.onclick=()=>go(i+1);
    $('#steps').append(btn);return btn;
  });
  function go(n,changeHash=true){
    if(n===index||n<1||n>scenes.length)return;
    pauseAll();
    if(panel.open)panel.close();
    if(changeHash)history.replaceState(null,'','#'+scenes[n-1].id);
    index=n;
    scenes.forEach((el,i)=>{
      el.hidden=i+1!==n;el.classList.toggle('arrive',!el.hidden);
      if(!el.hidden)steps[i].setAttribute('aria-current','step');
      else steps[i].removeAttribute('aria-current');
    });
    if(n===1){sample.currentTime=0;played=false}
    if(n===7)pair.currentTime=0;
    if(n===8)resetFinal();
    $('.counter b').textContent='0'+n;
    previous.disabled=n===1;
    next.title=n===8?'回到开场':'下一幕 · →';
    next.setAttribute('aria-label',n===8?'回到开场':'下一幕');
    setIcon(next,n===8?'replay':'next');
    $('#deck').scrollTop=0;
    document.dispatchEvent(new CustomEvent('scenechange',{detail:{index:n}}));
  }
  next.onclick=()=>go(index===8?1:index+1);
  previous.onclick=()=>go(index-1);
  window.addEventListener('hashchange',()=>go(currentChapter(),false));
  $('#overview').onclick=()=>{
    modal('演示目录', scenes.map((el,i)=>'<button class="jump" data-jump="'+(i+1)+'">0'+(i+1)+'　'+el.dataset.name+'<span>'+el.dataset.time+'</span></button>').join('')+
    '<p>← → 翻页　·　数字 1–8 直达　·　F 全屏<br>空格控制当前演示　·　Esc 关闭弹窗</p><a href="appendix.html" target="_blank" rel="noopener">补充实验与课堂听力 ↗</a>');
    all('[data-jump]').forEach(button=>button.onclick=()=>{panel.close();go(+button.dataset.jump)});
  };
  $('#method').onclick=()=>modal('全量评测说明',`
    <p>CREMA-D 共 1,546 对样本，五类目标情绪。Emotion-FAN 对真实目标视频的准确率为 82.92%。表中 FVD 使用 R3D-18 提取视频特征。</p>
    <p>各方法都使用 EDTalk。完整版还包含语音提纯、连接器微调、韵律控制、幅度约束和强度设置。5.30 个百分点是两套完整配置之差。</p>
    <p>训练对与 ESP 拟合按片段排除测试样本，说话人可能重叠。表情分布统计使用测试片段，评测参考从完整语音池抽取。300 对开发样本来自同一测试表。</p>
    <a href="https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/runs/full1546_benchmark.json" target="_blank" rel="noopener">查看评测数据 ↗</a>`);
  $('#fullscreen').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{notify('当前浏览器不支持网页全屏，请使用浏览器全屏模式。')}
  };
  document.addEventListener('fullscreenchange',()=>{
    setIcon($('#fullscreen'),document.fullscreenElement?'compress':'expand');
    $('#fullscreen').setAttribute('aria-label',document.fullscreenElement?'退出全屏':'全屏演示');
  });

  // The waveform is computed from the same 1.5056 s clip shipped with the deck.
  const bars=window.REFERENCE_PEAKS.map(height=>{
    const bar=document.createElement('i');bar.style.height=height*100+'%';$('#peaks').append(bar);return bar;
  });
  hear.onclick=()=>toggle(sample);
  function progress(){
    bars.forEach((bar,i)=>bar.classList.toggle('heard',i/bars.length<=sample.currentTime/sample.duration));
    if(!sample.paused)requestAnimationFrame(progress);
  }
  sample.onplay=()=>{played=true;hear.classList.add('playing');setIcon(hear,'pause');progress()};
  sample.onpause=()=>{hear.classList.remove('playing');setIcon(hear,'play')};
  $('#failure').onclick=()=>{
    modal('原版 C-MET · 单条参考',`<video controls playsinline preload="auto" poster="assets/video/demo_justin1shot_doubao_vanilla_fail_poster.jpg" src="assets/video/demo_justin1shot_doubao_vanilla_fail.mp4"></video>
    <p>EDTalk 直接驱动豆包 · AI 合成演示</p>`,'demo');
    const vid=panel.querySelector('video');
    let first=true;
    vid.ontimeupdate=()=>{if(first&&vid.currentTime>=4){vid.pause();first=false}};
    play(vid);
  };

  // The paired demo is encoded as one synchronized video. No looping.
  const pair=$('#pair'),overlay=$('.overlay'),scrub=$('.timeline input'),pairControl=$('.timeline .toggle');
  [pair,overlay,pairControl].forEach(el=>el.onclick=()=>toggle(pair));
  function pairUI(){
    overlay.hidden=!pair.paused;
    setIcon(overlay,pair.ended?'replay':'play');
    setIcon(pairControl,pair.paused?'play':'pause');
    scrub.value=pair.duration?1000*pair.currentTime/pair.duration:0;
    $('.timeline output').textContent='0:0'+Math.round(pair.currentTime)+' / 0:09';
  }
  ['play','pause','timeupdate','ended'].forEach(ev=>pair.addEventListener(ev,pairUI));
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

  // A presenter can use just arrows, Space and Esc for the whole script.
  function action(){
    switch(index){
      case 1: if(played&&sample.paused)$('#failure').click();else hear.click();break;
      case 2: {const buttons=all('.pm-mode button');buttons[(buttons.findIndex(b=>b.getAttribute('aria-pressed')==='true')+1)%3].click();break}
      case 3: $('#esp-toggle').click();break;
      case 4: $('#rhythm-toggle').click();break;
      case 5: {const g=$('#geometry-viz');g.setStage(+g.dataset.stage%3+1);break}
      case 6: {const a=all('#result-modes button');a[(a.findIndex(b=>b.getAttribute('aria-pressed')==='true')+1)%3].click();break}
      case 7: toggle(pair);break;
      case 8: if(ab===-1)listen(0);else if(!video.ended)toggle(video);else if(ab===0)listen(1);else if(!reveal.hidden)reveal.click();else listen(0);break;
    }
  }
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||e.repeat)return;
    if(panel.open){
      if(e.key==='ArrowRight'&&panel.classList.contains('demo')){e.preventDefault();panel.close();go(2)}
      return;
    }
    if(e.target.matches('input,textarea,select'))return;
    if(['ArrowRight','PageDown','ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();go(index+(['ArrowLeft','PageUp'].includes(e.key)?-1:1));return}
    if(/^[1-8]$/.test(e.key))go(+e.key);
    else if(e.key==='Home')go(1);
    else if(e.key==='End')go(8);
    else if(e.key.toLowerCase()==='m')$('#overview').click();
    else if(e.key.toLowerCase()==='f')$('#fullscreen').click();
    else if(e.key===' '){e.preventDefault();action()}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseAll()});
  go(currentChapter(),false);
})();
