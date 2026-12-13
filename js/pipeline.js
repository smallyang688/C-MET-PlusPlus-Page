/* Figure 2 — follow the actual C-MET example through both input paths.
   The animated curves trace dependencies, not individual learned weights. */
(() => {
  'use strict';
  const root=document.getElementById('pipeline-viz'),D=window.CMET_TRACE;
  if(!root||!D)return;
  const $=name=>root.querySelector('.pm-'+name);
  const {min,max,abs,round,floor,ceil,PI,cos,sin,pow}=Math;
  const clamp=(x,l=0,h=1)=>max(l,min(h,x));
  const mix=(x,y,t)=>x+(y-x)*t;
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  const decimal=x=>(x<0?'−':'')+abs(x).toFixed(4);
  const pad=(n,l=3)=>String(n).padStart(l,'0');
  const subtract=(a,b)=>round((a-b)*10000)/10000;
  const count=D.lip.length, seconds=count/D.fps;
  const delta=D.target.map((a,i)=>subtract(a,D.neutral[i]));
  const edited=D.base.map((v,i)=>v.map((a,k)=>a+D.increment[i][k]));
  const steps=[
    ['两路输入','参考管表情，原声管口型','<span class="blue">目标语音</span>和中性语音共用编码器。驱动视频提供原表情和姿态帧，豆包照片提供身份。成片只保留<span class="violet">视频原声</span>。',seconds],
    ['语音作差','emotion2vec+ large','同一个编码器 E 把两段语音各压成 1,024 维，再逐维相减。整段视频共用这个差向量。点选方格看数值，蓝色为正，橙色为负。',7.5],
    ['表情映射','Connector 的三路输入','整句语音差、当前五帧原表情和上一组增量一起预测本组增量。加回原表情后，灰点移到蓝点。前 20 帧以 0.1 倍速演示。',8],
    ['同步合成','EDTalk 的四路输入','身份图固定，每帧换入新表情、口型和姿态帧。绿色显示 EDTalk 从姿态帧提取的 6 个系数。拖动时间轴或点选色块查看数值。',seconds]
  ];
  const icon=name=>'<svg class="ic" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
  const voices=['参考语音','视频原声'];
  root.innerHTML='<div class="pm-toolbar"><div class="pm-steps" role="group" aria-label="选择演示步骤">'+
    steps.map(([name],i)=>'<button type="button"><span>0'+(i+1)+'</span>'+name+'</button>').join('')+
    '</div><div class="pm-tools"><button class="pm-inputs" aria-haspopup="dialog" type="button">输入清单</button><button class="pm-play" type="button"></button><button class="pm-replay" type="button">'+icon('replay')+'从头连播</button></div></div>'+
    '<div class="pm-scene"><canvas class="pm-stage" role="img"></canvas></div>'+
    '<div class="pm-strip"><div class="pm-audition">'+voices.map((name,i)=>'<button type="button" class="pm-listen" aria-pressed="false">'+icon('play')+name+'</button>').join('')+
    '</div><div class="pm-transport"><input type="range" min="0" value="0"><output class="pm-clock"></output></div></div>'+
    '<div class="pm-caption"><div class="pm-key"></div><div class="pm-explain"></div></div>'+
    '<audio preload="none" src="assets/audio/justin_duile_1shot.wav"></audio>'+
    '<audio preload="none" src="assets/video/demo_justin1shot_doubao_vanilla_fail.mp4"></audio>';
  const cv=$('stage'),g=cv.getContext('2d'),bar=root.querySelector('input');
  const buttons=[...root.querySelectorAll('.pm-steps button')],auditions=[...root.querySelectorAll('.pm-listen')];
  const sounds=[...root.querySelectorAll('audio')],reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const auto=()=>!reduce.matches;
  let step=0,phase=0,playing=auto(),tour=auto(),visible=false,active=-1,raf=0,last=0;
  let W=1000,H=318,compact=false,ready=false,drag=false,focus=null;
  let ink,sub,paper,rule,blue,purple,orange,soft,sans,mono,tiles,teal;
  let transition=null,probe=null;
  const elapsed=()=>steps[step][3]*phase;
  const frame=()=>min(count-1,floor(phase*count));
  const shortFrame=()=>min(19,floor(phase*20));
  // Give three coordinates time to be read: positive, nearly cancelled, negative.
  const examples=[257,473,911];
  const dimIndex=()=>focus??examples[min(2,floor(phase*3))];
  function text(x,y,str,c=ink,size=15,align='left',face=sans,weight=500){
    g.font=weight+' '+size+'px '+face;
    g.fillStyle=c;g.textAlign=align;g.fillText(str,x,y);
  }
  const num=(x,y,v,c=sub,size=13,align='left')=>text(x,y,v,c,size,align,mono,450);
  function ruleLine(x,y,X,Y,c=rule,w=1){
    g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
  }
  function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
  function dot(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,2*PI);g.fill()}
  function opacity(a,draw){if(a<=0)return;g.save();g.globalAlpha*=clamp(a);draw();g.restore()}
  function outline(x,y,w,h,c=ink,l=1.5){
    g.strokeStyle=c;g.lineWidth=l;g.strokeRect(x,y,w,h);
  }
  function label(x,y,s,color,size=17){
    dot(x+5,y-5,4.6,color);text(x+19,y,s,color,size,'left',sans,650);
  }
  // Precompute the texture colours once per theme.
  function rgb(c){
    const hex=c.length===4?'#'+c.slice(1).split('').map(v=>v+v).join(''):c;
    return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  }
  function gradient(a,b){
    const u=rgb(a),v=rgb(b);
    return Array.from({length:256},(_,i)=>'rgb('+u.map((x,j)=>round(mix(x,v[j],i/255))).join(',')+')');
  }
  function theme(){
    const css=getComputedStyle(root),get=k=>css.getPropertyValue('--'+k).trim();
    [ink,sub,paper,rule,blue,purple,orange,soft,sans,mono]=['ink','sub','paper','rule','blue','violet','orange','soft','sans','mono'].map(get);
    teal=get('teal');
    tiles=new Map([blue,purple,orange,sub,teal].map(c=>[c,gradient(paper,c)]));
    draw();
  }
  const tone=(c,value)=>tiles.get(c)[clamp(round(255*value),0,255)];
  const heat=(v,scale=1)=>tone(v<0?orange:blue,.045+.955*pow(min(1,abs(v)/scale),.68));
  const shader=(c,x)=>tone(c,.07+.93*clamp(x));
  function cellGrid(values,cols,rows,x,y,w,h,paint,gap=.65){
    const dx=w/cols,dy=h/rows;
    for(let k=0;k<values.length;k++){
      const u=k%cols,v=floor(k/cols);
      rect(x+u*dx,y+v*dy,dx-gap,dy-gap,paint(values[k],k,u,v));
    }
  }
  // A set of cubic paths contracts a broad signal into a narrow stream and
  // fans it back out. Progress on each path is offset by the audio envelope.
  function fibres(x,y,h,X,Y,H,c,t,n=18,power=1){
    const span=X-x;
    const curve=(u,v,p)=>mix(u,v,p*p*(3-2*p));
    g.save();g.lineCap='round';g.strokeStyle=c;
    for(let j=0;j<n;j++){
      const s=j/(n-1),a=y+(s-.5)*h,b=Y+(s-.5)*H;
      const bend=sin(s*PI*2+t*1.4)*min(11,span*.086)*power;
      const path=p=>{
        const k=1-p;
        const u=x+span*(3*k*k*p*.48+3*k*p*p*.52+p*p*p);
        const v=curve(a,b,p)+3*p*k*(1-2*p)*bend;
        return [u,v];
      };
      g.globalAlpha=.1+.11*(.5+.5*cos(s*14+t));g.lineWidth=1.1;
      g.beginPath();g.moveTo(x,a);g.bezierCurveTo(x+span*.48,a+bend,x+span*.52,b-bend,X,b);g.stroke();
      const p=(t*.75+sin(s*4.5)*.115+s*.168+abs(x)*.001)%1;
      if(p<=0)continue;
      const [cx,cy]=path(p);
      const alpha=sin(p*PI)**.5;
      g.globalAlpha=.6*alpha;
      g.lineWidth=1.45;g.beginPath();g.moveTo(...path(max(0,p-.145)));
      for(let k=3;k>=0;k--)g.lineTo(...path(max(0,p-.036*k)));
      g.stroke();g.globalAlpha=alpha;dot(cx,cy,1.55,c);
    }
    g.restore();
  }
  function waveform(x,y,w,h,signal,c,p){
    const values=signal.env,n=round(w/2.6),dx=w/n;
    for(let i=0;i<n;i++){
      let val=0;
      for(let j=floor(i*values.length/n);j<ceil((i+1)*values.length/n);j++)val=max(val,values[j]);
      const v=max(1,val*h/510);
      rect(x+dx*i,y-v,dx*.68,2*v,shader(c,.37+.62*clamp((p-i/n)*18+.4)));
    }
    ruleLine(x+w*p,y-h*.58,x+w*p,y+h*.58,c,1.25);
    dot(x+w*p,y-h*.58,2.6,c);
  }
  function spectrum(x,y,w,h,r){
    const arr=D.sounds[1].bands;
    const dx=w/arr.length,dy=h/arr[0].length;
    arr.forEach((column,i)=>column.forEach((v,j)=>{
      rect(x+i*dx,y+h-(j+1)*dy,dx+.06,dy-.2,shader(purple,pow(v/255,1.55)));
    }));
    ruleLine(x+r*w,y-3,x+r*w,y+h+3,ink,1.25);
  }
  function voiceBars(x,y,w,h,arr,c,range){
    const dx=w/arr.length;
    ruleLine(x,y,x+w,y,rule);
    arr.forEach((v,i)=>{
      const d=clamp(v/range,-1,1)*h*.5;
      rect(x+dx*i+1,y-d,dx-2,d||.5,tone(c,d<0?.58:.95));
    });
  }
  const tracks=[edited,D.lip,D.pose],names=['表情','口型','姿态'];
  const colour=j=>[blue,purple,teal][j];
  // Trace coefficient blocks in the same order as the three heatmaps.
  function stack(x,y,w,h,f,q){
    const tilt=-.22,skew=tilt*w,dx=w*.13,dy=h*.037;
    g.save();
    g.translate(x,y-skew*.5);
    for(let j=5;j>=0;j--){
      const i=j?max(0,f-f%4-4*(j-1)):f,b=j?j-1+q:0;
      g.save();
      g.translate(b*dx,-b*dy);
      g.transform(1,tilt,0,1,0,0);
      g.globalAlpha=j?.95-b*.17:1;
      rect(0,0,w,h,paper);
      const slot=(h-20)/36;
      let z=6;
      tracks.forEach((track,lane)=>{
        const c=colour(lane),scale=[5,3,4][lane];
        track[i].forEach(v=>{
          rect(5,z,w-10,slot-.55,shader(c,.12+abs(v)/scale));
          rect(w*.5,z,w*.4*clamp(v/scale,-1,1),slot-.55,c);
          z+=slot;
        });
        z+=4;
      });
      ruleLine(w*.5,5,w*.5,h-6,paper,.85);
      outline(0,0,w,h,j?sub:ink,j?.72:1.4);
      g.restore();
    }
    g.restore();
  }
  const title=(x,y,str,c=ink,s=16)=>text(x,y,str,c,s,'center',sans,640);
  // A moving marker follows each auxiliary input, including the state loop.
  function arrow(points,c,t){
    let length=0;
    const parts=points.slice(1).map(([x,y],i)=>{
      const [a,b]=points[i],d=Math.hypot(x-a,y-b);
      length+=d;
      return {x,y,a,b,d};
    });
    g.save();g.beginPath();g.moveTo(...points[0]);
    for(const p of parts)g.lineTo(p.x,p.y);
    g.lineJoin='round';g.lineWidth=1.25;g.strokeStyle=tone(c,.64);g.stroke();
    let pos=(t*.82%1)*length;
    for(const {x,y,a,b,d} of parts){
      if(pos<=d){dot(mix(a,x,pos/d),mix(b,y,pos/d),2.7,c);break}
      pos-=d;
    }
    const {x,y,a,b}=parts[parts.length-1];
    g.translate(x,y);g.rotate(Math.atan2(y-b,x-a));
    g.beginPath();g.moveTo(1,0);g.lineTo(-6,-3.5);g.lineTo(-6,3.5);
    g.fillStyle=c;g.fill();g.restore();
  }
  function operator(x,y,add){
    dot(x,y,12,ink);dot(x,y,10.7,paper);
    ruleLine(x-5.5,y,x+5.5,y,ink,1.8);
    if(add)ruleLine(x,y-5.5,x,y+5.5,ink,1.8);
  }
  function contextWindow(x,y,w,h,q,prev){
    for(let r=0;r<5;r++){
      const i=prev?q-5+r:min(count-1,q+r);
      const row=i<0?Array(10).fill(0):(prev?D.increment:D.base)[i];
      cellGrid(row,10,1,x,y+r*h/5,w,h/5,v=>tone(prev?blue:sub,.115+.8*abs(v)/4.2));
    }
  }
  const overviewGrid=()=>compact?[350,36,75]:[324,66,74];
  const diffGrid=()=>compact?[138,255,163]:[727,47,210];
  const connectorGrid=()=>compact?[12,61,114]:[9,83,154];
  const grids=()=>compact?[[20,35,157],[263,35,157],diffGrid()]:[[61,47,210],[394,47,210],diffGrid()];
  function audioGrid(box,arr=delta,selected=-1,sweep=-1){
    const [x,y,s]=box,ds=s/32;
    cellGrid(arr,32,32,x,y,s,s,(v,k,u,row)=>{
      const diff=sweep-row/32-u/192;
      if(sweep>=0&&diff<0)return soft;
      if(sweep>=0&&diff<.036)return tone(v<0?orange:blue,.83);
      return heat(v,.88);
    },max(.2,ds*.115));
    if(selected<0)return;
    const xx=x+selected%32*ds,yy=y+floor(selected/32)*ds;
    if(step===1&&playing&&focus===null){
      const pulse=phase*3%1;
      opacity(.33*(1-pulse),()=>{
        rect(x,yy,s,ds,ink);rect(xx,y,ds,s,ink);
      });
    }
    opacity(.5,()=>{ruleLine(x,yy+ds/2,x+s,yy+ds/2,ink,.85);ruleLine(xx+ds/2,y,xx+ds/2,y+s,ink,.85)});
    outline(xx-2,yy-2,ds+3.5,ds+3.5,paper,4);
    outline(xx-2,yy-2,ds+3.5,ds+3.5,ink,1.8);
  }
  function overview(skip=false){
    const t=elapsed(),f=active===0?0:frame(),r=active===0?0:phase;
    const q=floor(f/5)*5,p=active===1?1:min(1,t/1.50556);
    const [x,y,s]=overviewGrid();
    // Both reference recordings share one utterance encoder. The binned
    // spectrum below illustrates the separate, frame-synchronous speech path.
    const ex=compact?175:202,ey=compact?43:57,size=compact?36:45;
    const cy=y+s/2,op=x-29;
    title(ex+size/2,20,'emotion2vec+ large',ink,compact?16:15);
    for(let i=0;i<2;i++){
      const yy=i?cy*2-ey:ey,c=i?sub:blue,w=compact?106:125;
      label(2,yy-(compact?25:30),i?'中性语音':'目标语音',c,16);
      if(!compact)num(134,yy-30,i?'3.71 s':'1.50 s',sub,12,'right');
      waveform(3,yy,w,compact?30:39,i?D.neutralSound:D.sounds[0],c,i?min(1,t/3.712):p);
      fibres(w+8,yy,21,ex-4,yy,size*.88,c,t,12);
      audioGrid([ex,yy-size/2,size],i?D.neutral:D.target);
      fibres(ex+size+3,yy,size*.8,op-12,cy+(i?5:-5),6,c,t,10);
    }
    operator(op,cy,false);
    arrow([[op+12,cy],[x-3,cy]],blue,t);
    if(!skip)audioGrid([x,y,s],delta,-1,active<0&&t<1.5?t/1.5+.2:-1);
    title(x+s/2,y-14,'语音差 Δa',blue,16);
    if(compact){
      // Fold the pipeline on small screens. The three arrows enter
      // Connector from the right, top and bottom.
      arrow([[388,117],[388,193],[301,193]],blue,t);
      title(247,146,'驱动视频原表情',sub,16);
      arrow([[247,153],[247,176]],sub,t);
      arrow([[192,153],[142,153],[142,180]],sub,t);
      title(247,199,'Connector',ink,17);
      title(247,251,'上一组增量',blue,16);
      num(177,183,'Δv',blue,14,'center');
      arrow([[247,232],[247,210]],blue,t);
      arrow([[193,193],[157,193]],blue,t);
      arrow([[178,194],[178,245],[200,245]],blue,t);
      operator(142,193,true);
      arrow([[129,193],[104,193]],blue,t);
      title(55,154,'新表情 10 维',blue,16);
      voiceBars(4,193,96,49,edited[f],blue,5.5);
      arrow([[52,222],[52,238],[121,238],[121,388],[159,388]],blue,t);
      label(4,281,'视频原声',purple,16);
      waveform(5,311,96,29,D.sounds[1],purple,r);
      fibres(107,311,21,158,311,37,purple,t,12);
      ruleLine(121,292,121,334,paper,7);ruleLine(121,292,121,334,tone(blue,.64),1.25);
      title(205,282,'Audio2Lip',ink,16);
      spectrum(162,293,86,38,r);
      fibres(253,311,35,318,311,25,purple,t,12);
      title(373,282,'口型 20 维',purple,16);
      voiceBars(322,311,105,49,D.lip[f],purple,3.9);
      arrow([[374,336],[374,388],[267,388]],purple,t);
      title(212,355,'豆包身份图',sub,16);
      arrow([[212,359],[212,373]],sub,t);
      title(212,394,'EDTalk',ink,19);
      arrow([[212,420],[212,401]],teal,t);
      title(212,437,'驱动视频姿态帧',teal,16);
    }else{
      num(x+s/2,164,'1,024 维',sub,14,'center');
      fibres(402,cy,66,460,cy,24,blue,t,18);
      title(510,cy+6,'Connector',ink,17);
      title(510,20,'驱动视频 · 原表情',sub,15);
      contextWindow(470,30,80,26,q,false);
      arrow([[510,58],[510,82]],sub,t);
      arrow([[555,43],[617,43],[617,88]],sub,t);
      contextWindow(470,148,80,26,q,true);
      title(510,195,q?'上一组增量':'上一组增量 · 全零',blue,15);
      arrow([[510,145],[510,122]],blue,t);
      arrow([[560,cy],[602,cy]],blue,t);
      num(580,88,'Δv',blue,14,'center');
      arrow([[580,cy],[580,161],[555,161]],blue,t);
      operator(617,cy,true);
      fibres(632,cy,8,659,cy,32,blue,t,9);
      title(710,54,'新表情 · 10 维',blue);
      voiceBars(661,cy,100,75,edited[f],blue,5.5);
      fibres(766,cy,42,867,119,45,blue,t,19);
      label(2,210,'视频原声',purple,17);
      num(173,210,'8.96 s',sub,14,'right');
      waveform(3,256,170,55,D.sounds[1],purple,r);
      const words=[[0,'同学们，'],[.72,'想要多模态学习期末拿满分，'],[3,'秘诀其实全藏在这个'],[4.88,'连续情绪空间里。'],[7,'快拿小本本记下来吧！']];
      text(2,311,words.filter(([time])=>time<=t).pop()[1],sub,14);
      fibres(179,256,34,267,256,71,purple,t,18);
      title(336,210,'Mel 频谱',purple);
      spectrum(273,218,126,76,r);
      fibres(404,256,69,656,256,42,purple,t,25);
      title(519,221,'Audio2Lip',ink,17);
      text(519,303,'三帧平滑',sub,14,'center');
      title(710,210,'口型 · 20 维',purple);
      voiceBars(661,256,100,74,D.lip[f],purple,3.9);
      fibres(766,256,47,867,183,68,purple,t,17);
      title(920,20,'身份图 · 豆包',sub,15);
      arrow([[920,26],[920,49]],sub,t);
      title(920,70,'EDTalk',ink,18);
      stack(872,99,72,147,f,(t*D.fps%4)/4);
      arrow([[920,286],[920,255]],teal,t);
      title(920,309,'姿态帧 · 驱动视频',teal,15);
    }
    if(active!==-1&&!compact){
      opacity(.63,()=>active===0?rect(0,199,794,119,paper):rect(0,0,794,198,paper));
    }
  }
  function difference(skip=false){
    const boxes=grids(),k=dimIndex();
    const values=[D.target[k],D.neutral[k],delta[k]];
    const dims=['E(目标语音)','E(中性语音)','情绪差向量 Δa'];
    const p=focus===null&&playing?clamp(phase*3%1*2.6):1;
    const tint=v=>v<0?orange:blue;
    for(let i=0;i<3;i++){
      const [x,y,s]=boxes[i],a=x+s/2,c=i===2?blue:ink;
      if(!(skip&&i===2))audioGrid(boxes[i],[D.target,D.neutral,delta][i],k);
      if(compact){
        text(a,y-12,dims[i],c,17,'center',sans,620);
        num(a,y+s+20,decimal(values[i]),c,17,'center');
      }else{
        text(a,y-19,dims[i],c,18,'center',sans,630);
        num(a,y+s+37,(i===2?'Δa':i?'a₀':'a')+'['+(k+1)+']  '+(values[i]<0?'−':'+')+abs(values[i]).toFixed(4),i<2?ink:tint(values[i]),16,'center');
        const j=k%32,row=floor(k/32),cx=x+(j+.5)*s/32,cy=y+(row+.5)*s/32;
        const u=smooth((p-i*.16)*1.5);
        const X=mix(cx,a,u),Y=mix(cy,y+s+29,u);
        opacity(sin(u*PI),()=>{
          dot(X,Y,10,paper);
          dot(X,Y,8,tint(values[i]));
        });
      }
    }
    if(compact){
      text(220,126,'−',ink,30,'center');
      text(94,351,'=',ink,28,'center');
      text(365,324,'第 '+(k+1)+' 维',sub,14,'center');
      text(366,350,'点选方格',sub,14,'center');
    }else{
      for(const [i,v] of ['−','='].entries()){
        const a=boxes[i][0]+210+61;
        text(a,162,v,ink,34,'center',sans,400);
        const zoom=sin(p*PI);
        opacity(zoom,()=>ruleLine(a-15,177,a+15,177,blue,2));
      }
    }
  }
  function mapWindow(skip=false){
    // Slow the first twenty frames to 2.5 fps. Show exactly one five-frame
    // input and output window, including the zero-initialized recurrent state.
    const k=shortFrame(),q=floor(k/5)*5,u=phase*20%1,t=elapsed();
    const box=connectorGrid(),mid=compact?223:310,b=compact?107:160;
    if(!skip)audioGrid(box);
    text(box[0]+box[2]*.5,box[1]-17,'情绪差向量',blue,compact?16:17,'center',sans,650);
    num(box[0]+box[2]*.5,box[1]+box[2]+24,'1,024 维',sub,14,'center');
    const xx=compact?323:493,yy=compact?41:54,ww=compact?105:163,hh=compact?147:212;
    const dx=ww/5,dy=hh/10;
    fibres(box[0]+box[2]+5,box[1]+box[2]/2,box[2]*.76,xx-8,yy+hh*.5,hh*.9,blue,t,compact?18:32);
    const iw=compact?82:112,ih=compact?22:40;
    for(let i=0;i<2;i++){
      const Y=compact?(i?157:35):(i?237:38);
      contextWindow(mid-iw/2,Y,iw,ih,q,i);
      const caption=i?(q?'上一组增量':compact?'上组增量为零':'上一组增量全零'):'当前原表情';
      if(compact){
        title(mid,i?199:25,caption,sub,15);
      }else{
        title(mid,Y+(i?62:-13),caption+'  ·  5 × 10',sub,15);
      }
      const top=i?Y-4:Y+ih+4,tip=i?b+22:b-22;
      arrow([[mid,top],[mid,tip]],i?blue:sub,t);
    }
    // The current increment (not the edited expression) becomes next state.
    const loopY=compact?168:257,stateX=mid+iw/2+6;
    arrow([[xx-3,loopY],[stateX,loopY]],blue,t);
    if(!compact)text((xx+stateX)/2,loopY+24,'传给下一组',sub,14,'center');
    const gap=compact?53:62;
    rect(mid-gap,b-18,gap*2,36,paper);
    title(mid,b+6,'Connector',ink,compact?16:18);
    title(xx+ww/2,yy-16,compact?'增量 5 × 10':'表情增量  ·  5 × 10',blue,compact?16:17);
    for(let j=0;j<5;j++){
      const f=q+j;
      opacity(k===f?1:.62,()=>cellGrid(D.increment[f],1,10,xx+j*dx+1,yy+1,dx-1,hh,z=>heat(z,3.9),1.4));
    }
    outline(xx+(k%5)*dx-.8,yy-2,dx+1,hh+4,ink,1.65);
    num(xx+ww/2,yy+24+hh,'第 '+(q+1)+'–'+(q+5)+' 帧',sub,compact?13:14,'center');
    const left=compact?50:746,top=compact?265:61,right=compact?404:968;
    const X=v=>mix(left,right,(v+6)/11);
    const dh=compact?16:22;
    const end=top+dh*9;
    const connect=playing?smooth(u*2.5):1;
    if(!compact)fibres(xx+ww+4,yy+hh/2,hh*.91,left-37,top+dh*4.5,dh*9,blue,t,10);
    text((left+right)/2,top-(compact?20:34),'第 '+pad(k+1)+' 帧　原表情 + 增量',ink,16,'center',sans,600);
    for(const v of [-5,0,4]){
      ruleLine(X(v),top-dh*.54,X(v),end+dh*.54,v===0?sub:rule);
      num(X(v),end+dh*.5+(compact?15:21),String(v),sub,12,'center');
    }
    for(let j=0;j<10;j++){
      const y=top+dh*j;
      const x=X(D.base[k][j]),xn=mix(x,X(edited[k][j]),.18+.82*connect);
      num(left-5,y+4,pad(j+1,2),sub,12,'right');
      ruleLine(left,y,right,y,rule,.8);
      ruleLine(x,y,xn,y,blue,2.1);
      dot(x,y,3.8,sub);dot(xn,y,4.8,blue);
    }
  }
  const traceRange=()=>compact?[15,424]:[128,710];
  const trackBoxes=()=>compact?[[35,56],[126,90],[253,42]]:[[15,66],[95,97],[206,46]];
  function raster(rows){
    const extents=rows[0].map((_,j)=>{
      const arr=rows.map(r=>r[j]);
      const low=Math.min(...arr);
      return [low,Math.max(...arr)-low||1];
    });
    return rows.map(v=>v.map((z,j)=>(z-extents[j][0])/extents[j][1]));
  }
  const series=tracks.map(raster);
  function compose(){
    const [x,X]=traceRange(),w=X-x,dx=w/count,fi=frame(),cx=x+(fi+.5)*dx;
    const t=phase*seconds,dims=trackBoxes();
    const labels=['新表情','口型','姿态帧'];
    // The model takes the driving RGB frame, not an external pose vector.
    // Display the six coefficients it infers alongside the two direct codes.
    for(let j=0;j<3;j++){
      const [y,h]=dims[j],v=series[j],c=colour(j),n=v[0].length;
      const dy=h/n,detail=j===2?'内部编码 6 维':n+' 维';
      if(compact){
        label(x,y-11,labels[j]+' · '+detail,c,16);
      }else{
        text(2,y+h*.5-3,labels[j],c,17,'left',sans,650);
        text(2,y+h*.5+18,detail,sub,14);
      }
      for(let i=0;i<count;i++)for(let k=0;k<n;k++){
        rect(x+i*dx,y+k*dy,dx+.06,dy-.65,shader(c,.03+v[i][k]*.93));
      }
      opacity(.34,()=>rect(cx+1,y,max(0,X-cx-1),h,paper));
      if(!compact){
        fibres(X+5,y+h*.5,h*.96,838,[108,170,227][j],[39,80,24][j],c,t,[15,22,10][j]);
      }
    }
    const y=compact?325:278;
    waveform(x,y,w,compact?32:26,D.sounds[1],purple,phase);
    if(!compact)text(2,y+5,'视频原声',sub,14);
    for(let k=0;k<=8;k+=2){
      const a=x+k/seconds*w;
      num(a,y+33,k+' s',sub,13,k?'center':'left');
    }
    // Leave the inline mobile headings clear as the playhead passes.
    const intervals=compact?dims.map(([top,h],i)=>[top-3,i===2?y+18:top+h+2]):[[dims[0][0]-3,y+18]];
    for(const [a,b] of intervals){
      ruleLine(cx,a,cx,b,paper,4.6);
      ruleLine(cx,a,cx,b,ink,1.9);
    }
    const headY=dims[0][0]-4;
    g.beginPath();g.moveTo(cx-5,headY-5);g.lineTo(cx+5,headY-5);g.lineTo(cx,headY+3);g.fillStyle=ink;g.fill();
    if(compact){
      num(X,22,'第 '+pad(fi+1)+' 帧',ink,15,'right');
      title(58,395,'豆包身份图',sub,16);
      arrow([[107,389],[163,389]],sub,t);
      title(211,396,'EDTalk',ink,18);
      arrow([[258,389],[318,389]],blue,t);
      title(375,395,'第 '+pad(fi+1)+' 帧',ink,16);
      text(211,428,'身份图固定，三条轨迹按帧对齐',sub,16,'center');
    }else{
      title(912,19,'身份图 · 豆包',sub,16);
      arrow([[912,24],[912,43]],sub,t);
      title(912,63,'EDTalk',ink,18);
      stack(843,90,89,166,fi,(t*D.fps%4)/4);
      title(910,289,'第 '+pad(fi+1)+' 帧',ink,17);
      num(910,311,(fi/D.fps).toFixed(2)+' s   /   25 fps',sub,13,'center');
    }
    if(probe&&!playing){
      const {lane,row}=probe;
      const [ty,h]=dims[lane],s=tracks[lane];
      const cy=ty+(row+.5)*h/s[0].length,c=colour(lane);
      const x0=cx>(x+X)/2?cx-201:cx+14;
      const y0=max(1,cy-18);
      rect(x0,y0,187,36,paper);
      outline(x0,y0,187,36,rule,1);
      num(x0+12,y0+23,names[lane]+' '+pad(row+1,2)+'   '+decimal(s[fi][row]),c,15);
      dot(cx,cy,6,paper);dot(cx,cy,4,c);
    }
  }
  const scenes=[overview,difference,mapWindow,compose],locations=[overviewGrid,diffGrid,connectorGrid];
  // Move the same 32 × 32 grid between the three scales. Intermediate frames
  // always carry the same value for a cell, even while the layout is changing.
  function draw(){
    if(!ready||!tiles)return;
    g.clearRect(0,0,W,H);
    if(transition){
      const {from,to,src}=transition;
      const p=smooth(transition.time);
      const morph=from<3&&to<3;
      const exit=1-smooth(transition.time/.42);
      const enter=smooth((transition.time-.46)/.54);
      opacity(exit,()=>g.drawImage(src,0,0,W,H));
      opacity(enter,()=>{
        if(!morph)g.translate(0,10*(1-enter));
        scenes[step](morph);
      });
      if(morph){
        const a=locations[from](),b=locations[to]();
        const box=a.map((v,i)=>mix(v,b[i],p));
        const [x,y,w]=box;
        rect(x,y,w,w,paper);
        audioGrid(box);
        opacity(sin(PI*p)**4,()=>{
          text(x+w/2,y-12,'情绪差向量',blue,16,'center',sans,600);
          num(x+w/2,y+w+21,'32 × 32',sub,13,'center');
        });
      }
    }else scenes[step]();
    let readout,value;
    if(active===0){
      value=1+round((count-1)*clamp(sounds[0].currentTime/1.50556));
      readout='<b>'+min(1.5,sounds[0].currentTime).toFixed(2)+'</b> / 1.50 s';
    }else if(step===1){
      value=dimIndex()+1;
      readout='第 <b>'+pad(value,4)+'</b> / 1024 维';
    }else{
      value=(step===2?shortFrame():frame())+1;
      readout='第 <b>'+pad(value)+'</b> / '+(step===2?'020':count)+' 帧';
    }
    if(bar.valueAsNumber!==value)bar.value=value;
    bar.style.setProperty('--elapsed',100*(value-1)/(bar.max-1)+'%');
    if($('clock').dataset.content!==readout){
      $('clock').dataset.content=readout;
      $('clock').innerHTML=readout;
      bar.setAttribute('aria-valuetext',$('clock').textContent);
    }
  }
  function resize(){
    if(!cv.clientWidth||!cv.clientHeight){ready=false;return}
    compact=cv.clientWidth<=710;
    [W,H]=compact?[440,441]:[1000,318];
    const dpr=clamp(devicePixelRatio||1,1.5,2.5);
    cv.width=round(cv.clientWidth*dpr);cv.height=round(cv.clientHeight*dpr);
    g.setTransform(cv.width/W,0,0,cv.height/H,0,0);
    transition=null;ready=true;draw();
  }
  function updateUI(){
    root.dataset.stage=step+1;
    const entry=steps[step];
    $('key').textContent=entry[1];$('explain').innerHTML=entry[2];
    cv.setAttribute('aria-label',entry[0]+'。'+entry[1]+'。'+$('explain').textContent);
    cv.dataset.mode=step===1?'sample':'seek';
    bar.min='1';bar.max=step===1?1024:step===2?20:count;
    bar.setAttribute('aria-label',step===1?'选择一个语音特征维度':'查看指定帧');
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',step===i));
    $('play').innerHTML=playing?icon('pause')+'暂停':icon('play')+'播放';
    auditions.forEach((b,i)=>{
      b.setAttribute('aria-pressed',i===active);
      b.innerHTML=icon(i===active?'pause':'play')+voices[i];
    });
  }
  function stopAudio(){
    const was=active;active=-1;
    if(was>=0)sounds[was].pause();
  }
  function goto(target,continuous=false,run=auto(),animate=true){
    stopAudio();focus=null;probe=null;drag=false;
    if(ready&&animate&&step!==target&&auto()){
      const src=document.createElement('canvas');
      src.width=cv.width;src.height=cv.height;
      g.clearRect(0,0,W,H);
      scenes[step](step<3&&target<3);
      src.getContext('2d').drawImage(cv,0,0);
      transition={src,from:step,to:target,time:0};
    }else transition=null;
    step=target;tour=continuous;playing=run;
    phase=run?0:.43;
    updateUI();draw();schedule();
  }
  function tick(now){
    if(!visible||document.hidden||!playing)return;
    const dt=clamp(now-last,0,90);
    if(dt>=1000/50){
      last=now;
      if(transition){
        transition.time+=dt/(transition.to<3&&transition.from<3?800:410);
        if(transition.time>=1)transition=null;
      }else if(active!==-1){
        phase=clamp(sounds[active].currentTime/seconds);
      }else{
        phase+=dt/(1000*steps[step][3]);
        if(phase>=1){
          if(tour){goto((step+1)%4,true,true);return}
          phase=1;playing=false;updateUI();
        }
      }
      draw();
    }
    raf=requestAnimationFrame(tick);
  }
  function schedule(){
    cancelAnimationFrame(raf);
    if(playing&&visible&&!document.hidden){last=performance.now();raf=requestAnimationFrame(tick)}
  }
  function freeze(){
    stopAudio();transition=null;tour=false;playing=false;updateUI();schedule();
  }
  function inspect(i){
    if(playing||transition)freeze();
    phase=i/(+bar.max-1);
    if(step===1){focus=i;phase=(i/1024)}
    draw();
  }
  bar.oninput=()=>{probe=null;inspect(bar.valueAsNumber-1)};
  bar.onpointerup=()=>{if(document.body.classList.contains('presenting'))bar.blur()};
  function locate(e){
    const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;
    if(step===1){
      for(const [a,b,w] of grids()){
        if(x>=a&&y>=b&&x<a+w&&y<b+w){
          inspect(floor((x-a)/w*32)+floor((y-b)/w*32)*32);
          break;
        }
      }
    }else{
      const [a,b]=step===3?traceRange():[0,W];
      probe=null;
      if(step===3&&x>=a&&x<b)trackBoxes().forEach(([y0,h],lane)=>{
        if(y>=y0&&y<y0+h)probe={lane,row:floor((y-y0)/h*tracks[lane][0].length)};
      });
      inspect(min(+bar.max-1,floor(clamp((x-a)/(b-a))*bar.max)));
    }
  }
  cv.onpointerdown=e=>{drag=true;cv.setPointerCapture(e.pointerId);locate(e)};
  cv.onpointermove=e=>{if(drag)locate(e)};
  cv.onlostpointercapture=()=>{drag=false};
  $('play').onclick=()=>{
    if(playing){
      const chain=tour;
      freeze();tour=chain;
    }else{
      if(phase>=1)phase=0;
      if(step===1&&focus!==null)phase=0;
      focus=null;probe=null;playing=true;updateUI();schedule();
    }
    draw();
  };
  $('inputs').addEventListener('click',()=>{freeze();draw()});
  $('replay').onclick=()=>goto(0,true,true);
  buttons.forEach((b,i)=>b.onclick=()=>goto(i));
  root.advance=()=>goto((step+1)%4);
  sounds.forEach((m,i)=>{
    auditions[i].onclick=()=>{
      if(active===i){freeze();draw();return}
      const target=step===3&&i===1?3:0;
      goto(target,false,true,false);
      active=i;m.currentTime=0;updateUI();
      m.play().catch(()=>{if(active===i){freeze();$('explain').textContent='音频未能加载，请重试或打开离线版。'}});
    };
    m.onpause=()=>{
      if(active!==i||!m.paused)return;
      phase=clamp(m.currentTime/seconds);
      if(m.ended&&i===1)phase=1;
      freeze();draw();
    };
  });
  document.addEventListener('scenechange',e=>{
    const show=e.detail.index===2;
    if(!show&&active!==-1)freeze();
    if(show&&!visible){
      visible=true;resize();
      if(tour&&playing)goto(0,true,true,false);
    }
    visible=show;schedule();
  });
  document.addEventListener('visibilitychange',schedule);
  document.addEventListener('themechange',()=>{transition=null;theme()});
  reduce.addEventListener('change',()=>goto(step,auto(),auto(),false));
  new ResizeObserver(resize).observe(cv);
  document.fonts.ready.then(draw);
  if(!auto())phase=.43;
  updateUI();theme();resize();
})();
