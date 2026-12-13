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
    ['Overview','What C-MET learned','From recordings of basic emotions, C-MET learned to predict how a face changes when a <span class="blue">voice</span> changes. Its connector saw no examples of people acting sarcastic.',seconds],
    ['Subtract','A direction in speech','The shared emotion2vec+ large encoder captures subtle shifts in tone. Subtract the neutral vector from the target to get a direction in speech space.',7.5],
    ['Map','From voice to face','',13],
    ['Render','Zero-shot transfer','EDTalk combines the portrait, pose, lip motion and edited expression. Doubao speaks <span class="violet">her own lines</span> with an expression guided by the <span class="blue">reference voice</span>.',seconds]
  ];
  const caption=document.getElementById('pipeline-caption');
  const captions=[
    caption.innerHTML,
    'In a separate test, seven basic emotion directions in combination closely matched the mean shift to synthesized sarcasm (cosine 0.964).',
    '',
    'The original connector learned from basic emotions. It can take a sarcastic voice as a cue without paired training videos of sarcasm.'
  ];
  const icon=name=>'<svg class="ic" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
  const voices=['Target voice','Dialogue'];
  root.innerHTML='<div class="pm-toolbar"><div class="pm-steps" role="group" aria-label="Choose a step in the C-MET animation">'+
    steps.map(([name],i)=>'<button type="button"><span>0'+(i+1)+'</span>'+name+'</button>').join('')+
    '</div><div class="pm-tools"><button class="pm-inputs" aria-haspopup="dialog" type="button">Input details</button><button class="pm-play" type="button"></button><button class="pm-replay" type="button">'+icon('replay')+'Replay all</button></div></div>'+
    '<div class="pm-scene"><canvas class="pm-stage" role="img"></canvas></div>'+
    '<div class="pm-strip"><div class="pm-audition">'+voices.map((name,i)=>'<button type="button" class="pm-listen" aria-pressed="false">'+icon('play')+name+'</button>').join('')+
    '</div><div class="pm-transport"><input type="range" min="0" value="0"><output class="pm-clock"></output></div></div>'+
    '<div class="pm-caption"><div class="pm-key"></div>'+
    '<div class="pm-views" role="group" aria-label="Inspect a part of the mapping" hidden><button>Inputs</button><button>Add</button><button>Trace</button></div>'+
    '<div class="pm-explain"></div></div>'+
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

  // Map walks through the first two five-frame calls, then expands the
  // same edit into the full clip. The frame slider always uses real frames.
  const mapNav=$('views'),mapButtons=[...mapNav.children];
  const mapCopy=[
    ['The connector combines the voice shift, five source frames and the prior residual. Its prediction feeds the next block.',
      'The first block starts with zero residuals. Each of the four layers processes eleven tokens.'],
    ['Add the residual to the source expression. The three outlined cells show the calculation for one coefficient.',
      'Rows are frames. Columns are coefficients. Select a cell to see the sum.'],
    ['The voice shift stays fixed as the edits change over 224 frames. Select any row or drag along the plot.',
      'The gap is the residual. Blue shading marks an increase and amber a decrease.']
  ];
  const addAt=3.9,traceAt=7.5,runAt=8.08,finishAt=12.42;
  const signChange=D.increment.findIndex(row=>row[5]<0);
  let mapStill=null,channel=5,lastView=-1;
  const mapTime=()=>phase*steps[2][3];
  const mapView=()=>mapStill?.view??(mapTime()<addAt?0:mapTime()<traceAt?1:2);
  function mapFrame(){
    if(mapStill)return mapStill.k;
    const t=mapTime();
    if(t<3.1)return floor(t/3.1*5);
    if(t<runAt)return 5+min(4,floor(5*clamp((t-5.35)/2.15)));
    return min(count-1,10+floor((count-10)*clamp((t-runAt)/(finishAt-runAt))));
  }
  function updateMapCopy(view){
    if(lastView===view)return;
    lastView=view;
    root.dataset.view=String(view);
    mapButtons.forEach((b,i)=>b.setAttribute('aria-pressed',view===i));
    const [body,note]=mapCopy[view];
    $('explain').textContent=body;
    caption.textContent=note;
    cv.setAttribute('aria-label','Map. '+body+' '+note);
  }
  function holdMap(view,k=mapFrame()){
    const refresh=playing||transition||tour;
    mapStill={view,k};
    if(refresh)freeze();
    draw();
  }
  mapButtons.forEach((b,v)=>b.onclick=()=>holdMap(v));
  const windowText=q=>'Frames '+pad(q+1)+'–'+pad(min(q+5,count));
  const mapBins=[D.base,D.increment,edited];
  const pairBox=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
  const startBlocks=()=>compact
    ? [[12,63,114,57],[154,337,142,71],[314,63,114,57]]
    : [[165,18,130,65],[721,86,240,120],[165,212,130,65]];
  const sumBlocks=()=>compact
    ? [[30,36,194,97],[30,178,194,97],[30,320,194,97]]
    : [[26,84,248,124],[376,84,248,124],[726,84,248,124]];

  // Five rows are time, ten columns are learned coordinates. The very
  // last block uses a padded input but has only four retained outputs.
  function matrix(kind,q,box,reveal=1){
    const [x,y,w,h]=box,dx=w/10,dy=h/5,gap=clamp(dx*.073,.7,2);
    for(let j=0;j<5;j++){
      const row=mapBins[kind][q+j];
      for(let i=0;i<10;i++){
        const X=x+i*dx,Y=y+j*dy,shade=smooth(reveal*1.46-.28*i/9-.18*j/4);
        if(!row){
          rect(X,Y,dx-gap,dy-gap,kind===0?heat(D.base[count-1][i],5.4):soft);
          ruleLine(X+2,Y+dy-gap-2,X+dx-gap-2,Y+2,rule);
          continue;
        }
        const v=row[i];
        const c=heat(v,5.4);
        rect(X,Y,dx-gap,dy-gap,shade<.025?soft:c);
        if(shade<1)opacity(1-shade,()=>rect(X,Y,dx-gap,dy-gap,soft));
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
  function mapInputs(t,skip,k,moving){
    const small=compact,q=floor(k/5)*5,blocks=startBlocks();
    const [src,pred,prev]=blocks,voice=connectorGrid();
    const travel=smooth((t-2.1)/1),received=t>=3.1&&q>0;
    const movingBack=travel>0&&travel<1&&q===0;
    const advance=mapStill?1:smooth((t-3.1)/.43);
    const initial=mapStill||q>0?1:smooth((t-1.12)/.86);
    opacity(1-smooth(moving/.4),()=>{
      if(!skip)audioGrid(voice);
      if(small){
        title(69,21,'Source',ink,17);title(220,21,'Voice shift',blue,17);
        title(371,21,'Prior residual',ink,16);
        num(69,45,pad(q+1)+'–'+pad(min(q+5,count)),sub,14,'center');
        num(371,45,q?pad(q-4)+'–'+pad(q):'zeros',sub,14,'center');
      }else{
        text(4,43,'Source expression',ink,16,'left',sans,610);
        num(4,67,pad(q+1)+'–'+pad(min(q+5,count)),sub,15);
        text(4,145,'Voice shift Δa',blue,18,'left',sans,610);
        num(4,169,'1,024D · fixed',sub,14);
        text(4,238,'Prior residual',ink,17,'left',sans,610);
        num(4,262,q?pad(q-4)+'–'+pad(q):'zeros',sub,15);
      }
      if(q)matrix(1,q-5,prev);
      else{
        cellGrid(Array(50).fill(0),10,5,...prev,()=>tone(sub,.125),1.1);
      }
      const starts=small?[[69,126],[220,135],[371,126]]:[[300,50],[279,148],[300,245]];
      const ends=small?[[148,186],[220,186],[292,186]]:[[423,89],[423,147],[423,205]];
      for(let i=0;i<3;i++){
        const strength=i===1?blue:i===0?sub:teal;
        const p=(t-.11*abs(1-i))/.92;
        bundles(starts[i],ends[i],small?96:i===1?92:53,small?56:43,11,strength,p);
      }
      // Schematic layer boundaries. The 11 slots represent the 5 frame
      // tokens for each visual input plus the one audio token.
      const L=small?185:426,pitch=small?15:44;
      for(let i=0;i<4;i++){
        const a=L+i*pitch,p=smooth((t-.69-i*.128)/.53);
        for(let j=0;j<11;j++){
          const u=j-5,at=(small?220:147)+u*(small?14.5:11.6);
          const color=j===5?blue:j<5?sub:teal;
          const fill=tone(color,.19+p*(.48+.22*cos(i*.6)));
          if(small)rect(at-6,a,12,9,fill);
          else rect(a,at-4.55,21,9.1,fill);
          if(i!==3){
            if(small)ruleLine(at,a+9,at,a+pitch,rule);
            else ruleLine(a+21,at,a+pitch,at,tone(color,.34),1.2);
          }
        }
      }
      if(small){
        title(48,207,'Connector',ink,15);num(48,230,'4 layers',sub,13,'center');
        bundles([220,243],[220,327],153,131,16,blue,(t-1.18)/.72);
        title(77,358,'Residual',blue,17);num(77,383,'5 × 10',sub,15,'center');
      }else{
        title(503,51,'Connector',ink,19);
        num(503,247,'4 layers',sub,14,'center');
        bundles([584,147],[714,147],114,110,21,blue,(t-1.09)/.79);
        title(841,52,'Predicted residual',blue,18);
        num(841,239,windowText(q),sub,15,'center');
      }
      if(q+5>=count)return;
      const start=small?[300,374]:[841,251],end=small?[402,129]:[230,284];
      g.save();g.lineWidth=1.5;g.strokeStyle=tone(blue,.52);
      g.beginPath();g.moveTo(...start);
      if(small){
        g.arcTo(402,374,402,130,22);g.lineTo(...end);
      }else{
        g.arcTo(841,302,230,302,19);g.arcTo(230,302,230,284,16);g.lineTo(...end);
      }
      g.stroke();
      ruleLine(end[0]-4,end[1]+6,...end,blue,1.5);
      ruleLine(end[0]+4,end[1]+6,...end,blue,1.5);
      g.restore();
      opacity(1-sin(PI*travel)**2,()=>{
        if(small){
          text(390,287,'Next',blue,15,'right');
          text(390,306,'block',blue,15,'right');
        }else text(534,285,'Residual for the next block',blue,15,'center',sans,550);
      });
      if(movingBack){
        // Carry a copy of the whole residual to the next call.
        const c=small?[mix(225,371,clamp(travel*4)),mix(373,92,clamp((travel-.18)/.82))]:
          [mix(841,230,travel),mix(146,244,travel)+sin(PI*travel)*84];
        const w=mix(pred[2],prev[2],smooth(travel*3.7));
        rect(c[0]-w/2-3,c[1]-w/4-3,w+6,w/2+6,paper);
        matrix(1,0,[c[0]-w/2,c[1]-w/4,w,w/2]);
      }
      if(received&&advance<1)opacity(1-advance,()=>outline(prev[0]-3,prev[1]-3,prev[2]+5,prev[3]+5,blue));
    });
    const dest=sumBlocks();
    matrix(0,q,pairBox(src,dest[0],moving));
    const box=pairBox(pred,dest[1],moving);
    if(q>0&&advance<1)matrix(1,q-5,box);
    opacity(q?advance:1,()=>matrix(1,q,box,initial));
    if(mapStill){
      // Mark the inspected frame without making the block look like
      // five separate connector calls.
      for(const [x,y,w,h] of [src,pred])dot(x-6,y+(k%5+.5)*h/5,2.7,ink);
    }
  }
  function mapSum(k,stageT,enter){
    const blocks=sumBlocks(),q=floor(k/5)*5,r=k-q;
    const labels=['Source','Residual','Edited'];
    const add=smooth((stageT-.2)/.85),labelsIn=smooth((enter-.55)/.45);
    const nums=mapBins.map(seq=>seq[k][channel]);
    // One common colour scale for all three operands.
    for(let i=0;i<3;i++){
      const box=blocks[i],[x,y,w,h]=box,c=x+w*.5,dx=w/10,dy=h/5;
      if(i===2)opacity(labelsIn,()=>matrix(i,q,box,add));
      else if(enter===1)matrix(i,q,box);
      opacity(labelsIn,()=>{
        if(compact){
          title(c,y-10,labels[i],i===2?blue:ink,17);
          num(338,y+58,decimal(nums[i]),i===2?blue:ink,24,'center');
          if(i===0)num(338,27,'Coefficient '+pad(channel+1,2),sub,15,'center');
          if(i===2)num(338,419,'Frame '+pad(k+1),sub,15,'center');
          if(i<2)title(338,y+129,i?'=':'+',sub,27);
        }else{
          title(c,26,labels[i],i===2?blue:ink,19);
          for(let j=0;j<10;j++)num(x+(j+.5)*dx,69,pad(j+1,2),channel===j?blue:sub,13,'center');
          num(c,265,decimal(nums[i]),i===2?blue:ink,26,'center');
          if(i<2){
            title(c+175,155,i?'=':'+',ink,32);
            title(c+175,263,i?'=':'+',sub,23);
          }
        }
        if(!i)for(let j=0;j<5;j++){
          const f=q+j;
          num(x-4,y+(j+.5)*dy+4,f<count?String(f+1):'–',j===r?ink:sub,f+1>=100?11:13,'right');
        }
        const X=x+channel*dx,Y=y+r*dy;
        const u=smooth((stageT-i*.3)/.42);
        opacity(u,()=>{
          outline(X-1,Y-1,dx+.5,dy+.5,paper,4);
          outline(X-1,Y-1,dx+.5,dy+.5,ink,2.2);
          const cx=X+dx/2,cy=Y+dy/2;
          if(!compact)dot(cx,y-5,2.5,blue);
          else dot(x+w+5,cy,2.5,blue);
        });
      });
    }
    if(!compact)opacity(labelsIn,()=>{
      num(500,306,'Frame '+pad(k+1)+'   /   Coefficient '+pad(channel+1,2),sub,15,'center');
    });
  }
  // The detail chart and its ten small multiples share x = frame index.
  // Every row has one vertical scale covering both the source and the edit.
  const plotBounds=D.base[0].map((_,j)=>{
    const a=[...D.base,...edited].map(row=>row[j]);
    const low=min(...a),high=max(...a),span=high-low;
    const tick=span>3?1:span>1.4?.5:.25;
    return [floor((low-.02*span)/tick)*tick,ceil((high+.02*span)/tick)*tick,tick];
  });
  const plotLayout=()=>compact?{x:40,w:385,y:73,h:167,rail:289,dh:29,sw:219}
    :{x:302,w:675,y:70,h:202,rail:15,dh:29.2,sw:226};
  function mapTrace(k){
    const {x,y,w,h,rail,sw,dh}=plotLayout();
    const X=i=>x+w*i/(count-1);
    const [lo,hi,stepY]=plotBounds[channel];
    const Y=v=>y+h*(hi-v)/(hi-lo);
    function curve(rows,j,tx,ty,c,width,hop=1){
      g.strokeStyle=c;g.lineWidth=width;g.beginPath();
      for(let i=0;i<count;i+=hop){
        const v=ty(rows[i][j]);
        if(i)g.lineTo(tx(i),v);else g.moveTo(tx(i),v);
      }
      g.stroke();
    }
    g.save();g.lineJoin='round';g.lineCap='round';
    for(let j=0;j<10;j++){
      const p=compact?(j%2)*sw:0,v=rail+dh*(compact?floor(j/2):j);
      const [low,high]=plotBounds[j],a=j===channel;
      const tx=i=>p+40+(sw-51)*i/(count-1),ty=z=>v+dh-4-(z-low)*(dh-8)/(high-low);
      if(a){
        rect(p,v,sw-2,dh,tone(blue,.08));
        rect(p,v,2.5,dh,blue);
      }else ruleLine(p+4,v+dh,p+sw-6,v+dh,rule,.65);
      num(p+9,v+dh/2+5,pad(j+1,2),a?blue:sub,14);
      curve(D.base,j,tx,ty,tone(sub,a?.95:.52),1.12,2);
      curve(edited,j,tx,ty,tone(blue,a?1:.67),a?1.8:1.2,2);
      dot(tx(k),ty(edited[k][j]),a?3.1:1.9,a?blue:sub);
    }
    if(!compact)ruleLine(246,17,246,304,rule,1.2);
    const vals=[D.base[k][channel],D.increment[k][channel],edited[k][channel]];
    const head=compact?21:25;
    const labels=['Source','Residual','Edited'];
    if(!compact){
      text(270,head+11,'Coefficient '+pad(channel+1,2),ink,18,'left',sans,620);
    }
    const centres=compact?[72,221,370]:[534,718,900];
    centres.forEach((cx,i)=>{
      const c=i===2?blue:i===0?sub:vals[1]>=0?blue:orange;
      if(i!==1)ruleLine(cx-45,head-5,cx-28,head-5,c,2.9);
      text(cx+(i===1?0:10),head,labels[i],i===1?sub:c,15,'center',sans,560);
      num(cx,head+24,decimal(vals[i]),i===1?c:ink,18,'center');
      if(i<2)title((centres[i]+centres[i+1])/2,head+17,i?'=':'+',sub,20);
    });
    const jump=(hi-lo)/stepY>5?2*stepY:stepY;
    for(let v=lo;v<=hi+.001;v+=jump){
      ruleLine(x,Y(v),x+w,Y(v),v===0?sub:rule,.92);
      num(x-9,Y(v)+4,String(v),sub,13,'right');
    }
    const idx=compact?[0,55,111,167,223]:[0,39,79,119,159,199,223];
    idx.forEach((i,j)=>{
      num(X(i),y+h+24,String(i+1),sub,14,j===0?'left':i===count-1?'right':'center');
    });
    // The moving playhead reveals signed differences. Keep both raw
    // series visible ahead of the playhead as a quiet preview.
    const current=X(k),end=mapStill?x+w:current;
    opacity(.24,()=>{
      curve(D.base,channel,X,Y,sub,1.45);
      curve(edited,channel,X,Y,blue,1.75);
    });
    g.save();
    g.beginPath();g.rect(x-1,y-3,end-x+2,h+6);g.clip();
    for(let j=1;j<count;j++){
      const a=D.increment[j][channel],xs=X(j-1),xe=X(j);
      g.fillStyle=tone(a>=0?blue:orange,.145);g.beginPath();
      g.moveTo(xs,Y(D.base[j-1][channel]));
      g.lineTo(xe+.35,Y(D.base[j][channel]));
      g.lineTo(xe+.35,Y(edited[j][channel]));
      g.lineTo(xs,Y(edited[j-1][channel]));g.closePath();g.fill();
    }
    curve(D.base,channel,X,Y,sub,1.8);
    curve(edited,channel,X,Y,blue,2.5);
    g.restore();
    const q=floor(k/5)*5;
    opacity(.07,()=>rect(X(q),y,X(min(count-1,q+5))-X(q),h,ink));
    ruleLine(current,y,current,y+h,sub,1);
    for(const [v,c] of [[vals[0],sub],[vals[2],blue]]){
      dot(current,Y(v),5.1,paper);dot(current,Y(v),3.8,c);
    }
    if(channel===5&&signChange>0&&k>=signChange){
      const cx=X(signChange),cy=Y(edited[signChange][5]);
      const ty=compact?y+20:y+25;
      ruleLine(cx,ty+9,cx,cy-7,sub,1);
      dot(cx,cy,4,ink);dot(cx,cy,2.3,paper);
      const label='Sign change · '+(signChange+1);
      rect(cx-72,ty-15,144,21,paper);
      text(cx,ty,label,ink,14,'center',sans,600);
    }
    g.restore();
  }
  function mapWindow(skip=false){
    const k=mapFrame(),v=mapView(),t=mapTime();
    updateMapCopy(v);
    if(v===0){mapInputs(mapStill?addAt:t,skip,k,0);return}
    if(v===1){
      const enter=mapStill?1:smooth((t-addAt)/.83);
      if(enter<1)mapInputs(t,false,k,enter);
      mapSum(k,mapStill?2:t-addAt-.6,enter);
      return;
    }
    const enter=mapStill?1:smooth((t-traceAt)/.66);
    opacity(1-smooth(enter/.54),()=>{g.translate(-42*enter,0);mapSum(9,2,1)});
    opacity(smooth((enter-.31)/.69),()=>{g.translate(35*(1-enter),0);mapTrace(k)});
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
  const scenes=[overview,difference,mapWindow,compose],locations=[overviewGrid,diffGrid,connectorGrid];
  // Move the same 32 × 32 grid between the three scales. Intermediate frames
  // always carry the same value for a cell, even while the layout is changing.
  function draw(){
    if(!ready||!tiles)return;
    g.clearRect(0,0,W,H);
    if(transition){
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
        audioGrid(box);
        opacity(sin(PI*p)**4,()=>{
          text(x+w/2,y-12,'Voice shift Δa',blue,16,'center',sans,600);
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
      readout='Dim. <b>'+pad(value,4)+'</b> / 1024';
    }else{
      value=(step===2?mapFrame():frame())+1;
      readout='Frame <b>'+pad(value)+'</b> / '+count;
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
    lastView=-1;
    mapNav.hidden=step!==2;
    $('key').hidden=step===2;
    if(step===2)updateMapCopy(mapView());
    else{
      delete root.dataset.view;
      caption.innerHTML=captions[step];
      $('key').textContent=entry[1];$('explain').innerHTML=entry[2];
      cv.setAttribute('aria-label',entry[0]+'. '+entry[1]+'. '+$('explain').textContent);
    }
    cv.dataset.mode=step===1?'sample':'seek';
    bar.min='1';bar.max=step===1?1024:count;
    bar.setAttribute('aria-label',step===1?'Select a voice feature dimension':'Select a video frame');
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',step===i));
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
  function goto(target,continuous=false,run=auto(),animate=true){
    stopAudio();focus=null;probe=null;drag=false;
    if(ready&&animate&&step!==target&&auto()){
      const src=document.createElement('canvas');
      src.width=cv.width;src.height=cv.height;
      g.clearRect(0,0,W,H);
      const morph=step<3&&target<3&&(step!==2||mapView()===0);
      scenes[step](morph);
      src.getContext('2d').drawImage(cv,0,0);
      transition={src,from:step,to:target,time:0,morph};
    }else transition=null;
    step=target;tour=continuous;playing=run;
    mapStill=null;channel=5;
    phase=run?0:.43;
    if(step===2&&!run)mapStill={view:0,k:0};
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
    if(step===2){holdMap(mapView(),i);return}
    if(playing||transition)freeze();
    phase=i/(+bar.max-1);
    if(step===1){focus=i;phase=(i/1024)}
    draw();
  }
  bar.oninput=()=>{probe=null;inspect(bar.valueAsNumber-1)};
  bar.onpointerup=()=>{if(document.body.classList.contains('presenting'))bar.blur()};
  function locate(e){
    const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;
    if(step===2){
      const view=mapView(),k=mapFrame();
      if(view===1){
        for(const [a,b,w,h] of sumBlocks()){
          if(x>=a&&y>=b&&x<a+w&&y<b+h){
            const frame=k-k%5+floor((y-b)*5/h);
            if(frame<count){
              channel=floor((x-a)*10/w);
              holdMap(1,frame);
            }
            break;
          }
        }
      }else if(view===2){
        const {x:left,w,rail,sw,dh}=plotLayout();
        if(y>=rail&&(compact||x<sw)){
          const j=floor((y-rail)/dh)*(compact?2:1)+(compact&&x>=sw?1:0);
          if(j<10){channel=j;holdMap(2,k)}
        }else if(x>=left-8)holdMap(2,round(clamp((x-left)/w)*(count-1)));
      }else{
        const [a,b,w,h]=startBlocks()[1];
        if(x>=a&&y>=b&&x<a+w&&y<b+h){
          channel=floor((x-a)*10/w);
          holdMap(1,min(count-1,k-k%5+floor((y-b)*5/h)));
        }
      }
    }else if(step===1){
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
      if(step===2&&mapStill){
        const {view,k}=mapStill;
        // Resume on the selected frame in the trace, or replay the
        // selected explanation when examining a five-frame block.
        const at=k===count-1?0:k>=10||view===2?
          runAt+(finishAt-runAt)*clamp((k-10)/(count-10)):
          view===1?addAt:0;
        phase=at/steps[2][3];mapStill=null;
      }else if(phase>=1)phase=0;
      if(step===1&&focus!==null)phase=0;
      focus=null;probe=null;playing=true;updateUI();schedule();
    }
    draw();
  };
  $('inputs').addEventListener('click',()=>{freeze();draw()});
  $('replay').onclick=()=>goto(0,true,true);
  buttons.forEach((b,i)=>b.onclick=()=>goto(i));
  root.advance=()=>{
    const focused=buttons.includes(document.activeElement);
    goto((step+1)%steps.length);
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
  let directMap=location.hash==='#fig-pipeline'&&new URLSearchParams(location.search).get('step')==='map';
  document.addEventListener('scenechange',e=>{
    const show=e.detail.index===2;
    if(!show&&active!==-1)freeze();
    if(show&&!visible){
      visible=true;resize();
      if(directMap){directMap=false;goto(2,false,auto(),false)}
      else if(tour&&playing)goto(0,true,true,false);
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
