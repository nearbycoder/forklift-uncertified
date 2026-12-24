// The training portal. Everything it shows comes from the game: the same
// content files, the same vehicle models, footage of real shifts, and the
// visitor's own save when there is one.
import {modes,ranks,sites,staff} from '../content/dispatch.mjs';
import {decalPaints,storage,usd,count} from './game/progress.mjs';
import {certificate} from './certificate.mjs';
import {$,$$,escape,icon,pad,safeFilename,text} from './ui.mjs';

const store=storage(),profile=store.read();
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const near=(el,run,margin='500px')=>{
  const watch=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)){watch.disconnect();run()}},{rootMargin:margin});
  watch.observe(el);
};
const content=async file=>{
  const r=await fetch(new URL('../content/'+file,import.meta.url));
  if(!r.ok)throw new Error(file);
  return r.json();
};

// --- Damage counter: a pure function of the UTC clock, so every visitor
// sees the same fictional disaster unfold.
const beat=2600,hash=n=>{n=Math.imul(n^n>>>15,0x2c1b3c6d);n=Math.imul(n^n>>>12,0x297a2d39);return (n^n>>>15)>>>0};
const running=n=>n*41250+hash(n)%36000;
const causes=['reversed into','stacked on its side','braked for','mistaken for a ramp','lifted by one fork','parked on','introduced to a bollard'];
async function counter() {
  const cargo=await content('cargo.json').catch(()=>[]);
  let shown=0,last=-1;
  const list=$('#claims'),total=$('#total');
  const tick=()=>{
    const now=Date.now(),day=Math.floor(now/864e5),n=Math.floor(now%864e5/beat),goal=running(n);
    if(n!==last) {
      const add=last>=0&&n===last+1?[n]:[n-2,n-1,n];
      for(const k of add) {
        if(k<1||!cargo.length)continue;
        const h=hash(k+day*40009),li=document.createElement('li');
        li.innerHTML=`<span>${escape(cargo[h%cargo.length].name)}, ${causes[(h>>>9)%causes.length]}</span><b>${usd(running(k)-running(k-1))}</b>`;
        list.prepend(li);
      }
      while(list.children.length>3)list.lastChild.remove();
      last=n;
    }
    shown=calm||Math.abs(goal-shown)<3||shown>goal||goal-shown>2e6?goal:shown+(goal-shown)*.14;
    text(total,usd(shown));
  };
  tick();setInterval(tick,calm?beat:50);
}
counter();
if(profile.shifts)$('#yours').innerHTML=`Your share: ${usd(profile.gross)} over ${count(profile.shifts)} shift${profile.shifts===1?'':'s'}. <a href="play.html">Dispatch would like a word.</a>`;

// --- Incident files. Figures are the final totals from the filmed shifts.
const incidents=[
  ['dominoes','The Aisle Two Dominoes',10970866,'Operator was asked to “go straight.” Operator went straight.',[['Racks lost','11 of 12'],['Speed','19 km/h'],['Horn used','No']],0],
  ['ground','Suspension Test, Suspended',9348133,'The monster truck cleared the shelving. The shelving did not clear the monster truck.',[['Vehicle','Grievance Crusher'],['Fish harmed','None. They’re glass.'],['Camera','Replaced']],9],
  ['rocket','Three Seconds’ Notice',7116756,'The rocket was approved for “light use.” It is unclear who approved the rocket.',[['Vehicle','Exit Interview'],['Fuel left','Also no'],['Remorse','Pending']],10],
  ['cab','View From the Driver’s Seat',9156327,'Operator reports seeing the rack “at the last minute” for the entire four seconds.',[['Visibility','Excellent'],['Eggs','Everywhere'],['Tea break','Still taken']],0]
];
const replay=$('#replay'),hold=$('#hold');
function incident(i,play=true) {
  const [file,name,gross,story,facts]=incidents[i];
  $('#files').innerHTML=incidents.map(([,n],k)=>`<button data-file="${k}" aria-pressed="${k===i}">${escape(n)}</button>`).join('');
  $('#report').innerHTML=`<h3>${escape(name)}</h3><p class="bill">${usd(gross)}</p><p>${escape(story)}</p><dl>${facts.map(([k,v])=>`<div><dt>${k}</dt><dd>${escape(v)}</dd></div>`).join('')}</dl><a class="btn primary" href="play.html?mode=2">Beat this number</a>`;
  replay.src='media/clips/'+file+'.mp4';
  if(play&&!calm)replay.play().catch(()=>{});
}
const face=()=>{hold.innerHTML=icon(replay.paused?'play':'pause',18);hold.setAttribute('aria-label',replay.paused?'Play replay':'Pause replay')};
replay.addEventListener('play',face);replay.addEventListener('pause',face);
hold.addEventListener('click',()=>replay.paused?replay.play():replay.pause());
$('#files').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  incident(+b.dataset.file);$(`[data-file="${b.dataset.file}"]`).focus();
});
incident(0,false);face();
near($('.screen'),()=>{
  if(!calm)replay.play().catch(()=>{});
  new IntersectionObserver(([e])=>{if(!e.isIntersecting)replay.pause();else if(!calm)replay.play().catch(()=>{})}).observe(replay);
},'0px');

// --- Showroom ------------------------------------------------------------
let fleet=[],pick=0,paint=decalPaints[0],room;
function vehicle(i) {
  pick=i;const v=fleet[i];
  text($('#kind'),v.type);text($('#model'),v.name);text($('#line'),v.line);
  $('#numbers').innerHTML=[['Top speed',(v.top*3.6).toFixed(0)+' km/h'],['Mast',v.height.toFixed(1)+' m'],['Capacity',count(v.capacity)+' kg'],['Issued at',ranks[v.rank]]].map(([k,x])=>`<div><dt>${k}</dt><dd>${x}</dd></div>`).join('');
  for(const b of $$('#picker button'))b.setAttribute('aria-pressed',+b.dataset.i===i);
  for(const b of $$('#paints button'))b.setAttribute('aria-pressed',+b.dataset.c===paint);
  $('#drive').href='play.html?mode=9&vehicle='+i;
  room?.select({vehicle:i,paint});
}
content('fleet.json').then(list=>{
  fleet=list;
  $('#picker').innerHTML=list.map((v,i)=>`<button data-i="${i}">${escape(v.name)}</button>`).join('');
  $('#paints').innerHTML=decalPaints.map(c=>{const hex='#'+c.toString(16).padStart(6,'0');return `<button data-c="${c}" style="background:${hex}" aria-label="Paint ${hex}"></button>`}).join('');
  $('#picker').onclick=e=>{const b=e.target.closest('button');if(b)vehicle(+b.dataset.i)};
  $('#paints').onclick=e=>{const b=e.target.closest('button');if(b){paint=+b.dataset.c;vehicle(pick)}};
  vehicle(0);
  near($('.stage'),async()=>{
    const {Showroom}=await import('./game/showroom.mjs');
    room=new Showroom($('#stage'),{ready:()=>text($('#stagenote'),''),error:()=>text($('#stagenote'),'The showroom needs WebGL 2. The trucks are still in the garage.')});
    vehicle(pick);
  });
}).catch(()=>text($('#stagenote'),'The fleet list is missing. Reload to look again.'));

// --- Shifts, reviews, warehouses ------------------------------------------
$('#modes').innerHTML=modes.map(m=>`<a href="play.html?mode=${m.id}">${icon(m.icon,26)}<b>${m.name}</b><span>${escape(m.description)}</span></a>`).join('');
$('#reviews').innerHTML=staff.map((p,i)=>`<figure><img src="staff/${i}.svg" width="240" height="240" loading="lazy" alt=""><blockquote>“${escape(p[i%2?'damage':'success'])}”</blockquote><figcaption><b>${escape(p.name)}</b><span>${escape(p.role)}</span></figcaption></figure>`).join('');
$('#gallery').innerHTML=sites.map((s,i)=>`<a href="play.html?mode=1&site=${i}"><img src="media/sites/${pad(i)}.webp" width="960" height="540" loading="lazy" alt=""><div><b>${escape(s.name)}</b><span>${escape(s.job)}</span></div></a>`).join('');

// --- Assessment ----------------------------------------------------------
const questions=[
  ['A pallet is blocking the fire exit. You:',['Move it in front of the other fire exit.','Ask the pallet to use the stairs.','Lift it. Lifting is the only thing I came here to do.']],
  ['What does the third lever do?',['Tilt.','Tilt, but with consequences.','I’ve been asked never to find out.']],
  ['The load is wider than the door. The door is:',['Closed.','About to be wider.','Insured.']],
  ['Your forks are at 4.2 meters and somebody shouts “whoa.” That is:',['A warning.','A compliment.','A witness.']],
  ['Who is responsible for this?',['Me.','The previous shift.','Gravity, and I have it in writing.']]
];
const grades=['You passed. We’re as worried as you are.','You passed. Your answers have been sealed for legal reasons.','You passed with distinction, and with a police report.'];
let rank=0,line='Completed 0 hours of a 0-hour course.';
$('#questions').innerHTML=questions.map(([q,list],i)=>`<fieldset><legend>${i+1}. ${escape(q)}</legend>${list.map((a,k)=>`<label><input type="radio" name="q${i}" value="${k}">${escape(a)}</label>`).join('')}</fieldset>`).join('');
const paper=()=>certificate($('#paper'),{name:$('#name').value.trim()||'New Hire',rank:ranks[rank],line});
let wait;
if(profile.operator!=='New Hire')$('#name').value=profile.operator;
$('#name').addEventListener('input',()=>{clearTimeout(wait);wait=setTimeout(paper,160)});
$('#quiz').addEventListener('submit',e=>{
  e.preventDefault();
  const answers=questions.map((_,i)=>$(`input[name=q${i}]:checked`)?.value);
  const blank=answers.filter(a=>a===undefined).length,nerve=answers.reduce((n,a)=>n+ +(a??1),0);
  rank=Math.min(8,1+Math.floor(nerve*.7));
  const score=104+nerve*17;
  line=`Scored ${score}% on a test with a pass mark of 30%.`;
  text($('#grade'),(blank?blank+' left blank, which we counted as confidence. ':'')+grades[Math.min(2,Math.floor(nerve/4))]+' Score: '+score+'%.');
  paper();
  // First-day operators keep the name on their paperwork.
  if(!profile.shifts&&$('#name').value.trim()){profile.operator=$('#name').value.trim().replace(/[<>&]/g,'');store.write(profile)}
  $('#paper').scrollIntoView({block:'center',behavior:calm?'auto':'smooth'});
});
$('#save').addEventListener('click',async()=>{
  await paper();
  $('#paper').toBlob(blob=>{
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=safeFilename('Certificate-ish-'+($('#name').value||'New Hire'))+'.png';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  },'image/png');
});
near($('#exam'),paper);
