window.initApp=function(){
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const q=$('#q'), status=$('#status');
const norm=s=>s.toLowerCase().replace(/[’ʼ'`]/g,'').replace(/ё/g,'е');
// прибираємо закінчення, щоб "фантомного" знаходило "фантомне"
const stem=w=>/[а-яіїєґ]/.test(w)&&w.length>4?w.slice(0,w.length>6?-3:-1):w;
const cards=$$('main section .card').map(el=>({el,text:norm(el.textContent+' '+el.dataset.kw),title:norm(el.querySelector('h3').textContent+' '+el.dataset.kw),home:el.parentNode,next:el.nextSibling}));
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function match(text,w){ // короткі слова (eq, pan, lr) — лише з початку слова
  return w.length<4 ? new RegExp('(^|[^a-zа-яіїєґ0-9])'+reEsc(w)).test(text) : text.includes(w);
}
function clearMarks(){$$('mark').forEach(m=>{const p=m.parentNode;p.replaceChild(document.createTextNode(m.textContent),m);p.normalize();});}
function mark(el,words){
  const re=new RegExp('('+words.map(reEsc).join('|')+')','gi');
  const tw=document.createTreeWalker(el,NodeFilter.SHOW_TEXT), nodes=[];
  while(tw.nextNode()) nodes.push(tw.currentNode);
  nodes.forEach(n=>{
    if(n.parentNode.closest('.refs,.ref,.tag')) return;
    const parts=n.nodeValue.split(re); if(parts.length<2) return;
    const f=document.createDocumentFragment();
    parts.forEach((p,i)=>{ if(i%2){const m=document.createElement('mark');m.textContent=p;f.appendChild(m);} else if(p) f.appendChild(document.createTextNode(p)); });
    n.parentNode.replaceChild(f,n);
  });
}
function run(){
  const words=norm(q.value).split(/\s+/).filter(Boolean).map(stem);
  clearMarks();
  let n=0;
  cards.forEach(c=>{const ok=words.every(w=>match(c.text,w));c.el.classList.toggle('hide',!ok);if(ok&&words.length){n++;mark(c.el,words);}});
  $$('main section').forEach(s=>{
    const any=s.querySelector('.card:not(.hide)'); s.classList.toggle('hide',!any);
    const a=$('#nav a[data-s="'+s.id+'"]'); a.classList.toggle('off',!any);
  });
  $$('h4.cat').forEach(h=>{let e=h.nextElementSibling,v=false;while(e&&!e.matches('h4')){if(!e.classList.contains('hide'))v=true;e=e.nextElementSibling;}h.classList.toggle('hide',!v);});
  $('#legend').classList.toggle('hide',words.length>0);
  $('#empty').classList.toggle('hide',!words.length||n>0);
  status.textContent=words.length?'Знайдено: '+n:'';
  if(words.length) window.scrollTo({top:0,behavior:'instant'});
}
q.addEventListener('input',run);
q.addEventListener('keydown',e=>{if(e.key==='Escape'){q.value='';run();}});
$$('.chips button').forEach(b=>b.addEventListener('click',()=>{q.value=q.value===b.dataset.q?'':b.dataset.q;run();}));
$('#menu').addEventListener('click',e=>{e.stopPropagation();document.body.classList.toggle('open');});
document.addEventListener('click',e=>{if(document.body.classList.contains('open')&&!e.target.closest('nav'))document.body.classList.remove('open');});
$$('#nav a').forEach(a=>a.addEventListener('click',e=>{
  e.preventDefault();
  if(a.classList.contains('off')){q.value='';run();}
  document.body.classList.remove("open");
  document.getElementById(a.dataset.s).scrollIntoView({behavior:"instant"});
  document.body.classList.remove('open');
}));
$('#up').addEventListener('click',()=>window.scrollTo({top:0}));
function spy(){let cur=null;$$('main section:not(.hide)').forEach(s=>{if(s.getBoundingClientRect().top<200)cur=s.id;});$$('#nav a').forEach(a=>a.classList.toggle('on',a.dataset.s===cur));}
window.addEventListener('scroll',spy,{passive:true});
};
