(function(){
'use strict';
const data=JSON.parse(document.getElementById('review-data').textContent);
const $=id=>document.getElementById(id), stage=$('review-stage'), spread=$('review-spread');
let index=0,zoom=1;
const single=()=>matchMedia('(max-width:700px)').matches;
document.getElementById('view-magazine').style.setProperty('--mm-mag-accent',data.accent);
data.pages.forEach(p=>{const o=document.createElement('option');o.value=p.number-1;o.textContent=p.number+' · '+p.label;$('page-select').append(o);});
function render(){
 if(!single()&&index>0&&index%2===0)index--;
 const group=data.pages.slice(index,index+(single()||index===0?1:2));
 spread.innerHTML=group.map(p=>p.html).join('');
 const cs=getComputedStyle(stage),available=stage.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),width=420*group.length,scale=Math.min(1,available/width)*zoom;
 spread.style.transform='scale('+scale+')';spread.style.marginLeft=Math.max(0,(available-width*scale)/2)+'px';spread.style.marginRight='0';
 stage.style.height=(594*scale+parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom))+'px';
 $('review-count').textContent=(index+1)+(group.length>1?'–'+(index+group.length):'')+' / '+data.pages.length;
 $('page-select').value=index;$('prev').disabled=index===0;$('next').disabled=index+group.length>=data.pages.length;
 if(zoom===1)stage.scrollLeft=0;
}
function jump(i){index=Math.max(0,Math.min(data.pages.length-1,Math.trunc(Number(i)||0)));render();}
$('prev').onclick=()=>jump(index-(single()||index===1?1:2));
$('next').onclick=()=>jump(index+(single()||index===0?1:2));
$('page-select').onchange=e=>jump(e.target.value);
$('zoom-select').onchange=e=>{zoom=Number(e.target.value);render();};
stage.addEventListener('click',e=>{const b=e.target.closest('.mm-mag-toc-link');if(b){const p=Number(b.querySelector('.mm-mag-toc-page')?.textContent.replace(/\D/g,''));if(p)jump(p-1);}});
stage.addEventListener('keydown',e=>{if(e.key==='ArrowRight')$('next').click();if(e.key==='ArrowLeft')$('prev').click();});
window.addEventListener('resize',render);document.fonts?.ready.then(render);render();
})();