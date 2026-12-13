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
  const blockSize=5,blocks=ceil(count/blockSize),times=[0];
  // Slow down the first handoffs, then visit every block in sequence.
  for(let b=0;b<blocks;b++)times.push(times[b]+.145+2.68*pow(.6,b));
  const runtime=times[blocks]+.58;
  const steps=[
    ['Overview','What C-MET learned','From recordings of basic emotions, C-MET learned to predict how a face changes when a <span class="blue">voice</span> changes. Its connector saw no examples of people acting sarcastic.',seconds],
    ['Subtract','A direction in speech','Pretrained <span class="blue">emotion2vec+ large</span> encodes both voices. Subtract the neutral embedding to get a direction in speech space.',7.5],
    ['Map','Inputs','The voice shift stays fixed. Each prediction becomes the <span class="blue">prior residual</span> for the next five frames.',runtime],
    ['Render','Zero-shot transfer','EDTalk combines the portrait, pose, lip motion and edited expression. Doubao speaks <span class="violet">her own lines</span> with an expression guided by the <span class="blue">reference voice</span>.',seconds]
  ];
  const fitData=window.CMET_FIT,fitSeconds=14;
  const inlineFit=document.getElementById('sarcasm-inline');
  const useFitStep=()=>fitData&&(!inlineFit||document.body.classList.contains('presenting'));
  let solo=false;
  const caption=document.getElementById('pipeline-caption');
  const captions=[
    caption.innerHTML,
    'This pair uses the opening “Oh” and one neutral clip. How much of the difference comes from the speaker or the words?',
    'The first block starts with zeros. <span class="pm-swatch">Positive</span> <span class="pm-swatch pm-negative">Negative</span>',
    'The connector saw no sarcasm in training. At inference, C-MET usually averages ten pairs. We only caught that “Oh” once.'
  ];
  const icon=name=>'<svg class="ic" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
  const voices=['Target voice','Dialogue'];
  root.innerHTML='<div class="pm-toolbar"><div class="pm-steps" role="group" aria-label="Choose a step in the C-MET animation">'+
    steps.map(([name],i)=>'<button type="button"><span>0'+(i+1)+'</span>'+name+'</button>').join('')+
    '</div><div class="pm-tools"><button class="pm-inputs" aria-haspopup="dialog" type="button">Input details</button><button class="pm-play" type="button"></button><button class="pm-replay" type="button">'+icon('replay')+'Replay all</button></div></div>'+
    '<div class="pm-scene"><canvas class="pm-stage" role="img"></canvas></div>'+
    '<div class="pm-strip"><div class="pm-audition">'+voices.map((name,i)=>'<button type="button" class="pm-listen" aria-pressed="false">'+icon('play')+name+'</button>').join('')+
    '</div><div class="pm-compare" hidden><button type="button">Happy only</button><button type="button">Full fit</button>'+
    '</div><div class="pm-count" hidden><button type="button">1 pair</button><button type="button">10 pairs</button>'+
    '</div><div class="pm-transport"><input type="range" min="0" value="0"><output class="pm-clock"></output></div></div>'+
    '<div class="pm-caption"><div class="pm-key"></div>'+
    '<div class="pm-subviews" role="group" aria-label="Explore speech directions" hidden><button type="button">Voice shift</button><button type="button">10-shot</button><button type="button">Sarcasm fit</button></div>'+
    '<div class="pm-explain"></div></div>'+
    '<audio preload="none" src="assets/audio/justin_duile_1shot.wav"></audio>'+
    '<audio preload="none" src="assets/video/demo_justin1shot_doubao_vanilla_fail.mp4"></audio>';
  // All views under Subtract share the same Space-key advance to Map.
  const FIT=steps.length;
  steps.push(['Sarcasm fit','A separate experiment','In <span class="blue">emotion2vec+ large</span>, familiar directions approximate sarcasm. The connector can reuse the link it learned between voice and face.',fitSeconds]);
  captions.push('We fitted the mean of 25 synthetic clips. The connector takes the full shift. Face cosine averages 40 neutral windows.');
  const AVG=steps.length,averageData=window.CMET_AVERAGE,averageSeconds=11.6;
  let followAverage=false;
  steps.push(['10-shot','Why average ten pairs?','C-MET uses <span class="blue">ten target clips and ten neutral clips</span>. Averaging can reduce the effect of speaker and wording, leaving a clearer tone.',averageSeconds]);
  captions.push('Synthetic sarcasm · 32 of 1,024 features per strip. The curve compares the mean with other clips.');
  const pairButtons=[...$('count').children];
  const subviews=[...$('subviews').children],compare=[...$('compare').children];
  const cv=$('stage'),g=cv.getContext('2d'),bar=root.querySelector('input');
  const buttons=[...root.querySelectorAll('.pm-steps button')],auditions=[...root.querySelectorAll('.pm-listen')];
  const sounds=[...root.querySelectorAll('audio')],reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const auto=()=>!reduce.matches;
  let step=0,phase=0,playing=auto(),tour=auto(),visible=false,active=-1,raf=0,last=0;
  let W=1000,H=318,compact=false,ready=false,drag=false,focus=null;
  let ink,sub,paper,rule,blue,purple,orange,soft,sans,mono,tiles,teal;
  let transition=null,probe=null,inView=true;
  const elapsed=()=>steps[step][3]*phase;
  const frame=()=>min(count-1,floor(phase*count));
  // Give three coordinates time to be read: positive, nearly cancelled, negative.
  const examples=[257,473,911];
  const dimIndex=()=>focus??examples[min(2,floor(phase*3))];
  // Share the drawing code, with one context for each canvas.
  function makePainter(g){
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
    function cellGrid(values,cols,rows,x,y,w,h,paint,gap=.65){
      const dx=w/cols,dy=h/rows;
      for(let k=0;k<values.length;k++){
        const u=k%cols,v=floor(k/cols);
        rect(x+u*dx,y+v*dy,dx-gap,dy-gap,paint(values[k],k,u,v));
      }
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
    function fitHeat(box,values){
      const [x,y,s]=box;
      cellGrid(values,32,32,x,y,s,s,v=>heat(v,fitScale),s/290);
    }
    function fitLink(x,y,X,Y,c,amount,t){
      const mid=(x+X)/2;
      g.save();g.lineCap='round';g.beginPath();g.moveTo(x,y);
      g.bezierCurveTo(mid,y,mid,Y,X,Y);
      g.strokeStyle=rule;g.lineWidth=1;g.stroke();
      if(amount>0){
        const d=Math.hypot(X-x,Y-y)*1.22;
        g.setLineDash([d*amount,d]);g.lineWidth=1.7;g.strokeStyle=c;
        g.globalAlpha*=.54;g.stroke();
        if(t>0&&t<1){
          g.globalAlpha=1;g.setLineDash([12,2*d]);g.lineDashOffset=12-t*d;
          g.lineWidth=3;g.stroke();
        }
      }
      g.restore();
    }
    return {text,num,ruleLine,rect,dot,cellGrid,title,arrow,fitHeat,fitLink};
  }
  const painter=makePainter(g);
  const {text,num,ruleLine,rect,dot,cellGrid,title,arrow,fitHeat,fitLink}=painter;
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
    mapPalette();
    tiles=new Map([blue,purple,orange,sub,teal].map(c=>[c,gradient(paper,c)]));
    draw();
  }
  const tone=(c,value)=>tiles.get(c)[clamp(round(255*value),0,255)];
  const heat=(v,scale=1)=>tone(v<0?orange:blue,.045+.955*pow(min(1,abs(v)/scale),.68));
  const shader=(c,x)=>tone(c,.07+.93*clamp(x));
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
  const tracks=[edited,D.lip,D.pose],names=['Expr.','Lips','Pose'];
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
  const connectorGrid=()=>compact?[167,25,106]:[182,100,96];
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
    title(ex+size/2+(compact?24:4),20,'emotion2vec+ large',ink,compact?16:14);
    for(let i=0;i<2;i++){
      const yy=i?cy*2-ey:ey,c=i?sub:blue,w=compact?106:125;
      label(2,yy-(compact?25:30),i?'Neutral voice':'Target voice',c,compact?16:15);
      if(!compact){
        if(i===0&&active===0)text(2,yy+37,'Oh, you’re so right!',blue,14);
        else num(65,yy+37,i?'3.71 s':'1.50 s',sub,12,'center');
      }
      waveform(3,yy,w,compact?30:39,i?D.neutralSound:D.sounds[0],c,i?min(1,t/3.712):p);
      fibres(w+8,yy,21,ex-4,yy,size*.88,c,t,12);
      audioGrid([ex,yy-size/2,size],i?D.neutral:D.target);
      fibres(ex+size+3,yy,size*.8,op-12,cy+(i?5:-5),6,c,t,10);
    }
    operator(op,cy,false);
    arrow([[op+12,cy],[x-3,cy]],blue,t);
    if(!skip)audioGrid([x,y,s],delta,-1,active<0&&t<1.5?t/1.5+.2:-1);
    title(x+s/2,y-14,compact?'Voice Δa':'Voice shift Δa',blue,compact?16:15);
    if(compact){
      // Fold the pipeline on small screens. The three arrows enter
      // Connector from the right, top and bottom.
      arrow([[388,117],[388,193],[301,193]],blue,t);
      title(247,146,'Source expression',sub,16);
      arrow([[247,153],[247,176]],sub,t);
      arrow([[192,153],[142,153],[142,180]],sub,t);
      title(247,199,'Connector',ink,17);
      title(247,251,'Previous residual',blue,15);
      num(177,183,'Δv',blue,14,'center');
      arrow([[247,232],[247,210]],blue,t);
      arrow([[193,193],[157,193]],blue,t);
      arrow([[167,194],[167,245],[177,245]],blue,t);
      operator(142,193,true);
      arrow([[129,193],[104,193]],blue,t);
      title(58,154,'Edited · 10D',blue,16);
      voiceBars(4,193,96,49,edited[f],blue,5.5);
      arrow([[52,222],[52,238],[121,238],[121,388],[159,388]],blue,t);
      label(4,281,'Dialogue',purple,16);
      waveform(5,311,96,29,D.sounds[1],purple,r);
      fibres(107,311,21,158,311,37,purple,t,12);
      ruleLine(121,292,121,334,paper,7);ruleLine(121,292,121,334,tone(blue,.64),1.25);
      title(205,282,'Audio2Lip',ink,16);
      spectrum(162,293,86,38,r);
      fibres(253,311,35,318,311,25,purple,t,12);
      title(373,282,'Lips · 20D',purple,16);
      voiceBars(322,311,105,49,D.lip[f],purple,3.9);
      arrow([[374,336],[374,388],[267,388]],purple,t);
      title(212,355,'Doubao photo',sub,16);
      arrow([[212,359],[212,373]],sub,t);
      title(212,394,'EDTalk',ink,19);
      arrow([[212,420],[212,401]],teal,t);
      title(212,437,'Pose frame',teal,16);
    }else{
      num(x+s/2,164,'1,024D',sub,14,'center');
      fibres(402,cy,66,460,cy,24,blue,t,18);
      title(510,cy+6,'Connector',ink,17);
      title(510,20,'Source expression',sub,15);
      contextWindow(470,30,80,26,q,false);
      arrow([[510,58],[510,82]],sub,t);
      arrow([[555,43],[617,43],[617,88]],sub,t);
      contextWindow(470,148,80,26,q,true);
      title(510,195,q?'Previous residual':'Previous residual = 0',blue,15);
      arrow([[510,145],[510,122]],blue,t);
      arrow([[560,cy],[602,cy]],blue,t);
      num(580,88,'Δv',blue,14,'center');
      arrow([[580,cy],[580,161],[555,161]],blue,t);
      operator(617,cy,true);
      fibres(632,cy,8,659,cy,32,blue,t,9);
      title(710,49,'Edited expression',blue,15);
      num(710,159,'10D',sub,14,'center');
      voiceBars(661,cy,100,75,edited[f],blue,5.5);
      fibres(766,cy,42,867,119,45,blue,t,19);
      label(2,210,'Dialogue',purple,17);
      num(173,210,'8.96 s',sub,14,'right');
      waveform(3,256,170,55,D.sounds[1],purple,r);
      const words=[[0,'Want full marks'],[1.25,'on the multimodal learning final?'],
        [3,'The secret lies in this'],[4.88,'continuous emotion space.'],[7,'Write that down!']];
      if(active!==0)text(2,311,words.filter(([time])=>time<=t).pop()[1],sub,14);
      fibres(179,256,34,267,256,71,purple,t,18);
      title(336,210,'Mel spectrogram',purple);
      spectrum(273,218,126,76,r);
      fibres(404,256,69,656,256,42,purple,t,25);
      title(519,221,'Audio2Lip',ink,17);
      text(519,303,'3-frame smoothing',sub,14,'center');
      title(710,210,'Lip motion · 20D',purple);
      voiceBars(661,256,100,74,D.lip[f],purple,3.9);
      fibres(766,256,47,867,183,68,purple,t,17);
      title(920,20,'Doubao photo',sub,15);
      arrow([[920,26],[920,49]],sub,t);
      title(920,70,'EDTalk',ink,18);
      stack(872,99,72,147,f,(t*D.fps%4)/4);
      arrow([[920,286],[920,255]],teal,t);
      title(920,309,'Pose frame',teal,15);
    }
    if(active!==-1&&!compact){
      opacity(.63,()=>active===0?rect(0,199,794,119,paper):rect(0,0,794,198,paper));
    }
  }
  function difference(skip=false){
    const boxes=grids(),k=dimIndex();
    const values=[D.target[k],D.neutral[k],delta[k]];
    const dims=['E(target voice)','E(neutral voice)','Voice shift Δa'];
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
      text(365,324,'Dim. '+(k+1),sub,14,'center');
      text(366,350,'Tap a cell',sub,14,'center');
    }else{
      for(const [i,v] of ['−','='].entries()){
        const a=boxes[i][0]+210+61;
        text(a,162,v,ink,34,'center',sans,400);
        const zoom=sin(p*PI);
        opacity(zoom,()=>ruleLine(a-15,177,a+15,177,blue,2));
      }
    }
  }

  // This is a separate experiment on group means. The demo in Map still
  // receives the entire, unmodified shift from the one-shot recording.
  const fitGrid=(small=compact)=>small?[10,54,110]:[12,66,172];
  const fitNames={happy:'Happy',contempt:'Contempt',surprised:'Surprise',disgusted:'Disgust',sad:'Sadness'};
  const fitScale=.62;
  function fitDescription(onlyHappy){
    const terms=onlyHappy?'Happy only':fitData.terms.map(({key,weight})=>
      fitNames[key]+' '+(weight*100).toFixed(2)+'%').join(', ')+', anger and fear 0%';
    const j=onlyHappy?0:1;
    return 'Sarcasm fit. '+terms+'. Speech cosine '+fitData.voice[j].toFixed(3)+
      '. Mean expression cosine '+fitData.face[j].toFixed(3)+'.';
  }
  function fitScene(skip=false){
    drawFit(painter,compact,phase*fitSeconds,solo,skip);
  }
  function drawFit(surface,small,t,solo,skip=false){
    const {text,num,ruleLine,rect,dot,title,arrow,fitHeat,fitLink}=surface;
    const {target,terms,voice,face}=fitData;
    const W=small?440:1000,grid=fitGrid(small);
    const [x,y,s]=grid,X=W-x-s;
    const colors=[blue,purple,teal,orange,document.documentElement.dataset.theme==='dark'?'#fc92ab':'#bc5073'];
    const a=small?15:268,b=small?425:732;
    const bx=a+(small?106:115),end=b-(small?82:91);
    const build=terms.map((term,j)=>solo?+(j===0):smooth((t-.28-.94*j)/1.18));
    const weights=terms.map((term,j)=>build[j]*(solo?1:term.weight));
    const combined=target.map((_,i)=>terms.reduce((sum,term,j)=>sum+term.delta[i]*weights[j],0));
    const heading=small?20:24,note=small?42:48;
    title(x+s/2,heading,'Sarcasm',ink,small?17:20);
    num(x+s/2,note,small?'25 clips':'25 synthetic clips',sub,14,'center');
    title(W/2,heading,small?'Basic directions':'Basic emotion directions',ink,small?16:20);
    num(W/2,note,solo?'Single direction':small?'Fitted weights':'Mixture weights',sub,14,'center');
    title(X+s/2,heading,solo?'Happy':'Fitted shift',blue,small?17:20);
    num(X+s/2,note,small?'1,024D':'1,024 dimensions',sub,14,'center');
    if(!skip)fitHeat(grid,target);
    fitHeat([X,y,s],combined);

    // Each direction contributes its measured coefficient to the same
    // 1,024 coordinates. Bar lengths use a common scale of 0–100%.
    for(const [j,term] of terms.entries()){
      const c=colors[j],amount=build[j],v=weights[j];
      const Y=(small?192:79)+j*(small?32:31),h=small?14:15;
      const mid=y+s*(.14+.18*j);
      const pulse=(t-.15-j*.94)/1.55;
      if(small){
        const track=76+j*16;
        fitLink(126,mid,178,track,c,amount,pulse);
        rect(178,track-4,84,8,soft);rect(178,track-4,84*v,8,c);
        fitLink(262,track,314,mid,c,amount,pulse-.24);
      }else{
        fitLink(x+s+5,mid,a-15,Y,c,amount,pulse);
        fitLink(b+13,Y,X-5,mid,c,amount,pulse-.27);
      }
      dot(a+5,Y,4.5,c);
      text(a+18,Y+6,fitNames[term.key],solo&&j?sub:ink,small?16:17,'left',sans,550);
      rect(bx,Y-h/2,end-bx,h,soft);
      rect(bx,Y-h/2,(end-bx)*v,h,c);
      const label=solo?(j===0?'100%':'0%'):amount>0?(100*term.weight).toFixed(2)+'%':'—';
      num(b,Y+6,label,amount>.03?ink:sub,small?16:17,'right');
    }
    text(W/2,small?352:240,'Anger and fear · 0% each',sub,small?15:14,'center');
    function score(values){
      const at=values===voice?5.25:6.25;
      return solo||t>=at?values[solo?0:1].toFixed(3):'—';
    }
    ruleLine(4,small?366:258,W-4,small?366:258,rule);
    if(small){
      title(97,391,'Speech cosine',ink,16);title(340,391,'Face cosine',ink,16);
      num(97,425,score(voice),blue,26,'center');num(340,425,score(face),teal,26,'center');
      title(220,392,'Connector',sub,14);
      arrow([[179,415],[261,415]],blue,t);
    }else{
      text(9,297,'Speech cosine',ink,18,'left',sans,580);
      num(293,301,score(voice),blue,29,'right');
      arrow([[328,291],[426,291]],blue,t);
      title(500,297,'Connector',ink,18);
      arrow([[574,291],[672,291]],teal,t);
      text(709,297,'Facial change cosine',ink,18,'left',sans,580);
      num(991,301,score(face),teal,29,'right');
    }
  }

  let mapInspect=null,shades,layerShades;
  function mapPosition(){
    const time=phase*runtime;
    let b=0;
    while(b<blocks-1&&time>=times[b+1])b++;
    return [b,clamp((time-times[b])/(times[b+1]-times[b]))];
  }
  function mapFrame(){
    if(mapInspect!==null)return mapInspect;
    const [b,t]=mapPosition();
    return min(count-1,b*blockSize+min(blockSize-1,floor(t*blockSize)));
  }
  function seekMap(i){
    mapInspect=i;
    const b=floor(i/blockSize);
    phase=i===count-1?1:mix(times[b],times[b+1],(i%blockSize+.25)/blockSize)/runtime;
  }

  // Hue within each sign family tags the corresponding source frame.
  // Match ties, ignore padding and preserve the tag when a residual returns.
  const ranks=D.base.map((row,k)=>{
    const start=k-k%blockSize,group=D.base.slice(start,start+blockSize);
    return row.map((v,i)=>{
      let position=0;
      for(const other of group)position+=other[i]<v?1:other[i]===v ? .5 : 0;
      return round(4*(position-.5)/max(1,group.length-1));
    });
  });
  function mapPalette(){
    const dark=document.documentElement.dataset.theme==='dark';
    const cool=dark?['#9696ff','#79aaff','#60c0fc','#43d2e0','#42d9b9']:
      ['#4d51bd','#395fca','#1c79c0','#088eaa','#029887'];
    const warm=dark?['#ff9188','#ffa17d','#ffb365','#ffca64','#ffdc80']:
      ['#bc504a','#c75f40','#cf742e','#da8c26','#d6a021'];
    shades=[cool,warm].map(colors=>colors.map(c=>gradient(paper,c)));
    // The top, middle and bottom tokens follow the three incoming paths.
    const layerColors=dark?
      [['#67d6d0','#68bef2','#879ffe','#ac95ff'],
       ['#59acfc','#6996fa','#778afa','#9384ff'],
       ['#56cba4','#56d4d7','#68b5f0','#919ffc']]:
      [['#138b91','#177eb7','#4866c8','#7862bb'],
       ['#116bcb','#245bd1','#3b50cf','#5f51be'],
       ['#149576','#118c90','#277eaf','#5a6cc2']];
    layerShades=layerColors.map(row=>row.map(c=>gradient(paper,c)));
  }
  const startBlocks=()=>compact
    ? [[12,63,114,57],[154,337,142,71],[314,63,114,57]]
    : [[165,18,130,65],[721,86,240,120],[165,212,130,65]];
  const spanText=q=>pad(q+1)+'–'+pad(min(q+blockSize,count));
  // Rows are frames, columns are expression coordinates. The source repeats
  // the final frame for padding, but its extra output is never retained.
  function matrix(data,q,box,reveal=1){
    const [x,y,w,h]=box,dx=w/10,dy=h/blockSize,gap=clamp(dx*.072,.6,1.65);
    for(let j=0;j<blockSize;j++){
      const k=min(count-1,q+j),padded=q+j>=count;
      for(let i=0;i<10;i++){
        const X=x+i*dx,Y=y+j*dy;
        const v=q<0||padded&&data===D.increment?0:data[k][i];
        const depth=.17+.83*clamp(Math.asinh(1.55*abs(v))/Math.asinh(1.55*4.6));
        const fill=v===0?tone(sub,.13):shades[+(v<0)][ranks[k][i]][round(depth*255)];
        const a=smooth(reveal*1.5-.29*i/9-.21*j/4);
        rect(X,Y,dx-gap,dy-gap,a===0?soft:fill);
        if(a>0&&a<1)opacity(1-a,()=>rect(X,Y,dx-gap,dy-gap,soft));
        if(padded)ruleLine(X+2,Y+dy-gap-2,X+dx-gap-2,Y+2,sub);
      }
    }
  }
  function pathCurve(a,b,p,vertical){
    const f=p*p*(3-2*p),l=p*(1.5+p*(p-1.5));
    return [mix(a[0],b[0],vertical?f:l),mix(a[1],b[1],vertical?l:f)];
  }
  // A single pulse travels through each bundle. There are no simulated
  // attention weights, and the pulse never restarts at frame boundaries.
  function bundles(a,b,widthA,widthB,n,c,p){
    const vertical=compact,offset=(point,d)=>vertical?[point[0]+d,point[1]]:[point[0],point[1]+d];
    g.save();g.lineCap='round';
    for(let i=0;i<n;i++){
      const u=i/(n-1)-.5;
      const A=offset(a,u*widthA),B=offset(b,u*widthB);
      const t=clamp(p*1.35-abs(u)*.43);
      const X=(A[0]+B[0])/2,Y=(A[1]+B[1])/2;
      g.strokeStyle=tone(c,.24+.13*t);g.lineWidth=1;
      g.beginPath();g.moveTo(...A);
      if(vertical)g.bezierCurveTo(A[0],Y,B[0],Y,...B);
      else g.bezierCurveTo(X,A[1],X,B[1],...B);
      g.stroke();
      if(t>0&&t<1){
        g.beginPath();
        for(let j=0;j<=6;j++){
          const [x,y]=pathCurve(A,B,max(0,t-.11+j*.11/6),vertical);
          if(j)g.lineTo(x,y);else g.moveTo(x,y);
        }
        g.strokeStyle=c;g.lineWidth=1.65;g.stroke();
        dot(...pathCurve(A,B,t,vertical),1.8,c);
      }
    }
    g.restore();
  }

  function connector(b,t,detail,still){
    const small=compact,origin=small?185:393,pitch=small?24:60;
    const layers=window.CMET_CONNECTOR;
    const flow=still?1:((elapsed()-times[3])*.97)%1;
    const starts=small?[[69,126],[220,135],[371,126]]:[[300,50],[279,148],[300,245]];
    const ends=small?[[148,182],[220,182],[292,182]]:[[389,109],[389,147],[389,185]];
    for(let i=0;i<3;i++){
      const p=still?1:detail?(t-.02*abs(1-i))/.29:flow;
      bundles(starts[i],ends[i],small?96:i===1?92:53,small?54:i===1?10:49,11,[sub,blue,teal][i],p);
    }
    // Display tokens in diagram order. In the checkpoint, the order is
    // previous residual (0–4), voice (5), current source (6–10).
    for(let i=0;i<4;i++){
      const a=origin+i*pitch;
      const load=still?1:detail?smooth((t-.20-i*.052)/.18):smooth(t/.66);
      for(let j=0;j<11;j++){
        const token=j<5?6+j:j===5?5:j-6;
        const at=(small?220:147)+(j-5)*(small?14.5:11.6);
        for(let r=0;r<4;r++){
          const value=layers[b][i][token][r];
          const prev=b?layers[b-1][i][token][r]:value;
          const energy=mix(prev,value,load)/255;
          const level=mix(.10,.22+.77*energy,detail?load:1);
          const fill=layerShades[j<5?0:j===5?1:2][i][round(255*level)];
          if(small)rect(at-6,a+r*4.6,12,3.75,fill);
          else rect(a+r*10.7,at-4.95,9.55,9.9,fill);
        }
        if(i<3){
          if(small)ruleLine(at,a+18,at,a+pitch,rule);
          else ruleLine(a+42,at,a+pitch,at,rule,1.2);
        }
      }
      if(!small)num(a+21,235,'L'+(i+1),sub,13,'center');
    }
    const exit=still?1:detail?(t-.39)/.23:(flow+.52)%1;
    if(small){
      title(56,222,'Connector',ink,16);
      num(56,246,'4 layers',sub,14,'center');
      bundles([220,278],[220,330],153,131,15,blue,exit);
    }else{
      title(504,51,'Connector',ink,19);
      bundles([619,147],[714,147],114,110,17,blue,exit);
    }
  }
  function feedback(q,progress,detail,still){
    const small=compact;
    const start=small?[300,374]:[841,214],end=small?[402,129]:[230,284];
    const pass=progress>0&&progress<1;
    g.save();g.lineWidth=1.5;g.strokeStyle=tone(blue,.51);
    g.beginPath();g.moveTo(...start);
    if(small){
      g.arcTo(402,374,402,130,22);g.lineTo(...end);
    }else{
      g.arcTo(841,302,230,302,19);g.arcTo(230,302,230,284,16);g.lineTo(...end);
    }
    g.stroke();
    // Once individual blocks go by too fast to follow, leave the matrices
    // in place and show a steady current along the same return path.
    if(!detail&&!still){
      g.setLineDash([26,small?102:178]);g.lineDashOffset=-elapsed()*166;
      g.strokeStyle=blue;g.lineWidth=2.3;g.stroke();
    }
    g.restore();
    ruleLine(end[0]-4,end[1]+6,...end,blue,1.5);
    ruleLine(end[0]+4,end[1]+6,...end,blue,1.5);
    opacity(1-smooth(progress*6),()=>{
      if(small){
        text(390,287,'Next',blue,15,'right');
        text(390,306,'block',blue,15,'right');
      }else text(534,285,'Residual for the next block',blue,15,'center',sans,550);
    });
    if(!pass)return;
    const [,pred,prev]=startBlocks();
    const p=progress,leave=smooth(p/.29),arrive=smooth((p-.77)/.23);
    const cx=small?mix(225,387,leave)-16*arrive:mix(841,230,smooth((p-.10)/.80));
    const cy=small?mix(372.5,91.5,smooth((p-.18)/.80)):
      mix(146,284,leave)-39.5*arrive;
    const w=mix(mix(pred[2],small?66:88,leave),prev[2],arrive);
    rect(cx-w/2-3,cy-w/4-3,w+6,w/2+6,paper);
    matrix(D.increment,q,[cx-w/2,cy-w/4,w,w/2]);
  }
  function mapWindow(skip=false){
    const [b,t]=mapPosition(),q=b*blockSize;
    const still=mapInspect!==null||phase>=1,small=compact,detail=b<3;
    const [src,pred,prev]=startBlocks(),lastBlock=b===blocks-1;
    const progress=still||!detail?0:smooth((t-.63)/.37);
    const prior=progress>.91?spanText(q):q?spanText(q-blockSize):'zeros';
    const label='Inputs · Block '+pad(b+1,2)+' / '+blocks;
    if($('key').textContent!==label)$('key').textContent=label;
    if(!skip)audioGrid(connectorGrid());
    if(small){
      title(69,21,'Source',ink,17);title(220,21,'Voice shift',blue,17);
      title(371,21,'Prior residual',ink,16);
      num(69,45,spanText(q),sub,14,'center');
      num(371,45,prior,sub,14,'center');
      title(77,358,'Residual',blue,17);
      num(77,383,spanText(q),sub,14,'center');
    }else{
      text(4,43,'Source expression',ink,16,'left',sans,610);
      num(4,67,spanText(q),sub,15);
      text(4,145,'Voice shift Δa',blue,18,'left',sans,610);
      num(4,169,'1,024D · fixed',sub,14);
      text(4,238,'Prior residual',ink,17,'left',sans,610);
      num(4,262,prior,sub,15);
      title(841,38,'Predicted residual',blue,18);
      num(841,65,'Frames '+spanText(q),sub,15,'center');
    }
    connector(b,t,detail,still);
    function update(data,index,box,duration){
      const a=still?1:smooth(t/duration);
      if(a<1)matrix(data,index-blockSize,box);
      opacity(a,()=>matrix(data,index,box));
    }
    if(b)update(D.base,q,src,detail ? .14 : .48);
    else matrix(D.base,q,src);
    if(b<=3)matrix(D.increment,q-blockSize,prev);
    else update(D.increment,q-blockSize,prev,.48);
    if(detail)matrix(D.increment,q,pred,still?1:clamp((t-.39)/.21));
    else update(D.increment,q,pred,.54);
    if(!lastBlock)feedback(q,progress,detail,still);
    if(mapInspect!==null){
      for(const [x,y,,h] of [src,pred]){
        dot(x-6,y+((mapInspect%blockSize)+.5)*h/blockSize,2.8,ink);
      }
    }
  }

  const traceRange=()=>compact?[15,424]:[162,710];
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
    const labels=['Edited expression','Lip motion','Pose frame'];
    // The model takes the driving RGB frame, not an external pose vector.
    // Display the six coefficients it infers alongside the two direct codes.
    for(let j=0;j<3;j++){
      const [y,h]=dims[j],v=series[j],c=colour(j),n=v[0].length;
      const dy=h/n,detail=j===2?'6D inside EDTalk':n+'D';
      if(compact){
        label(x,y-11,labels[j]+' · '+detail,c,16);
      }else{
        text(2,y+h*.5-3,labels[j],c,16,'left',sans,650);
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
    if(!compact)text(2,y+5,'Dialogue',sub,14);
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
      num(X,22,'Frame '+pad(fi+1),ink,15,'right');
      title(62,395,'Doubao photo',sub,15);
      arrow([[120,389],[163,389]],sub,t);
      title(211,396,'EDTalk',ink,18);
      arrow([[258,389],[318,389]],blue,t);
      title(375,395,'Frame '+pad(fi+1),ink,16);
      text(211,428,'One fixed photo, three synchronized tracks',sub,16,'center');
    }else{
      title(912,19,'Doubao photo',sub,16);
      arrow([[912,24],[912,43]],sub,t);
      title(912,63,'EDTalk',ink,18);
      stack(843,90,89,166,fi,(t*D.fps%4)/4);
      title(910,289,'Frame '+pad(fi+1),ink,17);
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
      num(x0+12,y0+23,names[lane]+' '+pad(row+1,2)+'  '+decimal(s[fi][row]),c,15);
      dot(cx,cy,6,paper);dot(cx,cy,4,c);
    }
  }

  // The two Map grids describe one block of the edited expression. Join
  // them first, then expand the timeline around that block's actual frames.
  function mapToRender({src,dst,time:t,q}){
    const [source,residual]=startBlocks(),n=min(blockSize,count-q);
    const [x,X]=traceRange(),[[y,h]]=trackBoxes(),dx=(X-x)/count;
    const ramp=(start,end)=>smooth((t-start)/(end-start));
    opacity(1-ramp(.08,.39),()=>g.drawImage(src,0,0,W,H));

    // If the presenter advances mid-prediction, finish just that block.
    if(t<.08){
      opacity(ramp(0,.08),()=>{
        matrix(D.base,q,source);
        matrix(D.increment,q,residual);
      });
      return;
    }
    for(const box of [source,residual])g.clearRect(...box);

    const zoom=ramp(.43,.87),join=ramp(.36,.51);
    const startWidth=compact?158:222,width=mix(startWidth,n*dx,zoom);
    const height=mix(compact?70:85,h,ramp(.35,.56));
    const left=mix((x+X-startWidth)/2,x+q*dx,zoom);
    const top=mix(compact?45:20,y,ramp(.31,.54));

    // Fade the rest of the renderer in intact, leaving its first lane
    // open until the moving block settles. Keep all labels and EDTalk whole.
    opacity(ramp(.37,.75),()=>{
      if(zoom<1){
        g.beginPath();g.rect(0,0,W,H);g.rect(x,y,X-x,h);g.clip('evenodd');
      }
      g.drawImage(dst,0,0,W,H);
    });

    // Unroll the preceding and following frames from the two edges of
    // the highlighted interval without repeating or stretching time.
    function neighbours(edge,index,span){
      const extent=span*dx*zoom;
      if(zoom===1||!extent)return;
      opacity(ramp(.40,.62),()=>{
        g.beginPath();g.rect(edge,y,extent,h);g.clip();
        g.drawImage(dst,edge-(x+index*dx),0,W,H);
      });
    }
    neighbours(left,q,-q);
    neighbours(left+width,q+n,count-q-n);

    // Only the valid frames travel. Fade the hatched padding in place.
    function carry(data,box,amount){
      const [a,b,w,v]=box,valid=v*n/blockSize;
      if(n<blockSize)opacity(1-ramp(.08,.20),()=>{
        g.beginPath();g.rect(a,b+valid,w,v-valid);g.clip();
        g.drawImage(src,0,0,W,H);
      });
      const tx=mix(a,left,amount),ty=mix(b,top,amount);
      const dw=mix(w,width,amount),dh=mix(valid,height,amount);
      opacity(1-ramp(.41,.51),()=>{
        g.beginPath();g.rect(tx,ty,dw,dh);g.clip();
        rect(tx,ty,dw,dh,paper);
        matrix(data,q,[tx,ty,dw,dh*blockSize/n]);
      });
    }
    if(join<1){
      carry(D.base,source,ramp(.08,.46));
      carry(D.increment,residual,ramp(.09,.46));
    }

    // Map uses one row per frame. Render uses one column per frame, with
    // its ten coefficients computed from source + predicted residual.
    opacity(join*(1-ramp(.87,.97)),()=>{
      rect(left,top,width,height,paper);
      const w=width/n,v=height/10;
      for(let j=0;j<n;j++)for(let i=0;i<10;i++){
        rect(left+j*w,top+i*v,w+.06,v-.65,shader(blue,.03+series[0][q+j][i]*.93));
      }
    });
    opacity(join*(1-ramp(.80,.97)),()=>outline(left-2,top-2,width+4,height+4,blue,1.4));
  }


  // The upstream code subtracts two means. By linearity we can show the
  // same result one pair at a time, in the recorded order of this draw.
  const averageGrid=()=>compact?[292,256,132]:[778,47,174];
  const means=[];
  if(averageData){
    const sum=Array(1024).fill(0);
    averageData.delta.forEach((row,i)=>{
      means.push(row.map((v,k)=>(sum[k]+=v)/(i+1)));
    });
  }
  const pairTime=i=>i===0?0:1.35+(i-1)*.9;
  const meanCount=()=>clamp(floor((elapsed()-1.35)/.9)+2,1,10);
  const meanPhase=i=>i===0?0:i===9?1:(pairTime(i)+.77)/averageSeconds;

  function meanFormula(x,y,n){
    const scale=compact?.78:1;
    g.save();g.translate(x,y);g.scale(scale,scale);
    const expr=(x,y,s,size=25,c=ink)=>text(x,y,s,c,size,'center','Georgia,serif');
    // Keep the denominator and newest term in sync with the selected pair.
    const terms=n<4?Array.from({length:n},(_,i)=>i+1):[1,2,0,n];
    const span=terms.length*72-13,start=34-span/2;
    expr(start-48,8,'Δa',28);
    ruleLine(start-65,-17,start-31,-17,ink,1.45);
    expr(start-12,8,'=',24);
    terms.forEach((j,k)=>{
      const cx=start+30+k*72;
      if(k)expr(cx-36,-9,'+',21,sub);
      if(!j){expr(cx,-11,'⋯',23,sub);return}
      const c=j===n?blue:ink;
      expr(cx-6,-9,'Δa',25,c);
      expr(cx+15,-3,String(j),16,c);
    });
    ruleLine(start+1,1,start+span+1,1,ink,1.25);
    expr(34,27,String(n),23,blue);
    g.restore();
  }
  function meanCheck(n){
    const x=compact?20:656,y=compact?349:254,w=compact?158:201;
    const X=i=>x+i*w/9,Y=i=>y+51-(averageData.cosine[i]-.88)*425;
    text(x,y,'Cosine to held-out mean',sub,compact?16:15,'left',sans,530);
    ruleLine(x,y+51,x+w,y+51);
    for(let i=0;i<10;i++){
      ruleLine(X(i),y+51,X(i),y+55,sub);
      if(i>=n)continue;
      if(i)ruleLine(X(i-1),Y(i-1),X(i),Y(i),teal,2);
      dot(X(i),Y(i),2.6,teal);
    }
    dot(X(n-1),Y(n-1),7,tone(teal,.19));
    dot(X(n-1),Y(n-1),4,teal);
    num(x+w+(compact?16:27),y+40,averageData.cosine[n-1].toFixed(3),teal,compact?23:27);
  }
  function averageScene(skip=false){
    const n=meanCount(),t=elapsed(),small=compact;
    const xs=small?[26,166,306]:[39,253,467],w=small?108:165;
    const top=small?40:48,spacing=small?18:17.8,h=13;
    const box=averageGrid(),[X,Y,s]=box;
    const columns=[averageData.target,averageData.neutral,averageData.delta];
    ['Sarcastic','Neutral','Voice shift'].forEach((label,k)=>{
      title(xs[k]+w/2,small?25:26,label,k===2?blue:ink,small?17:18);
      if(k)title((xs[k]+xs[k-1]+w)/2,small?25:27,k===1?'−':'=',sub,21);
    });
    const mid=X+s/2;
    title(mid,small?241:26,'Running mean',blue,small?17:18);
    if(small)num(mid,Y+s+21,'1,024D',sub,14,'center');
    for(let i=0;i<10;i++){
      const y=top+i*spacing,active=i===n-1,on=i<n;
      const pulse=smooth((t-pairTime(i))/.59);
      const alpha=active?1:on?.9:.18;
      const rowColor=active?blue:sub;
      num(xs[0]-8,y+11,pad(i+1,2),on?rowColor:tone(sub,.56),13,'right');
      opacity(alpha,()=>{
        columns.forEach((matrix,k)=>{
          const strip=matrix[i].slice(0,32);
          cellGrid(strip,32,1,xs[k],y,w,h,v=>heat(v,fitScale),.55);
          if(k)text((xs[k]+xs[k-1]+w)/2,y+11,k===1?'−':'=',rowColor,16,'center',mono);
        });
      });
      if(active){
        outline(xs[2]-2,y-1.75,w+3.5,h+3,blue,1.3);
        if(playing&&pulse<1){
          const x=mix(xs[0],xs[2]+w,pulse);
          ruleLine(x,y-1,x,y+h,blue,2);
        }
      }
      if(small){
        const x=xs[2]+w+5,a=x+6+i;
        ruleLine(x,y+h/2,a,y+h/2,on?blue:rule,1.3);
        ruleLine(a,y+h/2,a,Y+5,on?tone(blue,.55):rule);
        ruleLine(a,Y+5,X+s+3,Y+5,on?blue:rule);
      }else{
        const dest=Y+s/2+(i-4.5)*3.3;
        fitLink(xs[2]+w+7,y+h/2,X-6,dest,blue,on?1:0,(t-pairTime(i)-.25)/.44);
      }
    }
    if(!skip){
      const prev=means[n-2],curr=means[n-1];
      const blend=smooth((t-pairTime(n-1)-.32)/.35);
      fitHeat(box,playing&&prev&&blend<1?prev.map((v,k)=>mix(v,curr[k],blend)):curr);
    }
    if(small){
      ruleLine(7,317,265,317);
      meanFormula(130,267,n);
    }else{
      ruleLine(0,234,W,234);
      ruleLine(635,247,635,306);
      meanFormula(317,276,n);
    }
    meanCheck(n);
  }
  function drawVoiceGrid(id,box,n){
    if(id===FIT)fitHeat(box,fitData.target);
    else if(id===AVG)fitHeat(box,means[n-1]);
    else audioGrid(box);
  }

  const scenes=[overview,difference,mapWindow,compose,fitScene,averageScene];
  const locations=[overviewGrid,diffGrid,connectorGrid,null,fitGrid,averageGrid];
  // Carry the demo grid between steps. Only the separate group analysis
  // switches recordings, with a crossfade between the two shifts.
  function draw(){
    if(!ready||!tiles)return;
    g.clearRect(0,0,W,H);
    if(transition?.dst)mapToRender(transition);
    else if(transition){
      const {from,to,src}=transition;
      const p=smooth(transition.time);
      const morph=transition.morph;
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
        const group=from===FIT||to===FIT||from===AVG||to===AVG;
        if(group){
          const a=smooth((p-.32)/.36);
          opacity(1-a,()=>drawVoiceGrid(from,box,transition.n));
          opacity(a,()=>drawVoiceGrid(to,box,meanCount()));
        }else audioGrid(box);
        opacity(sin(PI*p)**4,()=>{
          const label=to===AVG?'10-shot example':to===FIT?'All 25 clips':group?'Back to the demo':'Voice shift Δa';
          text(x+w/2,y-12,label,blue,16,'center',sans,600);
          num(x+w/2,y+w+21,group?'1,024D':'32 × 32',sub,13,'center');
        });
      }
    }else scenes[step]();
    let readout,value;
    if(active===0){
      value=1+round((count-1)*clamp(sounds[0].currentTime/1.50556));
      readout='<b>'+min(1.5,sounds[0].currentTime).toFixed(2)+'</b> / 1.50 s';
    }else if(step===AVG){
      value=meanCount();
      readout='<b>'+value+'</b> / 10 pairs';
    }else if(step===FIT){
      value=1+round(phase*(bar.max-1));
      readout=solo?'Happy only':'<b>'+elapsed().toFixed(1)+'</b> / '+fitSeconds+' s';
    }else if(step===1){
      value=dimIndex()+1;
      readout='Dim. <b>'+pad(value,4)+'</b> / 1024';
    }else{
      value=(step===2?mapFrame():frame())+1;
      readout='Frame <b>'+pad(value)+'</b> / '+count;
    }
    if(bar.valueAsNumber!==value)bar.value=value;
    bar.style.setProperty('--elapsed',100*(value-1)/(bar.max-1)+'%');
    if($('clock').dataset.content!==readout){
      if(step===AVG){
        pairButtons.forEach((b,i)=>b.setAttribute('aria-pressed',value===(i?10:1)));
        cv.setAttribute('aria-label','Mean of '+value+' target minus neutral voice shifts. Cosine to held-out mean '+averageData.cosine[value-1].toFixed(3)+'.');
      }
      $('clock').dataset.content=readout;
      $('clock').innerHTML=readout;
      bar.setAttribute('aria-valuetext',$('clock').textContent);
    }
  }
  function resize(){
    if(!cv.clientWidth||!cv.clientHeight){ready=false;return}
    const small=cv.clientWidth<=710;
    if(small!==compact)transition=null;
    compact=small;
    [W,H]=compact?[440,441]:[1000,318];
    const dpr=clamp(devicePixelRatio||1,1.5,2.5);
    cv.width=round(cv.clientWidth*dpr);cv.height=round(cv.clientHeight*dpr);
    g.setTransform(cv.width/W,0,0,cv.height/H,0,0);
    ready=true;draw();
  }
  function updateUI(){
    const isFit=step===FIT,isAvg=step===AVG,tab=isFit||isAvg?1:step;
    root.dataset.average=String(isAvg);
    root.dataset.stage=tab+1;
    root.dataset.fit=String(isFit);
    $('subviews').hidden=tab!==1||(!useFitStep()&&!averageData);
    subviews[1].hidden=!averageData;subviews[2].hidden=!useFitStep();
    $('key').hidden=!$('subviews').hidden;
    $('audition').hidden=isFit||isAvg;$('count').hidden=!isAvg;$('compare').hidden=!isFit;
    subviews.forEach((b,i)=>b.setAttribute('aria-pressed',[1,AVG,FIT][i]===step));
    compare.forEach((b,i)=>b.setAttribute('aria-pressed',solo===(i===0)));
    const entry=steps[step];
    caption.innerHTML=solo?'Here we compare happy alone with sarcasm, first in speech and then in the predicted expression changes.':captions[step];
    $('key').textContent=entry[1];$('explain').innerHTML=entry[2];
    if(!isAvg)cv.setAttribute('aria-label',entry[0]+'. '+entry[1]+'. '+$('explain').textContent);
    cv.dataset.mode=step===1?'sample':'seek';
    if(isFit)cv.setAttribute('aria-label',fitDescription(solo));
    bar.min='1';bar.max=isAvg?10:isFit?fitSeconds*10+1:step===1?1024:count;
    bar.setAttribute('aria-label',isAvg?'Number of reference pairs in the mean':isFit?'Scrub the sarcasm fit animation':step===1?'Select a voice feature dimension':'Select a video frame');
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',tab===i));
    $('play').innerHTML=playing?icon('pause')+'Pause':icon('play')+'Play';
    auditions.forEach((b,i)=>{
      b.setAttribute('aria-pressed',i===active);
      b.setAttribute('aria-label',(i===active?'Stop ':'Play ')+voices[i].toLowerCase());
      b.innerHTML=icon(i===active?'pause':'play')+voices[i];
    });
  }
  function stopAudio(){
    const was=active;active=-1;
    if(was>=0)sounds[was].pause();
  }
  function snapshot(){
    const copy=document.createElement('canvas');
    copy.width=cv.width;copy.height=cv.height;
    copy.getContext('2d').drawImage(cv,0,0);
    return copy;
  }
  function goto(target,continuous=false,run=auto(),animate=true){
    stopAudio();focus=null;probe=null;drag=false;
    if(ready&&animate&&step!==target&&auto()){
      g.clearRect(0,0,W,H);
      const morph=step!==3&&target!==3;
      scenes[step](morph);
      transition={src:snapshot(),from:step,to:target,time:0,morph,duration:morph?800:410};
      if(step===AVG)transition.n=meanCount();
      if(step===2&&target===3){
        transition.q=mapPosition()[0]*blockSize;
        transition.duration=1040;
      }
    }else transition=null;
    step=target;tour=continuous;playing=run;solo=false;followAverage=false;
    mapInspect=step===2&&!run?0:null;
    phase=run||step===2?0:step===FIT||step===AVG?1:.43;
    if(transition?.q!==undefined){
      g.clearRect(0,0,W,H);
      compose();
      transition.dst=snapshot();
    }
    updateUI();draw();schedule();
  }
  const nextStep=()=>step===FIT||step===AVG?2:(step+1)%buttons.length;
  function tick(now){
    if(!visible||!inView||document.hidden||!playing)return;
    const dt=clamp(now-last,0,90);
    if(dt>=1000/50){
      last=now;
      if(transition){
        transition.time+=dt/transition.duration;
        if(transition.time>=1)transition=null;
      }else if(active!==-1){
        phase=clamp(sounds[active].currentTime/seconds);
      }else{
        phase+=dt/(1000*steps[step][3]);
        if(phase>=1){
          if(step===1&&averageData){goto(AVG,tour,true);followAverage=true;return}
          if((step===1||(step===AVG&&followAverage))&&useFitStep()){goto(FIT,tour,true);return}
          if(tour){goto(nextStep(),true,true);return}
          phase=1;playing=false;updateUI();
        }
      }
      draw();
    }
    raf=requestAnimationFrame(tick);
  }
  function schedule(){
    cancelAnimationFrame(raf);
    if(playing&&visible&&inView&&!document.hidden){last=performance.now();raf=requestAnimationFrame(tick)}
  }
  function freeze(){
    stopAudio();transition=null;tour=false;playing=false;updateUI();schedule();
  }
  function inspect(i){
    if(playing||transition||solo){solo=false;freeze()}
    if(step===2)seekMap(i);
    else if(step===AVG){phase=meanPhase(i);followAverage=false}
    else phase=i/(+bar.max-1);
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
    if(playing&&transition?.dst){
      playing=false;updateUI();schedule();
    }else if(playing){
      const chain=tour;
      freeze();tour=chain;
    }else{
      mapInspect=null;solo=false;
      if(phase>=1)phase=0;
      if(step===1&&focus!==null)phase=0;
      focus=null;probe=null;playing=true;updateUI();schedule();
    }
    draw();
  };
  $('inputs').addEventListener('click',()=>{freeze();draw()});
  $('replay').onclick=()=>goto(0,true,true);
  buttons.forEach((b,i)=>b.onclick=()=>goto(i));
  subviews[0].onclick=()=>goto(1);
  subviews[1].onclick=()=>goto(AVG);
  subviews[2].onclick=()=>goto(FIT);
  pairButtons.forEach((b,i)=>b.onclick=()=>inspect(i?9:0));
  compare.forEach((b,i)=>b.onclick=()=>{
    solo=i===0;phase=1;freeze();draw();
  });
  root.advance=()=>{
    const focused=buttons.includes(document.activeElement);
    goto(nextStep());
    if(focused)buttons[step].focus({preventScroll:true});
  };
  sounds.forEach((m,i)=>{
    auditions[i].onclick=()=>{
      if(active===i){freeze();draw();return}
      const target=step===3&&i===1?3:0;
      goto(target,false,true,false);
      active=i;m.currentTime=0;updateUI();
      m.play().catch(()=>{if(active===i){freeze();$('explain').textContent='Audio unavailable. Try again or open the offline version.'}});
    };
    m.onpause=()=>{
      if(active!==i||!m.paused)return;
      phase=clamp(m.currentTime/seconds);
      if(m.ended&&i===1)phase=1;
      freeze();draw();
    };
  });
  let direct=location.hash==='#fig-pipeline'&&new URLSearchParams(location.search).get('step');
  // The deck first activates the section, then switches to Present mode.
  // Keep existing presentation links working through both events.
  if(direct==='sarcasm'&&new URLSearchParams(location.search).get('present')!=='1')direct=null;
  document.addEventListener('scenechange',e=>{
    const show=e.detail.index===2;
    if(!show&&active!==-1)freeze();
    if(step===FIT&&!useFitStep())goto(0,auto(),auto(),false);
    if(show&&(e.detail.fit||direct==='sarcasm')&&useFitStep()){
      direct=null;resize();goto(FIT,false,auto(),false);
    }else if(show&&!visible){
      visible=true;resize();
      if(direct==='map'){direct=null;goto(2,false,auto(),false)}
      else if(direct==='average'&&averageData){direct=null;goto(AVG,false,auto(),false)}
      else if(tour&&playing)goto(0,true,true,false);
    }
    visible=show;updateUI();schedule();
  });
  document.addEventListener('visibilitychange',schedule);
  document.addEventListener('themechange',()=>{transition=null;theme()});
  reduce.addEventListener('change',()=>goto(step,auto(),auto(),false));
  new ResizeObserver(resize).observe(cv);
  new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    schedule();
  }).observe(cv);
  document.fonts.ready.then(draw);
  if(!auto())phase=.43;
  updateUI();theme();resize();

  // The article keeps this experiment in view independently of the main
  // pipeline. Its clock runs only while the figure is on screen.
  function mountInlineFit(figure){
    const canvas=figure.querySelector('canvas'),ctx=canvas.getContext('2d');
    const chart=makePainter(ctx);
    const play=figure.querySelector('.pm-play'),options=figure.querySelectorAll('.pm-compare button');
    const seek=figure.querySelector('input'),clock=figure.querySelector('output');
    seek.max=fitSeconds;
    let running=auto(),time=running?0:fitSeconds,onlyHappy=false;
    let onScreen=false,request=0,previous=0,small=false,width,height;

    function paint(){
      if(!canvas.width||!width)return;
      ctx.clearRect(0,0,width,height);
      drawFit(chart,small,time,onlyHappy);
      const value=time.toFixed(1);
      if(seek.valueAsNumber!==+value)seek.value=value;
      seek.style.setProperty('--elapsed',100*time/fitSeconds+'%');
      const label=onlyHappy?'Happy only':value+' / '+fitSeconds+' s';
      if(clock.textContent!==label){
        clock.textContent=label;
        seek.setAttribute('aria-valuetext',label);
      }
    }
    function resizeInline(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h){width=0;return}
      small=w<=710;
      [width,height]=small?[440,441]:[1000,318];
      const dpr=clamp(devicePixelRatio||1,1.5,2.5);
      canvas.width=round(w*dpr);canvas.height=round(h*dpr);
      ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
      paint();
    }
    function controls(){
      const replay=time>=fitSeconds;
      play.innerHTML=running?icon('pause')+'Pause':replay?icon('replay')+'Replay':icon('play')+'Play';
      options.forEach((b,i)=>b.setAttribute('aria-pressed',onlyHappy===(i===0)));
      canvas.setAttribute('aria-label',fitDescription(onlyHappy));
    }
    function frame(now){
      if(!running||!onScreen||document.hidden)return;
      const dt=now-previous;
      if(dt>=1000/40){
        previous=now;
        time=min(fitSeconds,time+min(100,dt)/1000);
        paint();
        if(time===fitSeconds){running=false;controls();return}
      }
      request=requestAnimationFrame(frame);
    }
    function scheduleInline(){
      cancelAnimationFrame(request);
      if(onScreen&&running&&!document.hidden){
        previous=performance.now();
        request=requestAnimationFrame(frame);
      }
    }
    function setTime(seconds,run=false,happy=false){
      time=clamp(seconds,0,fitSeconds);onlyHappy=happy;running=run;
      controls();paint();scheduleInline();
    }
    play.onclick=()=>setTime(time===fitSeconds?0:time,!running);
    options.forEach((b,i)=>b.onclick=()=>setTime(fitSeconds,false,i===0));
    seek.oninput=()=>setTime(seek.valueAsNumber);
    const scrub=e=>{
      const box=canvas.getBoundingClientRect();
      setTime((e.clientX-box.left)/box.width*fitSeconds);
    };
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);scrub(e)};
    canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))scrub(e)};
    new IntersectionObserver(([entry])=>{
      onScreen=entry.intersectionRatio>=.3;
      scheduleInline();
    },{threshold:.3}).observe(canvas);
    new ResizeObserver(resizeInline).observe(canvas);
    document.addEventListener('visibilitychange',scheduleInline);
    document.addEventListener('themechange',paint);
    reduce.addEventListener('change',()=>setTime(auto()?0:fitSeconds,auto()));
    document.fonts.ready.then(paint);
    controls();resizeInline();
  }
  if(inlineFit&&fitData)mountInlineFit(inlineFit);
})();
