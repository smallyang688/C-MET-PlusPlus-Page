/* Same 341 feature pairs as Figure 3. No distances are read from the canvas. */
window.mountEspDistances=function(root,classes,stats){
  'use strict';
  const {raw,esp}=stats.means;
  const decimal=x=>x.toFixed(3);
  const change=(x,y)=>((y<x?'−':'+')+Math.abs((y/x-1)*100).toFixed(1)+'%');
  const ratio=x=>x.toFixed(2)+'×';
  const rail=root.querySelector('.sig-rail');
  const panel=document.createElement('div');
  panel.id='esp-distance';
  function comparison(key,format){
    return '<span class="sd-values"><span class="sd-before">'+format(raw[key])+'</span>'+
      '<span class="sd-after"> <span aria-hidden="true">→</span> '+format(esp[key])+'</span></span>';
  }
  function measure(key,title){
    // Both lengths start at zero and share the same scale and tick position.
    return '<div class="sd-measure"><div class="sd-line"><span>'+title+'</span>'+
      '<span class="sd-change">'+change(raw[key],esp[key])+'</span></div>'+
      '<div class="sd-line sd-reading"><div aria-hidden="true" class="sd-track" style="--before:'+raw[key]+';--after:'+esp[key]+'"><i></i></div>'+
      comparison(key,decimal)+'</div></div>';
  }
  panel.innerHTML='<div class="sd-line"><div class="sig-title">Speech distances</div>'+
    '<button type="button" id="esp-details" aria-haspopup="dialog" aria-label="Distance details">Details <span aria-hidden="true">+</span></button></div>'+
    measure('within','Within<span class="sd-wide"> emotions</span>')+
    measure('wasserstein1','Between · <span class="sd-wide">Wasserstein </span>W₁')+
    '<div class="sd-line sd-ratio"><span>Between / within</span>'+comparison('ratio',ratio)+'</div>';
  rail.prepend(panel);

  const emotion=key=>'<span class="sd-name" style="--dot:var('+classes[key][1]+')">'+classes[key][0]+'</span>';
  function table(rows,pair){
    const key=pair?'wasserstein1':'within';
    const heading=pair?'Between emotions · Wasserstein W₁':'Within each emotion';
    function values(a,b){
      return '<td>'+decimal(a)+'</td><td>'+decimal(b)+'</td><td>'+change(a,b)+'</td>';
    }
    return '<table><caption>'+heading+'</caption><thead><tr><th scope="col">'+(pair?'Pair':'Emotion · n')+'</th>'+
      '<th scope="col">Raw</th><th scope="col">ESP</th><th scope="col">Change</th></tr></thead><tbody>'+
      rows.map(row=>{
        const label=pair?row.pair.map(emotion).join(' <span class="sd-sep">/</span> '):
          emotion(row.emotion)+' <span class="sd-n">'+row.n+'</span>';
        return '<tr><th scope="row">'+label+'</th>'+values(row.raw,row.esp)+'</tr>';
      }).join('')+'</tbody><tfoot><tr><th scope="row">Mean</th>'+values(raw[key],esp[key])+'</tr></tfoot></table>';
  }
  const study='<div class="sd-study"><div class="sd-tables"><div>'+table(stats.within,false)+
    '<div class="sd-interpret"><strong>Between / within</strong><b>'+ratio(raw.ratio)+' → '+ratio(esp.ratio)+'</b>'+
    '<p>Both distances fall. The spread within an emotion falls faster, so the gap between emotions is larger relative to that spread.</p></div></div>'+
    table(stats.between,true)+'</div>'+
    '<div class="sd-method"><p>We paired each target clip with a neutral clip. To remove the effect of ESP’s length calibration, we normalized the 1,024D difference vectors to unit length. We measured all distances before the 3D UMAP projection.</p>'+
    '<p>Within each emotion, we averaged Euclidean distances over all distinct clip pairs. Between emotions, <a href="https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.wasserstein_distance_nd.html" target="_blank" rel="noopener">Wasserstein-1</a> measures the minimum average Euclidean distance needed to match the two distributions. Each clip carries equal weight within its emotion.</p>'+
    '<p>We averaged the five classes and ten class pairs separately, then divided the between-class mean by the within-class mean. Changes and ratios use unrounded values. <a href="https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/track_a/artifacts/esp_distances.json" target="_blank" rel="noopener">Data ↗</a> · <a href="https://github.com/smallyang688/C-MET-PlusPlus/blob/main/cmet_pp/track_a/esp.py" target="_blank" rel="noopener">Code ↗</a></p></div></div>';
  const inline=document.getElementById('esp-tables');
  if(inline)inline.innerHTML=study;
  const dialog=document.createElement('dialog');
  dialog.className='sd-dialog';
  dialog.setAttribute('aria-labelledby','sd-heading');
  dialog.innerHTML='<div class="sd-heading"><h3 id="sd-heading">Speech distances · '+stats.n+' CREMA-D clips</h3>'+
    '<button type="button" class="sd-close" aria-label="Close distance details">×</button></div>'+study;
  root.appendChild(dialog);
  panel.querySelector('button').onclick=()=>{
    dialog.showModal();dialog.scrollTop=0;
  };
  dialog.querySelector('.sd-close').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{
    const b=dialog.getBoundingClientRect();
    if(e.target===dialog&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))dialog.close();
  });
  // Keep deck shortcuts from advancing a slide while the results are open.
  dialog.addEventListener('keydown',e=>e.stopPropagation());
  return on=>{
    panel.classList.toggle('sd-on',on);
    panel.querySelectorAll('.sd-after,.sd-change').forEach(el=>el.setAttribute('aria-hidden',String(!on)));
    const note=root.closest('figure')?.querySelector('#esp-caption');
    if(note)note.textContent=on?
      'All five clusters tighten. Within-class distance falls faster than between-class distance, improving relative separation.':
      'Drag to rotate. Select a clip and toggle ESP. Speech distances use 341 unit-length vectors in 1,024 dimensions.';
  };
};
