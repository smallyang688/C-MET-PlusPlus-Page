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
    ['两路输入','语气与台词各有来源','<span class="blue">参考语音</span>只用来提取一个固定的情绪方向。<span class="violet">视频原声</span>决定每一帧的口型。分别播放两段声音，听听最后留下了谁的台词。',seconds],
    ['语音作差','相近的分量会抵消','将目标语音和中性语音分别编码，再逐维相减。点选任一格，跟踪同一维的数值。蓝色为正，橙色为负，颜色越浅就越接近零。',7.5],
    ['表情映射','每次预测五帧','连接器结合语音差向量、这一组的原表情和上一组增量，预测本组变化。灰点是原值，蓝点是编辑后的值。这里以 0.1 倍速演示前 20 帧。',8],
    ['同步合成','两条轨迹，同一时刻','拖动时间轴，点选色块看数值。EDTalk 把同一帧的 10 维表情和 20 维口型，与人物身份、头部姿态一起合成画面。',seconds]
  ];
  const icon=name=>'<svg class="ic" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
  const voices=['参考语音','视频原声'];
  root.innerHTML='<div class="pm-toolbar"><div class="pm-steps" role="group" aria-label="选择演示步骤">'+
    steps.map(([name],i)=>'<button type="button"><span>0'+(i+1)+'</span>'+name+'</button>').join('')+
    '</div><div class="pm-tools"><button class="pm-play" type="button"></button><button class="pm-replay" type="button">'+icon('replay')+'从头连播</button></div></div>'+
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
  let ink,sub,paper,rule,blue,purple,orange,soft,sans,mono,tiles;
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
    [ink,sub,paper,rule,blue,purple,orange,soft,sans,mono]=['ink','sub','paper','rule','blue','violet','orange','soft','mono','sans'].map(get);
    tiles=new Map([blue,purple,orange,sub].map(c=>[c,gradient(paper,c)]));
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
// A frame is illustrated by its two groups of control coefficients.
  // The small sheets behind it contain preceding frames from the same clip.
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
      const slot=(h-20)/30;
      [edited[i],D.lip[i]].forEach((group,lane)=>{
        const c=lane?purple:blue;
        group.forEach((v,k)=>{
          const z=(k+(lane?10:0))*slot+7+lane*5;
          rect(5,z,w-10,slot-.65,shader(c,.12+abs(v)/(lane?3:5)));
          rect(w*.5,z,w*.4*clamp(v/(lane?3:5),-1,1),slot-.65,c);
        });
      });
      ruleLine(w*.5,6,w*.5,h-7,paper,.85);
      outline(0,0,w,h,j?sub:ink,j?.72:1.4);
      g.restore();
    }
    g.restore();
  }
  const overviewGrid=()=>compact?[195,55,86]:[330,38,104];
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
    const words=[ [0,'同学们，'],[.72,'想要多模态学习期末拿满分，'],[3,'秘诀其实全藏在这个'],[4.88,'连续情绪空间里。'],[7,'快拿小本本记下来吧！'] ];
    const transcript=words.filter(([time])=>time<=t).pop()[1];
    const p=active===1?1:min(1,t/1.50556);
    const [x,y,s]=overviewGrid();
    if(compact){
      label(2,25,'参考语音',blue,16);num(135,25,'1.50 s',sub,13,'right');
      label(2,209,'视频原声',purple,16);num(135,209,'8.96 s',sub,13,'right');
      waveform(2,98,125,71,D.sounds[0],blue,p);
      waveform(2,276,125,71,D.sounds[1],purple,r);
      num(238,26,'1,024 维',blue,14,'center');
      text(238,168,'情绪方向固定',sub,15,'center');
      text(238,209,'原声频谱',purple,16,'center');
      spectrum(179,236,119,76,r);
      num(226,343,'Audio2Lip',sub,14,'center');
      fibres(131,98,37,x-6,98,77,blue,t,13);
      fibres(131,276,37,175,276,68,purple,t,13);
      fibres(x+s+4,99,75,345,139,49,blue,t,13);
      fibres(302,276,62,345,222,97,purple,t,13);
      stack(347,106,54,170,f,(t*D.fps%4)/4);
      num(390,78,'EDTalk',ink,15,'center');
      text(391,309,'第 '+(f+1)+' 帧',ink,14,'center');
      ruleLine(1,373,438,373);
      label(15,412,'10 维表情',blue);label(243,412,'20 维口型',purple);
    }else{
      for(let lane=0;lane<2;lane++){
        const v=lane?purple:blue,cy=lane?239:88;
        label(2,cy-55,voices[lane],v,18);
        num(208,cy-55,lane?'8.96 s':'1.50 s',sub,14,'right');
        waveform(3,cy,205,67,D.sounds[lane],v,lane?r:p);
        text(2,cy+63,lane?transcript:'“哦～你讲得太对了！”',sub,14);
        const band=lane?88:95;
        fibres(216,cy,30,lane?311:323,cy,band,v,t,22);
        fibres(lane?456:441,cy,band,570,cy,48,v,t,22);
        fibres(737,cy,55,838,lane?207:116,lane?115:57,v,t,19);
        text(653,cy-55,lane?'口型 · 20 维':'表情 · 10 维',v,17,'center',sans,650);
        voiceBars(579,cy,151,78,lane?D.lip[f]:edited[f],v,lane?3.9:5.5);
        num(653,cy+62,lane?'Audio2Lip':'Connector',sub,14,'center');
      }
      text(382,24,'情绪方向',ink,16,'center',sans,600);
      num(382,160,'1,024 维 · 固定',sub,13,'center');
      text(382,187,'原声频谱',ink,16,'center',sans,600);
      spectrum(317,200,132,86,r);
      num(382,307,'随时间变化',sub,13,'center');
      stack(845,69,94,195,f,(t*D.fps%4)/4);
      text(914,27,'EDTalk',ink,17,'center',mono,600);
      num(914,300,'第 '+pad(f+1)+' 帧',ink,15,'center');
    }
    if(!skip)audioGrid([x,y,s],delta,-1,active<0&&t<1.75?t/1.5+.29:-1);
    if(active!==-1){
      const lower=active===0;
      opacity(.68,()=>rect(0,lower?(compact?179:166):0,compact?333:747,compact?175:164,paper));
    }
  }
  function difference(skip=false){
    const boxes=grids(),k=dimIndex();
    const values=[D.target[k],D.neutral[k],delta[k]];
    const dims=['目标语音','中性基准','情绪差向量'];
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
    const box=connectorGrid(),a=compact?183:310,b=compact?102:160;
    if(!skip)audioGrid(box);
    text(box[0]+box[2]*.5,box[1]-17,'情绪差向量',blue,compact?16:17,'center',sans,650);
    num(box[0]+box[2]*.5,box[1]+box[2]+24,'1,024 维',sub,14,'center');
    const xx=compact?323:493,yy=compact?41:54,ww=compact?105:163,hh=compact?147:212;
    const dx=ww/5,dy=hh/10;
    fibres(box[0]+box[2]+5,box[1]+box[2]/2,box[2]*.76,xx-8,yy+hh*.5,hh*.9,blue,t,compact?18:32);
    if(!compact){
      const inputs=[D.base.slice(q,q+5),q?D.increment.slice(q-5,q):Array.from({length:5},()=>Array(10).fill(0))];
      for(let i=0;i<2;i++){
        const Y=i?237:38;
        inputs[i].forEach((row,r)=>cellGrid(row,10,1,a-53,Y+r*8,106,8,v=>tone(i?blue:sub,.115+.8*abs(v)/4.2)));
        text(a,Y+(i?62:-13),i?(q?'上一组增量':'上一组 · 初始为零'):'当前原表情',sub,14,'center');
        const top=i?Y-5:Y+43,tip=i?b+24:b-24;
        ruleLine(a,top,a,tip,sub);
        dot(a,mix(top,tip,(t*1.2)%1),3,blue);
      }
    }
    const mid=compact?219:a;
    rect(mid-(compact?39:55),b-18,compact?78:110,36,paper);
    text(mid,b+5,'连接器',ink,compact?16:17,'center',sans,650);
    text(xx+ww/2,yy-16,'表情增量',blue,compact?16:17,'center',sans,620);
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
const traceRange=()=>compact?[15,424]:[113,728];
  const trackBoxes=()=>compact?[[36,67],[140,98]]:[[24,78],[132,113]];
  function raster(rows){
    const extents=rows[0].map((_,j)=>{
      const arr=rows.map(r=>r[j]);
      const low=Math.min(...arr);
      return [low,Math.max(...arr)-low||1];
    });
    return rows.map(v=>v.map((z,j)=>(z-extents[j][0])/extents[j][1]));
  }
  const series=[raster(edited),raster(D.lip)];
  function compose(){
    const [x,X]=traceRange(),w=X-x,dx=w/count,fi=frame(),cx=x+(fi+.5)*dx;
    const t=phase*seconds;
    const dims=trackBoxes();
    // Each row gets a common range over the whole utterance. A bright column
    // picks the exact vectors for a single frame on both tracks.
    for(let j=0;j<2;j++){
      const [y,h]=dims[j],v=series[j],c=j?purple:blue,n=v[0].length;
      const dy=h/n;
      if(compact){
        label(x,y-11,j?'口型 · 20 维':'表情 · 10 维',c,16);
      }else{
        text(2,y+h*.5-5,j?'口型':'表情',c,17,'left',sans,650);
        num(2,y+h*.5+18,n+' 维',sub,14);
      }
      for(let i=0;i<count;i++)for(let k=0;k<n;k++){
        rect(x+i*dx,y+k*dy,dx+.06,dy-.75,shader(c,.03+v[i][k]*.93));
      }
      opacity(.34,()=>rect(cx+1,y,X-cx-1,h,paper));
      if(!compact){
        fibres(X+5,y+h*.5,h*.96,833,j?187:99,j?112:60,c,t,10*(j+1));
      }
    }
    const y=compact?284:279;
    waveform(x,y,w,compact?35:28,D.sounds[1],purple,phase);
    if(!compact)text(2,y+5,'视频原声',sub,14);
    for(let k=0;k<=8;k+=2){
      const a=x+k/seconds*w;
      num(a,y+33,k+' s',sub,13,k?'center':'left');
    }
    ruleLine(cx,dims[0][0]-3,cx,y+19,paper,4.6);
    ruleLine(cx,dims[0][0]-4,cx,y+19,ink,1.9);
    const headY=dims[0][0]-4;
    g.beginPath();g.moveTo(cx-5,headY-5);g.lineTo(cx+5,headY-5);g.lineTo(cx,headY+3);g.fillStyle=ink;g.fill();
    if(compact){
      num(X,22,'第 '+pad(fi+1)+' 帧',ink,14,'right');
      text(14,358,'当前表情',blue,16);
      text(14,416,'当前口型',purple,16);
      voiceBars(106,353,317,46,edited[fi],blue,5.5);
      voiceBars(106,411,317,46,D.lip[fi],purple,4.1);
    }else{
      text(908,24,'第 '+pad(fi+1)+' 帧',ink,17,'center',sans,650);
      stack(840,62,96,186,fi,(t*D.fps%4)/4);
      num(911,282,(fi/D.fps).toFixed(2)+' s',ink,15,'center');
      num(911,305,'25 fps',sub,13,'center');
    }
    if(probe&&!playing){
      const {lane,row}=probe;
      const [ty,h]=dims[lane],s=lane?D.lip:edited;
      const cy=ty+(row+.5)*h/s[0].length,c=lane?purple:blue;
      const x0=cx>(x+X)/2?cx-201:cx+14;
      const y0=cy-18;
      rect(x0,y0,187,36,paper);
      outline(x0,y0,187,36,rule,1);
      num(x0+12,y0+23,(lane?'口型':'表情')+' '+pad(row+1,2)+'   '+decimal(s[fi][row]),c,15);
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
        if(y>=y0&&y<y0+h)probe={lane,row:floor((y-y0)/h*(lane?20:10))};
      });
      inspect(round(clamp((x-a)/(b-a))*(bar.max-1)));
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
