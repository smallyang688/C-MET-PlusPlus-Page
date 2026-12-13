/* Figure 5. The polar coordinates of each edit are its length and its
   angle to the same actor's target, both measured before projection. */
(() => {
  'use strict';
  const root = document.getElementById('geometry-viz');
  const data = window.CMET_DIRECTION;
  if (!root || !data) return;

  const names = { ANG:'Anger', DIS:'Disgust', FEA:'Fear', HAP:'Happiness', SAD:'Sadness' };
  const methods = ['C-MET', 'Motion controls', 'C-MET++'];
  const descriptions = [
    'Original connector with ten reference pairs.',
    'Same connector with smoothing, prosody gating and motion constraints.',
    'Fine-tuned connector, ESP, motion controls and adjusted intensity.'
  ];
  const $ = key => root.querySelector('.geo-' + key);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const { PI, cos, sin, min, max, abs, round, exp, hypot } = Math;
  const rad = PI / 180;
  const mix = (a, b, t) => a + (b - a) * t;
  const mean = arr => arr.reduce((a, b) => a + b, 0) / arr.length;
  const values = Object.values(data).flat();
  const hits = (rows, emotion, stage) => rows.filter(r => r[stage][2] === emotion).length;
  const overall = methods.map((_,i) => Object.entries(data).reduce(
    (sum,[key,rows]) => sum + hits(rows,key,i+1), 0));
  const number = (x,n) => x.toFixed(n);
  const average = rows => ({
    length: mean(rows.map(d => d.length)),
    angle: mean(rows.map(d => d.angle)),
    target: mean(rows.map(d => d.target))
  });
  let emotion = 'ANG', stage = 1, locked = -1, hover = -1;
  let points = [], positions = [], animation = 0, hasEntered = false;
  let palette, unit, compact, baseline, baselineMean;
  const icon = key => '<svg class="ic" aria-hidden="true"><use href="#i-'+key+'"/></svg>';

  root.innerHTML = `
    <div class="geo-tools">
      <div class="geo-actions" role="group" aria-label="Compare systems">
        ${methods.map((m,i)=>'<button type="button" title="'+descriptions[i]+'"><span>0'+(i+1)+'</span>'+m+'</button>').join('')}
      </div>
      <div class="geo-options">
        <label class="geo-class">
          <select aria-label="Target emotion">${Object.entries(names).map(([key,name])=>'<option value="'+key+'">'+name+'</option>').join('')}</select>
        </label>
        <button class="geo-info" type="button" aria-haspopup="dialog">How to read</button>
        <button class="geo-replay" type="button" aria-label="Replay current transition">${icon('replay')}Replay</button>
      </div>
    </div>
    <div class="geo-body">
      <div class="geo-plot">
        <canvas class="geo-space" tabindex="0" role="img" aria-describedby="geo-hint"></canvas>
        <div class="geo-tip" hidden></div>
        <span class="geo-sr" id="geo-hint">Select a dot to track a pair. Use the up and down keys to inspect pairs and Escape to clear the selection.</span>
      </div>
      <div class="geo-panel">
        <div class="geo-metrics">
          <div><div>Mean angle</div><strong class="geo-angle"></strong><canvas class="geo-angles" aria-hidden="true"></canvas></div>
          <div><div>Mean length</div><strong class="geo-length"></strong><span class="geo-reference"></span><canvas class="geo-lengths" aria-hidden="true"></canvas></div>
        </div>
        <table class="geo-table">
          <thead><tr><th scope="col">System</th><th class="geo-emotion" scope="col"></th><th scope="col">All classes</th></tr></thead>
          <tbody>${methods.map((m,i)=>'<tr><th scope="row">'+m+'</th><td></td><td>'+number(100*overall[i]/values.length,2)+'%</td></tr>').join('')}</tbody>
        </table>
        <div class="geo-scope">Emotion-FAN accuracy · 300 pairs · 10-shot</div>
      </div>
    </div>
    <div class="geo-caption" aria-live="polite" aria-atomic="true">
      <b class="geo-title"></b><span class="geo-copy"></span>
    </div>`;

  const canvas = $('space'), ctx = canvas.getContext('2d');
  const angular = $('angles'), lengths = $('lengths');
  const buttons = [...$('actions').children];
  const rows = [...$('table').tBodies[0].rows];
  const select = root.querySelector('select');
  const controls = [$('angle'), $('length')];
  const tooltip = $('tip');
  const getPoint = (row, n) => ({length:row[n][0], angle:row[n][1], target:row[0]});
  const series = n => data[emotion].map(d => getPoint(d,n));

  const readStyle = () => {
    const style = getComputedStyle(root);
    palette = Object.fromEntries(['paper','soft','rule','ink','sub','violet','blue','sans','mono'].map(
      prop => [prop,style.getPropertyValue('--'+prop).trim()]));
  };

  // A shared scale across systems and emotions. The actor's change lies
  // on the positive horizontal ray. Perpendicular distances are unsigned.
  const W=620, H=360, cx=310, cy=303, radius=266, scale=radius/8;
  const polar = (a,r) => [cx+r*cos(a*rad), cy-r*sin(a*rad)];
  const pos = d => polar(d.angle, scale*d.length);
  const line = (g, a, b, c, width=1) => {
    g.beginPath();g.moveTo(...a);g.lineTo(...b);
    g.lineWidth=width;g.strokeStyle=c;g.stroke();
  };
  const dot = (g, x,y,r,c) => {
    g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,2*PI);g.fill();
  };
  function label(g,x,y,text,color,size=15,align='center',font=palette.sans,weight=450) {
    g.font=weight+' '+size+'px '+font;g.textAlign=align;
    g.fillStyle=color;g.fillText(text,x,y);
  }
  function circleArc(r,a,c,l) {
    ctx.beginPath();ctx.arc(cx,cy,r,-a*rad,0);
    ctx.strokeStyle=c;ctx.lineWidth=l;ctx.stroke();
  }
  function axes(){
    const {rule,sub,mono}=palette;
    ctx.save();
    for (let r=2;r<=8;r+=2) circleArc(r*scale,180,rule,1.05);
    for (let a=0;a<=180;a+=30) {
      if(a!==0&&a!==180){
        ctx.setLineDash(a===90?[5,5]:[3,5]);
        line(ctx,[cx,cy],polar(a,radius),a===90?sub:rule,a===90?1.05:.95);
      }
      ctx.setLineDash([]);
      const [x,y]=polar(a,radius+22);
      label(ctx,x,y+(compact&&(a===180||a===0)?-6:5),a+'°',sub,compact?20:15,'center',mono);
    }
    line(ctx,[cx-radius,cy],[cx+radius,cy],sub,1);
    for(let j=2;j<=8;j+=2){
      const x=cx-j*scale;
      line(ctx,[x,cy],[x,cy+6],sub);
      label(ctx,x,cy+26,String(j),sub,compact?18:14,'center',mono);
    }
    ctx.restore();
  }

  // Isolines of a Gaussian kernel estimate in plotting coordinates.
  // A five-pixel grid is enough to interpolate the level crossings smoothly.
  const dx=5, nx=W/dx+1, ny=Math.ceil(cy/dx)+5;
  const field=new Float32Array(nx*ny);
  const shading=document.createElement('canvas');
  shading.width=nx;shading.height=ny;
  const shade=shading.getContext('2d');
  const pixels=shade.createImageData(nx,ny);
  const bandwidth=scale*.52/dx;
  const decay=-.5/(bandwidth*bandwidth);
  function contours(xy) {
    field.fill(0);
    for(const [px,py] of xy) {
      const x=px/dx, y=py/dx, reach=bandwidth*3.7;
      const left=max(0,Math.floor(x-reach)),right=min(nx-1,x+reach);
      for(let j=max(0,Math.floor(y-reach));j<ny&&j<=y+reach;j++) {
        const dy2=(y-j)**2;
        for(let i=left;i<=right;i++)field[nx*j+i]+=exp(decay*((x-i)**2+dy2));
      }
    }
    let peak=0;
    for(const v of field)peak=max(peak,v);
    const rgb=parseInt(palette.violet.slice(1),16);
    for(let i=0;i<field.length;i++) {
      const k=i*4;
      pixels.data[k]=rgb>>16; pixels.data[k+1]=rgb>>8&255; pixels.data[k+2]=rgb&255;
      pixels.data[k+3]=round(62*field[i]/peak);
    }
    shade.putImageData(pixels,0,0);
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,W,cy-1);ctx.clip();
    ctx.drawImage(shading,-dx/2,-dx/2,nx*dx,ny*dx);
    ctx.strokeStyle=palette.violet;
    ctx.lineWidth=compact?1.65:1.15;
    const alpha=ctx.globalAlpha;
    for(const v of [.08,.18,.32,.49,.67,.84]){
      const z=peak*v;
      ctx.beginPath();
      for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
        const k=j*nx+i, a=field[k], b=field[k+1], c=field[k+nx+1], d=field[k+nx];
        if(min(a,b,c,d)>=z || max(a,b,c,d)<z)continue;
        const X=dx*i,Y=dx*j;
        let pen=false;
        const cross=(x,y)=>{
          if(pen)ctx.lineTo(x,y);else ctx.moveTo(x,y);
          pen=!pen;
        };
        if((a<z)!==(b<z))cross(X+dx*(z-a)/(b-a),Y);
        if((b<z)!==(c<z))cross(X+dx,Y+dx*(z-b)/(c-b));
        if((c<z)!==(d<z))cross(X+dx*(z-d)/(c-d),Y+dx);
        if((d<z)!==(a<z))cross(X,Y+dx*(z-a)/(d-a));
      }
      ctx.globalAlpha=alpha*(.21+.49*v); ctx.stroke();
    }
    ctx.restore();
  }
  function drawMap(summary, previous, t){
    const {blue,sub,violet,ink,mono,paper}=palette;
    ctx.clearRect(0,0,W,H);
    axes();
    positions=points.map(pos);
    // On entry the measured observations appear in place. Only transitions
    // between configurations move a point across the plane.
    const reveal = previous ? 1 : t;
    ctx.save();
    ctx.globalAlpha=reveal;
    contours(positions);
    ctx.restore();
    const selected=locked<0 ? hover : locked;
    const focus=selected<0?summary:points[selected];
    if(previous && t<1){
      ctx.save();
      ctx.globalAlpha=.38*Math.sin(t*PI);
      for(let i=0;i<positions.length;i++){
        const start=pos(previous[i]);
        line(ctx,start,positions[i],violet,1.2);
        dot(ctx,...start,2,violet);
      }
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha=(selected<0?.77:.28)*reveal;
    for(const p of positions){
      dot(ctx,...p,compact?5:3.9,paper);
      dot(ctx,...p,compact?4:3,violet);
    }
    ctx.restore();

    // The two rays report the arithmetic means separately. When a pair
    // is selected the rays show that pair's own target and prediction.
    const prediction=pos(focus), target=polar(0,scale*focus.target);
    // Keep the baseline visible while the other two systems are inspected.
    if(stage>1){
      const base=pos(selected<0?baselineMean:baseline[selected]);
      ctx.save();
      ctx.setLineDash([4,4]);
      line(ctx,[cx,cy],base,sub,1.7);
      ctx.setLineDash([]);
      dot(ctx,...base,6,sub);dot(ctx,...base,4.2,paper);
      ctx.restore();
    }
    ctx.save();
    ctx.lineCap='round';
    const angularRadius=min(48,focus.target*scale*.8,focus.length*scale*.75);
    ctx.globalAlpha=reveal;
    if(angularRadius>6)circleArc(angularRadius,focus.angle,sub,1.4);
    line(ctx,[cx,cy],prediction,paper,5.8);
    line(ctx,[cx,cy],prediction,violet,3.2);
    dot(ctx,...prediction,8,paper);dot(ctx,...prediction,5.8,violet);
    ctx.globalAlpha=1;
    line(ctx,[cx,cy],target,blue,3.4);
    dot(ctx,...target,7.3,paper);dot(ctx,...target,5.2,blue);
    dot(ctx,cx,cy,7.6,paper);dot(ctx,cx,cy,5.6,ink);
    ctx.restore();
    label(ctx,cx,cy+30,'Neutral',ink,compact?21:16,'center',palette.sans,550);
    const tx=max(cx+(compact?105:82),target[0]);
    line(ctx,[target[0],cy+8],[tx,cy+13],blue,1.1);
    label(ctx,tx,cy+32,'Target',blue,compact?21:16,'center',palette.sans,580);
    if(selected<0) {
      const lx=compact?8:10, fs=compact?21:15;
      dot(ctx,lx+5,17,4,violet);
      label(ctx,lx+18,22,'Prediction',ink,fs,'left');
      line(ctx,[lx,44],[lx+10,44],blue,3.6);
      label(ctx,lx+18,49,'Target',ink,fs,'left');
      if(stage>1){
        const x=W-(compact?98:78);
        dot(ctx,x,17,5.4,sub);dot(ctx,x,17,3.7,paper);
        label(ctx,x+13,22,'C-MET',sub,fs,'left');
      }else label(ctx,W-8,22,'n = '+points.length,sub,fs,'right',mono);
    }
  }

  // These marginal densities show the actual angles and lengths prior
  // to projection. Curves within each plot share the same vertical scale.
  function marginal(cv,key,avg){
    const g=cv.getContext('2d'), w=cv.clientWidth,h=cv.clientHeight;
    const degrees=key==='angle', xmax=degrees?180:8;
    const {violet,sub,blue,mono,rule}=palette;
    const count=110, left=7, right=w-8, y=h-21;
    const x=v=>left+(right-left)*(v/xmax);
    const bw=degrees?8:.35;
    const density = (prop,source=points) => Array.from({length:count+1},(_,i)=>{
      let total=0;
      const v=xmax*i/count;
      for(const p of source) total+=exp(-.5*((v-p[prop])/bw)**2);
      return total;
    });
    const pred=density(key), gt=degrees?null:density('target');
    const base=stage===1?[]:density(key,baseline);
    const peak=max(...pred,...base,...(gt||[]));
    g.clearRect(0,0,w,h);
    line(g,[left,y],[right,y],rule);
    function curve(arr,colour,dashed=false){
      g.save();g.beginPath();
      arr.forEach((v,i)=>g.lineTo(x(xmax*i/count),y-v/peak*(y-5)));
      if(dashed){g.setLineDash([3,3]);g.globalAlpha=.78}
      g.strokeStyle=colour;g.lineWidth=dashed?1.3:1.6;g.stroke();
      if(dashed){g.restore();return}
      g.lineTo(right,y);g.lineTo(left,y);g.closePath();
      g.globalAlpha=.14;g.fillStyle=colour;g.fill();g.restore();
    }
    if(gt)curve(gt,blue);
    if(base.length)curve(base,sub,true);
    curve(pred,violet);
    g.save();g.setLineDash([3,3]);
    if(gt)line(g,[x(avg.target),1],[x(avg.target),y+2],blue,1.3);
    line(g,[x(avg[key]),1],[x(avg[key]),y+2],violet,1.4);
    g.restore();
    for(const [i,v] of [0,xmax/2,xmax].entries()){
      label(g,i===0?0:i===2?w:w/2,h-3,v+(degrees?'°':''),sub,12,['left','center','right'][i],mono);
    }
    const selected=locked<0?hover:locked;
    if(selected>=0){
      const px=x(points[selected][key]);
      dot(g,px,y,3.5,palette.ink);
    }
  }

  function draw(previous=null,t=1) {
    if(!unit || !points.length)return;
    const avg=average(points);
    drawMap(avg,previous,t);
    marginal(angular,'angle',avg);
    marginal(lengths,'length',avg);
    const labels=[number(avg.angle,1)+'°',number(avg.length,2)];
    controls.forEach((el,i)=>{if(el.textContent!==labels[i])el.textContent=labels[i]});
    const n=locked<0?hover:locked;
    tooltip.hidden=n<0;
    if(n>=0) {
      const p=points[n];
      const value='Pair '+String(n+1).padStart(2,'0')+' / '+points.length;
      const outcome=names[data[emotion][n][stage][2]];
      const tip='<b>'+value+'</b><br>'+number(p.angle,1)+'° · '+number(p.length,2)+'<br>Video label · '+outcome;
      if(tooltip.innerHTML!==tip)tooltip.innerHTML=tip;
      tooltip.classList.toggle('is-right',positions[n][0]<W*.37);
    }
  }

  function resize(){
    if(!canvas.clientWidth){unit=0;return}
    const ratio=min(2.5,max(1.75,devicePixelRatio || 1));
    compact=canvas.clientWidth<455;
    for(const el of [canvas,angular,lengths]){
      const w=el.clientWidth,h=el.clientHeight;
      el.width=round(w*ratio);el.height=round(h*ratio);
      const a=el===canvas?W:w,b=el===canvas?H:h;
      el.getContext('2d').setTransform(el.width/a,0,0,el.height/b,0,0);
    }
    unit=canvas.clientWidth/W;
    draw();
  }

  const insights = {
    ANG:[
      ['Nearly a right angle','The mean edit is 2.19 times the target length. Its average angular error is 86.1°, nearly a right angle.'],
      ['Less motion, same recall','49 of 60 edits get shorter. The mean angle drops by only 2.1°. Anger recognition stays at 5 out of 60.'],
      ['A partial correction','With a fine-tuned connector, ESP and higher intensity, mean error falls to 67.1°. The classifier recognizes 17 angry clips.']
    ],
    DIS:[
      ['A large overshoot','The mean edit length is 5.10, more than twice the target of 2.41. Only 9 clips register as disgust.'],
      ['Little change in direction','Mean length falls from 5.10 to 4.07. Angular error drops by about one degree. The classifier recognizes 4 clips.'],
      ['More clips recognized','The full model brings the mean angle down to 56.7°. The classifier now recognizes 22 of the 60 clips.']
    ],
    FEA:[
      ['Weak alignment','The mean prediction is 2.33 times the target length. The mean angular error is 76.4°.'],
      ['A small shift','Motion controls lower the average length from 4.32 to 3.82. Recognition falls from 21 to 20 clips.'],
      ['Fear remains difficult','The full system reduces the mean length, but the angle stays near 76°. Only 13 clips register as fear.']
    ],
    HAP:[
      ['The closest alignment','Among the five emotions, happiness starts with the smallest angular error. The classifier recognizes 46 clips.'],
      ['A loss of intensity','The mean length falls from 5.02 to 3.92, with almost no change in angle. Recognition falls to 31 clips.'],
      ['All 60 recognized','The full model reduces the mean angle to 36.6°. Even with its remaining length error, all 60 clips register as happiness.']
    ],
    SAD:[
      ['Recognition and direction','The classifier recognizes 51 clips despite a mean angular error of 80°. These metrics measure different things.'],
      ['Shorter edits','The mean length falls to 3.34 while the mean angle increases slightly. The classifier recognizes 52 clips.'],
      ['Closer in length','The mean edit length is now 2.09, closer to the target of 1.58. The direction still differs by 78.1° on average.']
    ]
  };
  function setStage(n,replay=false){
    if(!methods[n-1])return;
    cancelAnimationFrame(animation);
    hover=-1;
    baseline=series(1);
    baselineMean=average(baseline);
    const target=n===1?baseline:series(n);
    const from=replay||!points.length
      ? (n===1?target:series(n-1))
      : points;
    stage=n;
    root.dataset.stage=n;
    const result=average(target);
    buttons.forEach((el,i)=>el.setAttribute('aria-pressed',i+1===n));
    rows.forEach((row,i)=>{
      row.classList.toggle('is-current',i+1===n);
      row.cells[1].textContent=hits(data[emotion],emotion,i+1)+' / '+target.length;
    });
    $('emotion').textContent=names[emotion];
    $('title').textContent=insights[emotion][n-1][0];
    $('copy').textContent=insights[emotion][n-1][1];
    canvas.setAttribute('aria-label',methods[n-1]+', '+names[emotion]+'. Mean angle '+number(result.angle,1)+
      ' degrees. Mean edit length '+number(result.length,2)+'. Mean target length '+number(result.target,2)+'.');
    $('reference').textContent=number(result.target,2);
    const duration=n===1?950:1600;
    const start=performance.now();
    function tick(time){
      const f=min(1,max(0,(time-start)/duration));
      // Interpolate the same pair between configurations, in polar space.
      // Easing has zero velocity at both ends, with no overshoot or spring.
      const t=f*f*(3-2*f);
      points=f===1?target:target.map((p,i)=>({
        length:mix(from[i].length,p.length,t),
        angle:mix(from[i].angle,p.angle,t),
        target:p.target
      }));
      draw(n===1&&replay?null:from,t);
      if(f<1)animation=requestAnimationFrame(tick);
      else animation=0;
    }
    if(reduced.matches||!unit||!hasEntered){
      points=target; animation=0; draw();
    }else tick(start);
  }

  function nearest(e){
    const box=canvas.getBoundingClientRect();
    const x=(e.clientX-box.left)*W/box.width, y=(e.clientY-box.top)*H/box.height;
    let best=-1, distance=(e.pointerType==='touch'?20:12)/unit;
    positions.forEach(([X,Y],i)=>{
      const r=hypot(X-x,Y-y);
      if(r<distance){best=i; distance=r}
    });
    return best;
  }
  function clearFocus(){
    hover=locked=-1;
    draw();
  }
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||locked>=0||animation)return;
    const n=nearest(e);
    if(n!==hover){hover=n;draw()}
  });
  canvas.addEventListener('pointerleave',()=>{if(hover!==-1){hover=-1;draw()}});
  canvas.addEventListener('click',e=>{
    const n=nearest(e);
    hover=-1;locked=n===locked?-1:n;
    draw();
  });
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowUp','ArrowDown','Escape'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Escape'){clearFocus();return}
    const dir=e.key==='ArrowDown'?1:-1;
    locked=locked<0?0:(locked+points.length+dir)%points.length;
    hover=-1;draw();
  });
  buttons.forEach((btn,i)=>btn.addEventListener('click',()=>setStage(i+1,stage===i+1)));
  $('replay').addEventListener('click',()=>setStage(stage,true));
  select.addEventListener('change',()=>{
    emotion=select.value;
    hover=locked=-1;
    setStage(stage,true);
    if(document.body.classList.contains('presenting'))select.blur();
  });
  root.setStage=n=>setStage(n);
  document.addEventListener('scenechange',e=>{
    if(e.detail.index!==5)return;
    resize();
    if(!hasEntered){hasEntered=true;setStage(stage,true)}
  });
  document.addEventListener('themechange',()=>{readStyle();draw()});
  reduced.addEventListener('change',()=>{if(reduced.matches)setStage(stage)});
  readStyle();
  setStage(1);
  const observer=new ResizeObserver(resize);
  for(const el of [canvas,angular])observer.observe(el);
  document.fonts.ready.then(resize);
})();
