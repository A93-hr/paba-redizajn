/* ---------- Kartice računa ---------- */
const ACC_ACTIONS=[{a:'rename',l:'Promijeni naziv računa',i:'pencil'},{a:'email',l:'Promijeni e-mail za slanje izvadaka',i:'mail'},{a:'limits',l:'Limiti',i:'gauge'},{a:'fx',l:'Mjenjačnica (pokriće naloga)',i:'arrows-exchange'}];
// Štednja i kredit: umjesto limita i mjenjačnice nude uplatu
const DEP_ACTIONS=[ACC_ACTIONS[0],{a:'dep',l:'Uplata',i:'circle-plus'},ACC_ACTIONS[1]];
const menuHTML=a=>`<button class="ghost more" aria-label="Opcije računa ${a.name}" aria-haspopup="menu" aria-expanded="false"><i class="ti ti-dots" aria-hidden="true"></i></button><div class="card acc-menu" role="menu">${(isDepTarget(a)?DEP_ACTIONS:ACC_ACTIONS).map(x=>`<button role="menuitem" data-act="${x.a}"><i class="ti ti-${x.i}" aria-hidden="true"></i>${x.l}</button>`).join('')}</div>`;
const ibanHTML=a=>`<div class="ibanrow"><span class="iban">${a.iban}</span><button class="ghost copy" data-copy="${ibanRaw(a)}" aria-label="Kopiraj IBAN ${a.name}" title="Kopiraj IBAN"><i class="ti ti-copy" aria-hidden="true"></i></button></div>`;
function badgeHTML(a){
  if(a.blocked)return '<span class="badge b-rej">Blokiran</span>';
  if(a.type==='Kreditni')return '<span class="badge b-neu">Kredit</span>';
  if(a.bal<0)return '<span class="badge b-rej">U minusu</span>';
  return a.type!=='Transakcijski'?`<span class="badge b-neu">${a.type}</span>`:'';
}
function barHTML(a){
  if(a.blocked)return '<div class="bar" aria-hidden="true"><span style="width:100%;background:var(--border-2)"></span></div>';
  if(a.type==='Kreditni'){const p=Math.max(0,Math.min(100,(a.principal+a.bal)/a.principal*100));return `<div class="bar" aria-hidden="true"><span style="width:${p}%;background:var(--ok)"></span><span style="width:${100-p}%;background:var(--border-2)"></span></div>`;}
  if(a.bal<0){const u=Math.min(100,-a.bal/a.limit*100);return `<div class="bar" aria-hidden="true"><span style="width:${u}%;background:var(--danger)"></span><span style="width:${100-u}%;background:var(--border-2)"></span></div>`;}
  const lim=a.limit||0,res=a.res||0,T=a.bal+lim;
  if(!T)return '<div class="bar" aria-hidden="true"></div>';
  return `<div class="bar" aria-hidden="true"><span style="width:${a.bal/T*100}%;background:var(--text)"></span>${lim?`<span style="width:${Math.max(0,lim-res)/T*100}%;background:var(--border-2)"></span>`:''}${res?`<span style="width:${Math.min(res,T)/T*100}%;background:var(--warn)"></span>`:''}</div>`;
}
function legendHTML(a){
  const it=(c,t)=>`<span title="${t}"><i style="background:${c}"></i>${t}</span>`,p=[];
  if(a.blocked){p.push(it('var(--border-2)','Stanje '+nf.format(a.bal)));p.push(it('var(--danger)','Sredstva nedostupna'));}
  else if(a.type==='Kreditni'){p.push(it('var(--ok)','Otplaćeno '+nf.format(r2(a.principal+a.bal))));p.push(it('var(--border-2)','Glavnica '+nf.format(a.principal)));p.push(it('var(--text)',`Rata ${nf.format(a.rate)} · ${shortDate(a.due)}`));}
  else if(a.bal<0){p.push(it('var(--danger)','U minusu −'+nf.format(-a.bal)));p.push(it('var(--border-2)','Okvir '+nf.format(a.limit)));}
  else{p.push(it('var(--text)','Stanje '+nf.format(a.bal)));if(a.limit)p.push(it('var(--border-2)','Okvir '+nf.format(a.limit)));if(a.res)p.push(it('var(--warn)','Rezervirano −'+nf.format(a.res)));if(a.incoming)p.push(it('var(--ok)','Priljev u obradi +'+nf.format(a.incoming)));}
  return `<div class="legend">${p.join('')}</div>`;
}
function curHTML(a,cur){return a.fx?`<div class="curs" role="group" aria-label="Valuta">${[['EUR']].concat(a.fx).map(f=>`<button type="button" data-cur="${f[0]}" aria-pressed="${cur===f[0]}">${f[0]}</button>`).join('')}</div>`:'';}
function cardHTML(a){
  const cur=state.cur[a.id]||'EUR',f=cur!=='EUR'&&a.fx.find(x=>x[0]===cur);
  const loan=a.type==='Kreditni',big=f?`${nf.format(f[1])} ${cur}`:loan?money(-a.bal):money(a.avail);
  const body=f?`<div class="bar" aria-hidden="true"><span style="width:${f[1]?100:0}%;background:var(--text)"></span></div><div class="legend"><span><i style="background:var(--text)"></i>Stanje ${nf.format(f[1])} ${cur}</span><span>Devizni podračun</span></div>`:barHTML(a)+legendHTML(a);
  return `<div class="card acc" data-acc="${a.id}"><div class="nm"><button class="acc-sel" aria-pressed="${state.acc===a.id}">${a.name}</button>${badgeHTML(a)}</div>${ibanHTML(a)}<div class="big ${!f&&a.avail<0?'neg':''}">${big}</div><div class="cap">${loan?'preostali dug':'raspoloživo'}${f?' · '+cur+' podračun':''}</div>${body}${curHTML(a,cur)}${depBtn(a)}${menuHTML(a)}</div>`;
}
const depBtn=a=>isDepTarget(a)&&!a.blocked?`<button type="button" class="btn depbtn" data-dep="${a.id}" aria-label="Uplata na ${a.name}"><i class="ti ti-circle-plus" aria-hidden="true"></i>Uplata</button>`:'';
function heroHTML(a){
  const fx=a.fx?`<div class="hero-fx"><div class="sub" style="margin-bottom:4px">Devizni podračuni</div>${a.fx.map(f=>`<div class="fxr"><span>${f[0]}</span><span>${nf.format(f[1])}</span></div>`).join('')}<button class="btn" style="height:30px;margin-top:8px" data-toast="Konverzija valute (demo)"><i class="ti ti-arrows-exchange" aria-hidden="true"></i>Konvertiraj</button></div>`:'';
  return `<div class="card hero ${a.fx?'':'nofx'}" data-acc="${a.id}"><div style="min-width:0"><div class="nm"><span>${a.name}</span>${badgeHTML(a)}</div>${ibanHTML(a)}<div class="big ${a.avail<0?'neg':''}">${money(a.avail)}</div><div class="cap">raspoloživo</div>${barHTML(a)}${legendHTML(a)}</div>${fx}${menuHTML(a)}</div>`;
}

function fits(){const w=$('#accs').clientWidth||900;return Math.max(1,Math.floor((w+12)/262));}
const perView=()=>Math.min(3,fits(),accN());
function step(){const tr=$('#track');return tr&&tr.firstElementChild?tr.firstElementChild.getBoundingClientRect().width+12:1;}
let layoutKey='';
function renderAccounts(){
  const vis=visible(),box=$('#accs'),per=perView(),over=vis.length>per;
  const prevLeft=$('#track')?$('#track').scrollLeft:0;
  layoutKey=(accN()===1?'single':'car')+':'+per;
  $('#carCtl').innerHTML=accN()===1?'':`<span class="sub">${vis.length} računa · ukupno raspoloživo <b style="color:var(--text)">${money(totalAvail())}</b></span>`+(over?`<span class="sub" id="carCount" style="margin-left:8px" aria-live="polite"></span><button class="ghost" id="carPrev" aria-label="Prethodni računi"><i class="ti ti-chevron-left" aria-hidden="true"></i></button><button class="ghost" id="carNext" aria-label="Sljedeći računi"><i class="ti ti-chevron-right" aria-hidden="true"></i></button>`:'');
  if(accN()===1)box.innerHTML=heroHTML(vis[0]);
  else{
    box.innerHTML=`<div class="track" id="track" style="--per:${per}" ${over?'tabindex="0" role="region" aria-label="Računi, pomičite strelicama lijevo i desno"':''}>${vis.map(cardHTML).join('')}</div>`;
    $('#track').scrollLeft=prevLeft;updateCar();
  }
  $('#actTransfer').hidden=accN()===1;
  const selA=state.acc!=='all'&&acc(state.acc),dep=isDepTarget(selA);
  $('#newWrap').hidden=dep;$('#actSlip').hidden=dep;$('#actDeposit').hidden=!dep;
  if(dep)$('#actDeposit').innerHTML=`<i class="ti ti-circle-plus" aria-hidden="true"></i>Uplata na ${selA.type==='Kreditni'?'kredit':'štednju'}`;
  $('#pickWrap').hidden=accN()===1;
  $('#accPick b').textContent=state.acc==='all'?'Svi računi':acc(state.acc).name;
  $('#modeInfo').textContent=accN()===1?'Prikaz: jedan račun':over?`Prikaz: vrpca, vidljivo ${per} od ${vis.length}`:`Prikaz: kartice (${vis.length})`;
}
function updateCar(){
  const tr=$('#track'),cnt=$('#carCount');if(!tr||!cnt)return;
  const per=perView(),i=Math.round(tr.scrollLeft/step());
  cnt.textContent=`${i+1}–${Math.min(i+per,accN())} od ${accN()}`;
  $('#carPrev').setAttribute('aria-disabled',tr.scrollLeft<=2);
  $('#carNext').setAttribute('aria-disabled',tr.scrollLeft+tr.clientWidth>=tr.scrollWidth-2);
}
function scrollToIdx(i){const tr=$('#track');if(!tr)return;const max=accN()-perView();tr.scrollTo({left:Math.max(0,Math.min(i,max))*step(),behavior:'smooth'});}
function curIdx(){const tr=$('#track');return tr?Math.round(tr.scrollLeft/step()):0;}
function revealAcc(id){
  const tr=$('#track');if(!tr)return;
  const c=tr.querySelector(`[data-acc="${id}"]`);if(!c)return;
  const i=[...tr.children].indexOf(c),cur=curIdx();
  if(i<cur||i>=cur+perView())scrollToIdx(i);
}
function setAcc(id){state.acc=id;renderAccounts();renderList();if(id!=='all')revealAcc(id);}

let drag=null,dragEnd=0;
document.addEventListener('pointerdown',e=>{
  const tr=e.target.closest('#track');
  if(!tr||e.pointerType!=='mouse'||e.button!==0||e.target.closest('.more,.acc-menu,.ibanrow,.curs,.depbtn'))return;
  drag={tr,x:e.clientX,left:tr.scrollLeft,moved:false};
});
window.addEventListener('pointermove',e=>{
  if(!drag)return;const dx=e.clientX-drag.x;
  if(!drag.moved&&Math.abs(dx)<6)return;
  if(!drag.moved){drag.moved=true;drag.tr.classList.add('dragging');closeAccMenus();}
  drag.tr.scrollLeft=drag.left-dx;
});
window.addEventListener('pointerup',()=>{
  if(!drag)return;const d=drag;drag=null;if(!d.moved)return;
  dragEnd=Date.now();const i=Math.round(d.tr.scrollLeft/step());
  d.tr.classList.remove('dragging');scrollToIdx(i);
});
document.addEventListener('click',e=>{if(Date.now()-dragEnd<80){e.stopPropagation();e.preventDefault();}},true);
document.addEventListener('dragstart',e=>{if(e.target.closest&&e.target.closest('#track'))e.preventDefault();});
document.addEventListener('scroll',e=>{closeAccMenus();if(e.target.id==='track')updateCar();},true);
window.addEventListener('resize',closeAccMenus);

/* ---------- Odabir razdoblja ---------- */
const MSHORT=['Sij','Velj','Ožu','Tra','Svi','Lip','Srp','Kol','Ruj','Lis','Stu','Pro'];
const MPREF=['sij','vel','ozu','tra','svi','lip','srp','kol','ruj','lis','stu','pro'];
const EXAMPLES=['listopad','rujan-studeni','Q3 2025','2025','3.11.-20.11.','od 1.10.','zadnjih 45 dana'];
const cal={view:'months',y:2026,m:10,yv:2026,draft:{from:null,to:null},anchor:null,hover:null,cursor:TODAY,prev:null};
function presets(){
  const T=fromIso(TODAY),mon=addDays(TODAY,-((T.getDay()+6)%7));
  return [{l:'Danas',r:[TODAY,TODAY]},{l:'Jučer',r:[addDays(TODAY,-1),addDays(TODAY,-1)]},{l:'Ovaj tjedan',r:[mon,TODAY]},{l:'Prošli tjedan',r:[addDays(mon,-7),addDays(mon,-1)]},{l:'Zadnjih 30 dana',r:[addDays(TODAY,-29),TODAY]},{l:'Zadnja 3 mjeseca',r:[toIso(new Date(T.getFullYear(),T.getMonth()-3,T.getDate()+1,12)),TODAY]},{l:'Ova godina',r:[`${T.getFullYear()}-01-01`,TODAY]}];
}
function rangeLabel(f,t){
  const a=fromIso(f),b=fromIso(t);
  if(f===t)return `${a.getDate()}. ${a.getMonth()+1}. ${a.getFullYear()}.`;
  if(a.getFullYear()===b.getFullYear())return `${a.getDate()}. ${a.getMonth()+1}. – ${b.getDate()}. ${b.getMonth()+1}. ${b.getFullYear()}.`;
  return `${a.getDate()}. ${a.getMonth()+1}. ${a.getFullYear()}. – ${b.getDate()}. ${b.getMonth()+1}. ${b.getFullYear()}.`;
}
const dayCount=(f,t)=>Math.round((fromIso(t)-fromIso(f))/864e5)+1;
const dayWord=n=>n%10===1&&n%100!==11?'dan':'dana';
const norm=s=>s.toLowerCase().replace(/đ/g,'d').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[–—]/g,'-').replace(/\s+/g,' ').trim();
const monIdx=w=>MPREF.findIndex(p=>w.startsWith(p));
function mk(y,m,d){const dt=new Date(y,m-1,d,12);return dt.getMonth()===m-1&&dt.getDate()===d?toIso(dt):null;}
function datePart(p){const m=p.trim().match(/^(\d{1,2})[.\/](\d{1,2})(?:[.\/](\d{4})?)?\.?$/);return m?{d:+m[1],m:+m[2],y:m[3]?+m[3]:null}:null;}
function guessYear(p){const Y=+TODAY.slice(0,4),c=mk(Y,p.m,p.d);return c&&c>TODAY?Y-1:Y;}
function clampR(f,t){
  if(!f||!t)return{err:'Takav datum ne postoji.'};
  if(f>TODAY)return{err:'Razdoblje je u budućnosti.'};
  if(t>TODAY)t=TODAY;
  if(f>t)return{err:'Početak mora biti prije kraja.'};
  return{f,t};
}
function parseSmart(raw){
  const s=norm(raw);if(!s)return null;
  const T=fromIso(TODAY),Y=T.getFullYear();
  if(s==='danas')return{f:TODAY,t:TODAY};
  if(s==='jucer')return{f:addDays(TODAY,-1),t:addDays(TODAY,-1)};
  let m=s.match(/^(?:zadnj\w*|posljednj\w*)\s+(\d+)\s*([dtmg])/);
  if(m){
    const n=+m[1];if(!n)return{err:'Broj mora biti veći od nule.'};
    if(m[2]==='d')return clampR(addDays(TODAY,-(n-1)),TODAY);
    if(m[2]==='t')return clampR(addDays(TODAY,-(7*n-1)),TODAY);
    if(m[2]==='m')return clampR(toIso(new Date(Y,T.getMonth()-n,T.getDate()+1,12)),TODAY);
    return clampR(toIso(new Date(Y-n,T.getMonth(),T.getDate()+1,12)),TODAY);
  }
  m=s.match(/^[qk]\s*([1-4])(?:\s*[.\/-]?\s*(\d{4}))?$/)||s.match(/^([1-4])\.?\s*(?:kvartal|tromjesecje)\w*(?:\s+(\d{4}))?$/);
  if(m){const q=+m[1],y=m[2]?+m[2]:Y;return clampR(mk(y,q*3-2,1),lastDay(y,q*3-1));}
  if(/^\d{4}\.?$/.test(s)){const y=parseInt(s,10);return clampR(`${y}-01-01`,`${y}-12-31`);}
  m=s.match(/^([a-z]+)(?:\s+(\d{4})\.?)?(?:\s*-\s*([a-z]+)(?:\s+(\d{4})\.?)?)?$/);
  if(m&&monIdx(m[1])>=0){
    const a=monIdx(m[1]),b=m[3]!==undefined?monIdx(m[3]):a;
    if(b<0)return{err:'Ne prepoznajem drugi mjesec.'};
    let y2=m[4]?+m[4]:(m[2]&&!m[3]?+m[2]:null);
    if(y2===null)y2=b>T.getMonth()?Y-1:Y;
    const y1=m[2]?+m[2]:(a>b?y2-1:y2);
    return clampR(mk(y1,a+1,1),lastDay(y2,b));
  }
  m=s.match(/^od\s+(.+)$/);
  if(m){const p=datePart(m[1]);if(!p)return{err:'Ne prepoznajem datum.'};return clampR(mk(p.y||guessYear(p),p.m,p.d),TODAY);}
  const parts=s.split(/\s*-\s*|\s+do\s+/);
  if(parts.length<=2){
    const p1=datePart(parts[0]),p2=parts[1]!==undefined?datePart(parts[1]):null;
    if(p1&&(parts.length===1||p2)){
      if(!p2){const d=mk(p1.y||guessYear(p1),p1.m,p1.d);return clampR(d,d);}
      const y2=p2.y||guessYear(p2),y1=p1.y||((p1.m>p2.m||(p1.m===p2.m&&p1.d>p2.d))?y2-1:y2);
      return clampR(mk(y1,p1.m,p1.d),mk(y2,p2.m,p2.d));
    }
  }
  return{err:'Ne prepoznajem unos.'};
}
function updateRangeLbl(){
  const on=state.period==='custom';
  $('#rangeLbl').textContent=on?rangeLabel(state.from,state.to):'Razdoblje';
  $('#rangeBtn').classList.toggle('has',on);
  $('#rangeClear').hidden=!on;
  $('#rangeBtn').setAttribute('aria-label',on?'Razdoblje: '+rangeLabel(state.from,state.to)+'. Promijeni razdoblje':'Odaberi razdoblje');
}
function drawPresets(){$('#rpPresets').innerHTML=presets().map((p,i)=>`<button type="button" data-preset="${i}" aria-pressed="${cal.draft.from===p.r[0]&&cal.draft.to===p.r[1]}">${p.l}</button>`).join('');}
function drawMonths(){
  const y=cal.yv,Y=+TODAY.slice(0,4),{from,to}=cal.draft;
  $('#yTitle').textContent=y+'.';
  $('#yNext').setAttribute('aria-disabled',y>=Y);
  $('#yPrev').setAttribute('aria-disabled',y<=1990);
  const qs=[1,2,3,4].map(q=>{const f=`${y}-${pad(q*3-2)}-01`;let t=lastDay(y,q*3-1);if(t>TODAY)t=TODAY;return `<button type="button" data-q="${q}" ${f>TODAY?'aria-disabled="true"':''} aria-pressed="${from===f&&to===t}">Q${q}</button>`;}).join('');
  let yt=`${y}-12-31`;if(yt>TODAY)yt=TODAY;
  $('#qRow').innerHTML=qs+`<button type="button" data-q="y" aria-pressed="${from===`${y}-01-01`&&to===yt}">Cijela ${y}.</button>`;
  $('#mGrid').innerHTML=MSHORT.map((n,i)=>{
    const ym=`${y}-${pad(i+1)}`,f=ym+'-01';let l=lastDay(y,i);if(l>TODAY)l=TODAY;
    let cls='';
    if(from&&to){if(f>=from&&l<=to)cls='full';else if(f<=to&&l>=from)cls='part';}
    else if(from&&from>=f&&from<=l)cls='part';
    if(cal.anchor===ym)cls+=' anchor';
    const full=new Intl.DateTimeFormat('hr-HR',{month:'long',year:'numeric'}).format(fromIso(f));
    return `<button type="button" class="${cls}" data-mon="${ym}" ${f>TODAY?'aria-disabled="true"':''} aria-pressed="${cls.includes('full')}" aria-label="${full}">${n}</button>`;
  }).join('');
}
function drawCal(){
  const first=new Date(cal.y,cal.m,1,12),off=(first.getDay()+6)%7,start=toIso(new Date(cal.y,cal.m,1-off,12));
  const f=cal.draft.from,end=cal.draft.to||(f&&cal.hover&&cal.hover>=f?cal.hover:null);
  let html='';
  for(let i=0;i<42;i++){
    const s=addDays(start,i),d=fromIso(s),out=d.getMonth()!==cal.m,inR=f&&end&&s>=f&&s<=end,edge=s===f||(end&&s===end);
    html+=`<button type="button" class="day${out?' out':''}${inR?' in':''}${edge?' edge':''}${s===TODAY?' today':''}" data-day="${s}" tabindex="${s===cal.cursor?0:-1}" aria-pressed="${!!edge}" ${s>TODAY?'aria-disabled="true"':''} aria-label="${fmtLong(s)}">${d.getDate()}</button>`;
  }
  $('#calGrid').innerHTML=html;
  const t=new Intl.DateTimeFormat('hr-HR',{month:'long',year:'numeric'}).format(first);
  $('#calTitle').innerHTML=t[0].toUpperCase()+t.slice(1)+' <i class="ti ti-chevron-down" aria-hidden="true"></i>';
  const T=fromIso(TODAY);
  $('#calNext').setAttribute('aria-disabled',cal.y*12+cal.m>=T.getFullYear()*12+T.getMonth());
}
function drawSum(){
  const {from,to}=cal.draft,el=$('#rpSum');
  if(!from){el.textContent='Odaberite mjesec, kvartal ili dane.';return;}
  const t=to||from,n=dayCount(from,t);
  el.innerHTML=`<b style="color:var(--text)">${rangeLabel(from,t)}</b> · ${n} ${dayWord(n)}${cal.anchor?' · klik na drugi mjesec proširuje razdoblje':''}${!to?' · kliknite krajnji dan':''}`;
}
function preview(){const{from,to}=cal.draft;if(!from||!to)return;state.period='custom';state.from=from;state.to=to;setSeg('#periodSeg','custom');updateRangeLbl();renderList();}
function drawViews(){if(cal.view==='months')drawMonths();else drawCal();drawPresets();drawSum();preview();}
function setView(v){cal.view=v;setSeg('#rpTabs',v);$('#rpMonths').hidden=v!=='months';$('#rpDays').hidden=v!=='days';drawViews();}
function focusDraftEnd(){const e=cal.draft.to||cal.draft.from;if(!e)return;const d=fromIso(e);cal.y=d.getFullYear();cal.m=d.getMonth();cal.yv=cal.y;cal.cursor=e;}
function defaultHint(){$('#rpHint').className='rp-hint';$('#rpHint').innerHTML=EXAMPLES.map(x=>`<button type="button" class="ex" data-ex="${x}">${x}</button>`).join('');}
function clearSmart(){$('#rpSmart').value='';defaultHint();}
function openRange(){
  cal.prev={period:state.period,from:state.from,to:state.to};
  cal.draft=state.period==='custom'?{from:state.from,to:state.to}:{from:null,to:null};
  cal.anchor=null;cal.hover=null;cal.cursor=cal.draft.to||TODAY;
  const d=fromIso(cal.cursor);cal.y=d.getFullYear();cal.m=d.getMonth();cal.yv=cal.y;
  clearSmart();setView('months');
  $('#rangePop').classList.add('open');$('#rangeBtn').setAttribute('aria-expanded','true');
  $('#rpSmart').focus();
}
function closeRange(){$('#rangePop').classList.remove('open');$('#rangeBtn').setAttribute('aria-expanded','false');}
function applyRange(from,to){state.period='custom';state.from=from;state.to=to||from;setSeg('#periodSeg','custom');updateRangeLbl();closeRange();renderList();$('#rangeBtn').focus();}
function clearRange(){state.period='month';state.from=state.to=null;setSeg('#periodSeg','month');updateRangeLbl();closeRange();renderList();$('#rangeBtn').focus();}
function cancelRange(){const p=cal.prev||{period:'month',from:null,to:null};state.period=p.period;state.from=p.from;state.to=p.to;setSeg('#periodSeg',p.period);updateRangeLbl();closeRange();renderList();$('#rangeBtn').focus();}
function monthClick(ym){
  const y=+ym.slice(0,4),m0=+ym.slice(5)-1,f=ym+'-01';if(f>TODAY)return;
  let t=lastDay(y,m0);if(t>TODAY)t=TODAY;
  if(cal.anchor&&cal.anchor!==ym&&cal.draft.from){cal.draft={from:cal.draft.from<f?cal.draft.from:f,to:cal.draft.to>t?cal.draft.to:t};cal.anchor=null;}
  else{cal.draft={from:f,to:t};cal.anchor=ym;}
  clearSmart();drawViews();
}
function pickDay(s){
  if(s>TODAY)return;const d=cal.draft;
  if(!d.from||d.to){d.from=s;d.to=null;}else if(s<d.from)d.from=s;else d.to=s;
  cal.anchor=null;cal.cursor=s;cal.hover=null;clearSmart();drawViews();
  const b=$(`.day[data-day="${s}"]`);if(b)b.focus({preventScroll:true});
}
function smartPreview(){
  const r=parseSmart($('#rpSmart').value),h=$('#rpHint');
  if(!r){defaultHint();return;}
  if(r.err){h.className='rp-hint';h.textContent=r.err+' Primjeri: listopad, Q3 2025, 3.11.-20.11., zadnjih 45 dana.';return;}
  const n=dayCount(r.f,r.t);
  h.className='rp-hint ok';
  h.innerHTML=`<i class="ti ti-check" aria-hidden="true"></i> ${rangeLabel(r.f,r.t)} · ${n} ${dayWord(n)} · Enter za zatvaranje`;
  cal.draft={from:r.f,to:r.t};cal.anchor=null;focusDraftEnd();drawViews();
}
$('#rpSmart').addEventListener('input',smartPreview);
$('#rpSmart').addEventListener('keydown',e=>{
  if(e.key!=='Enter')return;e.preventDefault();
  const r=parseSmart(e.target.value);
  if(r&&!r.err)return applyRange(r.f,r.t);
  if(!r&&cal.draft.from)return applyRange(cal.draft.from,cal.draft.to);
  const h=$('#rpHint');h.className='rp-hint bad';
  h.textContent=(r?r.err+' ':'Upišite razdoblje. ')+'Primjeri: listopad, Q3 2025, 3.11.-20.11.';
});
$('#rangePop').addEventListener('click',e=>{
  const ex=e.target.closest('[data-ex]');if(ex){$('#rpSmart').value=ex.dataset.ex;smartPreview();$('#rpSmart').focus();return;}
  const p=e.target.closest('[data-preset]');if(p){const r=presets()[+p.dataset.preset].r;return applyRange(r[0],r[1]);}
  const tab=e.target.closest('#rpTabs [data-v]');if(tab){if(tab.dataset.v==='days')focusDraftEnd();return setView(tab.dataset.v);}
  const mon=e.target.closest('[data-mon]');if(mon)return monthClick(mon.dataset.mon);
  const q=e.target.closest('[data-q]');
  if(q){
    if(q.getAttribute('aria-disabled')==='true')return;
    const y=cal.yv;let f,t;
    if(q.dataset.q==='y'){f=`${y}-01-01`;t=`${y}-12-31`;}else{const n=+q.dataset.q;f=`${y}-${pad(n*3-2)}-01`;t=lastDay(y,n*3-1);}
    if(t>TODAY)t=TODAY;
    cal.draft={from:f,to:t};cal.anchor=null;clearSmart();return drawViews();
  }
  if(e.target.closest('#yPrev')){if(cal.yv>1990){cal.yv--;drawMonths();}return;}
  if(e.target.closest('#yNext')){if(cal.yv<+TODAY.slice(0,4)){cal.yv++;drawMonths();}return;}
  const day=e.target.closest('.day');if(day)return pickDay(day.dataset.day);
  if(e.target.closest('#calTitle')){cal.yv=cal.y;return setView('months');}
  if(e.target.closest('#calPrev')){cal.m--;if(cal.m<0){cal.m=11;cal.y--;}return drawCal();}
  if(e.target.closest('#calNext')){if($('#calNext').getAttribute('aria-disabled')==='true')return;cal.m++;if(cal.m>11){cal.m=0;cal.y++;}return drawCal();}
  if(e.target.closest('#rpCancel'))return cancelRange();
  if(e.target.closest('#rpApply')){
    const r=parseSmart($('#rpSmart').value);
    if(r&&!r.err)return applyRange(r.f,r.t);
    if(!cal.draft.from){closeRange();$('#rangeBtn').focus();return;}
    applyRange(cal.draft.from,cal.draft.to);
  }
});
$('#calGrid').addEventListener('mouseover',e=>{
  const b=e.target.closest('.day');
  if(!b||!cal.draft.from||cal.draft.to||cal.hover===b.dataset.day)return;
  cal.hover=b.dataset.day;drawCal();
});
$('#calGrid').addEventListener('keydown',e=>{
  const k={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];if(k===undefined)return;
  e.preventDefault();e.stopPropagation();
  let s=addDays(cal.cursor,k);if(s>TODAY)s=TODAY;
  cal.cursor=s;const d=fromIso(s);cal.y=d.getFullYear();cal.m=d.getMonth();drawCal();
  const b=$(`.day[data-day="${s}"]`);if(b)b.focus();
});
$('#rangeBtn').onclick=()=>{$('#rangePop').classList.contains('open')?closeRange():openRange();};
$('#rangeClear').onclick=clearRange;
document.querySelectorAll('#periodSeg button[data-v]:not(#rangeBtn)').forEach(b=>b.onclick=()=>{state.period=b.dataset.v;setSeg('#periodSeg',state.period);updateRangeLbl();closeRange();renderList();});

/* ---------- Tablica prometa ---------- */
const COLS=[{id:'time',l:'Vrijeme',w:84,min:0,opt:true},{id:'desc',l:'Opis'},{id:'cp',l:'Protustrana',w:230,min:860,opt:true},{id:'ref',l:'Poziv na broj',w:150,min:1150,opt:true},{id:'kind',l:'Vrsta',w:116,min:1000,opt:true},{id:'amt',l:'Iznos',w:140},{id:'bal',l:'Stanje nakon',w:140,min:940,opt:true},{id:'act',l:'Akcije',w:80}];
const colPref=JSON.parse(localStorage.getItem('cols')||'{}');
const userOn=c=>colPref[c.id]!==false;
function shownCols(){const w=$('#list').clientWidth||1200;return COLS.filter(c=>!c.opt||(userOn(c)&&w>=c.min));}
let colKey='';
function dayLabel(d){
  if(d===TODAY)return 'Danas';
  if(d===addDays(TODAY,-1))return 'Jučer';
  const s=new Intl.DateTimeFormat('hr-HR',{weekday:'long',day:'numeric',month:'long',year:d.slice(0,4)===TODAY.slice(0,4)?undefined:'numeric'}).format(fromIso(d));
  return (d>TODAY?'U najavi · ':'')+s[0].toUpperCase()+s.slice(1);
}
function periodRange(){
  const T=fromIso(TODAY);
  if(state.period==='7')return[addDays(TODAY,-6),TODAY];
  if(state.period==='month')return[TODAY.slice(0,8)+'01',TODAY];
  if(state.period==='prev'){const p=new Date(T.getFullYear(),T.getMonth()-1,1,12);return[toIso(p),lastDay(p.getFullYear(),p.getMonth())];}
  return[state.from,state.to];
}
function inPeriod(d){const[f,t]=periodRange();return d>=f&&d<=t;}
const periodText=()=>state.period==='custom'?rangeLabel(state.from,state.to):{'7':'Zadnjih 7 dana',month:'Ovaj mjesec',prev:'Prošli mjesec'}[state.period];
function filtered(){
  const q=state.q.trim().toLowerCase(),qn=q.replace(/\s/g,''),ids=visible().map(a=>a.id);
  return TX.filter(t=>{
    if(state.acc==='all'?!ids.includes(t.acc):t.acc!==state.acc)return false;
    if(state.type==='pend'){if(!OPEN_ST.includes(t.st))return false;if(t.st!=='sched'&&!inPeriod(t.d))return false;}
    else{if(t.st==='sched'||!inPeriod(t.d))return false;}
    if(state.type==='in'&&t.amt<=0)return false;
    if(state.type==='out'&&t.amt>=0)return false;
    if(q){
      const hay=(t.t+' '+t.cp+' '+(t.sub||'')+' '+(t.ref||'')+' '+t.kind+' '+ST[t.st][0]+' '+nf.format(Math.abs(t.amt))).toLowerCase();
      const ib=(t.iban||'').replace(/\s/g,'').toLowerCase();
      if(!hay.includes(q)&&!(qn.length>2&&ib.includes(qn)))return false;
    }
    return true;
  });
}
const cmpDesc=(a,b)=>(b.d+b.tm).localeCompare(a.d+a.tm)||b.id-a.id;
function thHTML(c){
  if(c.id==='amt'){const ic=state.sort==='desc'?'arrow-down':state.sort==='asc'?'arrow-up':'arrows-sort';return `<th class="num" aria-sort="${state.sort==='desc'?'descending':state.sort==='asc'?'ascending':'none'}"><button class="thsort" data-sort="amt" title="Sortiraj po iznosu">Iznos<i class="ti ti-${ic}" aria-hidden="true"></i></button></th>`;}
  if(c.id==='time')return `<th aria-sort="${state.sort?'none':'descending'}"><button class="thsort" data-sort="time" title="Sortiraj po vremenu">Vrijeme${state.sort?'':'<i class="ti ti-arrow-down" aria-hidden="true"></i>'}</button></th>`;
  if(c.id==='act')return '<th><span class="sr">Akcije</span></th>';
  return `<th class="${c.id==='bal'?'num':''}">${c.l}</th>`;
}
function cellHTML(id,t,x){
  switch(id){
    case 'time':return `<td class="mono muted">${x.flat?shortDate(t.d)+' ':''}${t.tm}${t.vd?`<div class="sub vd" title="Datum valute">valuta ${shortDate(t.vd)}</div>`:''}</td>`;
    case 'desc':{const sub=[t.sub,!x.has.cp?t.cp:'',x.flat&&!x.has.time?shortDate(t.d):'',x.showAcc?acc(t.acc).name:''].filter(Boolean).join(' · ');
      return `<td><div class="dwrap"><span class="ico"><i class="ti ti-${t.ic}" aria-hidden="true"></i></span><div class="dtxt"><div class="dtop"><span class="ttl">${t.t}</span>${t.st!=='ok'?`<span class="badge ${ST[t.st][1]}">${ST[t.st][0]}</span>`:''}</div>${sub?`<div class="sub">${sub}</div>`:''}</div></div></td>`;}
    case 'cp':return `<td title="${t.iban||''}"><div class="ttl" style="font-weight:400">${t.cp}</div>${t.iban?`<div class="sub mono">${t.iban}</div>`:''}</td>`;
    case 'ref':return `<td class="mono">${t.ref||'<span class="muted">—</span>'}</td>`;
    case 'kind':return `<td><span class="badge b-neu">${t.kind}</span></td>`;
    case 'amt':return `<td class="num"><div class="amt ${t.st==='rej'?'rej':t.st==='draft'||t.st==='sched'?'soft':t.amt>0?'in':''}">${eur(t.amt)}</div>${t.orig?`<div class="sub">${t.orig}</div>`:''}</td>`;
    case 'bal':return `<td class="num muted">${t.balAfter!=null?money(t.balAfter):'—'}</td>`;
    case 'act':return `<td class="c-act">${t.st==='draft'?`<button class="ghost ia" data-sign="${t.id}" aria-label="Potpiši nalog" title="Potpiši nalog"><i class="ti ti-signature" aria-hidden="true"></i></button>`:''}${canReuse(t)?`<button class="ghost ia" data-reuse="${t.id}" aria-label="Novi iz postojećeg" title="Novi iz postojećeg"><i class="ti ti-copy" aria-hidden="true"></i></button>`:''}<button class="ghost ia" data-pdf="${t.id}" aria-label="Potvrda o plaćanju (PDF)" title="Potvrda (PDF)"><i class="ti ti-file-type-pdf" aria-hidden="true"></i></button></td>`;
  }
  return '<td></td>';
}
function renderBanner(){
  const drafts=TX.filter(t=>t.st==='draft'&&isVisible(t.acc));
  $('#banner').hidden=!drafts.length;
  $('#bannerTxt').innerHTML=`<b>${drafts.length} ${plural(drafts.length,'nalog','naloga','naloga')}</b> ${drafts.length===1?'čeka':'čekaju'} vaš potpis · ukupno ${money(r2(drafts.reduce((s,t)=>s-t.amt,0)))} + naknade ${money(r2(drafts.reduce((s,t)=>s+(t.fee||0),0)))}`;
}
function renderList(){
  const rows=filtered(),live=rows.filter(t=>t.st==='ok'||t.st==='pend');
  const inn=live.filter(t=>t.amt>0).reduce((a,t)=>a+t.amt,0),out=live.filter(t=>t.amt<0).reduce((a,t)=>a+t.amt,0);
  $('#sum').innerHTML=`<span>${rows.length} ${plural(rows.length,'transakcija','transakcije','transakcija')}</span><span class="in">Priljevi ${eur(inn)}</span><span>Odljevi ${eur(out)}</span>`;
  $('#qClear').hidden=!state.q;
  renderBanner();
  const ids=new Set(rows.map(t=>t.id));
  [...state.picked].forEach(i=>{if(!ids.has(i))state.picked.delete(i);});
  const cols=shownCols();colKey=cols.map(c=>c.id).join();
  renderInsights(rows);
  if(!rows.length){
    const per=state.period==='custom'?` u razdoblju ${rangeLabel(state.from,state.to)}`:'';
    $('#list').innerHTML=`<div class="empty"><i class="ti ti-search" style="font-size:28px" aria-hidden="true"></i><p>Nema prometa${per} za odabrane filtere.</p><button class="btn" id="reset">Poništi filtere</button></div>`;
    updatePickUI();return;
  }
  const has={};cols.forEach(c=>has[c.id]=true);
  const x={flat:!!state.sort,has,showAcc:state.acc==='all'&&accN()>1},span=cols.length+1;
  const rowHTML=t=>`<tr class="trow ${state.sel===t.id?'selected':''}" tabindex="0" data-id="${t.id}"><td class="c-sel"><input type="checkbox" class="cb" data-pick="${t.id}" ${state.picked.has(t.id)?'checked':''} aria-label="Odaberi: ${t.t}"></td>${cols.map(c=>cellHTML(c.id,t,x)).join('')}</tr>`;
  let body='';
  if(state.sort)body=[...rows].sort((a,b)=>state.sort==='desc'?Math.abs(b.amt)-Math.abs(a.amt):Math.abs(a.amt)-Math.abs(b.amt)).map(rowHTML).join('');
  else{
    const groups={};rows.forEach(t=>(groups[t.d]=groups[t.d]||[]).push(t));
    body=Object.keys(groups).sort().reverse().map(d=>{
      const g=groups[d].sort(cmpDesc);
      const net=g.filter(t=>t.st==='ok'||t.st==='pend').reduce((s,t)=>s+t.amt,0);
      const last=state.acc!=='all'?g.find(t=>t.balAfter!=null):null;
      return `<tr class="grp"><th colspan="${span}" scope="colgroup"><div class="grpin"><span>${dayLabel(d)}</span><span>${d>TODAY?'':'neto '+eur(net)}${last?` · stanje na kraju dana <b>${money(last.balAfter)}</b>`:''}</span></div></th></tr>`+g.map(rowHTML).join('');
    }).join('');
  }
  $('#list').innerHTML=`<table class="tbl"><colgroup><col style="width:40px">${cols.map(c=>`<col${c.w?` style="width:${c.w}px"`:''}>`).join('')}</colgroup><thead><tr><th class="c-sel"><input type="checkbox" id="pickAll" aria-label="Odaberi sve prikazane"></th>${cols.map(thHTML).join('')}</tr></thead><tbody>${body}</tbody></table>`;
  updatePickUI();
}
function updatePickUI(){
  const ids=filtered().map(t=>t.id);
  document.querySelectorAll('.trow').forEach(r=>r.classList.toggle('picked',state.picked.has(+r.dataset.id)));
  const all=$('#pickAll'),k=ids.filter(i=>state.picked.has(i)).length;
  if(all){all.checked=k>0&&k===ids.length;all.indeterminate=k>0&&k<ids.length;}
  const tbl=$('.tbl');if(tbl)tbl.classList.toggle('picking',state.picked.size>0);
  const b=$('#bulk');
  if(!state.picked.size){b.hidden=true;b.innerHTML='';return;}
  const sum=TX.filter(t=>state.picked.has(t.id)&&(t.st==='ok'||t.st==='pend')).reduce((s,t)=>s+t.amt,0);
  const nd=TX.filter(t=>state.picked.has(t.id)&&t.st==='draft').length;
  b.hidden=false;
  b.innerHTML=`<span>Odabrano: <b>${state.picked.size}</b> · neto <b>${eur(sum)}</b></span><span style="margin-left:auto"></span>${nd?`<button class="btn primary" style="height:30px" id="bulkSign"><i class="ti ti-signature" aria-hidden="true"></i>Potpiši (${nd})</button>`:''}<button class="btn" style="height:30px" id="bulkXlsx"><i class="ti ti-file-spreadsheet" aria-hidden="true"></i>Excel</button><button class="btn" style="height:30px" id="bulkPdf"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>PDF potvrde</button><button class="ghost" style="height:30px" id="clearPick">Poništi odabir</button>`;
}
function drawColPop(){
  const w=$('#list').clientWidth||1200;
  $('#colPop').innerHTML=COLS.filter(c=>c.opt).map(c=>`<label><input type="checkbox" data-col="${c.id}" ${userOn(c)?'checked':''}>${c.l}${userOn(c)&&w<c.min?'<span class="sub">skriveno, uzak ekran</span>':''}</label>`).join('')+'<div class="sub" style="padding:6px 8px 2px;white-space:normal">Opis i iznos su uvijek prikazani. Na užim ekranima dio stupaca se skriva automatski.</div>';
}
function closeColPop(){$('#colPop').classList.remove('open');$('#colBtn').setAttribute('aria-expanded','false');}
function setQuery(v){state.q=v;$('#q').value=v;renderList();}
function showOpen(){state.type='pend';setSeg('#typeSeg','pend');renderList();}

/* ---------- Desni panel ---------- */
function topCp(rows,sign){
  const map={};
  rows.forEach(t=>{
    if(t.st!=='ok'||t.kind==='Interni'||t.kind==='Konverzija')return;
    if(sign>0?t.amt<=0:t.amt>=0)return;
    const k=t.cp;map[k]=map[k]||{cp:k,sum:0,n:0};map[k].sum+=Math.abs(t.amt);map[k].n++;
  });
  return Object.values(map).sort((a,b)=>b.sum-a.sum).slice(0,3);
}
function renderInsights(rows){
  const el=$('#insights');if(!el)return;
  rows=rows||filtered();
  const ctx=`${periodText()} · ${state.acc==='all'?'svi računi':acc(state.acc).name}${state.type!=='all'?' · '+{in:'priljevi',out:'odljevi',pend:'neizvršeni'}[state.type]:''}`;
  const block=(title,icon,list,sign)=>{
    const h=`<div class="ins-h"><i class="ti ti-${icon}" aria-hidden="true"></i>${title}</div>`;
    if(!list.length)return h+`<div class="sub" style="padding:4px 0 2px;white-space:normal">Nema ${sign>0?'uplata':'plaćanja'} za odabrane filtere.</div>`;
    const max=list[0].sum;
    return h+list.map(x=>`<button type="button" class="ins-row" data-cpf="${x.cp}" aria-pressed="${state.q===x.cp}" title="${state.q===x.cp?'Ukloni filter':'Prikaži samo promet: '+x.cp}"><span class="ins-top"><span class="ttl" style="font-weight:500">${x.cp}</span><span class="amt ${sign>0?'in':''}">${sign>0?'+':'−'}${nf.format(x.sum)} EUR</span></span><span class="ins-bar"><span style="width:${x.sum/max*100}%;background:${sign>0?'var(--ok)':'var(--text-2)'}"></span></span><span class="sub">${x.n} ${plural(x.n,'transakcija','transakcije','transakcija')}</span></button>`).join('');
  };
  el.innerHTML=`<h3>Najveći platitelji i primatelji</h3><div class="sub" style="margin:-6px 0 4px;white-space:normal">${ctx}</div>${block('Platitelji','arrow-down-left',topCp(rows,1),1)}${block('Primatelji','arrow-up-right',topCp(rows,-1),-1)}`;
}
function renderAsideDefault(){
  const drafts=TX.filter(t=>t.st==='draft'&&isVisible(t.acc)).sort(cmpDesc);
  const sched=TX.filter(t=>t.st==='sched'&&isVisible(t.acc)).sort((a,b)=>a.d.localeCompare(b.d));
  $('#aside').innerHTML=`<div class="card panel"><h3>Čeka potpis <span class="badge b-pend">${drafts.length}</span></h3>
    ${drafts.length?drafts.slice(0,3).map(t=>`<div class="li"><i class="ti ti-${t.ic}" aria-hidden="true"></i><span class="li-m"><span>${t.cp}</span>${vopBadge(t.vop)}</span><span class="r">${nf.format(-t.amt)} EUR</span></div>`).join(''):'<div class="sub">Nema nepotpisanih naloga.</div>'}
    ${drafts.length>3?`<div class="sub" style="padding-top:4px">i još ${drafts.length-3}</div>`:''}
    ${drafts.length?`<div class="sub" style="margin-top:8px;white-space:normal">Naknada ${money(feeFor('EUR'))} po nalogu · ukupno ${money(r2(drafts.reduce((s,t)=>s+(t.fee||0),0)))}</div><button class="btn primary" style="width:100%;justify-content:center;margin-top:8px" id="signAll"><i class="ti ti-signature" aria-hidden="true"></i>Potpiši sve (${drafts.length})</button>`:''}</div>
  <div class="card panel"><h3>Nalozi u najavi <span class="badge b-sched">${sched.length}</span></h3>
    ${sched.slice(0,3).map(t=>`<div class="li"><i class="ti ti-calendar" aria-hidden="true"></i>${shortDate(t.d)} · ${t.t}<span class="r">${nf.format(-t.amt)} EUR</span></div>`).join('')||'<div class="sub">Nema naloga u najavi.</div>'}
    <a href="#" class="morelink" id="allScheduled">Svi nalozi u najavi<i class="ti ti-arrow-right" aria-hidden="true"></i></a></div>
  <div class="card panel" id="insights"></div>`;
  $('#aside').classList.remove('detail');$('#aside').style.top='';
  renderInsights();
}
/* ---------- Detalji transakcije ---------- */
const VOP_INFO={'Potpuno podudaranje':['ok','circle-check','Naziv primatelja odgovara vlasniku IBAN-a.'],'Djelomično podudaranje':['warn','alert-circle','Naziv primatelja djelomično odgovara vlasniku IBAN-a.'],'Ne podudara se':['bad','alert-triangle','Naziv primatelja ne odgovara vlasniku IBAN-a. Plaćanje može završiti na pogrešnom računu.'],'Provjera nije dostupna':['warn','help-circle','Banka primatelja nije mogla provjeriti naziv. Provjerite podatke primatelja.']};
const DSEC_KEYS=['payer','payee','amount','vop','exec','audit'];
const NO_REUSE=['Naknada','Kamata','Konverzija','Interni','Kartica'];
const canReuse=t=>t.amt<0&&!!t.iban&&!NO_REUSE.includes(t.kind)&&!/vlastiti/.test(t.cp);
let openSecs=new Set();
try{openSecs=new Set(JSON.parse(localStorage.getItem('detailSecs')||'[]'));}catch(e){}
const saveSecs=()=>{try{localStorage.setItem('detailSecs',JSON.stringify([...openSecs]));}catch(e){}};
const dash='<span class="muted">—</span>';
const kvSec=rows=>`<dl class="kv kv-sec">${rows.map(([k,v])=>`<dt>${k}</dt><dd>${v===null||v===undefined||v===''?dash:v}</dd>`).join('')}</dl>`;
const fmtTs=ts=>`${dHR(ts.slice(0,10))}. ${ts.slice(11)}`;
const purposeTxt=c=>c?(PURPOSE[c]?`${c} · ${PURPOSE[c]}`:c):null;
function detailSections(t){
  const {payer,payee}=parties(t),bk=bankOf(payee.iban),out=t.amt<0,fx=!!t.orig;
  const ctry=c=>c?`${ctryName(c)} (${c})`:null;
  const secs=[];
  secs.push({k:'payer',title:'Platitelj',hint:payer.name,body:kvSec([['IBAN/račun',payer.iban],['Naziv',payer.name],['Adresa',addrOf(payer)],['Poštanski broj i grad',townOf(payer)],['Županija',payer.county],['Država',ctry(payer.ctry)],['Model i poziv na broj zaduženja',null],['Stvarni platitelj',null]])});
  secs.push({k:'payee',title:'Primatelj',hint:payee.name,body:kvSec([['IBAN/račun',payee.iban],['Naziv',payee.name],['Adresa',addrOf(payee)],['Grad',townOf(payee)],['Država',ctry(payee.ctry)],['SWIFT/BIC',bk.bic],['Banka primatelja',bk.name],['Model i poziv na broj odobrenja',t.ref],['Stvarni primatelj',null]])});
  const cover=out?money(r2(-t.amt+(t.fee||0))):null;
  secs.push({k:'amount',title:'Iznos i pokriće',hint:cover?'pokriće '+cover:money(Math.abs(t.amt)),body:kvSec([['Iznos naloga',money(Math.abs(t.amt))]].concat(fx?[['Originalni iznos i valuta',t.orig.replace('+','')]]:[],[['Tečaj',t.fx],['Naknada',t.fee!=null?money(t.fee):null],['Pokriće naloga',cover]]))
    +(t.st!=='ok'||fx?'<p class="dnote">Navedeni iznos pokrića transakcije je procjena u trenutku zadavanja naloga. Ovisno o raspoloživom pokriću u trenutku potpisa naloga, Banka će za pokriće teretiti transakcijski račun u skladu s odredbama Općih uvjeta.</p>':'')});
  if(t.vop){
    const vi=VOP_INFO[t.vop]||['warn','help-circle',''];
    const raw=(t.iban||'').replace(/\s/g,''),known=(KNOWN.find(([,i])=>i.replace(/\s/g,'')===raw)||[])[0];
    secs.push({k:'vop',title:'Provjera primatelja (VoP)',hint:t.vop,body:`<div class="vopres ${vi[0]}"><i class="ti ti-${vi[1]}" aria-hidden="true"></i><div><b>${t.vop}</b><div>${vi[2]}</div>${t.vop==='Djelomično podudaranje'&&known?`<div>Naziv na računu: ${esc(known)}</div>`:''}</div></div>`});
  }
  const un=entryOf(t);
  secs.push({k:'exec',title:'Izvršenje i dodatni podaci',hint:`${ST[t.st][0]} (${ST_CODE[t.st]})`,body:kvSec([
    ['Status naloga',`${ST[t.st][0]} (${ST_CODE[t.st]})`],['Broj naloga (IB)',txNo(t)],['Datum unosa',un?fmtTs(un.ts):null],
    ['Datum valute',t.st==='draft'?null:dHR(t.vd||t.d)+'.'],['Datum knjiženja',t.st==='ok'?`${dHR(t.d)}. ${t.tm}`:null],
    ['Način izvršenja',t.exec],['Troškovna opcija',fx?t.costOpt:null],['Šifra namjene',purposeTxt(t.purpose)],['Kategorija namjene',purposeTxt(t.purposeCat)],['Oznaka posla',null]
  ].concat(t.st==='rej'?[['Razlog odbijanja',t.why]]:[]))});
  const au=t.audit||[];
  secs.push({k:'audit',title:'Povijest naloga',hint:au.length?`${au.length} ${plural(au.length,'akcija','akcije','akcija')}`:'',body:au.length
    ?`<table class="audit"><thead><tr><th scope="col">Korisnik</th><th scope="col">Akcija</th><th scope="col">Vrijeme akcije</th></tr></thead><tbody>${au.map(x=>`<tr><td>${esc(x.u)}</td><td>${x.a}${x.file?`<div class="sub" style="white-space:normal">${esc(x.file)}</div>`:''}</td><td>${fmtTs(x.ts)}</td></tr>`).join('')}</tbody></table>`
    :`<div class="sub" style="white-space:normal">${t.amt>0?'Nalog je zadao platitelj; povijest naloga nije dostupna.':t.kind==='Kartica'?'Kartična transakcija; nalog nije zadan u internetskom bankarstvu.':'Stavku je knjižila Banka; povijest naloga nije dostupna.'}</div>`});
  return secs;
}
function renderDetail(t){
  const a=acc(t.acc),dt=new Intl.DateTimeFormat('hr-HR',{dateStyle:'long'});
  const vi=t.vop&&VOP_INFO[t.vop];
  const secs=detailSections(t);
  $('#aside').innerHTML=`<div class="card panel">
    <h3 class="dhead"><span>Detalji transakcije</span><button class="ghost" id="closeD" aria-label="Zatvori detalje"><i class="ti ti-x" aria-hidden="true"></i></button></h3>
    <div class="detail-amt" style="color:${t.amt>0&&t.st==='ok'?'var(--ok)':'inherit'}">${eur(t.amt)}</div>${t.orig?`<div class="sub">${t.orig}</div>`:''}
    <div class="dbadges"><span class="badge ${ST[t.st][1]}">${ST[t.st][0]}</span><span class="badge b-neu">${t.kind}</span>${t.vop?`<span class="badge ${vopCls(t.vop)} vopchip" title="Provjera primatelja (VoP)"><i class="ti ti-${vi?vi[1]:'help-circle'}" aria-hidden="true"></i>VoP: ${t.vop}</span>`:''}</div>
    ${t.why?`<div class="banner" style="background:var(--danger-bg);color:var(--danger);margin:12px 0 0"><i class="ti ti-alert-triangle" aria-hidden="true"></i>${t.why}</div>`:''}
    <dl class="kv">
      <dt>Referencija</dt><dd>${txNo(t)}</dd>
      <dt>Opis</dt><dd>${esc(t.desc||t.t)}${t.sub?'<br><span class="sub">'+t.sub+'</span>':''}</dd>
      <dt>${t.amt>0?'Platitelj':'Primatelj'}</dt><dd>${esc(t.cp)}${t.iban?'<br><span class="sub">'+t.iban+'</span>':''}</dd>
      ${t.st==='sched'?`<dt>Datum izvršenja</dt><dd>${dt.format(fromIso(t.d))}</dd>`:`<dt>Datum knjiženja</dt><dd>${t.st==='ok'?dt.format(fromIso(t.d))+', '+t.tm:'—'}</dd><dt>Datum valute</dt><dd>${t.st==='draft'?'—':dt.format(fromIso(t.vd||t.d))}</dd>`}
      <dt>Račun</dt><dd>${a.name}<br><span class="sub">${a.iban}</span></dd>
      ${t.balAfter!=null?`<dt>Stanje nakon</dt><dd>${money(t.balAfter)}</dd>`:''}
    </dl>
    <div class="dactions">
      ${t.st==='draft'?`<button class="btn primary" data-sign="${t.id}"><i class="ti ti-signature" aria-hidden="true"></i>Potpiši</button>`:''}
      ${canReuse(t)?`<button class="btn" data-reuse="${t.id}"><i class="ti ti-copy" aria-hidden="true"></i>Novi iz postojećeg</button>`:''}
      <button class="btn" data-pdf="${t.id}"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>Potvrda</button>
      <button class="btn btn-report" data-toast="Prijava problema (demo)" aria-label="Prijavi problem" title="Prijavi problem"><i class="ti ti-message-report" aria-hidden="true"></i><span class="lbl-r">Prijavi</span></button>
    </div>
    <div class="dsec-head"><span class="sub">Svi podaci naloga</span><button type="button" class="linkbtn" id="secAll"></button></div>
    <div class="dsecs">${secs.map(s=>`<details class="dsec" data-sec="${s.k}"${openSecs.has(s.k)?' open':''}><summary><span>${s.title}</span>${s.hint?`<span class="hint">${esc(s.hint)}</span>`:''}<i class="ti ti-chevron-down" aria-hidden="true"></i></summary><div class="dsec-body">${s.body}</div></details>`).join('')}</div>
  </div>`;
  $('#aside').classList.add('open','detail');
  if(lastDetail!==t.id){$('#aside').scrollTop=0;lastDetail=t.id;}
  syncSecAll();fitSticky();syncDrawer();
}
let lastDetail=null;
// Ladica (do 1280 px, panel nije prikvačen): pozadina, zaključan skrol stranice
const drawerMq=matchMedia('(max-width:1280px)');
const drawerMode=()=>drawerMq.matches&&document.body.dataset.aside!=='pin';
function syncDrawer(){
  const on=drawerMode()&&$('#aside').classList.contains('open');
  document.documentElement.classList.toggle('drawer-lock',on);
  $('#asideBack').hidden=!on;
}
drawerMq.addEventListener('change',syncDrawer);
function closeDetail(){
  const id=state.sel;select(null);
  const r=id&&document.querySelector(`.trow[data-id="${id}"]`);if(r)r.focus({preventScroll:true});
}
function syncSecAll(){
  const b=$('#secAll');if(!b)return;
  const ds=[...document.querySelectorAll('#aside details.dsec')],all=ds.length&&ds.every(d=>d.open);
  b.textContent=all?'Sažmi sve':'Proširi sve';b.setAttribute('aria-expanded',!!all);
}
// Sticky bez vlastitog scrolla: ako je panel viši od prozora, lijepi se donjim rubom
function fitSticky(){
  const a=$('#aside');a.style.top='';
  if(!a.classList.contains('detail')||getComputedStyle(a).position!=='sticky')return;
  const h=a.offsetHeight,room=innerHeight-16;
  if(h+76>room)a.style.top=Math.min(76,room-h)+'px';
}
$('#aside').addEventListener('toggle',e=>{
  const d=e.target;if(!d.matches||!d.matches('details.dsec'))return;
  d.open?openSecs.add(d.dataset.sec):openSecs.delete(d.dataset.sec);
  saveSecs();syncSecAll();fitSticky();
},true);
window.addEventListener('resize',fitSticky);
function toggleAllSecs(){
  const ds=[...document.querySelectorAll('#aside details.dsec')],open=!ds.every(d=>d.open);
  openSecs=new Set(open?DSEC_KEYS:[]);saveSecs();
  ds.forEach(d=>d.open=open);
}
function select(id){
  const had=document.activeElement&&document.activeElement.classList.contains('trow');
  state.sel=id;
  const t=TX.find(x=>x.id===id);
  if(t)renderDetail(t);else{renderAsideDefault();$('#aside').classList.remove('open');lastDetail=null;}
  syncDrawer();
  renderList();
  if(had&&id){const r=document.querySelector(`.trow[data-id="${id}"]`);if(r)r.focus({preventScroll:true});}
}
function setSeg(id,v){document.querySelectorAll(id+' button[data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===String(v)));}
function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('show');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('show'),2600);}

/* ---------- Modali: izvod i izvoz ---------- */
const lastFocus={};
// Redoslijed određuje koji modal zatvara Escape kad su dva otvorena (generator iznad uvoza)
const MODALS=['setDlg','stmtDlg','expDlg','payDlg','advDlg','impDlg','depDlg'];
function openModal(id,focusSel){lastFocus[id]=document.activeElement;$('#'+id).classList.add('open');setTimeout(()=>{const f=$(focusSel);if(f)f.focus();},0);}
function closeModal(id){
  $('#'+id).classList.remove('open');
  if(id==='payDlg'){sign=null;if(doneTxs){const t=doneTxs[0];doneTxs=null;focusTx(t.id);return;}}
  if(id==='depDlg'&&depDone){const t=depDone;depDone=null;focusTx(t.id);return;}
  if(id==='impDlg'&&imp&&imp.done){const t=imp.done[0];imp=null;if(t){focusTx(t.id);return;}}
  const f=lastFocus[id];if(f&&f.focus)f.focus();
}
const openModalId=()=>MODALS.find(id=>$('#'+id).classList.contains('open'));

function openStmt(){
  const [f,t]=periodRange(),accs=stmtAccounts();
  const n=accs.reduce((s,a)=>s+booked(a,f,t).length,0);
  $('#stmtInfo').innerHTML=`<b>${accs.length===1?accs[0].name+' · '+accs[0].iban:accs.length+' računa'}</b><br>Razdoblje: <b>${rangeLabel(f,t)}</b> (prema filteru prometa)<br>${n} ${plural(n,'izvršena transakcija','izvršene transakcije','izvršenih transakcija')}. Filteri vrste i pretrage ne primjenjuju se na izvod.`;
  $('#stmtErr').textContent='';
  openModal('stmtDlg','#stmtForm input[name=fmt]:checked');
}
$('#stmtForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const fmt=$('#stmtForm input[name=fmt]:checked').value,[f,t]=periodRange(),accs=stmtAccounts(),go=$('#stmtGo');
  go.disabled=true;
  try{
    if(fmt==='pdf'){toast('Pripremam PDF izvod…');await stmtPdf(accs,f,t);}
    else stmtCamt(accs,f,t);
    toast(fmt==='pdf'?'PDF izvod preuzet':'CAMT.053 preuzet');closeModal('stmtDlg');
  }catch(err){$('#stmtErr').textContent='Izvod nije generiran: '+err.message;}
  go.disabled=false;
});
$('#stmtCancel').onclick=()=>closeModal('stmtDlg');
$('#stmtDlg').addEventListener('click',e=>{if(e.target.id==='stmtDlg')closeModal('stmtDlg');});
$('#actStmt').onclick=openStmt;

function openExport(){
  const [f,t]=periodRange(),accs=stmtAccounts(),rows=filtered();
  const flt=[state.type!=='all'?{in:'samo priljevi',out:'samo odljevi',pend:'samo neizvršeni'}[state.type]:'',state.q?`pretraga „${state.q}”`:''].filter(Boolean);
  $('#expInfo').innerHTML=`<b>${accs.length===1?accs[0].name+' · '+accs[0].iban:accs.length+' računa'}</b><br>Razdoblje: <b>${rangeLabel(f,t)}</b> (prema filteru prometa)<br>${rows.length} ${plural(rows.length,'transakcija','transakcije','transakcija')} kao u prikazu prometa${flt.length?' · filteri: '+flt.join(', '):''}.`;
  $('#expErr').textContent='';
  openModal('expDlg','#expForm input[name=efmt]:checked');
}
$('#expForm').addEventListener('submit',e=>{
  e.preventDefault();
  const fmt=$('#expForm input[name=efmt]:checked').value,[f,t]=periodRange(),accs=stmtAccounts(),rows=filtered();
  try{
    if(fmt==='xlsx')makeXlsx(rows,f,t,accs,`promet_${f}_${t}.xlsx`);
    else makeCsv(rows,`promet_${f}_${t}.csv`);
    toast(fmt==='xlsx'?'Excel preuzet':'CSV preuzet');closeModal('expDlg');
  }catch(err){$('#expErr').textContent='Izvoz nije uspio: '+err.message;}
});
$('#expCancel').onclick=()=>closeModal('expDlg');
$('#expDlg').addEventListener('click',e=>{if(e.target.id==='expDlg')closeModal('expDlg');});
$('#actExport').onclick=openExport;

/* ---------- Novo plaćanje ---------- */
const RATES={EUR:1,USD:1.123107,GBP:0.8712,CZK:25.12,BAM:1.95583};
const KNOWN=Object.entries(CP).filter(([n])=>!/vlastiti/.test(n));
// Naknada za novi nalog prema mock tarifi (FEE u data.js); u pravoj aplikaciji vraća je core prije potpisa
const feeFor=cur=>cur==='EUR'?FEE.inst:FEE.fx;
const rateTxt=cur=>`1 EUR = ${String(RATES[cur]).replace('.',',')} ${cur}`;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let nextId=900000,nextNo=999600,sign=null,doneTxs=null;
$('#cpList').innerHTML=KNOWN.map(([n,i])=>`<option value="${i}" label="${n}"></option>`).join('');
$('#cpNames').innerHTML=KNOWN.map(([n])=>`<option value="${n}"></option>`).join('');
const fmtIban=s=>s.replace(/\s/g,'').toUpperCase().replace(/(.{4})/g,'$1 ').trim();
function ibanOk(s){
  s=s.replace(/\s/g,'').toUpperCase();
  if(KNOWN.some(([,i])=>i.replace(/\s/g,'')===s))return true;
  if(!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)||(s.startsWith('HR')&&s.length!==21))return false;
  let m=0;for(const ch of s.slice(4)+s.slice(0,4)){const v=/\d/.test(ch)?+ch:ch.charCodeAt(0)-55;m=(m*(v>9?100:10)+v)%97;}
  return m===1;
}
function parseAmt(s){s=String(s).trim().replace(/\s/g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');const n=+s;return isFinite(n)?r2(n):NaN;}

/* Provjera primatelja (VoP), mock: poznati IBAN-i iz CP */
function vopFor(iban,name){
  const raw=(iban||'').replace(/\s/g,'').toUpperCase();
  if(raw.length<15)return null;
  const k=KNOWN.find(([,i])=>i.replace(/\s/g,'')===raw);
  if(!k)return{cls:'warn',tag:'Provjera nije dostupna',txt:'Provjera primatelja nije dostupna za ovaj račun. Provjerite podatke prije potpisa.'};
  if(!name)return null;
  const a=norm(k[0]),b=norm(name);
  if(a===b)return{cls:'ok',tag:'Potpuno podudaranje',txt:'Provjera primatelja: naziv se podudara.'};
  if(a.startsWith(b)||b.startsWith(a.split(' ')[0]))return{cls:'warn',tag:'Djelomično podudaranje',txt:`Provjera primatelja: djelomično podudaranje. Naziv na računu: ${k[0]}`,sugg:k[0]};
  return{cls:'bad',tag:'Ne podudara se',txt:'Provjera primatelja: naziv se ne podudara s IBAN-om. Ako nastavite, plaćanje može završiti na pogrešnom računu.'};
}
const vopCls=tag=>tag==='Potpuno podudaranje'?'b-ok':tag==='Ne podudara se'?'b-rej':'b-pend';
const vopBadge=(tag,title)=>`<span class="badge ${vopCls(tag)}"${title?` title="${esc(title)}"`:''}>Provjera primatelja: ${tag||'nije provedena'}</span>`;
TX.forEach(t=>{if(t.st==='draft'){const v=vopFor(t.iban,t.cp);if(v)t.vop=v.tag;}});

function vopCheck(){
  const el=$('#pVop'),r=vopFor($('#pIban').value,$('#pName').value.trim());
  el.className='vop';el.innerHTML='';
  if(!r)return null;
  el.className='vop '+r.cls;
  el.innerHTML=`<i class="ti ti-${r.cls==='ok'?'circle-check':r.cls==='bad'?'alert-triangle':'info-circle'}" aria-hidden="true" style="font-size:16px"></i><span>${esc(r.txt)}${r.sugg?` <button type="button" class="linkbtn" data-sugg="${esc(r.sugg)}">Koristi točan naziv</button>`:''}</span>`;
  return r;
}
function updFee(){
  const a=acc($('#pFrom').value),el=$('#pFee');if(!a)return;
  const cur=$('#pCur').value,amt=parseAmt($('#pAmt').value),fee=feeFor(cur),fx=cur!=='EUR';
  if(!(amt>0)){el.className='feeline';el.innerHTML=`Naknada <b>${money(fee)}</b> po nalogu${fx?' u stranoj valuti':''} · raspoloživo ${money(a.avail)}`;return;}
  const eurAmt=r2(amt/RATES[cur]),tot=r2(eurAmt+fee),ap=fx?'≈ ':'',over=tot>a.avail;
  el.className='feeline'+(over?' bad':'');
  el.innerHTML=`${fx?`${ap}${money(eurAmt)} (${rateTxt(cur)}) · `:''}Naknada <b>${money(fee)}</b> · Ukupno terećenje <b>${ap}${money(tot)}</b>${over?` · premašuje raspoloživo ${money(a.avail)}`:''}`;
}
function openPay(){
  const accs=visible().filter(a=>!a.blocked&&!isDepTarget(a));
  $('#pFrom').innerHTML=accs.map(a=>`<option value="${a.id}">${a.name} · ${a.iban} · raspoloživo ${money(a.avail)}</option>`).join('');
  if(accs.some(a=>a.id===state.acc))$('#pFrom').value=state.acc;
  ['#pAmt','#pIban','#pName','#pCity','#pDesc'].forEach(s=>{$(s).value='';$(s).removeAttribute('aria-invalid');});
  $('#pCur').value='EUR';$('#pCountry').value='HR';$('#pErr').textContent='';$('#pVop').className='vop';$('#pVop').innerHTML='';
  $('#payForm').hidden=false;$('#signForm').hidden=true;$('#doneStep').hidden=true;doneTxs=null;sign=null;
  updFee();
  if($('#payDlg').classList.contains('open'))$('#pAmt').focus();else openModal('payDlg','#pAmt');
}
function openPayFrom(t){
  if(!t)return;
  openPay();
  if([...$('#pFrom').options].some(o=>o.value===t.acc))$('#pFrom').value=t.acc;
  const o=t.orig?t.orig.replace('+','').trim().split(' '):null,fx=o&&RATES[o[1]];
  $('#pCur').value=fx?o[1]:'EUR';$('#pAmt').value=fx?o[0]:nf.format(-t.amt);
  $('#pIban').value=t.iban;$('#pName').value=t.cp;$('#pCity').value=t.city||'';$('#pCountry').value=COUNTRIES[t.ctry]?t.ctry:'HR';$('#pDesc').value=t.t;
  vopCheck();updFee();
}
function fieldErr(sel,msg){$(sel).setAttribute('aria-invalid','true');$('#pErr').textContent=msg;$(sel).focus();return false;}
$('#pIban').addEventListener('change',()=>{
  const v=$('#pIban').value;if(v)$('#pIban').value=fmtIban(v);
  const k=KNOWN.find(([,i])=>i.replace(/\s/g,'')===v.replace(/\s/g,'').toUpperCase());
  if(k&&!$('#pName').value){$('#pName').value=k[0];if(CP_CITY[k[0]]&&!$('#pCity').value)$('#pCity').value=CP_CITY[k[0]];}
  vopCheck();
});
$('#pName').addEventListener('change',()=>{
  const n=$('#pName').value.trim();
  if(CP[n]&&!$('#pIban').value)$('#pIban').value=CP[n];
  if(CP_CITY[n]&&!$('#pCity').value)$('#pCity').value=CP_CITY[n];
  vopCheck();
});
['#pAmt','#pIban','#pName','#pCity','#pDesc'].forEach(s=>$(s).addEventListener('input',()=>{$(s).removeAttribute('aria-invalid');$('#pErr').textContent='';}));
$('#pAmt').addEventListener('input',updFee);
$('#pCur').addEventListener('change',updFee);
$('#pFrom').addEventListener('change',updFee);
$('#pVop').addEventListener('click',e=>{const b=e.target.closest('[data-sugg]');if(b){$('#pName').value=b.dataset.sugg;vopCheck();}});
$('#payForm').addEventListener('submit',e=>{
  e.preventDefault();
  const a=acc($('#pFrom').value),cur=$('#pCur').value,amt=parseAmt($('#pAmt').value),iban=fmtIban($('#pIban').value),name=$('#pName').value.trim(),desc=$('#pDesc').value.trim();
  if(!(amt>0))return fieldErr('#pAmt','Upišite iznos veći od nule.');
  const eurAmt=r2(amt/RATES[cur]),fee=feeFor(cur);
  if(r2(eurAmt+fee)>a.avail)return fieldErr('#pAmt',`Nedovoljno raspoloživih sredstava za iznos i naknadu (${money(fee)}). Raspoloživo: ${money(a.avail)}.`);
  if(!ibanOk(iban))return fieldErr('#pIban','IBAN nije ispravan. Provjerite znamenke.');
  if(iban.replace(/\s/g,'')===ibanRaw(a))return fieldErr('#pIban','IBAN primatelja jednak je računu platitelja. Za prijenos između vlastitih računa koristite „Prijenos”.');
  if(!name)return fieldErr('#pName','Upišite ime ili naziv primatelja.');
  if(!desc)return fieldErr('#pDesc','Upišite opis plaćanja.');
  startSign([{tx:null,acc:a.id,cp:name,iban,city:$('#pCity').value.trim(),ctry:$('#pCountry').value,desc,cur,amt,eur:eurAmt,kind:cur==='EUR'?'SEPA Inst':'Nacionalni',fee,vop:vopCheck(),entered:nowTs()}],'quick');
  $('#sResp').focus();
});
$('#pCancel').onclick=()=>closeModal('payDlg');

/* ---------- Potpis naloga (brzo plaćanje i postojeći nepotpisani nalozi) ---------- */
// Nalog s VoP "Ne podudara se" ulazi u potpis samo uz izričitu potvrdu korisnika
function startSign(orders,src){
  orders.forEach(o=>{o.on=!o.vop||o.vop.cls!=='bad';});
  sign={orders,src};doneTxs=null;
  const n=orders.length;
  $('#sTitle').textContent=n===1?'Potpis naloga':`Potpis naloga (${n})`;
  $('#sBack').textContent=src==='quick'?'Natrag':'Odustani';
  newChallenge();drawSign();
  $('#payForm').hidden=true;$('#doneStep').hidden=true;$('#signForm').hidden=false;
}
function openSignDrafts(list){
  list=list.filter(t=>t.st==='draft'&&isVisible(t.acc)).sort(cmpDesc);
  if(!list.length)return toast('Nema nepotpisanih naloga');
  const orders=list.map(t=>{
    const v=vopFor(t.iban,t.cp);if(v)t.vop=v.tag;
    const o=t.orig?t.orig.replace('+','').trim().split(' '):null;
    return{tx:t,acc:t.acc,cp:t.cp,iban:t.iban||'',desc:t.t,cur:o?o[1]:'EUR',amt:o?parseAmt(o[0]):-t.amt,eur:-t.amt,kind:o?t.kind:'SEPA Inst',fee:t.fee??feeFor('EUR'),vop:v};
  });
  startSign(orders,'drafts');
  if($('#payDlg').classList.contains('open'))$('#sResp').focus();else openModal('payDlg','#sResp');
}
const signAll=()=>openSignDrafts(TX.filter(t=>t.st==='draft'));
function makeChallenge(){
  const chal=Array.from({length:8},()=>Math.floor(Math.random()*10)).join('');
  return{chal,resp:chal.split('').map(d=>(+d*7+3)%10).join(''),txt:chal.slice(0,4)+' '+chal.slice(4)};
}
function checkResp(inp,err,expected){
  const bad=m=>{inp.setAttribute('aria-invalid','true');err.textContent=m;inp.focus();return false;};
  if(inp.value.length!==8)return bad('Odgovor tokena ima 8 znamenki.');
  if(inp.value!==expected)return bad('Neispravan odgovor tokena. Provjerite challenge i pokušajte ponovno.');
  return true;
}
function bindResp(inp,err){inp.addEventListener('input',()=>{inp.value=inp.value.replace(/\D/g,'');err.textContent='';inp.removeAttribute('aria-invalid');});}
function newChallenge(){
  const c=makeChallenge();sign.chal=c.chal;sign.resp=c.resp;
  $('#sChal').textContent=c.txt;
  $('#sResp').value='';$('#sResp').removeAttribute('aria-invalid');$('#sErr').textContent='';
}
const orderAmt=o=>o.cur==='EUR'?money(-o.amt):`−${nf.format(o.amt)} ${o.cur}`;
function drawSign(){
  const os=sign.orders,multi=os.length>1,on=os.filter(o=>o.on),accIds=[...new Set(os.map(o=>o.acc))];
  const a0=acc(accIds[0]);
  $('#sSum').innerHTML=accIds.length===1?`S računa <b style="color:var(--text)">${a0.name}</b> · ${a0.iban}`:`Nalozi s ${accIds.length} računa`;
  $('#sList').innerHTML=os.map((o,i)=>{
    const bad=o.vop&&o.vop.cls==='bad';
    return `<li class="so${o.on?'':' off'}">${multi?`<input type="checkbox" data-on="${i}" ${o.on?'checked':''} aria-label="Uključi u potpis: ${esc(o.cp)}">`:''}<div class="so-main">
      <div class="so-top"><span class="ttl">${esc(o.cp)}</span><span class="amt">${orderAmt(o)}</span></div>
      <div class="so-top sub"><span class="mono">${esc(o.iban)}</span>${o.cur!=='EUR'?`<span>≈ ${money(o.eur)}</span>`:''}</div>
      <div class="so-meta">${vopBadge(o.vop&&o.vop.tag,o.vop&&o.vop.txt)}<span>${esc(o.desc)}</span>${accIds.length>1?`<span>${acc(o.acc).name}</span>`:''}<span>Naknada ${money(o.fee)}</span></div>
      ${o.vop&&o.vop.cls==='warn'&&o.vop.sugg?`<div class="so-meta">Naziv na računu: ${esc(o.vop.sugg)}</div>`:''}
      ${bad?`<div class="so-warn"><i class="ti ti-alert-triangle" aria-hidden="true"></i><span>Naziv primatelja ne podudara se s IBAN-om. Plaćanje može završiti na pogrešnom računu.${multi?' Nalog je isključen; uključite ga samo ako ste sigurni.':''}</span></div>`:''}
      ${bad&&!multi?`<label class="so-ack"><input type="checkbox" data-on="${i}" ${o.on?'checked':''}>Razumijem rizik i želim potpisati unatoč neusklađenom nazivu</label>`:''}
    </div></li>`;
  }).join('');
  const fx=on.some(o=>o.cur!=='EUR')?'≈ ':'';
  const sumE=r2(on.reduce((s,o)=>s+o.eur,0)),sumF=r2(on.reduce((s,o)=>s+o.fee,0));
  const short=accIds.map(id=>{const a=acc(id),need=r2(on.filter(o=>o.acc===id).reduce((s,o)=>s+o.eur+o.fee,0));return need&&(a.blocked||need>a.avail)?{a,need}:null;}).find(Boolean);
  const notes=[];
  notes.push(on.length>1?'Nalozi se izvršavaju odmah nakon potpisa, u nekoliko sekundi.':'Nalog se izvršava odmah nakon potpisa, u nekoliko sekundi.');
  notes.push('Naknada se naplaćuje pri izvršenju naloga.');
  $('#sTot').innerHTML=`<div class="srow"><span>Iznos${multi?` · ${on.length} od ${os.length} ${plural(os.length,'naloga','naloga','naloga')}`:''}</span><b>${fx}${money(sumE)}</b></div>
    <div class="srow"><span>Naknade${on.length>1?` · ${on.length} × ${money(on[0].fee)}`:''}</span><b>${money(sumF)}</b></div>
    <div class="srow tot"><span>Ukupno terećenje</span><b>${fx}${money(r2(sumE+sumF))}</b></div>
    <div class="note">${notes.join(' ')}</div>
    ${short?`<div class="warnline">${short.a.blocked?`Račun ${short.a.name} je blokiran.`:`Nedovoljno raspoloživih sredstava na računu ${short.a.name}: potrebno ${money(short.need)}, raspoloživo ${money(short.a.avail)}.`}</div>`:''}`;
  sign.err=!on.length?(multi?'Odaberite barem jedan nalog.':'Potvrdite da želite potpisati nalog unatoč neusklađenom nazivu primatelja.'):short?(short.a.blocked?`Račun ${short.a.name} je blokiran.`:`Nedovoljno raspoloživih sredstava na računu ${short.a.name}.`):'';
  $('#sGo span').textContent=multi?`Potpiši (${on.length})`:'Potpiši';
}
$('#sList').addEventListener('change',e=>{
  const i=e.target.dataset.on;if(i===undefined)return;
  sign.orders[+i].on=e.target.checked;
  newChallenge();drawSign();
  const c=$(`#sList [data-on="${i}"]`);if(c)c.focus();
});
$('#sMock').onclick=()=>{if(sign){$('#sResp').value=sign.resp;$('#sResp').focus();}};
$('#sBack').onclick=()=>{if(sign&&sign.src==='quick'){$('#signForm').hidden=true;$('#payForm').hidden=false;$('#pAmt').focus();}else closeModal('payDlg');};
bindResp($('#sResp'),$('#sErr'));
$('#signForm').addEventListener('submit',e=>{
  e.preventDefault();
  if(sign.err){$('#sErr').textContent=sign.err;return;}
  if(!checkResp($('#sResp'),$('#sErr'),sign.resp))return;
  completeSign();
});
function completeSign(){
  const txs=sign.orders.filter(o=>o.on).map(o=>{
    const a=acc(o.acc);let t=o.tx;
    const signed={u:USER,a:'POTPIS',ts:nowTs()};
    if(t){Object.assign(t,{st:'pend',d:TODAY,tm:nowHM(),kind:o.kind,exec:o.kind==='SEPA Inst'?'Instant':'Standardno',fee:o.fee,vop:o.vop?o.vop.tag:t.vop});t.audit=(t.audit||[]).concat(signed);}
    else{
      t={id:nextId++,no:String(nextNo++),d:TODAY,tm:nowHM(),t:o.desc,cp:o.cp,iban:o.iban,city:o.city,ctry:o.ctry,kind:o.kind,amt:-o.eur,fee:o.fee,st:'pend',acc:o.acc,ic:'send',vop:o.vop?o.vop.tag:null,balAfter:null,
        exec:o.kind==='SEPA Inst'?'Instant':'Standardno',costOpt:o.cur!=='EUR'?'SHA':null,purpose:null,purposeCat:null,audit:[{u:USER,a:'UNOS',ts:o.entered},signed]};
      if(o.cur!=='EUR'){t.orig=`${nf.format(o.amt)} ${o.cur}`;t.fx=rateTxt(o.cur);}
      TX.push(t);
    }
    a.avail=r2(a.avail-o.eur-o.fee);a.res=r2((a.res||0)+o.eur+o.fee);
    return t;
  });
  const accIds=[...new Set(txs.map(t=>t.acc))];
  state.acc=accIds.length===1?accIds[0]:'all';state.period='month';state.type='all';state.q='';state.sort=null;$('#q').value='';
  setSeg('#periodSeg','month');setSeg('#typeSeg','all');updateRangeLbl();
  renderAccounts();if(accIds.length===1)revealAcc(accIds[0]);
  select(txs.length===1?txs[0].id:null);
  sign=null;doneTxs=txs;
  $('#signForm').hidden=true;$('#doneStep').hidden=false;renderDone();$('#dClose').focus();
  // Prezentacijski mock: svaki potpisani nalog izvršava se kao instant, jedan za drugim
  txs.forEach((t,i)=>setTimeout(()=>execute(t),2500+i*700));
}
// Izvršenje: terećenje iznosa i naknade, naknada se knjiži kao zasebna stavka
function execute(t){
  if(t.st!=='pend')return;
  const a=acc(t.acc),total=r2(-t.amt+(t.fee||0));
  t.st='ok';t.audit=(t.audit||[]).concat({u:USER,a:'IZVRŠENJE',ts:nowTs()});a.bal=r2(a.bal-total);a.res=r2(Math.max(0,(a.res||0)-total));
  if(t.fee)TX.push({id:nextId++,d:t.d,tm:t.tm,t:'Naknada za nalog',sub:'Nalog '+txNo(t),cp:'Partner banka',kind:'Naknada',amt:-t.fee,st:'ok',acc:t.acc,ic:'receipt',fee:null,exec:null,costOpt:null,purpose:null,purposeCat:null,audit:[]});
  computeBalances(a);
  renderAccounts();renderList();if(state.sel===t.id)renderDetail(t);else if(!state.sel)renderAsideDefault();
  if(doneTxs&&doneTxs.includes(t))renderDone();
  if(imp&&imp.done&&imp.done.includes(t))renderImpDone();
}
function renderDone(){
  const ts=doneTxs;if(!ts)return;
  const multi=ts.length>1,ok=ts.every(t=>t.st==='ok'),t0=ts[0];
  const sum=r2(ts.reduce((s,t)=>s-t.amt,0)),fees=r2(ts.reduce((s,t)=>s+(t.fee||0),0));
  const fx=ts.some(t=>t.orig)?'≈ ':'';
  $('#doneTitle').textContent=ok?(multi?'Nalozi izvršeni':'Plaćanje izvršeno'):(multi?`Potpisani nalozi: ${ts.length}`:'Nalog potpisan');
  $('#doneRef').innerHTML=multi?`${ts.length} ${plural(ts.length,'nalog','naloga','naloga')} · ukupno terećenje ${fx}${money(r2(sum+fees))}`:`Referencija ${txNo(t0)} · <span class="badge ${ST[t0.st][1]}">${ST[t0.st][0]}</span>`;
  $('#doneSteps').innerHTML=`<li class="done"><i class="ti ti-check" aria-hidden="true"></i>Potpisan</li><li class="${ok?'done':'active'}">${ok?'<i class="ti ti-check" aria-hidden="true"></i>':''}U obradi</li><li class="${ok?'done':''}">${ok?'<i class="ti ti-check" aria-hidden="true"></i>':''}Izvršen</li>`;
  $('#doneList').hidden=!multi;
  $('#doneList').innerHTML=multi?ts.map(t=>`<li class="so"><div class="so-main"><div class="so-top"><span class="ttl">${esc(t.cp)}</span><span class="amt">${t.orig?'−'+t.orig:money(t.amt)}</span></div><div class="so-meta"><span class="badge ${ST[t.st][1]}">${ST[t.st][0]}</span>${vopBadge(t.vop)}<span>Ref. ${txNo(t)}</span><span>Naknada ${money(t.fee||0)}</span></div></div></li>`).join(''):'';
  const status=ok?(multi?'Svi nalozi su izvršeni.':'Sredstva su na računu primatelja.'):(multi?'Izvršenje u tijeku, nalozi se izvršavaju jedan za drugim…':'Izvršenje za nekoliko sekundi…');
  $('#doneSum').innerHTML=(multi?'':`<b>${t0.orig||money(-t0.amt)}</b> → <b>${esc(t0.cp)}</b><br>${esc(t0.iban)} · ${esc(t0.t)}<br>`)+`Iznos ${fx}${money(sum)} · naknada ${money(fees)} · ukupno terećenje <b>${fx}${money(r2(sum+fees))}</b><br>${status}`;
  $('#dPdf span').textContent=multi?'Potvrde':'Potvrda';
}
function focusTx(id){const row=document.querySelector(`.trow[data-id="${id}"]`);if(row){row.scrollIntoView({block:'center',behavior:'smooth'});row.focus({preventScroll:true});}}
$('#dClose').onclick=()=>closeModal('payDlg');
$('#dNew').onclick=()=>openPay();
$('#dPdf').onclick=()=>{if(doneTxs)makeConfirmations(doneTxs.map(t=>t.id),true);};
function openAdv(){openModal('advDlg','#advClose');}
$('#advClose').onclick=()=>closeModal('advDlg');
$('#advToQuick').onclick=()=>{closeModal('advDlg');openPay();};
$('#advDlg').addEventListener('click',e=>{if(e.target.id==='advDlg')closeModal('advDlg');});
function closeNew(){$('#newMenu').classList.remove('open');$('#newBtn').setAttribute('aria-expanded','false');}
$('#newBtn').onclick=()=>{const m=$('#newMenu'),o=!m.classList.contains('open');m.classList.toggle('open',o);$('#newBtn').setAttribute('aria-expanded',o);if(o)m.querySelector('button').focus();};
$('#newMenu').addEventListener('click',e=>{const b=e.target.closest('[data-new]');if(!b)return;closeNew();const k=b.dataset.new;k==='quick'?openPay():k==='adv'?openAdv():openImport();});
$('#bannerBtn').onclick=showOpen;
$('#bannerSign').onclick=signAll;

/* ---------- Uvoz datoteke naloga (pain.001) ---------- */
let imp=null; // {file,res,sel:Set,noCover:Set,grpNoCover:Set,ch,done}
const payAccounts=()=>visible().filter(a=>!a.blocked&&!isDepTarget(a));
const impTxs=()=>imp.res.groups.flatMap(g=>g.txs);
const impGroupOk=g=>!imp.res.msgErr.length&&!g.err.length&&!imp.grpNoCover.has(g.i);
const IMP_STEPS=['','Odabir datoteke','Pregled i provjera','Potpis','Rezultat'];
function impStep(n){
  [1,2,3,4].forEach(i=>$('#impStep'+i).hidden=i!==n);
  $('#impStepLbl').textContent=`· korak ${n} od 4: ${IMP_STEPS[n]}`;
}
function openImport(){
  imp=null;$('#impFile').value='';$('#impErr1').textContent='';impStep(1);
  if($('#impDlg').classList.contains('open'))$('#impDrop').focus();else openModal('impDlg','#impDrop');
}
async function impLoadFile(f){
  if(!f)return;
  if(!/\.xml$/i.test(f.name)&&!/xml/.test(f.type)){$('#impErr1').textContent='Odaberite XML datoteku (.xml).';return;}
  if(f.size>5e6){$('#impErr1').textContent='Datoteka je prevelika (najviše 5 MB).';return;}
  try{impLoadText(await f.text(),f.name);}catch(e){$('#impErr1').textContent='Datoteku nije moguće pročitati.';}
}
function impLoadText(xml,name){
  const res=painParse(xml,name,{today:TODAY,accounts:payAccounts(),ibanOk,rates:RATES});
  imp={file:name,res,sel:new Set(),noCover:new Set(),grpNoCover:new Set(),ch:null,done:null};
  res.groups.forEach(g=>g.txs.forEach(t=>{
    t.fee=t.ccy==='EUR'?FEE.nat:FEE.fx;
    t.eur=RATES[t.ccy]?r2(t.amt/RATES[t.ccy]):0;
    if(t.ok)imp.sel.add(t.key);
  }));
  impCoverage(true);
  $('#impErr2').textContent='';
  drawImp();impStep(2);
  if(!$('#impDlg').classList.contains('open'))openModal('impDlg','#impHdr');
  setTimeout(()=>{$('#impHdr').focus();},0);
}
// Pokriće: skupno terećenje bez pokrića odbija grupu (pri učitavanju), inače se označavaju pojedinačni nalozi
function impCoverage(initial){
  imp.noCover.clear();
  const left={};payAccounts().forEach(a=>left[a.id]=a.avail);
  const need=t=>r2(t.eur+t.fee);
  imp.res.groups.forEach(g=>{
    if(!g.acc||!impGroupOk(g))return;
    const ok=g.txs.filter(t=>t.ok);
    if(g.batch&&initial){
      const sum=r2(ok.reduce((s,t)=>s+need(t),0));
      if(sum>left[g.acc.id]){imp.grpNoCover.add(g.i);ok.forEach(t=>imp.sel.delete(t.key));return;}
    }
    ok.forEach(t=>{
      if(!imp.sel.has(t.key))return;
      if(!g.batch&&need(t)>left[g.acc.id]){imp.noCover.add(t.key);imp.sel.delete(t.key);}
      else left[g.acc.id]=r2(left[g.acc.id]-need(t));
    });
  });
  imp.res.groups.forEach(g=>{if(g.acc&&impGroupOk(g)&&!g.batch)g.txs.forEach(t=>{if(t.ok&&!imp.sel.has(t.key)&&need(t)>left[g.acc.id])imp.noCover.add(t.key);});});
  imp.left=left;
}
const sumByCcy=list=>{const m={};list.forEach(t=>m[t.ccy]=r2((m[t.ccy]||0)+t.amt));return Object.entries(m).map(([c,v])=>`${nf.format(v)} ${c}`).join(' · ')||'0,00 EUR';};
const fmtDT=s=>s&&s.length>=19?`${dHR(s.slice(0,10))}. ${s.slice(11,19)}`:(s||'—');
function drawImp(){
  const R=imp.res,all=impTxs(),bad=all.filter(t=>!t.ok).length,rej=R.msgErr.length>0;
  const state=rej?'<span class="badge b-rej">Poruka odbijena</span>':bad?`<span class="badge b-pend">Neispravno ${bad} od ${all.length}</span>`:'<span class="badge b-ok">Sve ispravno</span>';
  const H=R.hdr;
  $('#impHdr').setAttribute('tabindex','-1');
  $('#impHdr').innerHTML=`<div class="imp-file"><i class="ti ti-file-code" aria-hidden="true"></i><b>${esc(imp.file)}</b>${state}</div>
    <dl class="kv kv-sec imp-kv"><dt>MsgId</dt><dd>${esc(H.msgId)||dash}</dd><dt>Datum kreiranja</dt><dd>${esc(fmtDT(H.creDtTm))}</dd><dt>Inicijator</dt><dd>${esc(H.initiator)||dash}</dd>
    <dt>Broj naloga</dt><dd>${esc(H.nb)||dash}${H.count!=null&&String(H.count)!==H.nb?` <span class="sub">(u poruci ${H.count})</span>`:''}</dd><dt>Kontrolni zbroj</dt><dd>${H.sum!=null&&isFinite(+H.sum)?nf.format(+H.sum):esc(H.sum)||dash}</dd></dl>
    ${R.warn.map(w=>`<div class="pwarn"><i class="ti ti-info-circle" aria-hidden="true"></i>${esc(w)}</div>`).join('')}
    ${rej?`<div class="perr" role="alert"><b>Odbija se cijela poruka:</b><ul>${R.msgErr.map(e=>`<li>${e.f?`<span class="fno">${e.f}</span> `:''}${esc(e.m)}</li>`).join('')}</ul></div>`:''}`;
  $('#impGroups').innerHTML=R.groups.map(g=>{
    const gok=impGroupOk(g),valid=g.txs.filter(t=>t.ok),selN=valid.filter(t=>imp.sel.has(t.key)).length;
    const chrg=g.chrg?`${g.chrg} (${CHRG_MAP[g.chrg]||'?'})`:g.txs.some(t=>t.chrg)?'na razini naloga':'—';
    return `<section class="pgrp${gok?'':' rej'}" aria-labelledby="pg${g.i}">
      <div class="pgrp-h"><h4 id="pg${g.i}"><span class="badge ${g.label==='SEPA'?'b-sched':'b-neu'}">${g.label}</span><span class="mono">${esc(g.id)||'—'}</span></h4>
        <div class="pmeta"><span>Račun: <b>${g.acc?`${g.acc.name}</b> · ${g.acc.iban}`:`—</b> ${esc(g.dbtrIban||'')}`}</span><span>Datum izvršenja: <b>${painIsDate(g.reqDate)?dHR(g.reqDate)+'.':esc(g.reqDate)||'—'}</b>${g.reqDate>TODAY?' <span class="badge b-sched">u najavi</span>':''}</span><span>Troškovna opcija: <b>${chrg}</b></span><span>${g.txs.length} ${plural(g.txs.length,'nalog','naloga','naloga')} · <b>${sumByCcy(g.txs)}</b></span><span>Terećenje: <b>${g.batch?'skupno':'pojedinačno'}</b></span>${g.ctgy?`<span>Kategorija: <b>${esc(g.ctgy)}</b></span>`:''}</div></div>
      ${g.err.length?`<div class="perr"><b>Odbija se cijela grupa:</b><ul>${g.err.map(e=>`<li><span class="fno">${e.f}</span> ${esc(e.m)}</li>`).join('')}</ul></div>`:''}
      ${imp.grpNoCover.has(g.i)?`<div class="perr"><b>Odbija se cijela grupa:</b> skupno terećenje, a na računu ${g.acc.name} nema dovoljno raspoloživih sredstava (${money(g.acc.avail)}) za sve naloge i naknade.</div>`:''}
      ${g.notes.map(n=>`<div class="pwarn"><i class="ti ti-info-circle" aria-hidden="true"></i>${esc(n)}</div>`).join('')}
      <div class="ptbl-wrap"><table class="ptbl"><thead><tr><th class="c-sel"><input type="checkbox" data-pgall="${g.i}" ${valid.length&&gok?'':'disabled'} ${selN&&selN===valid.length?'checked':''} aria-label="Označi sve ispravne naloge u grupi ${esc(g.id||'')}"></th><th>Primatelj</th><th>IBAN</th><th class="num">Iznos</th><th>Poziv na broj</th><th>Opis</th><th>Provjera</th></tr></thead><tbody>
      ${g.txs.map(t=>{
        const id=`ptx-${g.i}-${t.j}`,nc=imp.noCover.has(t.key),can=t.ok&&gok;
        const st=!t.ok?`<span class="badge b-rej">${t.err.length?'Greška':'Odbijen'}</span>${t.err.length?`<ul class="perrs">${t.err.map(e=>`<li><span class="fno">${e.f}</span> ${esc(e.m)}</li>`).join('')}</ul>`:`<div class="sub">${rej?'odbijena poruka':'odbijena grupa'}</div>`}`
          :nc?`<span class="badge b-pend">Nema pokrića</span><div class="sub" style="white-space:normal">Raspoloživo na računu nije dovoljno za iznos i naknadu.</div>`
          :`<span class="badge b-ok">Ispravan</span>${t.notes.map(n=>`<div class="sub" style="white-space:normal">${esc(n)}</div>`).join('')}`;
        return `<tr class="${can?'':'bad'}${imp.sel.has(t.key)?' picked':''}"><td class="c-sel"><input type="checkbox" data-ptx="${t.key}" ${can?'':'disabled'} ${imp.sel.has(t.key)?'checked':''} aria-label="Označi nalog: ${esc(t.name||'bez naziva')}" aria-describedby="${id}"></td>
          <td><div class="ttl">${esc(t.name)||dash}</div>${t.town?`<div class="sub">${esc(t.town)}${t.ctry?', '+esc(t.ctry):''}</div>`:''}</td>
          <td class="mono">${t.iban?fmtIban(t.iban):esc(t.othr)||dash}</td>
          <td class="num"><span class="amt">${esc(t.amtRaw)&&isFinite(t.amt)&&t.amtRaw?nf.format(t.amt):esc(t.amtRaw)||'—'} ${esc(t.ccy)||''}</span>${t.ccy&&t.ccy!=='EUR'&&t.eur?`<div class="sub">≈ ${money(t.eur)}</div>`:''}</td>
          <td class="mono">${esc(t.refDisp)||dash}</td>
          <td>${esc(t.desc)||dash}</td>
          <td id="${id}">${st}</td></tr>`;
      }).join('')}</tbody></table></div></section>`;
  }).join('');
  drawImpTot();
}
function impSelected(){return impTxs().filter(t=>imp.sel.has(t.key));}
function drawImpTot(){
  const sel=impSelected(),fees=r2(sel.reduce((s,t)=>s+t.fee,0));
  const byAcc={};imp.res.groups.forEach(g=>g.txs.forEach(t=>{if(imp.sel.has(t.key)){byAcc[g.acc.id]=r2((byAcc[g.acc.id]||0)+t.eur+t.fee);}}));
  $('#impTot').innerHTML=`<div class="srow tot"><span>Označeno: <b style="color:var(--text)">${sel.length}</b> ${plural(sel.length,'nalog','naloga','naloga')}</span><b>${sel.length?sumByCcy(sel):'—'}</b></div>
    <div class="srow"><span>Naknade</span><b>${money(fees)}</b></div>
    ${Object.entries(byAcc).map(([id,need])=>{const a=acc(id);return `<div class="srow"><span>Pokriće · ${a.name}: potrebno ${money(need)} (s naknadama)</span><b class="${need>a.avail?'neg':''}">raspoloživo ${money(a.avail)}</b></div>`;}).join('')}`;
}
$('#impGroups').addEventListener('change',e=>{
  const el=e.target;let focusSel=null;
  if(el.dataset.ptx!==undefined){el.checked?imp.sel.add(el.dataset.ptx):imp.sel.delete(el.dataset.ptx);focusSel=`[data-ptx="${el.dataset.ptx}"]`;}
  else if(el.dataset.pgall!==undefined){const g=imp.res.groups[+el.dataset.pgall];g.txs.filter(t=>t.ok).forEach(t=>el.checked?imp.sel.add(t.key):imp.sel.delete(t.key));focusSel=`[data-pgall="${el.dataset.pgall}"]`;}
  else return;
  impCoverage(false);$('#impErr2').textContent='';drawImp();
  const f=$('#impGroups '+focusSel);if(f)f.focus();
});
const impDrop=$('#impDrop');
impDrop.addEventListener('click',()=>$('#impFile').click());
impDrop.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#impFile').click();}});
['dragenter','dragover'].forEach(ev=>impDrop.addEventListener(ev,e=>{e.preventDefault();impDrop.classList.add('over');}));
['dragleave','drop'].forEach(ev=>impDrop.addEventListener(ev,()=>impDrop.classList.remove('over')));
impDrop.addEventListener('drop',e=>{e.preventDefault();impLoadFile(e.dataTransfer.files[0]);});
$('#impFile').addEventListener('change',e=>impLoadFile(e.target.files[0]));
$('#impSample').onclick=()=>openSettings(true);
$('#impCancel1').onclick=$('#impCancel2').onclick=()=>closeModal('impDlg');
$('#impSave').onclick=()=>{if(!impSelected().length){$('#impErr2').textContent='Označite barem jedan ispravan nalog.';return;}impCommit(false);};
$('#impSign').onclick=()=>{
  const sel=impSelected();if(!sel.length){$('#impErr2').textContent='Označite barem jedan ispravan nalog.';return;}
  const fees=r2(sel.reduce((s,t)=>s+t.fee,0)),gs=imp.res.groups.filter(g=>g.txs.some(t=>imp.sel.has(t.key)));
  const accs=[...new Set(gs.map(g=>g.acc.name))];
  const nToday=sel.filter(t=>t.sepa&&imp.res.groups[t.g].reqDate<=TODAY).length,nFut=sel.filter(t=>imp.res.groups[t.g].reqDate>TODAY).length,nNon=sel.filter(t=>!t.sepa&&imp.res.groups[t.g].reqDate<=TODAY).length;
  $('#impSignSum').innerHTML=`Potpisujete <b>${sel.length}</b> ${plural(sel.length,'nalog','naloga','naloga')} iz datoteke <b>${esc(imp.file)}</b><br>Iznos: <b>${sumByCcy(sel)}</b> · naknade <b>${money(fees)}</b><br>S ${accs.length===1?'računa':'računa:'} ${accs.join(', ')}<br>${[nToday?`${nToday} SEPA s današnjim datumom izvršava se odmah`:'',nFut?`${nFut} s budućim datumom ide u najavu`:'',nNon?`${nNon} non SEPA ostaje u obradi`:''].filter(Boolean).join(' · ')}`;
  imp.ch=makeChallenge();
  $('#impChal').textContent=imp.ch.txt;$('#impResp').value='';$('#impResp').removeAttribute('aria-invalid');$('#impErr3').textContent='';
  impStep(3);$('#impResp').focus();
};
bindResp($('#impResp'),$('#impErr3'));
$('#impMock').onclick=()=>{if(imp&&imp.ch){$('#impResp').value=imp.ch.resp;$('#impResp').focus();}};
$('#impBack3').onclick=()=>{impStep(2);$('#impSign').focus();};
$('#impStep3').addEventListener('submit',e=>{e.preventDefault();if(checkResp($('#impResp'),$('#impErr3'),imp.ch.resp))impCommit(true);});
function impCommit(signed){
  const ts=nowTs(),out=[];
  imp.res.groups.forEach(g=>g.txs.forEach(p=>{
    if(!imp.sel.has(p.key))return;
    const a=g.acc,fx=p.ccy!=='EUR',future=g.reqDate>TODAY;
    const kind=p.sepa?(p.nat?'Nacionalni':'SEPA'):(fx?'Devizni':'Nacionalni');
    const st=!signed?'draft':future?'sched':'pend';
    const audit=[{u:USER,a:'UVOZ DATOTEKE',ts,file:imp.file}];
    if(signed)audit.push({u:USER,a:'POTPIS',ts:nowTs()});
    const t={id:nextId++,no:String(nextNo++),d:st==='sched'?g.reqDate:TODAY,tm:st==='sched'?'08:00':nowHM(),t:p.desc||'Nalog iz datoteke',cp:p.name,
      iban:p.iban?fmtIban(p.iban):p.othr,city:p.town||undefined,ctry:p.ctry||undefined,ref:p.refDisp||undefined,kind,amt:-p.eur,fee:p.fee,st,acc:a.id,ic:'file-import',
      exec:'Standardno',costOpt:p.costOpt,purpose:p.purp||null,purposeCat:p.ctgy||null,audit,balAfter:null,src:imp.file,reqDate:g.reqDate,sepa:p.sepa};
    if(fx){t.orig=`${nf.format(p.amt)} ${p.ccy}`;t.fx=rateTxt(p.ccy);}
    const v=p.iban&&vopFor(p.iban,p.name);if(v)t.vop=v.tag;
    TX.push(t);
    if(st==='pend'){a.avail=r2(a.avail-p.eur-p.fee);a.res=r2((a.res||0)+p.eur+p.fee);}
    out.push(t);
  }));
  const accIds=[...new Set(out.map(t=>t.acc))];
  state.acc=accIds.length===1?accIds[0]:'all';state.period='month';state.type='all';state.q='';state.sort=null;$('#q').value='';
  setSeg('#periodSeg','month');setSeg('#typeSeg','all');updateRangeLbl();
  renderAccounts();if(accIds.length===1)revealAcc(accIds[0]);
  select(null);
  imp.done=out;impStep(4);renderImpDone();$('#impClose').focus();
  out.filter(t=>t.st==='pend'&&t.sepa).forEach((t,i)=>setTimeout(()=>execute(t),2500+i*500));
}
function renderImpDone(){
  if(!imp||!imp.done)return;
  const ts=imp.done,signed=ts.some(t=>t.st!=='draft'),cnt={};
  ts.forEach(t=>cnt[t.st]=(cnt[t.st]||0)+1);
  const allOk=ts.every(t=>t.st==='ok'),fees=r2(ts.reduce((s,t)=>s+(t.fee||0),0)),sum=r2(ts.reduce((s,t)=>s-t.amt,0));
  $('#impDoneIc').innerHTML=`<i class="ti ti-${signed?'circle-check':'device-floppy'}" aria-hidden="true"></i>`;
  $('#impDoneTitle').textContent=!signed?'Nalozi spremljeni bez potpisa':allOk?'Uvezeni nalozi izvršeni':'Uvezeni nalozi potpisani';
  $('#impDoneRef').textContent=`${imp.file} · ${ts.length} ${plural(ts.length,'nalog','naloga','naloga')} · ${Object.entries(cnt).map(([s,n])=>`${ST[s][0]}: ${n}`).join(' · ')}`;
  $('#impDoneSteps').hidden=!signed;
  $('#impDoneSteps').innerHTML=`<li class="done"><i class="ti ti-check" aria-hidden="true"></i>Potpisan</li><li class="${allOk?'done':'active'}">${allOk?'<i class="ti ti-check" aria-hidden="true"></i>':''}U obradi</li><li class="${allOk?'done':''}">${allOk?'<i class="ti ti-check" aria-hidden="true"></i>':''}Izvršen</li>`;
  $('#impDoneList').innerHTML=ts.map(t=>`<li class="so"><div class="so-main"><div class="so-top"><span class="ttl">${esc(t.cp)}</span><span class="amt">${t.orig?'−'+t.orig:money(t.amt)}</span></div><div class="so-meta"><span class="badge ${ST[t.st][1]}">${ST[t.st][0]}</span>${t.st==='sched'?`<span>izvršenje ${dHR(t.d)}.</span>`:''}${t.vop?vopBadge(t.vop):''}<span>Ref. ${txNo(t)}</span><span>Naknada ${money(t.fee||0)}</span></div></div></li>`).join('');
  $('#impDoneSum').innerHTML=`Iznos ≈ ${money(sum)} · naknade ${money(fees)}<br>${!signed?'Nalozi čekaju potpis u panelu Čeka potpis.':[cnt.pend&&!allOk?'SEPA nalozi s današnjim datumom izvršavaju se za nekoliko sekundi; non SEPA nalozi ostaju u obradi.':'',cnt.sched?'Nalozi s budućim datumom su u najavi (filter Neizvršeni).':''].filter(Boolean).join('<br>')||'Svi nalozi su izvršeni.'}`;
}
$('#impAgain').onclick=()=>openImport();
$('#impClose').onclick=()=>closeModal('impDlg');

/* ---------- Generator testne pain.001 datoteke (izbornik profila) ---------- */
const painSeq=()=>{try{return +(localStorage.getItem('painSeq')||0);}catch(e){return 0;}};
function genOpts(){
  const n=Math.round(+$('#gN').value);
  const lvl=$('#gErrLvl button[aria-pressed="true"]');
  return{acc:acc($('#gAcc').value),n,date:$('#gWhen').value==='future'?$('#gDate').value:TODAY,fx:$('#gFx').checked,sal:$('#gSal').checked,err:$('#gErr').checked?(lvl?lvl.dataset.v:'tx'):'none',seq:painSeq()+1};
}
function genCheck(o){
  if(!o.acc)return 'Odaberite račun platitelja.';
  if(!(o.n>=1&&o.n<=50))return 'Broj naloga mora biti između 1 i 50.';
  if(!painIsDate(o.date)||o.date<=TODAY&&$('#gWhen').value==='future')return 'Odaberite budući datum izvršenja.';
  return null;
}
function drawGenInfo(msg){
  const s=String(painSeq()+1).padStart(4,'0'),ymd=TODAY.replace(/-/g,'');
  $('#gInfo').innerHTML=msg||`Datoteka: <b>UN.${ymd}.${s}.xml</b> · MsgId UN${ymd}${s}<br>Nakon preuzimanja uvezite je preko <b>Novo plaćanje → Uvoz datoteke naloga</b>, ili odmah kliknite „Otvori u uvozu”.`;
}
function openSettings(fromImport){
  $('#menu').classList.remove('open');
  $('#gAcc').innerHTML=payAccounts().map(a=>`<option value="${a.id}">${a.name} · ${a.iban} · raspoloživo ${money(a.avail)}</option>`).join('');
  if(payAccounts().some(a=>a.id===state.acc))$('#gAcc').value=state.acc;
  $('#gDate').min=addDays(TODAY,1);if(!$('#gDate').value)$('#gDate').value=addDays(TODAY,5);
  $('#gOpen').hidden=false;
  drawGenInfo();
  openModal('setDlg',fromImport?'#gAcc':'#setClose');
}
function genBuild(){
  const o=genOpts(),e=genCheck(o);
  if(e){drawGenInfo(`<span style="color:var(--danger)">${e}</span>`);return null;}
  const g=painGen(o);
  try{localStorage.setItem('painSeq',o.seq);}catch(err){}
  return g;
}
$('#gWhen').addEventListener('change',()=>{$('#gDateWrap').hidden=$('#gWhen').value!=='future';});
$('#gErr').addEventListener('change',()=>{$('#gErrLvl').hidden=!$('#gErr').checked;});
$('#gErrLvl').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b)setSeg('#gErrLvl',b.dataset.v);});
$('#gGo').onclick=()=>{const g=genBuild();if(!g)return;dl(new Blob([g.xml],{type:'application/xml;charset=utf-8'}),g.file);drawGenInfo(`Preuzeto: <b>${g.file}</b> (${g.count} ${plural(g.count,'nalog','naloga','naloga')}).<br>Uvezite je preko <b>Novo plaćanje → Uvoz datoteke naloga</b>.`);};
$('#gOpen').onclick=()=>{const g=genBuild();if(!g)return;closeModal('setDlg');impLoadText(g.xml,g.file);};
$('#setClose').onclick=()=>closeModal('setDlg');
$('#openSettings').onclick=()=>openSettings(false);

/* ---------- Uplata na štednju ili kredit (interni nalog, bez potpisa i naknade) ---------- */
let depDone=null;
const depTargets=()=>visible().filter(a=>isDepTarget(a)&&!a.blocked);
const depSources=()=>visible().filter(a=>a.type==='Transakcijski'&&!a.blocked);
const depDesc=a=>`Uplata na ${a.name} - ${partija(a)}`;
function openDeposit(id){
  const ts=depTargets(),src=depSources();
  if(!ts.length||!src.length)return toast(!ts.length?'Nema računa štednje ili kredita':'Nema transakcijskog računa za uplatu');
  $('#depTo').innerHTML=ts.map(a=>`<option value="${a.id}">${a.name} · partija ${partija(a)}</option>`).join('');
  $('#depTo').value=ts.some(a=>a.id===id)?id:ts[0].id;
  $('#depFrom').innerHTML=src.map(a=>`<option value="${a.id}">${a.name} · ${a.iban} · raspoloživo ${money(a.avail)}</option>`).join('');
  $('#depAmt').value='';$('#depAmt').removeAttribute('aria-invalid');$('#depErr').textContent='';
  $('#depForm').hidden=false;$('#depDoneStep').hidden=true;depDone=null;
  drawDep();
  if($('#depDlg').classList.contains('open'))$('#depAmt').focus();else openModal('depDlg','#depAmt');
}
function drawDep(){
  const t=acc($('#depTo').value),loan=t.type==='Kreditni';
  $('#depTitle').textContent=`Uplata na ${loan?'kredit':'štednju'}`;
  $('#depInfo').innerHTML=`<b>${t.name}</b> · partija ${partija(t)}<br>${loan?`Preostali dug <b>${money(-t.bal)}</b> · sljedeća rata <b>${money(t.rate)}</b> (${dHR(t.due)}.)`:`Stanje <b>${money(t.bal)}</b>`}`;
  $('#depQuick').innerHTML=loan?`<button type="button" class="ex" data-depamt="${t.rate}">Iznos rate ${money(t.rate)}</button><button type="button" class="ex" data-depamt="${-t.bal}">Cijeli dug ${money(-t.bal)}</button>`:'';
  $('#depQuick').hidden=!loan;
  $('#depDesc').innerHTML=`Opis: <b>${depDesc(t)}</b><br>Interni nalog · bez naknade · izvršava se odmah, bez potpisa`;
}
$('#depTo').addEventListener('change',()=>{$('#depErr').textContent='';drawDep();});
$('#depQuick').addEventListener('click',e=>{const b=e.target.closest('[data-depamt]');if(b){$('#depAmt').value=nf.format(+b.dataset.depamt);$('#depAmt').removeAttribute('aria-invalid');$('#depErr').textContent='';$('#depAmt').focus();}});
$('#depAmt').addEventListener('input',()=>{$('#depAmt').removeAttribute('aria-invalid');$('#depErr').textContent='';});
$('#depCancel').onclick=()=>closeModal('depDlg');
$('#depForm').addEventListener('submit',e=>{
  e.preventDefault();
  const f=acc($('#depFrom').value),t=acc($('#depTo').value),amt=parseAmt($('#depAmt').value),loan=t.type==='Kreditni';
  const bad=m=>{$('#depAmt').setAttribute('aria-invalid','true');$('#depErr').textContent=m;$('#depAmt').focus();};
  if(!(amt>0))return bad('Upišite iznos veći od nule.');
  if(amt>f.avail)return bad(`Nedovoljno raspoloživih sredstava. Raspoloživo: ${money(f.avail)}.`);
  if(loan&&amt>r2(-t.bal))return bad(`Iznos je veći od preostalog duga (${money(-t.bal)}).`);
  const ts=nowTs(),tm=nowHM(),desc=depDesc(t);
  const base={d:TODAY,tm,t:desc,kind:'Interni',st:'ok',exec:'Odmah (interni nalog)',costOpt:null,purpose:loan?'LOAR':null,purposeCat:null,balAfter:null};
  const out=Object.assign({id:nextId++,no:String(nextNo++),cp:`${t.name} (vlastiti)`,iban:t.iban,amt:-amt,fee:0,acc:f.id,ic:loan?'building-bank':'pig-money',audit:[{u:USER,a:'UNOS',ts},{u:USER,a:'IZVRŠENJE',ts}]},base);
  const inn=Object.assign({id:nextId++,no:String(nextNo++),cp:`${f.name} (vlastiti)`,iban:f.iban,amt,fee:null,acc:t.id,ic:'arrows-right-left',audit:[]},base);
  TX.push(out,inn);
  f.bal=r2(f.bal-amt);f.avail=r2(f.avail-amt);t.bal=r2(t.bal+amt);if(!loan)t.avail=r2(t.avail+amt);
  computeBalances(f);computeBalances(t);
  state.acc=t.id;state.period='month';state.type='all';state.q='';state.sort=null;$('#q').value='';
  setSeg('#periodSeg','month');setSeg('#typeSeg','all');updateRangeLbl();
  renderAccounts();revealAcc(t.id);select(null);
  depDone=inn;
  $('#depRef').textContent=`Referencija ${txNo(out)} · ${ST.ok[0]}`;
  $('#depSum').innerHTML=`<b>${money(amt)}</b> s računa ${f.name} na ${t.name}<br>Opis: ${desc}<br>${loan?(t.bal>=0?'Kredit je u cijelosti otplaćen.':`Preostali dug: <b>${money(-t.bal)}</b>`):`Novo stanje štednje: <b>${money(t.bal)}</b>`}<br>Raspoloživo na računu ${f.name}: ${money(f.avail)}`;
  $('#depForm').hidden=true;$('#depDoneStep').hidden=false;$('#depClose').focus();
});
$('#depNew').onclick=()=>openDeposit($('#depTo').value);
$('#depClose').onclick=()=>closeModal('depDlg');
$('#actDeposit').onclick=()=>openDeposit(state.acc);

/* ---------- Izbornik računa i preimenovanje ---------- */
function closeAccMenus(){document.querySelectorAll('.acc-menu.open').forEach(m=>{m.classList.remove('open');m.previousElementSibling.setAttribute('aria-expanded','false');});}
function openAccMenu(more){
  const m=more.nextElementSibling,r=more.getBoundingClientRect();
  m.classList.add('open');const h=m.offsetHeight;
  m.style.left=Math.max(8,Math.min(window.innerWidth-298,r.right-290))+'px';
  m.style.top=(r.bottom+4+h>window.innerHeight?Math.max(8,r.top-4-h):r.bottom+4)+'px';
  more.setAttribute('aria-expanded','true');
  m.querySelector('button').focus({preventScroll:true});
}
function accAction(act,id){
  const a=acc(id);
  if(act==='rename')return openRename(id);
  if(act==='dep')return openDeposit(id);
  if(a.blocked)return toast('Nije dostupno: račun je blokiran');
  toast({email:'E-mail za slanje izvadaka',limits:'Limiti',fx:'Mjenjačnica (pokriće naloga)'}[act]+' · '+a.name+' (demo)');
}
let renameId=null;
function openRename(id){renameId=id;$('#renameIn').value=acc(id).name;$('#renameErr').textContent='';$('#renameDlg').classList.add('open');$('#renameIn').focus();$('#renameIn').select();}
function closeRename(){
  if(!renameId)return;const id=renameId;renameId=null;$('#renameDlg').classList.remove('open');
  const m=document.querySelector(`[data-acc="${id}"] .more`);if(m)m.focus({preventScroll:true});
}
$('#renameForm').addEventListener('submit',e=>{
  e.preventDefault();const v=$('#renameIn').value.trim();
  if(!v){$('#renameErr').textContent='Upišite naziv računa.';return;}
  const a=acc(renameId);
  if(v!==a.name){a.name=v;renderAccounts();renderList();if(state.sel)select(state.sel);}
  closeRename();
});
$('#renameIn').addEventListener('input',()=>$('#renameErr').textContent='');
$('#renameCancel').onclick=closeRename;
$('#renameDlg').addEventListener('click',e=>{if(e.target.id==='renameDlg')closeRename();});

/* ---------- Odabir računa u traci ---------- */
let pickIdx=0,pickItems=[];
function drawPick(){
  const q=$('#pickIn').value.trim().toLowerCase().replace(/\s/g,'');
  pickItems=[{id:'all',name:'Svi računi',sub:'',amt:totalAvail(),key:'svi'}].concat(visible().map(a=>({id:a.id,name:a.name,sub:a.iban+(a.blocked?' · blokiran':''),amt:a.type==='Kreditni'?a.bal:a.avail,key:ibanRaw(a)+a.type}))).filter(i=>!q||(i.name+i.key).toLowerCase().replace(/\s/g,'').includes(q));
  pickIdx=Math.min(pickIdx,Math.max(pickItems.length-1,0));
  $('#pickList').innerHTML=pickItems.length?pickItems.map((i,k)=>`<li role="option" aria-selected="${state.acc===i.id}" class="${k===pickIdx?'act':''}" data-i="${k}"><span style="min-width:0"><span style="display:block">${i.name}</span>${i.sub?`<span class="sub">${i.sub}</span>`:''}</span><span class="r">${money(i.amt)}</span></li>`).join(''):'<li class="sub">Nema rezultata</li>';
}
function openPick(){$('#pickPop').classList.add('open');$('#accPick').setAttribute('aria-expanded','true');$('#pickIn').value='';pickIdx=0;drawPick();$('#pickIn').focus();}
function closePick(){$('#pickPop').classList.remove('open');$('#accPick').setAttribute('aria-expanded','false');}
$('#pickIn').addEventListener('input',()=>{pickIdx=0;drawPick();});
$('#pickIn').addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){e.preventDefault();pickIdx=Math.min(pickIdx+1,pickItems.length-1);drawPick();}
  if(e.key==='ArrowUp'){e.preventDefault();pickIdx=Math.max(pickIdx-1,0);drawPick();}
  if(e.key==='Enter'){e.preventDefault();if(pickItems[pickIdx]){setAcc(pickItems[pickIdx].id);closePick();$('#accPick').focus();}}
  if(e.key==='Escape'){e.stopPropagation();closePick();$('#accPick').focus();}
});

/* ---------- Globalni događaji ---------- */
document.addEventListener('change',e=>{
  if(e.target.matches('.cb')){const id=+e.target.dataset.pick;e.target.checked?state.picked.add(id):state.picked.delete(id);updatePickUI();}
  else if(e.target.id==='pickAll'){const on=e.target.checked;filtered().forEach(t=>on?state.picked.add(t.id):state.picked.delete(t.id));document.querySelectorAll('.cb').forEach(c=>c.checked=on);updatePickUI();}
  else if(e.target.matches('[data-col]')){colPref[e.target.dataset.col]=e.target.checked;localStorage.setItem('cols',JSON.stringify(colPref));renderList();drawColPop();const c=$(`[data-col="${e.target.dataset.col}"]`);if(c)c.focus();}
});
document.addEventListener('click',e=>{
  if(e.target.closest('#stmtDlg,#renameDlg,#expDlg,#payDlg,#advDlg,#impDlg,#setDlg,#depDlg'))return;
  if(e.target.id==='asideBack'){closeDetail();return;}
  if(!e.target.closest('#newWrap'))closeNew();
  const more=e.target.closest('.more');
  if(more){const open=!more.nextElementSibling.classList.contains('open');closeAccMenus();if(open)openAccMenu(more);return;}
  const item=e.target.closest('.acc-menu [data-act]');
  if(item){const id=item.closest('[data-acc]').dataset.acc;closeAccMenus();return accAction(item.dataset.act,id);}
  closeAccMenus();
  if(!e.target.closest('#rangeWrap'))closeRange();
  if(e.target.closest('#rangeWrap'))return;
  if(!e.target.closest('#colWrap'))closeColPop();
  if(e.target.closest('#colBtn')){const p=$('#colPop');if(p.classList.contains('open'))closeColPop();else{drawColPop();p.classList.add('open');$('#colBtn').setAttribute('aria-expanded','true');}return;}
  if(e.target.closest('#colPop'))return;
  const pdf=e.target.closest('[data-pdf]');if(pdf){makeConfirmations([+pdf.dataset.pdf]);return;}
  const ru=e.target.closest('[data-reuse]');if(ru){openPayFrom(TX.find(t=>t.id===+ru.dataset.reuse));return;}
  if(e.target.closest('#secAll')){toggleAllSecs();return;}
  const sg=e.target.closest('[data-sign]');if(sg){openSignDrafts(TX.filter(t=>t.id===+sg.dataset.sign));return;}
  if(e.target.closest('#signAll')){signAll();return;}
  if(e.target.closest('#bulkSign')){openSignDrafts(TX.filter(t=>state.picked.has(t.id)));return;}
  if(e.target.closest('#bulkPdf')){makeConfirmations([...state.picked]);return;}
  if(e.target.closest('#bulkXlsx')){const l=TX.filter(t=>state.picked.has(t.id)),[f,t]=periodRange();try{makeXlsx(l,f,t,stmtAccounts(),`odabrane_transakcije_${TODAY}.xlsx`);toast('Excel preuzet');}catch(err){toast(err.message);}return;}
  if(e.target.closest('#allScheduled')){e.preventDefault();showOpen();return;}
  const cpf=e.target.closest('[data-cpf]');
  if(cpf){const v=cpf.dataset.cpf;setQuery(state.q===v?'':v);const b=$(`[data-cpf="${v}"]`);if(b)b.focus();return;}
  if(e.target.closest('#qClear')){setQuery('');$('#q').focus();return;}
  const srt=e.target.closest('[data-sort]');
  if(srt){const k=srt.dataset.sort;state.sort=k==='time'?null:state.sort===null?'desc':state.sort==='desc'?'asc':null;renderList();const b=$(`[data-sort="${k}"]`);if(b)b.focus();return;}
  if(e.target.closest('#clearPick')){state.picked.clear();document.querySelectorAll('.cb').forEach(c=>c.checked=false);updatePickUI();return;}
  if(e.target.closest('#carPrev')){scrollToIdx(curIdx()-perView());return;}
  if(e.target.closest('#carNext')){scrollToIdx(curIdx()+perView());return;}
  if(e.target.closest('#accPick')){$('#pickPop').classList.contains('open')?closePick():openPick();return;}
  const pli=e.target.closest('#pickList li[data-i]');
  if(pli){setAcc(pickItems[+pli.dataset.i].id);closePick();return;}
  if(!e.target.closest('#pickWrap'))closePick();
  const cp=e.target.closest('[data-copy]');
  if(cp){if(navigator.clipboard)navigator.clipboard.writeText(cp.dataset.copy).catch(()=>{});return toast('IBAN kopiran');}
  const dp=e.target.closest('[data-dep]');if(dp){openDeposit(dp.dataset.dep);return;}
  const cu=e.target.closest('[data-cur]');if(cu){state.cur[cu.closest('[data-acc]').dataset.acc]=cu.dataset.cur;renderAccounts();return;}
  if(e.target.closest('.ibanrow'))return;
  const tr=e.target.closest('.trow');if(tr&&!e.target.closest('input,button'))return select(+tr.dataset.id);
  const sel=e.target.closest('.acc-sel');if(sel)return setAcc(sel.closest('[data-acc]').dataset.acc);
  if(e.target.closest('#reset')){state.type='all';state.q='';state.period='month';$('#q').value='';setSeg('#typeSeg','all');setSeg('#periodSeg','month');updateRangeLbl();return renderList();}
  if(e.target.closest('#closeD'))return closeDetail();
  const tb=e.target.closest('[data-toast]');if(tb)return toast(tb.dataset.toast);
  if(!e.target.closest('#menu')&&!e.target.closest('#avatarBtn'))$('#menu').classList.remove('open');
});
document.addEventListener('keydown',e=>{
  const om=openModalId();
  if(om){if(e.key==='Escape'){e.preventDefault();closeModal(om);}return;}
  if(renameId){if(e.key==='Escape')closeRename();return;}
  if(e.key==='Escape'&&$('#newMenu').classList.contains('open')){closeNew();$('#newBtn').focus();return;}
  if(e.key==='Escape'&&$('#rangePop').classList.contains('open')){cancelRange();return;}
  const nm=e.target.closest&&e.target.closest('#newMenu');
  if(nm&&(e.key==='ArrowDown'||e.key==='ArrowUp')){e.preventDefault();const b=[...nm.querySelectorAll('button')],i=b.indexOf(document.activeElement);b[(i+(e.key==='ArrowDown'?1:-1)+b.length)%b.length].focus();return;}
  const mm=e.target.closest&&e.target.closest('.acc-menu.open');
  if(mm&&['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const b=[...mm.querySelectorAll('button')],i=b.indexOf(document.activeElement);b[e.key==='Home'?0:e.key==='End'?b.length-1:(i+(e.key==='ArrowDown'?1:-1)+b.length)%b.length].focus();return;}
  if(mm&&e.key==='Escape'){const t=mm.previousElementSibling;closeAccMenus();t.focus({preventScroll:true});return;}
  if(e.target.id==='track'&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();scrollToIdx(curIdx()+(e.key==='ArrowRight'?1:-1));return;}
  if(e.target.classList&&e.target.classList.contains('trow')){
    if(e.key==='Enter'){select(+e.target.dataset.id);return;}
    if(e.key===' '){e.preventDefault();const c=e.target.querySelector('.cb');c.checked=!c.checked;c.dispatchEvent(new Event('change',{bubbles:true}));return;}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const rs=[...document.querySelectorAll('.trow')],i=rs.indexOf(e.target),n=rs[i+(e.key==='ArrowDown'?1:-1)];if(n)n.focus();return;}
  }
  const typing=['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)&&e.target.type!=='checkbox'&&e.target.type!=='radio';
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openPal();}
  else if(e.key==='Escape'){closeRail();closePal();closePick();closeColPop();closeAccMenus();$('#menu').classList.remove('open');if(state.sel)closeDetail();}
  else if(!typing&&e.key==='/'){e.preventDefault();$('#q').focus();}
  else if(!typing&&e.key.toLowerCase()==='n'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();openPay();}
});
document.querySelectorAll('#typeSeg button').forEach(b=>b.onclick=()=>{state.type=b.dataset.v;setSeg('#typeSeg',state.type);renderList();});
let qt;$('#q').addEventListener('input',e=>{clearTimeout(qt);qt=setTimeout(()=>{state.q=e.target.value;renderList();},150);});
// Ispod 900px navbar je uzak; proširuje se preko sadržaja i zatvara klikom izvan njega
const narrowRail=matchMedia('(max-width:900px)');
const railOpen=()=>narrowRail.matches?$('#rail').classList.contains('expanded'):!$('#rail').classList.contains('collapsed');
function syncRailBtn(){
  const o=railOpen(),b=$('#collapse');
  b.setAttribute('aria-label',o?'Sklopi izbornik':'Proširi izbornik');b.setAttribute('aria-expanded',o);
  b.querySelector('i').className='ti ti-layout-sidebar-left-'+(o?'collapse':'expand');
  b.querySelector('.lbl').textContent=o?'Sklopi':'Proširi';
}
function closeRail(){if($('#rail').classList.contains('expanded')){$('#rail').classList.remove('expanded');syncRailBtn();}}
$('#collapse').onclick=()=>{$('#rail').classList.toggle(narrowRail.matches?'expanded':'collapsed');syncRailBtn();};
narrowRail.addEventListener('change',()=>{$('#rail').classList.remove('expanded');syncRailBtn();});
document.addEventListener('click',e=>{if(!e.target.closest('#rail'))closeRail();},true);
syncRailBtn();
$('#avatarBtn').onclick=()=>{const m=$('#menu');m.classList.toggle('open');$('#avatarBtn').setAttribute('aria-expanded',m.classList.contains('open'));};

/* ---------- Postavke profila ---------- */
function setAccountCount(n){
  state.n=n;localStorage.setItem('mockAccounts',n);setSeg('#nSeg',n);
  if(accN()===1||(state.acc!=='all'&&!isVisible(state.acc)))state.acc=visible()[0].id;
  if(state.sel){const t=TX.find(x=>x.id===state.sel);if(t&&!isVisible(t.acc))select(null);}
  renderAccounts();renderList();if(!state.sel)renderAsideDefault();
}
document.querySelectorAll('#nSeg button').forEach(b=>b.onclick=()=>setAccountCount(+b.dataset.v));
// Subjekt (firma ili fizička osoba) određuje koji se računi i promet prikazuju
function setSubject(v){
  state.subj=v==='osoba'?'osoba':'firma';try{localStorage.setItem('subject',state.subj);}catch(e){}
  $('#subjSel').value=state.subj;$('#nWrap').hidden=state.subj!=='firma';
  state.acc=accN()>1?'all':visible()[0].id;state.picked.clear();state.q='';$('#q').value='';
  renderAccounts();select(null);
}
$('#subjSel').addEventListener('change',e=>setSubject(e.target.value));
const mq=matchMedia('(prefers-color-scheme: dark)');
function applyTheme(v){localStorage.setItem('theme',v);setSeg('#themeSeg',v);document.documentElement.dataset.theme=v==='system'?(mq.matches?'dark':'light'):v;}
function applyAside(v){localStorage.setItem('aside',v);setSeg('#asideSeg',v);document.body.dataset.aside=v;syncDrawer();}
function applyDensity(v){localStorage.setItem('density',v);setSeg('#densSeg',v);document.body.dataset.density=v;}
mq.addEventListener('change',()=>{if(localStorage.getItem('theme')==='system')applyTheme('system');});
document.querySelectorAll('#themeSeg button').forEach(b=>b.onclick=()=>applyTheme(b.dataset.v));
document.querySelectorAll('#densSeg button').forEach(b=>b.onclick=()=>applyDensity(b.dataset.v));
document.querySelectorAll('#asideSeg button').forEach(b=>b.onclick=()=>applyAside(b.dataset.v));

/* ---------- Brze akcije (Ctrl K) ---------- */
const ACTIONS=[
{l:'Brzo plaćanje',i:'bolt',k:'N',f:()=>openPay()},
{l:'Napredno plaćanje',i:'adjustments',f:()=>openAdv()},
{l:'Potpiši nepotpisane naloge',i:'signature',f:()=>signAll()},
{l:'Uvoz datoteke naloga (pain.001)',i:'file-import',f:()=>openImport()},
{l:'Uplata na štednju ili kredit',i:'circle-plus',f:()=>openDeposit(isDepTarget(acc(state.acc))?state.acc:null)},
{l:'Generator pain.001',i:'file-code',f:()=>openSettings(false)},
{l:'Prijenos između vlastitih računa',i:'arrows-right-left',f:()=>toast('Prijenos (demo)')},
{l:'Konverzija valute',i:'arrows-exchange',f:()=>toast('Konverzija (demo)')},
{l:'Preuzmi izvod (PDF ili CAMT.053)',i:'file-download',f:()=>openStmt()},
{l:'Izvoz prometa (Excel ili CSV)',i:'table-export',f:()=>openExport()},
{l:'Odaberi razdoblje prometa',i:'calendar',f:()=>openRange()},
{l:'Prikaži samo odljeve',i:'arrow-up-right',f:()=>{state.type='out';setSeg('#typeSeg','out');renderList();}},
{l:'Prikaži neizvršene naloge',i:'clock',f:()=>showOpen()},
{l:'Prikaži prošli mjesec',i:'calendar-month',f:()=>{state.period='prev';setSeg('#periodSeg','prev');updateRangeLbl();renderList();}},
{l:'Sortiraj promet po iznosu',i:'arrows-sort',f:()=>{state.sort='desc';renderList();}},
{l:'Tamna tema',i:'moon',f:()=>applyTheme('dark')},
{l:'Svijetla tema',i:'sun',f:()=>applyTheme('light')},
{l:'Kompaktan prikaz',i:'layout-rows',f:()=>applyDensity('compact')},
{l:'Desni panel: uvijek prikaži',i:'layout-sidebar-right',f:()=>applyAside('pin')},
{l:'Desni panel: automatski',i:'layout-sidebar-right-collapse',f:()=>applyAside('auto')},
{l:'Mock: 1 račun',i:'flask',f:()=>setAccountCount(1)},
{l:'Mock: 3 računa',i:'flask',f:()=>setAccountCount(3)},
{l:'Mock: 7 računa',i:'flask',f:()=>setAccountCount(7)}];
let palIdx=0,palItems=ACTIONS;
function drawPal(){
  const q=$('#palIn').value.toLowerCase();
  const hits=q.length>1?TX.filter(t=>isVisible(t.acc)&&(t.t+' '+t.cp+' '+(t.ref||'')).toLowerCase().includes(q)).slice(0,4).map(t=>({l:t.t+' · '+eur(t.amt),i:'receipt',f:()=>select(t.id)})):[];
  palItems=ACTIONS.filter(a=>a.l.toLowerCase().includes(q)).concat(hits);
  palIdx=Math.min(palIdx,Math.max(palItems.length-1,0));
  $('#palList').innerHTML=palItems.length?palItems.map((a,i)=>`<li class="${i===palIdx?'act':''}" data-i="${i}"><i class="ti ti-${a.i}" aria-hidden="true"></i>${a.l}${a.k?'<kbd>'+a.k+'</kbd>':''}</li>`).join(''):'<li style="color:var(--text-3)">Nema rezultata</li>';
}
function openPal(){$('#overlay').classList.add('open');$('#palIn').value='';palIdx=0;drawPal();$('#palIn').focus();}
function closePal(){$('#overlay').classList.remove('open');}
function runPal(i){const a=palItems[i];closePal();if(a)setTimeout(a.f,0);}
$('#openPal').onclick=openPal;
$('#palIn').addEventListener('input',()=>{palIdx=0;drawPal();});
$('#palIn').addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){e.preventDefault();palIdx=Math.min(palIdx+1,palItems.length-1);drawPal();}
  if(e.key==='ArrowUp'){e.preventDefault();palIdx=Math.max(palIdx-1,0);drawPal();}
  if(e.key==='Enter'){e.preventDefault();runPal(palIdx);}
});
$('#palList').addEventListener('click',e=>{e.stopPropagation();const li=e.target.closest('li[data-i]');if(li)runPal(+li.dataset.i);});
$('#overlay').addEventListener('click',e=>{if(e.target.id==='overlay')closePal();});

/* ---------- Pokretanje ---------- */
new ResizeObserver(()=>{const k=(accN()===1?'single':'car')+':'+perView();if(k!==layoutKey)renderAccounts();else updateCar();}).observe($('#main'));
new ResizeObserver(()=>{const k=shownCols().map(c=>c.id).join();if(k!==colKey){renderList();if($('#colPop').classList.contains('open'))drawColPop();}}).observe($('#list'));
let secs=0;setInterval(()=>{secs+=5;$('#live').textContent=secs<60?`Ažurirano prije ${secs} s`:'Ažurirano prije 1 min';if(secs>=60)secs=0;},5000);

applyTheme(localStorage.getItem('theme')||'system');
applyDensity(localStorage.getItem('density')||'comfortable');
applyAside(localStorage.getItem('aside')||'auto');
setSeg('#typeSeg','all');setSeg('#periodSeg','month');setSeg('#nSeg',state.n);
if(!isVisible(state.acc))state.acc=visible()[0].id;
$('#subjSel').value=state.subj;$('#nWrap').hidden=state.subj!=='firma';
updateRangeLbl();renderAccounts();renderAsideDefault();renderList();