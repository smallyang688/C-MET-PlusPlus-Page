// Render a subdivided generic 3D face as luminous signal samples.
// The hero is illustrative. Its response to the audio envelope is not model inference.
(() => {
  const canvas=document.getElementById('portrait'), ctx=canvas.getContext('2d');
  const sample=document.getElementById('sample'), reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const {sin,cos,exp,PI,max,min,abs}=Math;
  const gauss=x=>exp(-x*x);
  let verts=FACE.v.slice(), tris=FACE.f, lines;
  const sub=(a,b)=>a.map((x,k)=>x-b[k]);
  const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
  // Preserve the eye and lip boundaries through three midpoint refinements.
  for(let round=0;round<3;round++){
    let ids=new Map(), next=[];
    function mid(i,j) {
      const key=min(i,j)*100000+max(i,j);
      if(ids.has(key))return ids.get(key);
      const m=verts[i].map((x,k)=>(x+verts[j][k])*.5);
      ids.set(key,verts.length);return verts.push(m)-1;
    }
    for(const [a,b,c] of tris){
      let ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
      next.push([a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]);
    }
    tris=next;
    if(round===0)lines=tris;
    const sum=verts.map(()=>[0,0,0,0]);
    for(const [a,b,c] of tris){
      for(const [i,j] of [[a,b],[b,c],[c,a]]){
        const s=sum[i],v=verts[j];s[0]+=v[0];s[1]+=v[1];s[2]+=v[2];s[3]++;
      }
    }
    verts=verts.map((v,i)=>v.map((x,k)=>.53*x+.47*sum[i][k]/sum[i][3]));
  }
  const normals=verts.map(()=>[0,0,0]);
  for(const [a,b,c] of tris){
    const n=cross(sub(verts[b],verts[a]),sub(verts[c],verts[a]));
    for(const id of [a,b,c])for(let i=0;i<3;i++)normals[id][i]+=n[i];
  }
  let seed=177;
  const rand=()=>((seed=(seed*16807)%2147483647)/2147483647);
  const points=verts.map(([x,y,z],i)=>{
    const N=normals[i],len=Math.hypot(...N)||1;
    const [nx,ny,nz]=N.map(v=>v/len);
    const rim=gauss((abs(x)-3.1)/1.45)*gauss((y-3.6)/.7);
    const lip=gauss((y+4.2)/.9)*gauss(x/2.4);
    const energy=gauss((y+4.55)/.62)*gauss(x/2.4);
    const fade=1-gauss((x-7.6)/1.5)*.9;
    return {x,y:y+.55,z:z-3.1,nx,ny,nz,phase:rand()*PI*2,size:.43+rand()*.93,
      light:(.39+.81*max(0,-nx*.62+ny*.55+nz*.43)+rim*.36+lip*.16)*fade,
      spread:rand()**5*(max(0,x-3.6)**1.75*.43+max(0,y-5)**1.7*.2+.025),
      shift:rim*.44-energy*.33,px:0,py:0,depth:0};
  });
  const dust=Array.from({length:880},()=>[rand(),rand(),rand(),rand()]);
  let w,h,s,cx,cy,gradient,wave,dpr,active=false,raf=0,last=-100,px=0,py=0,turn=0,tilt=0,volume=0,mobile=false;
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;if(!w||!h)return;
    dpr=min(devicePixelRatio||1,2);canvas.width=w*dpr;canvas.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);
    mobile=w<=760;s=min(w*(mobile?.040:.026),h*(mobile?.049:.0465));
    cx=mobile?w*.51:w*.769;cy=h*.497;
    gradient=ctx.createLinearGradient(cx-6*s,cy-5*s,cx+6*s,cy+1*s);
    [[0,'#80fff3'],[.32,'#42e4ff'],[.56,'#58adff'],[.8,'#9a83ff'],[1,'#df9aff']].forEach(([f,c])=>gradient.addColorStop(f,c));
    wave=ctx.createLinearGradient(mobile?cx-15*s:Math.max(w*.435,cx-15*s),0,cx+12*s,0);
    [[0,'#07bed700'],[.24,'#39dbe2'],[.42,'#5adffa'],[.6,'#4e64f2'],[.84,'#996cff'],[1,'#ebadff']].forEach(([f,c])=>wave.addColorStop(f,c));
  }
  const paint=(stamp)=>{
    if(!w||!h)return;
    const t=reduced.matches?0:stamp*.001;
    const v=sample.paused?0:REFERENCE_PEAKS[Math.floor(sample.currentTime/sample.duration*74)]||0;
    volume+=(v-volume)*.5;
    turn+=(px-turn)*.06;tilt+=(py-tilt)*.06;
    const angle=-.61+sin(t*.43)*.115+turn*.2,pitch=.01+cos(t*.52)*.043+tilt*.14;
    const a=cos(angle),b=sin(angle),p=sin(pitch),q=cos(pitch);
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    // Wavefronts bend around the head, keeping the text side quiet.
    ctx.strokeStyle=wave;
    const w0=mobile?-16:max(-16,(.435*w-cx)/s);
    for(let j=0;j<52;j++){
      const n=j/51;
      ctx.lineWidth=(j%12===0?1.05:.57)*max(.8,s/30);
      ctx.globalAlpha=.11+volume*.19+.18*(sin(n*14+t*.73)*.5+.5)**4;
      ctx.beginPath();
      for(let x=w0;x<(w-cx)/s+.25;x+=.15){
        const env=(.16+gauss((x+9.2)/2.45)*1.4+gauss((x-9)/3.6)*2)*(1+volume*.75);
        const val=sin(x*.91+n*2.6+t*1.1)+.48*cos(x*1.41-n*3.8-t*.63);
        const y=1.35+n*1.6+val*env+.75*sin(n*4+x*.43+t*.4)-gauss((x-8)/4)*2.4;
        ctx.lineTo(cx+x*s,cy+y*s);
      }
      ctx.stroke();
    }
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
    let mask=ctx.createRadialGradient(cx,cy,1.5*s,cx,cy,9.2*s);
    mask.addColorStop(0,'#05101dfc');mask.addColorStop(.57,'#070e1aef');mask.addColorStop(1,'#060a1200');
    ctx.fillStyle=mask;ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';ctx.fillStyle=gradient;
    for(const [u,v,r,f] of dust){
      const x=(u*27+t*(.08+f*.45))%27-14,y=v*22-11+.25*sin(t+u*100);
      const opacity=max(0,min(1,(x-w0)*.2))*min(1,max(0,(x*x+y*y-16)/75));
      const rad=.4+r*r*1.8;
      ctx.globalAlpha=opacity*(.15+.55*(.5+.5*cos(u*600+t*1.9)));
      ctx.fillRect(cx+x*s,cy+y*s,rad,rad);
    }
    const sounding=!sample.paused&&!reduced.matches;
    const phase=sounding? (sample.currentTime*2%1)*20-10 : sin(t*.6)*8;
    for(let j=0;j<points.length;j++){
      const v=points[j];
      const spread=v.spread*(1+.35*sin(t*1.65+v.phase)+volume*.6);
      const z1=v.z*a-v.x*b,ex=v.x*a+v.z*b,ey=(v.y+v.shift*volume)*q-z1*p;
      const Z=z1*q+v.y*p;
      const depth=(v.nz*a-v.nx*b)*q+v.ny*p;
      const f=s*32/(32-Z);
      v.px=cx+f*(ex+spread);v.py=cy-f*(ey+spread*sin(v.phase+t*.65));
      v.depth=depth;
      if(depth<-.08)continue;
      const highlight=sounding?gauss((ex-phase)/1.55)*2.7:gauss((v.y-phase)/.54);
      const op=(v.light+.16*highlight+.2*volume)*(.5+.31*abs(depth))*(.68+.44*v.size);
      const size=v.size*max(1.04,s/27)*(1+highlight*.32);
      ctx.globalAlpha=min(.95,op);ctx.fillRect(v.px,v.py,size,size);
    }
    ctx.lineWidth=max(.45,s*.016);ctx.globalAlpha=.31;ctx.strokeStyle=gradient;
    ctx.beginPath();
    for(const [i,j,k] of lines){
      const u=points[i],v=points[j],z=points[k];
      if(u.depth<0||u.spread>.24||v.spread>.24||z.spread>.24)continue;
      ctx.moveTo(u.px,u.py);ctx.lineTo(v.px,v.py);ctx.lineTo(z.px,z.py);
    }
    ctx.stroke();
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  };
  function loop(ts){
    if(!active||document.hidden)return;
    if(document.querySelector('dialog[open]')){raf=requestAnimationFrame(loop);return}
    if(ts-last>32){paint(ts);last=ts}
    if(!reduced.matches)raf=requestAnimationFrame(loop);
  }
  function run(){cancelAnimationFrame(raf);if(active&&!document.hidden){resize();last=-100;raf=requestAnimationFrame(loop)}}
  document.addEventListener('scenechange',e=>{active=e.detail.index===1;run()});
  document.addEventListener('visibilitychange',run);
  window.addEventListener('resize',run);reduced.addEventListener('change',run);
  document.addEventListener('pointermove',e=>{px=e.clientX/innerWidth-.5;py=.5-e.clientY/innerHeight});
})();
