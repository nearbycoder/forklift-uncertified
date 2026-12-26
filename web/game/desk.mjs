// The shift desk: contracts, garage, company records, settings, training,
// pay slips and the sandbox builder. Every number comes from the profile or
// the running simulation.
import {icon,escape,$,$$,act as button,text,timecode,pad,safeFilename,repository} from '../ui.mjs';
import {modes,sites,staff,ranks,thresholds,medals,disruptions} from '../../content/dispatch.mjs';
import {billLabel,count,cover,decalPaints,decode,empty,jobTitle,nextSite,priceFor,purchase,rankOf,repair,repairCost,review,ruinKey,saveKey,seedFor,tiers,titleOf,usd,utcDay} from './progress.mjs';
import {outcomes} from './simulation.mjs';
import {drawMap,mapPoint} from './map.mjs';
import {download} from './share.mjs';
import {certificate} from '../certificate.mjs';

const act=(key,name,shape='',style='secondary',extra='')=>button('',name,shape,style,'data-do="'+key+'" '+extra);
const tabs=[['shifts','Shifts','briefcase'],['garage','Garage','forklift'],['company','Company','trophy'],['settings','Settings','gear'],['training','Training','help']];
const trims={
  wheels:['Wheels',['Body color','Chrome','Dark rims','Gold']],
  dash:['Dashboard',['Amber','Cream','Cyan','Red']],
  seat:['Seat',['Graphite','Red','Blue','Tan']],
  decal:['Decals',['FU racing','Lightning','Hazard','Gold pinstripe']],
  horn:['Horn',['Factory','Rubber duck','Air horn','Bicycle']],
  uniform:['Gloves',['Orange','Crimson','Sky','Hi-vis','Violet']]
};
const logos=['forklift','warning','diamond','burst'];
const parts=['Pallet and shipment','Rack','Barrier','Conveyor','Robot','Bowling ball','Lift','Trailer','Inflatable','Loose shipment'];
const verdict=['','Delivered','Out of time','Contract voided','Structure lost','Clocked out'];
const settings=[
  ['Driving',[
    ['toggle','assist','Driving assist','Eases the last meter and limits speed under a tall load. It never moves cargo for you.'],
    ['range','gain','Steering sensitivity','',.25,2,.05,v=>v.toFixed(2)+'×'],
    ['toggle','left','Left-handed cab','Moves the levers to the left and the drive stick to the right hand.','next'],
    ['toggle','surprises','Random events','Rush orders, outages, inspections and bowling balls.','next'],
    ['toggle','touch','On-screen sticks','Always show touch controls.'],
    ['toggle','split','Split screen in co-op','Two players on one keyboard, or a keyboard and a gamepad.','next']]],
  ['Seat and comfort',[
    ['range','height','Seat height','In the headset, press Seat and hold your hands where a wheel feels right.',-.25,.25,.01,v=>(v*100).toFixed(0)+' cm'],
    ['range','depth','Seat distance','',-.2,.2,.01,v=>(v*100).toFixed(0)+' cm'],
    ['range','arms','Arm reach','Your gloves go this much further than your hands. For short arms, tired arms and tight rooms.',1,1.5,.05,v=>Math.round(v*100)+'%'],
    ['range','stature','Your height','Sets eye level on foot when you play sitting down.',1.2,2.1,.01,v=>Math.round(v*100)+' cm'],
    ['choice','turning','Turning on foot','',['30° steps','45° steps','Smooth']],
    ['range','pace','Walking speed','',.8,3,.1,v=>v.toFixed(1)+' m/s'],
    ['toggle','vignette','Comfort vignette','Narrows the view while the truck or your feet move in VR.'],
    ['toggle','mirror','Rear camera','Live screen beside the wheel.'],
    ['toggle','markers','Floor markers','Blue for pickup, gold for delivery.'],
    ['toggle','hints','Driving hints','']]],
  ['Sound and replays',[
    ['toggle','muted','Mute all sound','Press U during a shift.'],
    ...[['volume','Master volume'],['effects','Sound effects'],['voice','Dispatcher voice'],['music','Music']].map(([key,label])=>
      ['range',key,label,'',0,1,.02,v=>Math.round(v*100)+'%']),
    ['toggle','captions','Radio messages','Show dispatcher captions and messages from the crew, even when muted.'],
    ['toggle','auto','Automatic replays','Cut to the camera after a serious incident. Always off in VR.']]],
  ['Performance',[
    ['choice','quality','Physics quality','More solver passes, stock and fluid.',['Light','Standard','Rich'],'next'],
    ['range','limit','Debris limit','',0,240,2,v=>v+' pieces','next'],
    ['range','scale','Resolution','Screen only. The headset adapts on its own.',.56,1.32,.04,v=>Math.round(v*100)+'%'],
    ['toggle','stats','Performance readout','']]]
];

const meter=(name,value,most)=>`<div class="spec"><span>${name}</span><i style="--v:${Math.round(100*value/most)}%"></i></div>`;
const thumb=i=>`<img src="media/sites/${pad(i)}.webp" width="480" height="270" loading="lazy" alt="">`;
const segments=(key,names,value)=>`<div class="segments" role="group">${names.map((n,i)=>`<button type="button" data-do="pick" data-key="${key}" data-value="${i}" aria-pressed="${value===i}">${escape(n)}</button>`).join('')}</div>`;

export class Desk {
  constructor(root,app) {
    this.root=root;this.app=app;this.visible=false;this.tab='shifts';
    this.build={value:0,id:0,y:0,yaw:0,x:0,z:0};this.placing=[];
    root.addEventListener('click',e=>{
      const el=e.target.closest('[data-do]');
      if(el&&!el.disabled){app.sound.enable();app.sound.play('switch',.16,1.4);this.do(el.dataset.do,el)}
    });
    root.addEventListener('input',e=>this.input(e.target,false));
    root.addEventListener('change',e=>this.input(e.target,true));
    // Keep Tab inside the dialog while it covers the cab.
    root.addEventListener('keydown',e=>{
      if(e.code!=='Tab')return;
      const list=$$('button:not(:disabled),input,select,a[href],[tabindex="0"]',root).filter(n=>n.offsetParent);
      const edge=e.shiftKey?list[0]:list.at(-1);
      if(document.activeElement===edge){e.preventDefault();(e.shiftKey?list.at(-1):list[0])?.focus()}
    });
  }
  open(tab='shifts') {
    this.visible=true;this.root.hidden=false;this.app.hud.root.hidden=true;
    this.app.canvas.tabIndex=-1;
    this.show(tab);
    ($('[data-focus]',this.root)??$('.rail [aria-current]',this.root))?.focus({preventScroll:true});
  }
  close() {
    this.showroom?.destroy();this.showroom=null;
    this.visible=false;this.root.hidden=true;this.root.replaceChildren();
    this.app.canvas.tabIndex=0;
    if(this.app.started)this.app.hud.root.hidden=false;
  }
  refresh(){if(this.visible)this.show(this.tab,true)}
  show(tab,keep=false) {
    const {app,root}=this;
    if(tab!=='garage'||!keep){this.showroom?.destroy();this.showroom=null}
    const scroll=keep?$('.sheet',root)?.scrollTop:0,strip=keep?$('.strip',root)?.scrollLeft:0;
    const focus=keep&&root.contains(document.activeElement)?this.address(document.activeElement):null;
    this.tab=tab;
    const p=app.profile,rank=rankOf(p);
    const stage=keep&&tab==='garage'?$('#stage',root):null;
    root.innerHTML=`<aside class="rail">
        <a class="mark" href="./" title="Leave for the training portal"><img src="brand.svg" width="56" height="43" alt="Forklift Uncertified home"><b>Forklift<br><em>Uncertified</em></b></a>
        <nav aria-label="Shift desk">${tabs.map(([id,name,shape])=>`<button data-do="tab" data-tab="${id}" ${tab===id?'aria-current="page"':''}>${icon(shape,21)}<span>${name}</span></button>`).join('')}</nav>
        <div class="badge">
          <div class="face">${icon(logos[p.logo]??logos[0],30)}</div>
          <div><strong>${escape(p.operator)}</strong><span>${ranks[rank]}</span></div>
          <div class="xp" title="${count(p.xp)} XP"><i style="width:${this.progress(p,rank)}%"></i></div>
          <div class="cash"><b>${usd(p.cash)}</b><span>${rank<8?count(thresholds[rank+1]-p.xp)+' XP to go':'Nowhere left to fall'}</span></div>
        </div>
      </aside>
      <div class="sheet" data-tab="${tab}">${this[tab]()}</div>`;
    if(stage)$('#stage',root).replaceWith(stage);
    if(scroll)$('.sheet',root).scrollTop=scroll;
    const row=$('.strip',root);
    if(row){if(keep)row.scrollLeft=strip;else {const on=$('[aria-pressed=true]',row);if(on)row.scrollLeft=on.offsetLeft-row.offsetLeft-60}}
    if(focus)$(focus,root)?.focus({preventScroll:true});
    this.after(tab);
  }
  address(el) {
    const d=el.dataset;
    const keys=Object.keys(d).filter(k=>k!=='focus').map(k=>`[data-${k}="${CSS.escape(d[k])}"]`).join('');
    return el.id?'#'+CSS.escape(el.id):keys?el.tagName.toLowerCase()+keys:null;
  }
  progress(p,rank){return rank>=8?100:Math.round(100*(p.xp-thresholds[rank])/(thresholds[rank+1]-thresholds[rank]))}
  after(tab) {
    if(tab==='garage')this.exhibit();
    if(tab==='builder')this.plan();
    if(tab==='company')this.paper();
  }

  // --- Shifts ------------------------------------------------------------
  shifts() {
    const {app}=this,p=app.profile;
    if(app.live)return this.paused();
    const {mode,site}=app.selection,m=modes[mode],career=mode===0,daily=mode===12;
    const place=daily?seedFor(utcDay())%sites.length:site,s=sites[place],best=p.best[mode+'-'+place];
    const story=[0,1,8].includes(mode),load=story?app.catalog[s.cargo]:null;
    const bits=[0,8].includes(mode)?p.ruins[ruinKey(mode,place,p.quality)]??0:0,cost=repairCost(bits);
    const fleet=app.fleet.map((v,i)=>({v,i})).filter(({i})=>!career||p.owned.includes(i));
    const chosen=app.selection.vehicle??p.vehicle;
    return `<header><p class="eyebrow gold">${p.shifts?'Shift '+(p.shifts+1)+' / '+escape(p.company):'First day / No experience necessary'}</p>
      <h1 class="display">${p.shifts?'Back for more':'You’re hired'}</h1></header>
      <div class="board">
        <div class="modes" role="group" aria-label="Game mode">${modes.map(x=>`<button data-do="mode" data-mode="${x.id}" aria-pressed="${x.id===mode}">${icon(x.icon,20)}<span>${x.name}</span></button>`).join('')}</div>
        <article class="order">
          <div class="photo">${thumb(place)}<span class="tab">${career?'Contract '+pad(place+1)+' of '+sites.length:escape(m.name)}</span>${career&&p.passed.includes(place)?'<span class="stamp">Signed for</span>':''}</div>
          <div class="body">
            <p class="eyebrow">${escape(s.name)}</p>
            <h2>${escape(story?s.job:m.name)}</h2>
            <p class="brief">${escape(story?s.direction:m.description)}</p>
            ${load?`<dl><div><dt>Shipment</dt><dd>${escape(load.name)}</dd></div><div><dt>Weight</dt><dd>${count(load.mass)} kg</dd></div><div><dt>Insured for</dt><dd>${usd(load.cost)}</dd></div></dl>`:''}
            ${daily?`<dl><div><dt>UTC manifest</dt><dd>${utcDay()}</dd></div><div><dt>Streak</dt><dd>${p.streak} day${p.streak===1?'':'s'}</dd></div><div><dt>Today</dt><dd>${p.day===utcDay()?'Done, best '+count(p.dailyBest):'Not clocked in'}</dd></div></dl>`:''}
            ${best?`<p class="note">${icon('trophy',15)} Your best here: ${count(best)}</p>`:''}
            ${cost?`<p class="note warn">${icon('warning',15)} ${cost/85} rack${cost>85?'s':''} still on the floor from last time. ${act('repair','Repair for '+usd(cost),'','quiet',p.cash<cost?'disabled':'')}</p>`:''}
            ${daily?'':`<label class="field">Vehicle<select data-set="vehicle">${fleet.map(({v,i})=>`<option value="${i}" ${i===chosen?'selected':''}>${escape(v.name)} (${escape(v.type.toLowerCase())})</option>`).join('')}</select></label>`}
            <div class="flex wrap go">
              ${app.vr?act('xr',p.trained?'Clock in with VR':'Start orientation in VR','xr','primary large','data-focus'):''}
              ${p.trained||p.shifts?'':act('lesson',app.vr?'Orientation on this screen':'Start orientation','certificate',app.vr?'secondary large':'primary large',app.vr?'':'data-focus')}
              ${act('start',p.shifts||p.trained?'Clock in':'Skip it, I’m probably qualified','play',!app.vr&&(p.shifts||p.trained)?'primary large':'secondary large',!app.vr&&(p.shifts||p.trained)?'data-focus':'')}
            </div>
          </div>
        </article>
      </div>
      ${daily?'':`<section class="where"><h3>${career?'Your route to the top':'Choose a warehouse'}</h3>
      <div class="strip">${sites.map((x,i)=>{
        const locked=career&&i>nextSite(p);
        return `<button data-do="site" data-site="${i}" aria-pressed="${i===site}" ${locked?'disabled':''}>${thumb(i)}<span>${locked?icon('lock',14):p.passed.includes(i)?icon('check',14):pad(i+1)} ${escape(x.name)}</span></button>`;
      }).join('')}</div></section>`}`;
  }
  paused() {
    const {app}=this,o=app.sim.options,s=app.sim.state;
    return `<header><p class="eyebrow gold">${escape(modes[o.mode].name)} / ${escape(sites[o.site].name)}</p><h1 class="display">On a break</h1></header>
      <div class="pausegrid">
        <div class="stack">
          ${act('resume','Resume shift','play','primary large','data-focus')}
          ${app.vr?act('xr','Continue in VR','xr'):''}
          ${act('recover','Recover the truck','rotate')}
          ${s.total&&s.phase!==6?act('reissue','Replace the cargo for $150','box'):''}
          ${o.mode===9?act('tab','Open the builder','edit','secondary','data-tab="builder"'):''}
          ${act('tab','Claims so far','checklist','secondary','data-tab="claims"')}
          ${act('finish','End shift and settle up','stop')}
        </div>
        <dl class="tally">
          <div><dt>Property damage</dt><dd class="gold">${usd(s.gross)}</dd></div>
          <div><dt>Time on the clock</dt><dd>${timecode(s.time)}</dd></div>
          <div><dt>Precision</dt><dd>${count(s.precision)}</dd></div>
          <div><dt>Chaos</dt><dd>${count(s.chaos)}</dd></div>
          <div><dt>Longest chain</dt><dd>${s.best}x</dd></div>
          <div><dt>Delivered</dt><dd>${s.total?s.delivered+' of '+s.total:'No quota'}</dd></div>
        </dl>
      </div>`;
  }

  graduate() {
    const {app}=this,done=app.sim.state.result===1,site=sites[app.nextSite()];
    return `<header><p class="eyebrow gold">Orientation / Form 1 of 1</p><h1 class="display">${done?'Certified. Barely.':'Unfinished orientation'}</h1></header>
      <div class="pausegrid"><div class="stack">
        ${act('start','First job: '+site.name,'play','primary large','data-focus')}
        ${app.vr?act('xr','Do it in VR','xr'):''}
        ${act('lesson','Orientation again','rotate')}
        ${act('tab','Every control on one page','help','secondary','data-tab="training"')}
      </div><p class="brief">${done?'You drove, stopped, lifted, carried and lowered. That is the whole job. The rest is trying not to do all five at once.':'The box is still where you left it. So is the lesson.'}</p></div>`;
  }

  // --- Paperwork ---------------------------------------------------------
  bills(list,gross) {
    if(!gross)return '<p class="none">No claims filed. Accounting has gone home early.</p>';
    const rows=list.toSorted((a,b)=>b.amount-a.amount).slice(0,14);
    // The history only keeps 90 entries. The ledger includes every claim.
    const more=gross-rows.reduce((n,b)=>n+b.amount,0);
    return `<table><thead><tr><th>Item</th><th>Time</th><th>Chain</th><th>Cost</th></tr></thead><tbody>
      ${rows.map(b=>`<tr><td>${escape(billLabel(b,this.app.catalog))}</td><td>${timecode(b.time)}</td><td>${b.combo>1?'×'+b.combo:''}</td><td>${usd(b.amount)}</td></tr>`).join('')}
      ${more>0?`<tr><td>Other regrets</td><td></td><td></td><td>${usd(more)}</td></tr>`:''}</tbody></table>`;
  }
  claims() {
    const {app}=this,s=app.sim.state;
    return `<header class="flex between wrap"><div><p class="eyebrow gold">Form 27-B / Shift in progress</p><h1 class="display">Incident report</h1></div>
      <div class="flex wrap">${s.saved?act('watch','Watch replay','replay'):''}${act('resume','Back to work','play','primary','data-focus')}</div></header>
      <article class="form"><div class="sum"><span>Running total</span><b>${usd(s.gross)}</b></div>${this.bills(app.session.bills,s.gross)}</article>`;
  }
  receipt(r=this.app.session.receipt,past=false) {
    const {app}=this,o=app.sim.options,practice=[9,10].includes(r.mode);
    const who=r.gross>1e6?6:sites[r.site].staff,person=staff[who];
    const line=(name,value,bad)=>value?`<div><span>${name}</span><b ${bad?'class="bad"':''}>${bad?'−':''}${usd(value)}</b></div>`:'';
    const more=!past&&r.result===1&&r.mode===0&&app.profile.passed.length<sites.length;
    return `<header class="flex between wrap"><div><p class="eyebrow gold">${escape(modes[r.mode].name)} / ${escape(sites[r.site].name)}</p><h1 class="display">${escape(r.summary)}</h1></div></header>
      <div class="paperwork">
        <article class="form">
          <div class="formhead"><img src="brand.svg" width="58" height="45" alt=""><div><b>${escape(app.profile.company)}</b><span>Employee performance report / ${escape(r.day)}</span></div><span class="stamp ${r.result===1?'ok':''}">${verdict[r.result]}</span></div>
          <div class="sum"><span>Property damage</span><b>${usd(r.gross)}</b></div>
          <ul class="scoreline"><li><b>${count(r.precision)}</b>precision</li><li><b>${count(r.chaos)}</b>chaos</li><li><b>${r.best}x</b>best chain</li><li><b>${r.racks}</b>racks lost</li><li><b>${r.broken}</b>items broken</li><li><b>${timecode(r.seconds)}</b>on shift</li></ul>
          ${this.bills(r.bills,r.gross)}
          ${r.gross||r.delivered?`<blockquote><img src="staff/${who}.svg" width="62" height="62" alt=""><div><p>“${escape(r.gross?person.damage:person.success)}”</p><cite>${escape(person.name)}, ${escape(person.role.toLowerCase())}</cite></div></blockquote>`:''}
          <p class="review"><b>Management summary.</b> ${escape(review(r))}</p>
        </article>
        <aside>
          ${practice?'<div class="slip"><h3>Off the clock</h3><p>Practice shifts pay nothing and cost nothing.</p></div>':`<div class="slip"><h3>Pay slip</h3>
            ${line('Salary',r.salary)}${line('Bonuses',r.bonus)}${line('Damage deduction'+(r.coverage?', '+r.coverage+'% insured':''),r.deduction,true)}${line('Replacement cargo',r.recovery,true)}
            <div class="total"><span>Net pay</span><b>${usd(r.net)}</b></div><div><span>Experience</span><b>+${r.experience} XP</b></div></div>`}
          ${r.newBadges.map(i=>`<div class="medal new">${icon('certificate',30)}<div><b>${escape(medals[i][0])}</b><span>${escape(medals[i][1])}</span></div></div>`).join('')}
          <div class="stack">
            ${past?act('tab','Back to company records','back','primary','data-tab="company"'):`
            ${more?act('next','Next contract','arrow','primary large','data-focus'):''}
            ${act('retry','Run it back','rotate',more?'secondary':'primary large',more?'':'data-focus')}
            ${!more&&r.mode!==0&&r.mode!==12?act('next','Next warehouse','arrow'):''}
            ${app.sim.state.saved?act('watch','Watch the replay','replay'):''}
            ${act('card','Save report card','download')}
            ${act('leave','Shift desk','menu')}`}
          </div>
        </aside>
      </div>`;
  }

  // --- Garage ------------------------------------------------------------
  garage() {
    const {app}=this,p=app.profile,f=app.fleet,rank=rankOf(p);
    this.model??=p.vehicle;
    const v=f[this.model],owned=p.owned.includes(this.model),locked=v.rank>rank;
    const most=k=>Math.max(...f.map(x=>x[k]));
    return `<header class="flex between wrap"><div><p class="eyebrow gold">Motor pool / ${p.owned.length} of ${f.length} signed out</p><h1 class="display">Garage</h1></div><p class="purse">${usd(p.cash)}</p></header>
      <div class="bay">
        <div class="fleet" role="group" aria-label="Vehicles">${f.map((x,i)=>`<button data-do="model" data-model="${i}" aria-pressed="${i===this.model}"><b>${escape(x.name)}</b><span>${p.owned.includes(i)?(p.vehicle===i?'In use':'Owned'):x.rank>rank?icon('lock',13)+' '+ranks[x.rank]:usd(x.price)}</span></button>`).join('')}</div>
        <div class="stagebox"><canvas id="stage" tabindex="0" aria-label="Rotating model of ${escape(v.name)}. Drag or use the arrow keys to turn it."></canvas>
          <div class="plate"><p class="eyebrow">${escape(v.type)}</p><h2>${escape(v.name)}</h2><p>${escape(v.line)}</p></div></div>
        <div class="specs">
          ${meter('Speed',v.top,most('top'))}${meter('Lift height',v.height,most('height'))}${meter('Capacity',v.capacity,most('capacity'))}${meter('Agility',v.turn,most('turn'))}
          <p class="note">${(v.top*3.6).toFixed(0)} km/h, ${v.height.toFixed(1)} m mast, ${count(v.capacity)} kg${v.reach?', '+v.reach.toFixed(1)+' m reach':''}</p>
          ${owned?(p.vehicle===this.model?'<p class="note good">'+icon('check',15)+' Parked in your bay</p>':act('buy','Drive this one','wheel','primary')):locked?`<p class="note">${icon('lock',15)} Unlocks at ${ranks[v.rank]}</p>`:act('buy','Buy for '+usd(v.price),'tag','primary',p.cash<v.price?'disabled':'')}
          <p class="note muted">Every mode except Career lends the whole fleet.</p>
        </div>
      </div>
      <div class="columns"><section><h3>Finish</h3>
        <div class="swatches" role="group" aria-label="Paint">${decalPaints.map(c=>`<button data-do="paint" data-value="${c}" aria-pressed="${p.paint===c}" aria-label="Paint ${'#'+c.toString(16).padStart(6,'0')}" style="background:#${c.toString(16).padStart(6,'0')}"></button>`).join('')}<label title="Custom paint"><input type="color" data-set="paint" value="#${p.paint.toString(16).padStart(6,'0')}" aria-label="Custom paint"></label></div>
        ${Object.entries(trims).map(([k,[name,list]])=>`<div class="trim"><span>${name}</span>${segments(k,list,p[k])}</div>`).join('')}
      </section>
      <section><h3>Questionable upgrades</h3><div class="upgrades">${tiers.map(t=>{
        const level=p[t.key],cost=priceFor(p,t),full=level>=3;
        return `<div><div class="flex between"><b>${t.name}</b><span class="pips" aria-label="Level ${level} of 3">${[0,1,2].map(i=>`<i class="${i<level?'on':''}"></i>`).join('')}</span></div><p>${t.line}${t.key==='insurance'&&level?' Now covering '+Math.round(cover[level]*100)+'%.':''}</p>${full?'<span class="note good">Fully voided warranty</span>':act('upgrade',usd(cost),'plus','quiet','data-key="'+t.key+'" aria-label="Upgrade '+t.name+' for '+usd(cost)+'" '+(p.cash<cost?'disabled':''))}</div>`;
      }).join('')}</div></section></div>`;
  }
  async exhibit() {
    const {app}=this,p=app.profile;
    const canvas=$('#stage',this.root);
    const {Showroom}=await import('./showroom.mjs');
    if(!canvas.isConnected||this.tab!=='garage')return;
    this.showroom??=new Showroom(canvas,{error:()=>canvas.classList.add('missing')});
    this.showroom.select({vehicle:this.model,paint:p.paint,wheels:p.wheels,dash:p.dash,seat:p.seat,decal:p.decal,left:p.left});
  }

  // --- Company -----------------------------------------------------------
  company() {
    const p=this.app.profile;
    const stat=(name,value)=>`<div><dt>${name}</dt><dd>${value}</dd></div>`;
    return `<header><p class="eyebrow gold">Personnel file / Do not laminate</p><h1 class="display">Company records</h1></header>
      <div class="columns"><section><h3>Letterhead</h3>
        <label class="field">Operator<input data-set="operator" maxlength="28" value="${escape(p.operator)}" autocomplete="off"></label>
        <label class="field">Company<input data-set="company" maxlength="32" value="${escape(p.company)}" autocomplete="off"></label>
        <div class="trim"><span>Badge</span><div class="segments" role="group">${logos.map((l,i)=>`<button data-do="pick" data-key="logo" data-value="${i}" aria-pressed="${p.logo===i}" aria-label="${l} badge">${icon(l,19)}</button>`).join('')}</div></div>
        <dl class="tally">${stat('Lifetime damage','<span class="gold">'+usd(p.gross)+'</span>')}${stat('Worst single shift',usd(p.highwater))}${stat('Deliveries',count(p.deliveries))}${stat('Shifts',count(p.shifts))}${stat('Contracts',p.passed.length+' of 24')}${stat('Daily streak',p.streak)}</dl>
      </section>
      <section><h3>Your certificate-ish</h3><canvas id="paper" width="1600" height="1130" role="img" aria-label="Certificate for ${escape(p.operator)}, ${jobTitle(p)}"></canvas>${act('certificate','Save certificate','download')}</section></div>
      <section><h3>Certifications, ${p.badges.length} of ${medals.length}</h3><div class="medals">${medals.map(([name,how],i)=>`<div class="medal ${p.badges.includes(i)?'':'off'}">${icon(p.badges.includes(i)?'certificate':'lock',26)}<div><b>${escape(name)}</b><span>${escape(how)}</span></div></div>`).join('')}</div></section>
      <section><h3>Recent shifts</h3>${p.history.length?`<div class="history">${p.history.slice(0,16).map((r,i)=>`<button data-do="past" data-index="${i}"><span>${escape(r.day)}</span><b>${escape(r.summary)}</b><span>${escape(modes[r.mode].name)}, ${escape(sites[r.site].name)}</span><strong>${usd(r.gross)}</strong></button>`).join('')}</div>`:'<p class="none">Nothing on file. Enjoy it.</p>'}</section>
      <section><h3>Save file</h3><p class="note">Your career lives in this browser and is never uploaded.</p><div class="flex wrap">${act('export','Export record','download')}<label class="btn secondary">${icon('up',18)}Import record<input type="file" id="import" accept="application/json" class="sr"></label>${act('erase',this.erasing?'Really shred everything':'Shred my record','x',this.erasing?'danger':'secondary')}</div></section>`;
  }
  certificateData() {
    const p=this.app.profile;
    return {name:p.operator,rank:jobTitle(p),company:p.company,line:p.gross?'Personally responsible for '+usd(p.gross)+' in property damage.':'Has not yet broken anything we know about.'};
  }
  paper(){const c=$('#paper',this.root);if(c)certificate(c,this.certificateData())}

  // --- Settings ----------------------------------------------------------
  settings() {
    const p=this.app.profile;
    const row=([kind,key,name,note,...rest])=>{
      const next=rest.at(-1)==='next',tail=next?' <em>Next shift</em>':'';
      if(kind==='toggle')return `<label class="setting"><span><b>${name}${tail}</b>${note?`<small>${note}</small>`:''}</span><input type="checkbox" role="switch" data-set="${key}" ${p[key]?'checked':''}></label>`;
      if(kind==='choice')return `<div class="setting"><span><b>${name}${tail}</b><small>${note}</small></span>${segments(key,rest[0],p[key])}</div>`;
      const [min,max,step,format]=rest;
      return `<label class="setting"><span><b>${name}${tail}</b>${note?`<small>${note}</small>`:''}</span><span class="slide"><input type="range" data-set="${key}" min="${min}" max="${max}" step="${step}" value="${p[key]}"><output>${format(p[key])}</output></span></label>`;
    };
    return `<header class="flex between wrap"><div><p class="eyebrow gold">Reasonable accommodations</p><h1 class="display">Settings</h1></div>${this.app.live?act('resume','Back to work','play','primary','data-focus'):''}</header>
      <div class="columns even">${settings.map(([name,list])=>`<section><h3>${name}</h3>${list.map(row).join('')}</section>`).join('')}</div>`;
  }

  // --- Training ----------------------------------------------------------
  training() {
    const keys=rows=>`<table class="keys">${rows.map(([k,v])=>`<tr><td>${k.split(' ').map(x=>`<kbd>${x}</kbd>`).join(' ')}</td><td>${v}</td></tr>`).join('')}</table>`;
    const plain=rows=>`<table class="keys">${rows.map(([k,v])=>`<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>`;
    return `<header class="flex between wrap"><div><p class="eyebrow gold">Mandatory module 1 of 1</p><h1 class="display">Training</h1></div>${this.app.live?act('resume','Back to work','play','primary','data-focus'):act('lesson','Play orientation','certificate','primary','data-focus')}</header>
      <ol class="lessons"><li><b>Line up.</b> Point both forks at the slots under the blue pallet. Drive in until it stops you.</li><li><b>Lift.</b> Raise until the pallet clears the floor. Higher looks impressive and tips sooner.</li><li><b>Carry.</b> Follow the gold marker. The back wheels steer, so the rear swings wide.</li><li><b>Lower.</b> Set the pallet down in the gold bay, then reverse 1.3 meters clear.</li><li><b>Blame.</b> If something breaks, press <kbd>Y</kbd> and watch it from a flattering angle.</li></ol>
      <div class="columns even">
        <section><h3>Keyboard and mouse</h3>${keys([['W A S D','Drive and steer'],['Q E','Lower and raise forks'],['R F','Tilt back and forward'],['T G','Extend reach, on trucks that have it'],['Space','Brake'],['Shift','Fine control'],['X','Special: magnet, crab steer or rocket'],['H','Horn'],['V C','Change view, center view'],['B L','Sweep, lights'],['Backspace','Recover truck or replace lost cargo'],['Y F8','Replay, screenshot'],['N','Switch operator in co-op'],['Esc','Shift desk']])}<p class="note">In the cab you can also drag the wheel and levers with the mouse.</p></section>
        <section><h3>In the headset</h3>${plain([['Red key','Twist right to start, left for a break'],['Wheel','Grab with one hand or two and turn'],['Green lever','Push to drive, pull to reverse, let go to stop'],['Amber lever','Pull to raise the forks, push to lower'],['Red lever','Pull to tip the mast back, push to tip it forward'],['Horn','Smack the middle of the wheel'],['Buttons','Press with a fingertip'],['Job tickets','With the key off, take one and drop it in the red clock'],['Seat','Hold the white handle and push it the way you want to go, or press Seat to be measured'],['Yellow bar','Lift it to climb out. Grab it from outside to climb back in'],['On foot','Left stick walks, right stick turns, push it forward to teleport. Pick things up. Throw them'],['Duck','Squeeze, throw']])}<p class="note">Controllers and bare hands work the same way. Without controllers, swing your arms to walk and make an L with thumb and finger to teleport. While you hold the wheel, the right trigger is the accelerator and the left is reverse. If reaching is hard, the sticks drive and lift, B turns the key, X brakes and Y climbs in or out, and you can point at a ticket and pull the trigger to fetch it. Left-handed mode mirrors the cab and swaps the buttons between controllers.</p></section>
        <section><h3>Gamepad</h3>${plain([['Triggers','Forward and reverse'],['Left stick','Steer'],['Right stick','Lift and tilt'],['A','Brake'],['B','Recover'],['X','Horn'],['Y','Change view'],['LB / RB','Fine control / special'],['D-pad up / down','Reach']])}</section>
        <section><h3>Two operators, one keyboard</h3>${keys([['↑ ↓ ← →','Drive the second truck'],['I K','Raise and lower'],['J L','Tilt'],['Enter','Brake'],['/','Horn']])}<p class="note">Player one keeps <kbd>W A S D</kbd>, <kbd>Q E</kbd> and <kbd>R F</kbd>. A gamepad can take the second truck.</p></section>
      </div>
      <p class="note">This is a video game. It teaches nothing about operating a real forklift. <a href="${repository}" target="_blank" rel="noopener">Read the source</a></p>`;
  }

  // --- Builder -----------------------------------------------------------
  builder() {
    const {app}=this,p=app.profile,b=this.build;
    return `<header class="flex between wrap"><div><p class="eyebrow gold">Sandbox / Time stands still in here</p><h1 class="display">Builder</h1></div>${act('resume','Test it','play','primary','data-focus')}</header>
      <div class="builder"><div class="plan"><canvas id="plan" width="640" height="880" tabindex="0" aria-label="Floor plan. Click to choose a position, or use the arrow keys."></canvas><p class="note">Click the floor to aim, double-click to place. Arrow keys nudge.</p></div>
      <div class="tools-panel">
        <div class="parts" role="group" aria-label="Object">${parts.map((n,i)=>`<button data-do="part" data-value="${i}" aria-pressed="${b.value===i}">${n}</button>`).join('')}</div>
        <label class="field ${[0,9].includes(b.value)?'':'dim'}">Shipment<select data-set="cargo">${Object.entries(Object.groupBy(app.catalog.map((c,i)=>({...c,i})),c=>c.family)).map(([f,list])=>`<optgroup label="${escape(f)}">${list.map(c=>`<option value="${c.i}" ${c.i===b.id?'selected':''}>${escape(c.name)}, ${count(c.mass)} kg</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label class="field">Height<span class="slide"><input type="range" data-set="build-y" min="0" max="6.5" step=".1" value="${b.y}"><output>${b.y.toFixed(1)} m</output></span></label>
        <label class="field">Angle<span class="slide"><input type="range" data-set="build-yaw" min="0" max="345" step="15" value="${Math.round(b.yaw*180/Math.PI)}"><output>${Math.round(b.yaw*180/Math.PI)}°</output></span></label>
        <div class="flex wrap">${act('place','Place','plus','primary')}${act('undo','Undo','back')}${act('wipe','Clear floor','clean')}</div>
        <p class="note" id="built">${this.census()}</p>
        <div class="trim"><span>Floor</span>${segments('layout',['Stocked aisles','Empty hall'],Math.min(1,p.layout))}</div>
        <h3>Ruin it</h3><div class="parts">${disruptions.map(([n],i)=>`<button data-do="event" data-value="${i+1}">${escape(n)}</button>`).join('')}</div>
        <h3>Share it</h3><div class="flex wrap">${act('copy','Copy layout code','link')}</div>
        <label class="field">Load a code<input data-set="code" placeholder="Paste a layout code" autocomplete="off"></label>
      </div></div>`;
  }
  census() {
    let n=0;this.app.sim.map(()=>n++);
    return this.app.profile.workshop.length+' of 90 pieces, '+n+' objects in the building';
  }
  plan() {
    const c=$('#plan',this.root),b=this.build;if(!c)return;
    const draw=()=>drawMap(c,this.app.sim,b);
    const aim=e=>{Object.assign(b,mapPoint(c,e));draw()};
    c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);this.aiming=true;aim(e)};
    c.onpointermove=e=>{if(this.aiming)aim(e)};
    c.onpointerup=c.onpointercancel=()=>{this.aiming=false};
    c.ondblclick=()=>this.do('place');
    c.onkeydown=e=>{
      const step={ArrowLeft:[-.5,0],ArrowRight:[.5,0],ArrowUp:[0,-.5],ArrowDown:[0,.5]}[e.code];
      if(e.code==='Enter')this.do('place');
      else if(step){b.x=Math.max(-12.2,Math.min(12.2,b.x+step[0]));b.z=Math.max(-17.5,Math.min(17.5,b.z+step[1]));draw()}
      else return;
      e.preventDefault();e.stopPropagation();
    };
    draw();
  }
  // Blood answers each placement on the frame after it was asked for.
  signal(code) {
    const p=this.app.profile;
    if(code===1){const e=this.placing.shift();if(e){p.workshop.push(e);this.app.save()}}
    else if(code===2){this.placing.shift();this.app.flash('No room for that here. The floor holds 90 pieces.')}
    else if(code===3){p.workshop.pop();this.app.save()}
    if(this.visible&&this.tab==='builder'){
      drawMap($('#plan',this.root),this.app.sim,this.build);
      text($('#built',this.root),this.census());
    }
  }
  async rebuild() {
    const {app}=this;app.save();
    if(!await app.load({mode:9,site:app.selection.site,vehicle:app.selection.vehicle}))return;
    // The new floor is already part of this session, so the desk stays open.
    app.started=true;app.hud.open(app.sim,app.profile);app.hud.root.hidden=true;app.sim.view.cam=0;app.sim.view.yaw=0;
    this.show('builder');
  }

  // --- Input -------------------------------------------------------------
  input(el,done) {
    const {app}=this,p=app.profile,key=el.dataset.set;
    if(el.id==='import'&&done){this.restore(el.files[0]);return}
    if(!key)return;
    if(key==='vehicle'){app.selection.vehicle=+el.value;app.stale=true;return}
    if(key==='cargo'){this.build.id=+el.value;return}
    if(key==='build-y'||key==='build-yaw'){
      const v=+el.value;
      if(key==='build-y'){this.build.y=v;el.nextElementSibling.value=v.toFixed(1)+' m'}
      else {this.build.yaw=v*Math.PI/180;el.nextElementSibling.value=v+'°'}
      drawMap($('#plan',this.root),app.sim,this.build);return;
    }
    if(key==='code'){if(done&&el.value.trim())this.paste(el.value.trim());return}
    if(key==='paint'){if(done){p.paint=parseInt(el.value.slice(1),16);this.changed()}return}
    if(key==='operator'||key==='company'){
      if(!done)return;
      const fresh=decode({...p,version:1,[key]:el.value});
      p[key]=fresh[key];app.save();this.refresh();return;
    }
    p[key]=el.type==='checkbox'?el.checked:+el.value;
    const spec=settings.flatMap(x=>x[1]).find(x=>x[1]===key);
    if(el.type==='range')el.nextElementSibling.value=spec[7](p[key]);
    if(spec.at(-1)==='next')app.stale=true;
    if(key==='assist')app.sim.command('assist',+p.assist);
    app.applyProfile();
    if(done)app.save();
  }
  changed(){this.app.stale=true;this.app.save();this.refresh()}
  async restore(file) {
    try {
      const raw=JSON.parse(await file.text());
      if(raw?.version!==1)throw 0;
      this.app.profile=decode(raw);this.app.save();this.app.applyProfile();this.app.stale=true;
      this.app.selection.site=nextSite(this.app.profile);this.model=undefined;
      this.app.flash('Record imported. Welcome back, '+this.app.profile.operator+'.');
      this.refresh();
    } catch {this.app.flash('That file is not a Forklift Uncertified record.')}
  }
  paste(code) {
    try {
      const rows=JSON.parse(atob(code.replace(/-/g,'+').replace(/_/g,'/')));
      const workshop=rows.map(([value,id,x,y,z,yaw])=>({value,id,x,y,z,yaw}));
      const clean=decode({...empty(),workshop}).workshop;
      if(!clean.length)throw 0;
      this.app.profile.workshop=clean;this.rebuild();
      this.app.flash('Loaded '+clean.length+' pieces.');
    } catch {this.app.flash('That layout code is damaged. Ask for another copy.')}
  }

  do(what,el) {
    const {app}=this,p=app.profile,d=el?.dataset??{},v=+d.value;
    switch(what) {
      case 'tab':this.erasing=false;this.show(d.tab==='shifts'&&app.session?.receipt?app.sim.options.lesson?'graduate':'receipt':d.tab);break;
      case 'mode':
        app.selection.mode=+d.mode;
        if(+d.mode===0)app.selection.site=Math.min(app.selection.site,nextSite(p));
        app.stale=true;this.refresh();break;
      case 'site':app.selection.site=+d.site;app.stale=true;this.refresh();break;
      case 'lesson':app.begin({lesson:true});break;
      case 'start':app.begin(app.selection);break;
      case 'xr':app.enter();break;
      case 'resume':app.resume();break;
      case 'recover':app.sim.command('recover');app.resume();break;
      case 'reissue':app.sim.command('reissue');app.resume();break;
      case 'finish':app.finish();break;
      case 'retry':app.retry();break;
      case 'next':app.next();break;
      case 'leave':app.leave();break;
      case 'watch':if(app.live){app.resume();app.sim.command('replay')}else app.watch();break;
      case 'repair':
        if(repair(p,app.selection.mode,app.selection.site))this.changed();break;
      case 'model':this.model=+d.model;this.refresh();break;
      case 'buy':
        if(purchase(p,this.model,app.fleet)){app.selection.vehicle=this.model;app.sound.play('bell',.5);this.changed()}break;
      case 'upgrade':if(purchase(p,d.key,app.fleet)){app.sound.play('bell',.4,1.2);this.changed()}break;
      case 'paint':p.paint=v;this.changed();break;
      case 'pick':
        p[d.key]=v;
        if(d.key==='horn'){app.sound.horn=v;app.sound.play(['horn','duck','airhorn','bike'][v],.6)}
        if(d.key==='layout'){this.rebuild();break}
        this.changed();break;
      case 'past':this.past=p.history[+d.index];this.show('archive');break;
      case 'certificate':$('#paper',this.root).toBlob(b=>b&&download(b,safeFilename('Certificate-ish-'+p.operator)+'.png'),'image/png');break;
      case 'card':this.card();break;
      case 'export':download(new Blob([JSON.stringify(p,null,1)],{type:'application/json'}),'forklift-uncertified-record.json');break;
      case 'erase':
        if(!this.erasing){this.erasing=true;this.refresh();break}
        this.erasing=false;app.profile=empty();app.save();app.applyProfile();app.selection={mode:0,site:0,vehicle:0};app.stale=true;this.model=undefined;
        app.flash('Shredded. You never worked here.');this.show('company');break;
      case 'part':this.build.value=v;this.refresh();break;
      case 'place':{
        if(p.workshop.length+this.placing.length>=90){app.flash('The floor holds 90 pieces. Undo one first.');break}
        const e={...this.build};this.placing.push(e);app.sim.command('place',e.value,e);break;
      }
      case 'undo':if(p.workshop.length)app.sim.command('undo');break;
      case 'wipe':p.workshop=[];this.rebuild();break;
      case 'event':app.sim.command('event',0,{id:v});app.resume();break;
      case 'copy':{
        const r=n=>Math.round(n*100)/100;
        const code=btoa(JSON.stringify(p.workshop.map(e=>[e.value,e.id,r(e.x),r(e.y),r(e.z),r(e.yaw)]))).replace(/\+/g,'-').replace(/\//g,'_');
        if(!p.workshop.length)app.flash('Place something first.');
        else navigator.clipboard.writeText(code).then(()=>app.flash('Layout code copied'),()=>app.flash('The browser blocked the clipboard.'));
        break;
      }
    }
  }
  archive(){return this.receipt(this.past,true)}

  // A square image for people who were not there and will not believe it.
  async card() {
    const r=this.app.session.receipt,p=this.app.profile;
    const c=document.createElement('canvas');c.width=c.height=1080;
    const b=c.getContext('2d');
    b.fillStyle='#17191b';b.fillRect(0,0,1080,1080);
    const img=new Image();img.src='media/sites/'+pad(r.site)+'.webp';
    try{await img.decode();b.globalAlpha=.85;b.drawImage(img,0,0,1080,607);b.globalAlpha=1}catch{/* The card reads without the photo. */}
    const g=b.createLinearGradient(0,260,0,620);g.addColorStop(0,'#17191b00');g.addColorStop(1,'#17191b');b.fillStyle=g;b.fillRect(0,260,1080,360);
    b.fillStyle='#ffc524';b.fillRect(0,0,1080,16);
    b.font='400 46px Anton, sans-serif';b.fillText('FORKLIFT UNCERTIFIED',60,560);
    b.fillStyle='#fff';let size=88;do b.font='400 '+size--+'px Anton, sans-serif';while(b.measureText(r.summary.toUpperCase()).width>960);
    b.fillText(r.summary.toUpperCase(),60,662);
    b.fillStyle='#ff5264';size=150;do b.font='400 '+size--+'px Anton, sans-serif';while(b.measureText(usd(r.gross)).width>960);
    b.fillText(usd(r.gross),56,828);
    b.fillStyle='#d5d9dd';b.font='500 27px Plex, monospace';b.fillText('IN PROPERTY DAMAGE',60,874);
    b.fillText(r.best+'x chain   '+r.racks+' racks   '+r.broken+' broken   '+timecode(r.seconds),60,942);
    b.font='700 29px Archivo, sans-serif';b.fillStyle='#ffc524';b.fillText(p.operator+', '+jobTitle(p),60,1012,960);
    const blob=await new Promise(ok=>c.toBlob(ok,'image/png'));
    const file=new File([blob],'forklift-uncertified-report.png',{type:'image/png'});
    if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){
      try{await navigator.share({files:[file],title:'Forklift Uncertified',text:'My performance review came back.'});return}catch(e){if(e.name==='AbortError')return}
    }
    download(blob,file.name);
  }
}
