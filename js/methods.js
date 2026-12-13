/* Traces come from the fitted filter and CPU replays of the actual connector.
   Chapters use a single clock so pausing and seeking never re-sample a clip. */
(()=>{
'use strict';
const {speech:S,motion:M,training:T}=window.METHOD_DATA;
const $=q=>document.querySelector(q), reduced=matchMedia('(prefers-reduced-motion: reduce)');
const presenting=()=>document.body.classList.contains('presenting');
const clamp=v=>Math.max(0,Math.min(1,v)), mix=(a,b,t)=>a+(b-a)*t;
function ramp(t,a,b){const p=clamp((t-a)/(b-a));return p*p*(3-2*p)}
const pad=x=>String(x).padStart(2,'0');
const scripts=[
  {id:'esp', index:3, next:'View 3D UMAP',draw:speech, chapters:[
    ['Fit',17,'Learn from 5,373 clips','What varies within an emotion?',
     'A shift from neutral to a class mean gives us a <strong>signal</strong>. The spread around that mean shows how much voices can vary even at the <strong>same emotion</strong>.','5 emotions + neutral'],
    ['Anchor',9,'One reference pair','Steady the starting point',
     'One neutral clip can be unusual. Move it three quarters of the way toward the training mean. Subtract this <strong>new anchor</strong> from the target.','75% mean + 25% sample'],
    ['Filter',12,'Two parallel paths','Keep the tone',
     '<strong>Wiener</strong> discounts directions with high within-class variation. <strong>Soft projection</strong> suppresses nuisance directions and keeps some detail outside the emotion subspace.','12 emotion · 96 nuisance axes'],
    ['Blend',8,'Back to the connector','One shift, two estimates',
     'Give each estimate unit length. Mix their directions, then set the length to <strong>'+S.norm+'</strong>, the average shift across five MEAD emotions.','70% Wiener + 30% projection']
  ]},
  {id:'motion',index:4,next:'Compare results',draw:motion,chapters:[
    ['Overlap',12,'Windowing · frame 27','Let neighboring windows vote',
     'After two warm-up passes, the connector reads <strong>five frames</strong> and moves ahead by <strong>two</strong>. Centers carry more weight. We smooth the merged edits over time.','5 frames · 3 shared · stride 2'],
    ['Constrain',9,'Expression range','Soften extreme edits',
     'Limit the change from neutral. Then check the whole expression against <strong>129,530 real frames</strong>. Compress outliers while allowing for the actor’s neutral face.','Frame 27 · 5.82 → 3.69'],
    ['Gate',11,'Driving speech','Follow the stress',
     'Voice intensity and speech-band variation set a gain for each frame. At frame 27, the gate <strong>boosts the edit by 16%</strong>.','3.694 × 1.164 ≈ 4.30']
  ]},
  {id:'training',index:5,next:'See C-MET++',draw:training,chapters:[
    ['Peaks',8,'Basic emotions','Find the expressive frames',
     'Measure each frame’s distance from the actor’s mean neutral face. Keep the <strong>strongest 35%</strong> and average their ten-dimensional changes.','21 of 60 frames · Anger'],
    ['Target',8,'Supervision','Teach direction and size',
     'Mix the actor’s edit with a prototype built from the stronger half of the anger examples. Scale the blend by <strong>1.25</strong> to form a training target.','65% actor + 35% prototype'],
    ['Distill',10,'Extended tones','Keep the ability to tease',
     'Give both connectors the same extended tone and source frames. The student learns the frozen teacher’s <strong>direction</strong> and matches <strong>90% of its edit</strong>.','Only the student updates']
  ]}
];

// Canvas drawing primitives use CSS pixels, so the type stays sharp at projector scale.
function surface(canvas){
  const ctx=canvas.getContext('2d');
  const p={ctx};
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const d=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0);
    Object.assign(p,{w,h,f:Math.max(10,Math.min(w/43,h/22,16))});
  }
  function theme(){
    const st=getComputedStyle(canvas);
    for(const key of ['paper','soft','ink','rule','blue','violet','orange','sea','coral','sub','gold','sans','mono','serif'])
      p[key]=st.getPropertyValue('--'+key).trim();
  }
  function fade(a,fn){
    if(a<=0)return;
    ctx.save();ctx.globalAlpha*=clamp(a);fn();ctx.restore();
  }
  function line(x,y,X,Y,col,width=1,dash=[]){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=col;
    ctx.lineWidth=width;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);
  }
  function dot(x,y,r,col,stroke,width=1.5){
    ctx.beginPath();ctx.arc(x,y,Math.max(.01,r),0,Math.PI*2);
    ctx.fillStyle=col;ctx.fill();
    if(stroke){ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()}
  }
  function text(txt,x,y,color=p.sub,align='left',size=1,weight=500,font=p.sans,halo=false){
    ctx.font=weight+' '+size*p.f+'px '+font;ctx.textAlign=align;ctx.textBaseline='middle';
    if(halo){ctx.lineWidth=4;ctx.lineJoin='round';ctx.strokeStyle=p.paper;ctx.strokeText(txt,x,y)}
    ctx.fillStyle=color;ctx.fillText(txt,x,y);
  }
  function arrow(x,y,X,Y,color,width=2){
    const a=Math.atan2(Y-y,X-x),r=p.f*.75;
    if(Math.hypot(X-x,Y-y)<r)return;
    line(x,y,X-.6*r*Math.cos(a),Y-.6*r*Math.sin(a),color,width);
    ctx.beginPath();ctx.moveTo(X,Y);ctx.lineTo(X-r*Math.cos(a-.4),Y-r*Math.sin(a-.4));
    ctx.lineTo(X-r*Math.cos(a+.4),Y-r*Math.sin(a+.4));ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  function path(a,x,y,color,width=2,until=1,dash=[]){
    ctx.beginPath();ctx.lineJoin='round';
    const end=(a.length-1)*until;
    for(let i=0;i<=end;i++)ctx.lineTo(x(i),y(a[i]));
    if(end%1>0)ctx.lineTo(x(end),y(mix(a[Math.floor(end)],a[Math.ceil(end)],end%1)));
    ctx.lineWidth=width;ctx.strokeStyle=color;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);
  }
  // A short bright front traces each path once as the signal travels through it.
  function flow(x,y,X,Y,col,t,width=1.8){
    const gap=(X-x)*.5;
    const px=u=>mix(x,X,.5*(u**3+1-(1-u)**3));
    const py=u=>mix(y,Y,u*u*(3-2*u));
    ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+gap,y,X-gap,Y,X,Y);
    fade(.18,()=>{ctx.lineWidth=width;ctx.strokeStyle=col;ctx.stroke()});
    if(t<=0)return;
    ctx.beginPath();for(let i=0;i<=64;i++)ctx.lineTo(px(i*t/64),py(i*t/64));
    ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();
    if(t<1){dot(px(t),py(t),width+1,col);fade(.13,()=>dot(px(t),py(t),width*4,col))}
  }
  return Object.assign(p,{resize,theme,fade,line,dot,text,arrow,path,flow});
}
const classNames=['Neutral','Anger','Disgust','Fear','Happiness','Sadness'];
const classColors=['sub','coral','sea','violet','gold','blue'];
// PC2 runs horizontally and PC1 vertically. Compute a covariance ellipse for
// each cloud in these coordinates. The inference itself stays in 1,024D.
const ellipses=S.clouds.map((points,i)=>{
  const [a,b]=S.centers[i];
  let xx=0,xy=0,yy=0;
  for(const [x,y] of points){xx+=(x-a)**2;xy+=(x-a)*(y-b);yy+=(y-b)**2}
  const phase=.5*Math.atan2(2*xy,yy-xx),d=Math.hypot(2*xy,yy-xx);
  return [phase,Math.sqrt((xx+yy+d)/(2*points.length)),Math.sqrt((xx+yy-d)/(2*points.length))];
});
function scatter(p,j,t){
  const {ctx,w,h,f,line,text,arrow,dot,fade}=p;
  const phase=j===1?ramp(t,0,.19):0;
  const kx=w/mix(22,19,phase),ky=h/mix(22.3,15.3,phase);
  const x0=.5*w-kx*mix(6.8,5,phase), y0=.5*h+ky*mix(5.05,1.65,phase);
  const xy=v=>[x0+v[1]*kx,y0-v[0]*ky];
  const label=(s,x,y,c,a='center',z=.93)=>text(s,x,y,c,a,z,580,p.sans,true);
  const emerge=j?1:.36+.64*ramp(t,0,.17), spread=j?1:ramp(t,.26,.64);
  const colors=classColors.map(c=>p[c]);
  const d=f*.078;
  fade(.32,()=>{
    for(let a=-16;a<=18;a+=2){
      line(x0+kx*a,0,x0+kx*a,h,p.rule);
      line(0,y0+ky*a,w,y0+ky*a,p.rule);
    }
    line(x0,0,x0,h,p.sub,1,[3,5]);line(0,y0,w,y0,p.sub,1,[3,5]);
  });
  fade(1-.83*phase,()=>{
    for(let i of [0,4,5,3,2,1]){
      const [x,y]=xy(S.centers[i]),color=colors[i],points=S.clouds[i];
      const [angle,s1,s2]=ellipses[i];
      const u=mix(x0,x,emerge),v=mix(y0,y,emerge);
      if(i)fade(.8,()=>arrow(x0,y0,u,v,color,1.5));
      fade(.27+.29*spread,()=>{
        ctx.fillStyle=color;
        for(let n=0;n<points.length;n++){
          const [sx,sy]=xy(points[n]);
          const extent=(.17+.83*spread)*(j?1:ramp(t,.004*n%0.18,.004*n%0.18+.2));
          const xx=mix(u,sx,extent),yy=mix(v,sy,extent);
          if(xx<1||yy<2||xx>w-2||yy>h-2)continue;
          ctx.fillRect(xx-d,yy-d,d*2,d*2);
        }
      });
      for(const m of [1,1.85]){
        const a=(.17+.83*spread)*m;
        ctx.save();ctx.translate(u,v);ctx.scale(kx,ky);
        ctx.beginPath();ctx.ellipse(0,0,s1*a,s2*a,-angle,0,2*Math.PI);ctx.restore();
        fade(m===1?.14:.06,()=>{ctx.fillStyle=color;ctx.fill()});
        fade(.64,()=>{ctx.strokeStyle=color;ctx.lineWidth=1.1;ctx.stroke()});
      }
    }
    if(!j){
      const [cx,cy]=xy(S.centers[1]);
      // Trace deviations from the same centroid, preserving each observation.
      fade(ramp(t,.54,.7),()=>{
        for(let n=0;n<26;n++){
          const [ax,ay]=xy(S.clouds[1][n*23]);
          const v=ramp(t,.55+n*.008,.72+n*.008);
          const x=mix(cx,ax,v),y=mix(cy,ay,v);
          fade(.6,()=>line(cx,cy,x,y,p.coral,1.1));
          dot(x,y,f*.165,p.coral,p.paper,.75);
        }
      });
    }
    fade((1-phase)*ramp(emerge,.4,1),()=>{
      const pos=[[-.135,.042],[.08,-.145],[.045,-.143],[-.059,-.106],[-.15,-.022],[.045,.109]];
      S.centers.forEach((a,i)=>{
        const [x,y]=xy(a),[dx,dy]=pos[i],tx=x+dx*w,ty=y+dy*h;
        line(x,y,tx,ty,colors[i],1.2);
        dot(x,y,.32*f,colors[i],p.paper,1.5);
        label(classNames[i],tx,ty,colors[i]);
      });
    });
  });
  fade(1-phase,()=>{
    label('5,373 clips',f,.94*f,p.ink,'left');
    label('Class means · PC 1–2',w-f,.94*f,p.sub,'right',.83);
    if(!j)label(t<.32?'Mean shifts from neutral':'Spread around each mean',w-f,h-f,p.ink,'right',.85);
  });
  if(!j)return;
  const [a,b]=xy(S.neutral), [x,y]=xy(S.target);
  const u=ramp(t,.25,.73), nx=mix(a,x0,.75*u),ny=mix(b,y0,.75*u);
  fade(phase,()=>{
    label('One held-out pair',f,1.2*f,p.ink,'left');
    label('Neutral → Anger',w-f,1.2*f,p.coral,'right');
    line(a,b,x0,y0,p.sub,1.5,[4,4]);
    fade(.6,()=>line(a,b,x,y,p.sub,1.6,[5,5]));
    fade(.1*u,()=>{ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(x,y);ctx.lineTo(nx,ny);ctx.fillStyle=p.blue;ctx.fill()});
    line(a,b,nx,ny,p.sea,2.8);
    arrow(nx,ny,x,y,p.blue,3);
    dot(a,b,.36*f,p.paper,p.sub,2);
    dot(x0,y0,.36*f,p.sub,p.paper);
    dot(x,y,.4*f,p.coral,p.paper);
    dot(nx,ny,.43*f,p.sea,p.paper,1.6);
    fade(.13,()=>dot(nx,ny,f*(1.03+.3*Math.sin(5*Math.PI*t)),p.sea));
    label('One neutral',a-f*.7,b-f*.85,p.sub,'right');
    label('Training mean',x0,y0+f*1.45,p.sub);
    label('Target',x-.18*f,y-1.25*f,p.coral);
    fade(ramp(t,.43,.65),()=>{
      label('Anchor',nx-1.1*f,ny-.26*f,p.sea,'right');
      label('Δ speech',(nx+x)/2,(ny+y)/2+1.48*f,p.blue);
    });
    const left=.12*w,right=.88*w,cy=h-f*1.43;
    line(left,cy,right,cy,p.rule,4);line(left,cy,mix(left,right,.75*u),cy,p.sea,4);
    dot(mix(left,right,.75*u),cy,f*.32,p.sea,p.paper);
    label('Sample '+Math.round(100-75*u)+'%',left,cy-f*1.35,p.sub,'left',.87);
    label(Math.round(75*u)+'% mean',right,cy-f*1.35,p.sea,'right',.87);
  });
}

function matrix(p,values,x,y,size,show,title,foot,accent){
  const {ctx,text,f,fade}=p;
  const step=size/32,gap=Math.min(.8,step*.15);
  const l=x-size/2,top=y-size/2;
  fade(.4,()=>{ctx.fillStyle=p.soft;ctx.fillRect(l,top,size,size)});
  const parent=ctx.globalAlpha;
  for(let j=0;j<values.length;j++){
    const v=values[j],i=j%32,r=j>>5;
    ctx.fillStyle=v<0?p.coral:p.blue;
    ctx.globalAlpha=parent*((.09+.91*Math.min(1,Math.abs(v)/79))*clamp(36*show-i-2*r/32));
    ctx.fillRect(l+i*step,top+r*step,step-gap,step-gap);
  }
  ctx.globalAlpha=parent;
  if(show<1&&show>0)p.line(l+size*show,top,l+size*show,top+size,accent,1.6);
  text(title,x,top-1.06*f,accent,'center',.99,600);
  text(foot,x,top+size+f*1.1,p.sub,'center',.86,450,p.mono);
}
function filters(p,j,t){
  const {w,h,f,ctx,fade,flow,text}=p;
  const merge=j===3?ramp(t,0,.27):0;
  const a=.177*w,b=mix(.75,.466,merge)*w,c=.824*w;
  const s=Math.min(w*.198,h*.291);
  const upper=h*.265,lower=h*.746;
  const start=j===2?ramp(t,0,.22):1;
  const lanes=[
    [upper,'Wiener',S.wiener,p.blue,'70%',.17],
    [lower,'Projection',S.subspace,p.sea,'30%',.38]
  ];
  for(const [Y,title,v,col,wt,delay] of lanes){
    const travel=j===2?ramp(t,delay,delay+.24):1;
    const fill=j===2?ramp(t,delay+.16,delay+.46):1;
    for(let i=-4;i<=4;i++){
      const offset=i*.075*s;
      fade(i===0?1:.22,()=>flow(a+s*.52,h*.5+offset*.52,b-s*.51,Y+offset,col,clamp(travel*1.2-.045*Math.abs(i)),i===0?2:.9));
    }
    if(j===2){
      const X=(a+b)/2;
      fade(travel,()=>{
        const caption=Y===upper?'Covariance':'Subspaces';
        text(w<410?(Y===upper?'Σ':'P'):caption,X,Y===upper?.224*h:.72*h,col,'center',.9,550,p.sans,true);
      });
    }
    if(merge>0){
      const travel=ramp(t,.22,.67);
      fade(merge,()=>{
        for(let i=-3;i<=3;i++)fade(i===0?1:.28,()=>flow(b+s*.5,Y+i*s*.08,c-s*.52,h*.5+i*s*.04,col,travel,i===0?(Y===upper?3:1.55):1));
        text(wt,(b+c)/2,Y===upper?.244*h:.772*h,col,'center',1,550,p.mono);
      });
    }
    matrix(p,v,b,Y,s,fill,title,merge>.5?'Unit norm':(Y===upper?'W · Δ':'Soft filter'),col);
  }
  fade(1-.20*merge,()=>matrix(p,S.input,a,h*.5,s,start,'Input Δ','1,024 D',p.ink));
  if(merge)fade(merge,()=>matrix(p,S.output,c,h*.5,s,ramp(t,.55,.84),'Connector','‖Δ‖ '+S.norm,p.violet));
  const offset=w*.03;
  text('−',offset,f*1.65,p.coral,'left',1.08,600);
  text('+',offset+f*1.2,f*1.65,p.blue,'left',1.08,600);
  if(w>420)text('Coefficient sign',offset+2.9*f,f*1.65,p.sub,'left',.8);
  if(j===2){
    // In the soft branch, the two projections are orthogonal. The nuisance
    // component is scaled first by 0.10 and then by the off-axis gain 0.15.
    const take=ramp(t,.49,.65);
    fade(take,()=>{
      const x=w*.042,top=.782*h;
      const bar=w*.265, length=w*.17;
      text(w>455?'Soft path · retained length':'Soft path · gain',x,top,p.sea,'left',.87,600);
      const other=mix(1,.15,ramp(t,.74,.91));
      const nuisance=mix(1,.1,ramp(t,.61,.74))*other;
      for(const [i,[name,gain]] of [['Emotion',1],['Nuisance',nuisance],['Other',other]].entries()){
        const y=top+(i+1)*h*.055;
        text(name,x,y,p.sub,'left',.77);
        p.line(bar,y,bar+length,y,p.rule,f*.28);
        p.line(bar,y,bar+length*gain,y,p.sea,f*.28);
        text(+(100*gain).toFixed(1)+'%',bar+length+f*.54,y,p.sea,'left',.8,500,p.mono);
      }
    });
  }
}
function speech(p,j,t){
  if(j<2)scatter(p,j,t);
  else{
    if(j===2&&t<.12)p.fade(1-ramp(t,0,.12),()=>scatter(p,1,1));
    p.fade(j===2?ramp(t,0,.12):1,()=>filters(p,j,t));
  }
}
const sample=26; // Frame 27 is shared by three windows. All labels are one-based.
function overlap(p,t){
  const {w,h,f,text,ctx,line,dot,fade,path}=p;
  const left=.065*w,step=w*.072, x=i=>left+(i-22)*step;
  const colors=[p.violet,p.blue,p.sea];
  text('Frame',left,.065*h,p.sub,'left',.9);
  for(let i=22;i<=30;i++)text(String(i+1),x(i),.15*h,i===sample?p.blue:p.sub,'center',.93,550,p.mono);
  text(w<410?'Dim. 9':'Coefficient 9',.93*w,.15*h,p.sub,'right',.91);
  const row=(r)=>h*(.258+r*.126);
  const highlight=ramp(t,.35,.55);
  for(let r=0;r<3;r++){
    const i=11+r,a=M.starts[i],b=row(r),col=colors[r],vis=ramp(t,r*.11,r*.11+.2);
    fade(.15+.85*vis,()=>{
      for(let n=0;n<5;n++){
        const xx=x(a+n)-(1-vis)*step*.33,wt=M.weights[n];
        fade(.14+.85*wt,()=>{
          ctx.fillStyle=col;ctx.beginPath();ctx.roundRect(xx-.436*step,b-.042*h,.872*step,h*.084,3);ctx.fill();
        });
        if(a+n===sample)fade(highlight,()=>text(String(Math.round(wt*4)),xx,b,'#fff','center',.95,650,p.mono));
      }
      line(x(a+4)+step*.57,b,.755*w,b,col,1,[2,3]);
      text((r?'':'+')+M.rows[i][sample-a].toFixed(3),.93*w,b,col,'right',1.05,540,p.mono);
    });
  }
  fade(highlight,()=>{
    ctx.strokeStyle=p.ink;ctx.lineWidth=1.4;ctx.beginPath();
    ctx.roundRect(x(sample)-step*.51,.195*h,step*1.02,h*.37,5);ctx.stroke();
    text('1 : 4 : 1',x(sample),.622*h,p.ink,'center',.89,540,p.mono);
    text('Mean  '+M.joined[sample].toFixed(3),.93*w,.622*h,p.ink,'right',.93,540,p.mono);
  });
  const X=i=>.044*w+i/64*.90*w,Y=v=>.817*h-v*.104*h;
  line(X(0),Y(0),X(64),Y(0),p.rule);
  fade(.46,()=>path(M.joined,X,Y,p.violet,1.3));
  path(M.smooth,X,Y,p.blue,2.2,ramp(t,.46,.94));
  fade(ramp(t,.57,.72),()=>{
    line(X(sample),h*.69,X(sample),h*.945,p.sub,1,[3,3]);dot(X(sample),Y(M.smooth[sample]),f*.32,p.blue,p.paper);
  });
  text('Smoothed edit',X(0),.959*h,p.blue,'left',.86);
  text('65 frames',X(64),.959*h,p.sub,'right',.86);
}
function motion(p,j,t){
  const {ctx,w,h,f,dot,line,text,path,fade}=p;
  if(j===0){overlap(p,t);return}
  const width=.847*w,L=.094*w,X=i=>L+width*i/64;
  const gate=j===2?ramp(t,0,.23):0;
  const y0=h*.837,top=h*mix(.18,.495,gate),Y=v=>mix(y0,top,v/mix(7,5,gate));
  const n=j===1?ramp(t,.09,.82):1;
  const curr=M.safe.map((v,i)=>mix(M.base[i],v,ramp(n,.68*i/64,.68*i/64+.32)));
  const u=j===2?ramp(t,.16,.84):0;
  const end=M.final.map((v,i)=>mix(M.safe[i],v,ramp(u,.78*i/64,.78*i/64+.22)));
  // Maintain the same horizontal frame positions when the speech track enters.
  const marker=X(sample);
  for(let k=0;k<=mix(7,5,gate);k+=2){
    line(X(0),Y(k),X(64),Y(k),p.rule);
    text(k,X(0)-f*.68,Y(k),p.sub,'right',.84,450,p.mono);
  }
  for(const k of [0,12,26,38,52,64])text(k+1,X(k),.887*h,k===sample?p.ink:p.sub,'center',.83,500,p.mono);
  text('Frame',X(0),h*.96,p.sub,'left',.8);
  text('Edit length',X(64),h*.96,p.sub,'right',.8);
  fade(1-gate,()=>{
    text('Before',X(0),f*1.4,p.violet,'left',.98,600);
    text('Constrained',X(64),f*1.4,p.sea,'right',.98,600);
    for(let i=0;i<65;i++){
      fade(.17,()=>line(X(i),Y(M.base[i]),X(i),Y(curr[i]),p.violet,width/65*.66));
    }
    path(M.base,X,Y,p.violet,1.9,1,[5,3]);
    dot(marker,Y(M.base[sample]),f*.31,p.violet,p.paper);
    text(M.base[sample].toFixed(2),marker,Y(M.base[sample])-f*1.15,p.violet,'center',1.02,600,p.mono,true);
  });
  const vy=v=>(.37-v*.21)*h;
  fade(gate,()=>{
    text('RMS · 72%',X(0),1.35*f,p.violet,'left',.93,550);
    text('Band · 28%',X(64),1.35*f,p.gold,'right',.93,550);
    for(let k=0;k<65;k++){
      fade(.52,()=>line(X(k),vy(0),X(k),vy(M.rms[k]),p.violet,.55*width/65));
    }
    path(M.band,X,vy,p.gold,1.65);
    const g=v=>vy((v-.8)/.4);
    path(M.gate,X,g,p.blue,2.2,Math.max(.008,u));
    dot(marker,g(M.gate[sample]),f*.31,p.blue,p.paper);
    text('Gain '+M.gate[sample].toFixed(3)+'×',marker,vy(1)-1.03*f,p.blue,'center',.95,600,p.mono,true);
    text('Before gate',X(0),h*.43,p.sea,'left',.92,550);
    text('After gate',X(64),h*.43,p.blue,'right',.92,550);
  });
  path(curr,X,Y,p.sea,2.35-.8*gate,1,gate?[5,3]:[]);
  fade(gate,()=>{
    for(let i=0;i<65;i++)fade(.18,()=>line(X(i),Y(M.safe[i]),X(i),Y(end[i]),p.blue,.63*width/65));
    path(end,X,Y,p.blue,2.3);
    fade(ramp(t,.42,.64),()=>{
      dot(marker,Y(end[sample]),f*.34,p.blue,p.paper);
      text(end[sample].toFixed(2),marker,Y(end[sample])-1.1*f,p.blue,'center',1,600,p.mono,true);
    });
  });
  line(marker,mix(.17*h,.135*h,gate),marker,y0,p.sub,1,[3,4]);
  dot(marker,Y(curr[sample]),f*.32,p.sea,p.paper);
  text(curr[sample].toFixed(2),marker,Y(curr[sample])+f*1.4,p.sea,'center',1,600,p.mono,true);
}
function peaks(p,t){
  const {ctx,w,h,f,text,line,fade}=p;
  const x=i=>w*(.08+i*.87/60),Y=v=>h*(.797-v*.13);
  const threshold=Math.min(...T.topk.map(i=>T.scores[i]));
  const scan=ramp(t,.18,.84);
  text('Distance from neutral',x(0),1.5*f,p.ink,'left',1,600);
  const count=T.topk.filter(i=>i/60<=scan).length;
  text(count+' selected',x(60),1.5*f,p.blue,'right',1,600);
  for(const k of [0,2,4]){
    text(String(k),x(0)-.85*f,Y(k),p.sub,'right',.89,450,p.mono);
    line(x(0),Y(k),x(60),Y(k),p.rule);
  }
  const d=(x(1)-x(0))*.76;
  for(const [i,v] of T.scores.entries()){
    const u=ramp(t,0,.18),chosen=T.topk.includes(i)&&i/60<=scan;
    const col=chosen?p.blue:p.sub;
    fade(chosen?.92:i/60<=scan?.24:.48,()=>{
      ctx.fillStyle=col;ctx.fillRect(x(i),Y(v*u),d,Y(0)-Y(v*u));
    });
    if(chosen)fade(.2,()=>{ctx.fillStyle=col;ctx.fillRect(x(i),Y(0)+.04*h,d,.024*h)});
  }
  fade(ramp(t,.06,.22),()=>{
    line(x(0),Y(threshold),x(60),Y(threshold),p.blue,1.2,[4,3]);
    text('Top 35%',x(60),Y(threshold)-f,p.blue,'right',.95,600,p.sans,true);
  });
  if(scan<1)line(x(scan*60),Y(4.9),x(scan*60),Y(0),p.blue,1.5);
  text('Frame 1',x(0),.93*h,p.sub,'left',.9);
  text('60',x(60),.93*h,p.sub,'right',.9,500,p.mono);
}
function target(p,t){
  const {w,h,f,ctx,text,line,fade,flow}=p;
  const y=i=>h*(.251+i*.069),xs=[.145*w,.49*w,.843*w],cols=[p.violet,p.sea,p.blue];
  for(const [k,a] of [T.clip,T.prototype,T.train_target].entries()){
    const x=xs[k],col=cols[k],q=ramp(t,.04+k*.23,.26+k*.25);
    text(['Actor','Prototype','Target'][k],x,h*.073,col,'center',1,600);
    text(['× 0.65','× 0.35','scale 1.25'][k],x,h*.154,p.sub,'center',.92,480,p.mono);
    line(x,y(-.5),x,y(9.5),p.rule);
    a.forEach((v,i)=>{
      line(x-.122*w,y(i),x+.122*w,y(i),p.rule,.8);
      const extent=v*w*.066*q;
      fade(.91,()=>{
        ctx.fillStyle=col;ctx.fillRect(x,y(i)-.019*h,extent,.038*h);
      });
      if(k<2)fade(.4,()=>flow(x+.123*w,y(i),xs[k+1]-.125*w,y(i),col,ramp(t,.1+.28*k,.39+.28*k),1.1));
    });
  }
  text('10 expression coefficients',w*.5,h*.957,p.sub,'center',.91);
}
function distill(p,t){
  const {w,h,f,ctx,flow,text,fade,line,dot}=p;
  const X=w*.48,l=.112*w,r=w*.864, y1=h*.257,y2=h*.734,dx=.145*w;
  const col=[p.violet,p.blue];
  const label=(s,x,y,c,sz=1)=>text(s,x,y,c,'center',sz,560,p.sans,true);
  label('Same inputs',l,h*.138,p.ink,.94);
  const end=l+w*.078;
  for(let i=0;i<3;i++){
    const cy=h*(.32+i*.18),color=[p.violet,p.sea,p.sub][i];
    const name=['Sarcasm','5 source frames','Zero history'][i];
    label(name,l,cy-f*.97,color,.83);
    for(let n=0;n<5;n++){
      ctx.fillStyle=color;
      const x=l+w*(n-2)*.025;
      fade(i===0?.38+.13*n:i===1?.67:.25,()=>ctx.fillRect(x-w*.01,cy,w*.021,h*.048));
    }
    fade(.75,()=>flow(l+w*.063,cy+h*.024,end,h*.5,color,ramp(t,0,.13),1.2));
  }
  [y1,y2].forEach((y,k)=>{
    const c=col[k],a=ramp(t,.02,.29);
    flow(l+w*.078,h*.5,X-dx,y,c,a,1.8);
    fade(.08,()=>{ctx.fillStyle=c;ctx.fillRect(X-dx,y-.112*h,dx*2,.224*h)});
    line(X-dx,y-.112*h,X+dx,y-.112*h,c,1.7);
    label(k?'Student':'Teacher',X,y-f*.7,c,1.02);
    label(k?'Trainable':'Frozen',X,y+f*.85,p.sub,.84);
    flow(X+dx,y,r-w*.059,y,c,ramp(t,.23,.5),2);
    fade(ramp(t,.36,.54),()=>{
      dot(r,y,f*.29,c,p.paper);
      let theta=k?mix(.18,-.9,ramp(t,.57,.95)):-.9;
      const len=Math.min(.105*w,.168*h)*(k?mix(1.3,.9,ramp(t,.57,.95)):1);
      p.arrow(r,y,r+len*Math.cos(theta),y+len*Math.sin(theta),c,2.6);
      label(k?'Student edit':'Teacher edit',r,y+1.72*f,c,.86);
    });
  });
  fade(ramp(t,.47,.67),()=>{
    line(r,.375*h,r,.625*h,p.sub,1.3,[3,3]);
    label('Match direction',r,h*.477,p.ink,.88);
    label('and 0.9× size',r,h*.477+1.18*f,p.ink,.88);
  });
  label('Schematic',X,h*.943,p.sub,.81);
}
function training(p,j,t){[peaks,target,distill][j](p,t)}
const panels=new Map();
function mount({id,index,chapters,next,draw}){
  const fig=$('#'+id+'-method'),scene=fig.closest('section'),player=fig.querySelector('.mx-player');
  let duration=0;
  const starts=chapters.map(c=>{const s=duration;duration+=c[1];return s});
  const find=s=>fig.querySelector(s);
  player.innerHTML='<div class="mx-timeline"><button class="mx-play" type="button"></button><div class="mx-steps">'+
    chapters.map(([name],j)=>'<button class="mx-step" type="button"><span>'+pad(j+1)+'</span>'+name+'<i></i></button>').join('')+
    '</div></div><div class="mx-body"><div class="mx-stage"><canvas role="img"></canvas></div><div class="mx-copy" aria-live="polite"></div></div>'+
    '<div class="mx-foot"><div class="mx-seek"><input type="range" min="0" max="'+duration+'" step="0.05" value="0" aria-label="Seek through '+id+' animation"><span></span></div>'+
    '<button class="mx-forward">'+next+' →</button></div>';
  const steps=Array.from(fig.querySelectorAll('.mx-step')),play=find('.mx-play'),seek=find('input'),time=find('.mx-seek span'),copy=find('.mx-copy');
  const canvas=find('canvas'),p=surface(canvas);
  const switcher=scene.querySelector('.mx-switch');
  let pos=0,chapter=-1,playing=false,seen=false,visible=false,frame=0,previous=0;
  function render(){
    const j=starts.filter(a=>pos>=a).length-1;
    const [,length,kicker,heading,desc,formula]=chapters[j];
    const local=(pos-starts[j])/length;
    if(j!==chapter){
      chapter=j;
      copy.innerHTML='<div class="mx-kicker">'+kicker+'</div><h3>'+heading+'</h3><p>'+desc+'</p><div class="mx-formula">'+formula+'</div>';
      canvas.setAttribute('aria-label',heading+'. '+copy.querySelector('p').textContent+' '+formula);
      steps.forEach((step,i)=>step.setAttribute('aria-pressed',String(i===j)));
      if(!reduced.matches&&visible)copy.animate([{opacity:.4,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:280});
    }
    steps.forEach((el,i)=>el.style.setProperty('--played',i===j?local:i<j?1:0));
    seek.value=pos;
    time.textContent='0:'+pad(Math.floor(pos))+' / 0:'+pad(duration);
    if(!p.w||!p.h)return;
    const {ctx,w,h}=p;
    ctx.clearRect(0,0,w,h);
    const bg=ctx.createLinearGradient(0,0,w,h);
    bg.addColorStop(0,p.soft);bg.addColorStop(.58,p.paper);bg.addColorStop(1,p.soft);
    p.fade(.66,()=>{ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)});
    // Render the final pose even for viewers who prefer reduced motion.
    draw(p,j,local);
  }
  function schedule(){
    cancelAnimationFrame(frame);previous=0;
    if(visible&&playing&&!document.hidden)frame=requestAnimationFrame(tick);
  }
  function tick(now){
    if(!playing||!visible)return;
    const delta=previous?Math.min(.15,(now-previous)/1000):0;
    previous=now;pos=Math.min(duration,pos+delta);render();
    if(pos>=duration)setPlaying(false);
    else frame=requestAnimationFrame(tick);
  }
  function setPlaying(on){
    playing=on;
    const name=on?'Pause':pos>=duration?'Replay':'Play';
    play.setAttribute('aria-label',name+' '+id+' animation');
    play.title=name;
    play.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-'+name.toLowerCase()+'"/></svg>';
    schedule();
  }
  function position(j,run){
    seen=true;pos=starts[j]+(run?0:chapters[j][1]-.01);render();setPlaying(run);
  }
  play.onclick=()=>{seen=true;if(pos>=duration)pos=0;setPlaying(!playing);render()};
  seek.oninput=()=>{seen=true;pos=+seek.value;setPlaying(false);render()};
  steps.forEach((step,j)=>step.onclick=()=>position(j,!reduced.matches));
  const result=scene.querySelector('.mx-result');
  const reset=index===5?'result':'method';
  function show(view,restart=true){
    scene.dataset.view=view;
    for(const btn of switcher.children)btn.setAttribute('aria-pressed',String(view===btn.dataset.view));
    if(!presenting())return;
    const method=view==='method';
    $('#prompt').textContent=method?'Space · '+next+'     /     Select a step to replay':
      index===3?'Space to toggle ESP  ·  Select a point to track it':
      index===4?'Space to play or pause  ·  Drag to scrub':
      $('#geometry-viz').dataset.stage==='2'?'Space · Train the connector':'Space to compare systems  ·  Select a dot to track it';
    if(index===4)$('#prosody-viz').playMotion(!method);
    if(method){
      p.resize();
      if(restart)position(0,!reduced.matches);
      else render();
    }else setPlaying(false);
    window.scrollTo(0,0);
  }
  function advance(){
    if(!presenting()){
      const box=fig.getBoundingClientRect();
      if(box.top<=innerHeight*.5&&box.bottom>=innerHeight*.5){play.click();return true}
      return false;
    }
    if(scene.dataset.view==='method'){
      show('result');
      if(index===5)$('#geometry-viz').setStage(3);
      return true;
    }
    if(index===5){
      const g=$('#geometry-viz');
      if(g.dataset.stage==='2')show('method');
      else {g.setStage(+g.dataset.stage%3+1);show('result')}
      return true;
    }
    return false;
  }
  for(const btn of switcher.children)btn.onclick=()=>show(btn.dataset.view);
  find('.mx-forward').onclick=advance;
  const resizer=new ResizeObserver(()=>{p.resize();render()});
  const observer=new IntersectionObserver(entries=>{
    const el=entries[entries.length-1];
    visible=el.isIntersecting&&el.intersectionRatio>.14;
    if(visible&&!seen&&!presenting()&&el.intersectionRatio>.52)position(0,!reduced.matches);
    schedule();
  },{threshold:[0,.15,.53]});
  document.addEventListener('visibilitychange',schedule);
  document.addEventListener('themechange',()=>{p.theme();render()});
  reduced.addEventListener('change',()=>{if(reduced.matches)position(chapter,false)});
  document.fonts.ready.then(()=>{p.resize();render()});
  p.theme();p.resize();position(0,false);seen=false;
  scene.dataset.view=reset;
  resizer.observe(canvas);observer.observe(canvas);
  panels.set(index,{show,advance,reset,result,fig,stop:()=>setPlaying(false)});
}
scripts.forEach(mount);
window.methodAction=index=>panels.get(index)?.advance()||false;
let last=-1;
// Entering the deck rewrites the hash to its section. Read the initial
// figure link once, then honor in-page hash changes on subsequent jumps.
let opening=new URLSearchParams(location.search).get('present')==='1'?location.hash:'';
document.addEventListener('scenechange',e=>{
  const i=e.detail.index,cur=panels.get(i);
  if(presenting()){
    const hash=opening||location.hash;
    opening='';
    if(last!==i)panels.get(last)?.stop();
    if(cur){
      let view=cur.reset;
      if(hash==='#'+cur.fig.id)view='method';
      else if(hash==='#'+cur.result.querySelector('.viz').id)view='result';
      if(i===5&&view==='result')$('#geometry-viz').setStage(1);
      if(i===3&&$('#esp-toggle').getAttribute('aria-checked')==='true')$('#esp-toggle').click();
      cur.show(view);
    }
  }
  last=i;
});
})();
