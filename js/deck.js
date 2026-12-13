(() => {
  'use strict';
  const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
  const scenes=all('.scene'),panel=$('#panel'),exam=$('#exam-audio'),sample=$('#sample'),hear=$('#hear');
  const previous=$('#prev'),next=$('#next'),body=document.body;
  const setIcon=(target,icon)=>target.querySelector('use').setAttribute('href','#i-'+icon);
  const title=(button,label)=>button.querySelector('span').textContent=label;
  const hashIndex=()=>Math.max(0,scenes.findIndex(s=>'#'+s.id===location.hash));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let index=-1,presenting=false,noticeTimer,ab=-1;
  function notify(message){
    const t=$('#toast');t.textContent=message;t.style.display='block';clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>t.style.display='none',3000);
  }
  function pauseAll(except){all('audio,video').forEach(el=>{if(el!==except&&!el.paused)el.pause()})}
  function play(media){
    pauseAll(media);
    if(media.ended)media.currentTime=0;
    media.play().catch(err=>{if(err.name!=='AbortError')notify('播放未开始，请再点一次播放按钮。')});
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
    '空格 播放听力　·　A / B / C / D 作答','空格 听原声，再按一次看原版',
    '空格 进入下一步　·　拖动查看数值','空格 切换提纯　·　点选语音可追踪','空格 播放或暂停　·　拖动时间轴',
    '空格 缩短，再按一次转向','空格 切换图表','空格 播放同屏对比','空格 依次播放 A、B，再揭晓'
  ];
  const steps=scenes.map((s,i)=>{
    const link=document.createElement('a');
    link.href='#'+s.id;link.textContent=s.dataset.name;
    link.onclick=e=>{e.preventDefault();go(i)};
    $('#steps').append(link);return link;
  });
  function activate(n,force=false){
    if(index===n&&!force)return;
    index=n;
    scenes.forEach((s,i)=>{
      s.classList.toggle('live',i===n);
      if(i===n)steps[i].setAttribute('aria-current','location');
      else steps[i].removeAttribute('aria-current');
    });
    $('.step-title').textContent='0'+index+'　'+scenes[index].dataset.name;
    $('#prompt').textContent=hints[index];
    previous.disabled=index===0;
    next.title=index===8?'回到开场':'下一节 · →';
    next.setAttribute('aria-label',next.title);
    setIcon(next,index===8?'replay':'next');
    document.dispatchEvent(new CustomEvent('scenechange',{detail:{index}}));
  }
  function go(n,update=true){
    if(n<0||n>=scenes.length)return;
    if(panel.open)panel.close();
    pauseAll();
    if(update)history.replaceState(null,'','#'+scenes[n].id);
    if(n===0&&index!==0)$('#restart').click();
    if(n===8&&index!==8)resetFinal();
    if(n===1&&index!==1){
      if(sample.currentTime)sample.currentTime=0;
      if(old.currentTime)old.currentTime=0;
      pauseOnce=true;
      $('#before').hidden=false;
    }
    if(n===7&&index!==7)pair.currentTime=0;
    activate(n,true);
    if(presenting||n===0)scrollTo(0,0);
    else scenes[n].scrollIntoView({block:'start'});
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
    presenting=body.classList.toggle('presenting');
    const button=$('#present');
    button.setAttribute('aria-pressed',presenting);
    setIcon(button,presenting?'book':'play');
    title(button,presenting?'返回文章':'课堂演示');
    go(index);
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
    modal('演示目录',scenes.map((s,i)=>'<button class="jump '+(i===index?'current':'')+'" data-jump="'+i+'">0'+i+'　'+s.dataset.name+'<span>'+s.dataset.time+'</span></button>').join('')+
    '<p>← → 翻页　·　数字 0–8 直达　·　空格操作当前图<br>P 切换课堂演示　·　F 全屏　·　Esc 关闭</p><a href="appendix.html" target="_blank" rel="noopener">补充实验与六角色画廊 ↗</a>');
    all('[data-jump]').forEach(b=>b.onclick=()=>go(+b.dataset.jump));
  };
  $('.pm-inputs')?.addEventListener('click',()=>{
    modal('图 2　原版 C-MET 输入清单',$('#pipeline-inputs').innerHTML,'pm-spec-panel');
    panel.scrollTop=0;
  });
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

// The listening test can be run with only the keyboard.
  const broadcast=$('#broadcast'),options=all('#options button'),status=$('#exam-status');
  const description=status.textContent;
  broadcast.onclick=()=>toggle(exam);
  function audioUI(){
    const playing=!exam.paused;
    setIcon(broadcast,playing?'pause':exam.ended?'replay':'play');
    title(broadcast,playing?'暂停听力':exam.ended?'重播听力':exam.currentTime?'继续听力':'开始听力');
  }
  ['play','pause','ended','emptied','loadedmetadata','seeked'].forEach(ev=>exam.addEventListener(ev,audioUI));
  function reaction(right){
    const file='assets/video/act0_'+(right?'right_doubao':'wrong_nailong');
    modal(right?'答对了！豆包有话说':'再想想，听听奶龙怎么说',
      '<video playsinline controls preload="auto" poster="'+file+'_poster.jpg" src="'+file+'.mp4"></video>'+
      '<p><b>C　Fission（分解）</b><br>声音和脸可以共享情绪。音色留在声音里，身份和姿态留在脸上。</p>'+
      '<nav><button class="pill swap">'+(right?'看看答错时':'看看答对时')+'</button><button class="pill solid proceed">听下一句 →</button></nav>','reaction');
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
    status.textContent='答案 C　分解让我们把共享的情绪和各自特有的音色、身份等信息分开。';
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
    title(failure,!old.paused?'暂停原版':old.ended?'重播原版':old.currentTime?'继续播放':'播放原版效果');
    setIcon(failure,old.paused?'play':'pause');
  }
  ['timeupdate','play','pause','ended'].forEach(ev=>old.addEventListener(ev,oldUI));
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

$('#again').onclick=resetFinal;
  function action(){
    switch(index){
      case 0: broadcast.click();break;
      case 1: if(sample.ended||!old.paused)failure.click();else hear.click();break;
      case 2: $('#pipeline-viz').advance();break;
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
      e.preventDefault();action();
    }
  });
  activate(hashIndex(),true);
  if(new URLSearchParams(location.search).get('present')==='1')$('#present').click();
  else if(location.hash)document.fonts.ready.then(()=>{if(!presenting)go(hashIndex(),false)});
})();
