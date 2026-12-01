/* ---------- Period picker ---------- */
import {state} from '../core/store.js';
import {$,TODAY,addDays,fmtLong,fromIso,lastDay,pad,toIso} from '../core/util.js';
import {curView} from '../router.js';
import {filtersChanged} from './promet.js';
import {norm,setSeg} from '../ui/common.js';
// Namespace import: t is a common local name here (end date)
import * as i18n from '../core/i18n.js';
export const MSHORT=i18n.t('period.mShort');
export const MPREF=['sij','vel','ozu','tra','svi','lip','srp','kol','ruj','lis','stu','pro'];
// Smart input in English also accepts English month names and phrases (Croatian ones keep working)
const EN=i18n.lang==='en';
const MPREF_EN=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
export const EXAMPLES=i18n.t('period.examples');
export const cal={view:'months',y:2026,m:10,yv:2026,draft:{from:null,to:null},anchor:null,hover:null,cursor:TODAY,prev:null};
export function presets(){
  const T=fromIso(TODAY),mon=addDays(TODAY,-((T.getDay()+6)%7));
  const l=k=>i18n.t('period.preset.'+k);
  return [{l:l('today'),r:[TODAY,TODAY]},{l:l('yesterday'),r:[addDays(TODAY,-1),addDays(TODAY,-1)]},{l:l('thisWeek'),r:[mon,TODAY]},{l:l('lastWeek'),r:[addDays(mon,-7),addDays(mon,-1)]},{l:l('last30'),r:[addDays(TODAY,-29),TODAY]},{l:l('last3m'),r:[toIso(new Date(T.getFullYear(),T.getMonth()-3,T.getDate()+1,12)),TODAY]},{l:l('thisYear'),r:[`${T.getFullYear()}-01-01`,TODAY]}];
}
export function rangeLabel(f,t){
  const a=fromIso(f),b=fromIso(t);
  if(f===t)return `${a.getDate()}. ${a.getMonth()+1}. ${a.getFullYear()}.`;
  if(a.getFullYear()===b.getFullYear())return `${a.getDate()}. ${a.getMonth()+1}. – ${b.getDate()}. ${b.getMonth()+1}. ${b.getFullYear()}.`;
  return `${a.getDate()}. ${a.getMonth()+1}. ${a.getFullYear()}. – ${b.getDate()}. ${b.getMonth()+1}. ${b.getFullYear()}.`;
}
export const dayCount=(f,t)=>Math.round((fromIso(t)-fromIso(f))/864e5)+1;
export const monIdx=w=>{const i=MPREF.findIndex(p=>w.startsWith(p));return i<0&&EN?MPREF_EN.findIndex(p=>w.startsWith(p)):i;};
// "N dana" / "N days" for the summary lines
const daysTxt=n=>i18n.tp('period.days',n);
export function mk(y,m,d){const dt=new Date(y,m-1,d,12);return dt.getMonth()===m-1&&dt.getDate()===d?toIso(dt):null;}
export function datePart(p){const m=p.trim().match(/^(\d{1,2})[.\/](\d{1,2})(?:[.\/](\d{4})?)?\.?$/);return m?{d:+m[1],m:+m[2],y:m[3]?+m[3]:null}:null;}
export function guessYear(p){const Y=+TODAY.slice(0,4),c=mk(Y,p.m,p.d);return c&&c>TODAY?Y-1:Y;}
export function clampR(f,t){
  if(!f||!t)return{err:i18n.t('period.errNoDate')};
  if(f>TODAY)return{err:i18n.t('period.errFuture')};
  if(t>TODAY)t=TODAY;
  if(f>t)return{err:i18n.t('period.errOrder')};
  return{f,t};
}
export function parseSmart(raw){
  let s=norm(raw);if(!s)return null;
  if(EN)s=s.replace(/^today$/,'danas').replace(/^yesterday$/,'jucer').replace(/^(?:last|past)\s+(\d+)\s*([dwmy])\w*$/,(m,n,u)=>`zadnjih ${n} ${{w:'t',y:'g'}[u]||u}`).replace(/^from\s+/,'od ').replace(/\s+to\s+/,' do ');
  const T=fromIso(TODAY),Y=T.getFullYear();
  if(s==='danas')return{f:TODAY,t:TODAY};
  if(s==='jucer')return{f:addDays(TODAY,-1),t:addDays(TODAY,-1)};
  let m=s.match(/^(?:zadnj\w*|posljednj\w*)\s+(\d+)\s*([dtmg])/);
  if(m){
    const n=+m[1];if(!n)return{err:i18n.t('period.errZero')};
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
    if(b<0)return{err:i18n.t('period.errMonth2')};
    let y2=m[4]?+m[4]:(m[2]&&!m[3]?+m[2]:null);
    if(y2===null)y2=b>T.getMonth()?Y-1:Y;
    const y1=m[2]?+m[2]:(a>b?y2-1:y2);
    return clampR(mk(y1,a+1,1),lastDay(y2,b));
  }
  m=s.match(/^od\s+(.+)$/);
  if(m){const p=datePart(m[1]);if(!p)return{err:i18n.t('period.errDate')};return clampR(mk(p.y||guessYear(p),p.m,p.d),TODAY);}
  const parts=s.split(/\s*-\s*|\s+do\s+/);
  if(parts.length<=2){
    const p1=datePart(parts[0]),p2=parts[1]!==undefined?datePart(parts[1]):null;
    if(p1&&(parts.length===1||p2)){
      if(!p2){const d=mk(p1.y||guessYear(p1),p1.m,p1.d);return clampR(d,d);}
      const y2=p2.y||guessYear(p2),y1=p1.y||((p1.m>p2.m||(p1.m===p2.m&&p1.d>p2.d))?y2-1:y2);
      return clampR(mk(y1,p1.m,p1.d),mk(y2,p2.m,p2.d));
    }
  }
  return{err:i18n.t('period.errInput')};
}
export function updateRangeLbl(){
  const on=state.period==='custom';
  $('#rangeLbl').textContent=on?rangeLabel(state.from,state.to):i18n.t('period.label');
  $('#rangeBtn').classList.toggle('has',on);
  $('#rangeClear').hidden=!on;
  $('#rangeBtn').setAttribute('aria-label',on?i18n.t('period.ariaSet',{range:rangeLabel(state.from,state.to)}):i18n.t('period.ariaPick'));
}
export function drawPresets(){$('#rpPresets').innerHTML=presets().map((p,i)=>`<button type="button" data-preset="${i}" aria-pressed="${cal.draft.from===p.r[0]&&cal.draft.to===p.r[1]}">${p.l}</button>`).join('');}
export function drawMonths(){
  const y=cal.yv,Y=+TODAY.slice(0,4),{from,to}=cal.draft;
  $('#yTitle').textContent=y+'.';
  $('#yNext').setAttribute('aria-disabled',y>=Y);
  $('#yPrev').setAttribute('aria-disabled',y<=1990);
  const qs=[1,2,3,4].map(q=>{const f=`${y}-${pad(q*3-2)}-01`;let t=lastDay(y,q*3-1);if(t>TODAY)t=TODAY;return `<button type="button" data-q="${q}" ${f>TODAY?'aria-disabled="true"':''} aria-pressed="${from===f&&to===t}">Q${q}</button>`;}).join('');
  let yt=`${y}-12-31`;if(yt>TODAY)yt=TODAY;
  $('#qRow').innerHTML=qs+`<button type="button" data-q="y" aria-pressed="${from===`${y}-01-01`&&to===yt}">${i18n.t('period.wholeYear',{y})}</button>`;
  $('#mGrid').innerHTML=MSHORT.map((n,i)=>{
    const ym=`${y}-${pad(i+1)}`,f=ym+'-01';let l=lastDay(y,i);if(l>TODAY)l=TODAY;
    let cls='';
    if(from&&to){if(f>=from&&l<=to)cls='full';else if(f<=to&&l>=from)cls='part';}
    else if(from&&from>=f&&from<=l)cls='part';
    if(cal.anchor===ym)cls+=' anchor';
    const full=new Intl.DateTimeFormat(i18n.LOCALE,{month:'long',year:'numeric'}).format(fromIso(f));
    return `<button type="button" class="${cls}" data-mon="${ym}" ${f>TODAY?'aria-disabled="true"':''} aria-pressed="${cls.includes('full')}" aria-label="${full}">${n}</button>`;
  }).join('');
}
export function drawCal(){
  const first=new Date(cal.y,cal.m,1,12),off=(first.getDay()+6)%7,start=toIso(new Date(cal.y,cal.m,1-off,12));
  const f=cal.draft.from,end=cal.draft.to||(f&&cal.hover&&cal.hover>=f?cal.hover:null);
  let html='';
  for(let i=0;i<42;i++){
    const s=addDays(start,i),d=fromIso(s),out=d.getMonth()!==cal.m,inR=f&&end&&s>=f&&s<=end,edge=s===f||(end&&s===end);
    html+=`<button type="button" class="day${out?' out':''}${inR?' in':''}${edge?' edge':''}${s===TODAY?' today':''}" data-day="${s}" tabindex="${s===cal.cursor?0:-1}" aria-pressed="${!!edge}" ${s>TODAY?'aria-disabled="true"':''} aria-label="${fmtLong(s)}">${d.getDate()}</button>`;
  }
  $('#calGrid').innerHTML=html;
  const t=new Intl.DateTimeFormat(i18n.LOCALE,{month:'long',year:'numeric'}).format(first);
  $('#calTitle').innerHTML=t[0].toUpperCase()+t.slice(1)+' <i class="ti ti-chevron-down" aria-hidden="true"></i>';
  const T=fromIso(TODAY);
  $('#calNext').setAttribute('aria-disabled',cal.y*12+cal.m>=T.getFullYear()*12+T.getMonth());
}
export function drawSum(){
  const {from,to}=cal.draft,el=$('#rpSum');
  if(!from){el.textContent=i18n.t('period.sumEmpty');return;}
  const t=to||from,n=dayCount(from,t);
  el.innerHTML=`<b style="color:var(--text)">${rangeLabel(from,t)}</b> · ${daysTxt(n)}${cal.anchor?i18n.t('period.sumAnchor'):''}${!to?i18n.t('period.sumPickEnd'):''}`;
}
export function preview(){const{from,to}=cal.draft;if(!from||!to)return;state.period='custom';state.from=from;state.to=to;setSeg('#periodSeg','custom');updateRangeLbl();filtersChanged();}
export function drawViews(){if(cal.view==='months')drawMonths();else drawCal();drawPresets();drawSum();preview();}
export function setView(v){cal.view=v;setSeg('#rpTabs',v);$('#rpMonths').hidden=v!=='months';$('#rpDays').hidden=v!=='days';drawViews();}
export function focusDraftEnd(){const e=cal.draft.to||cal.draft.from;if(!e)return;const d=fromIso(e);cal.y=d.getFullYear();cal.m=d.getMonth();cal.yv=cal.y;cal.cursor=e;}
export function defaultHint(){$('#rpHint').className='rp-hint';$('#rpHint').innerHTML=EXAMPLES.map(x=>`<button type="button" class="ex" data-ex="${x}">${x}</button>`).join('');}
export function clearSmart(){$('#rpSmart').value='';defaultHint();}
export function openRange(){
  cal.prev={period:state.period,from:state.from,to:state.to};
  cal.draft=state.period==='custom'?{from:state.from,to:state.to}:{from:null,to:null};
  cal.anchor=null;cal.hover=null;cal.cursor=cal.draft.to||TODAY;
  const d=fromIso(cal.cursor);cal.y=d.getFullYear();cal.m=d.getMonth();cal.yv=cal.y;
  clearSmart();setView('months');
  $('#rangePop').classList.add('open');$('#rangeBtn').setAttribute('aria-expanded','true');
  $('#rpSmart').focus();
}
export function closeRange(){$('#rangePop').classList.remove('open');$('#rangeBtn').setAttribute('aria-expanded','false');}
export function applyRange(from,to){state.period='custom';state.from=from;state.to=to||from;setSeg('#periodSeg','custom');updateRangeLbl();closeRange();filtersChanged();$('#rangeBtn').focus();}
// Prometi defaults to the last 180 days, the other screens to the current month
export const defPeriod=()=>curView==='prometi'?'180':'month';
export function clearRange(){state.period=defPeriod();state.from=state.to=null;setSeg('#periodSeg',state.period);updateRangeLbl();closeRange();filtersChanged();$('#rangeBtn').focus();}
export function cancelRange(){const p=cal.prev||{period:defPeriod(),from:null,to:null};state.period=p.period;state.from=p.from;state.to=p.to;setSeg('#periodSeg',p.period);updateRangeLbl();closeRange();filtersChanged();$('#rangeBtn').focus();}
export function monthClick(ym){
  const y=+ym.slice(0,4),m0=+ym.slice(5)-1,f=ym+'-01';if(f>TODAY)return;
  let t=lastDay(y,m0);if(t>TODAY)t=TODAY;
  if(cal.anchor&&cal.anchor!==ym&&cal.draft.from){cal.draft={from:cal.draft.from<f?cal.draft.from:f,to:cal.draft.to>t?cal.draft.to:t};cal.anchor=null;}
  else{cal.draft={from:f,to:t};cal.anchor=ym;}
  clearSmart();drawViews();
}
export function pickDay(s){
  if(s>TODAY)return;const d=cal.draft;
  if(!d.from||d.to){d.from=s;d.to=null;}else if(s<d.from)d.from=s;else d.to=s;
  cal.anchor=null;cal.cursor=s;cal.hover=null;clearSmart();drawViews();
  const b=$(`.day[data-day="${s}"]`);if(b)b.focus({preventScroll:true});
}
export function smartPreview(){
  const r=parseSmart($('#rpSmart').value),h=$('#rpHint');
  if(!r){defaultHint();return;}
  if(r.err){h.className='rp-hint';h.textContent=r.err+' '+i18n.t('period.examplesLong');return;}
  const n=dayCount(r.f,r.t);
  h.className='rp-hint ok';
  h.innerHTML=`<i class="ti ti-check" aria-hidden="true"></i> ${rangeLabel(r.f,r.t)} · ${daysTxt(n)} · ${i18n.t('period.enterClose')}`;
  cal.draft={from:r.f,to:r.t};cal.anchor=null;focusDraftEnd();drawViews();
}
$('#rpSmart').addEventListener('input',smartPreview);
$('#rpSmart').addEventListener('keydown',e=>{
  if(e.key!=='Enter')return;e.preventDefault();
  const r=parseSmart(e.target.value);
  if(r&&!r.err)return applyRange(r.f,r.t);
  if(!r&&cal.draft.from)return applyRange(cal.draft.from,cal.draft.to);
  const h=$('#rpHint');h.className='rp-hint bad';
  h.textContent=(r?r.err:i18n.t('period.typePeriod'))+' '+i18n.t('period.examplesShort');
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
document.querySelectorAll('#periodSeg button[data-v]:not(#rangeBtn)').forEach(b=>b.onclick=()=>{state.period=b.dataset.v;setSeg('#periodSeg',state.period);updateRangeLbl();closeRange();filtersChanged();});
