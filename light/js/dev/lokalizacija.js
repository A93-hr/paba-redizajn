/* Light copy of ../js/dev/lokalizacija.js in the advanced version (reads light/locales). */
/* Dev → Lokalizacija (route #/dev/lokalizacija): the dictionaries locales/hr.json and locales/en.json side by side.
   Read fresh from the server on every visit (fetchFresh), so the screen shows the files, not the copy the app loaded.
   Each key gets its problems (missing in a language, different {placeholders}, wrong plural forms, empty translation, the
   same text as Croatian = possibly not translated); search, namespace and "only problems" filters; raw JSON views and
   downloads. Read-only: the files are changed in the repository (docs/lokalizacija.md). Not translated (Dev section). */
import {lang} from '../core/i18n.js';
import {$,fetchFresh} from '../core/util.js';
import {dl} from '../lib/docs.js';
import {curView} from '../router.js';
import {esc,norm} from '../ui/common.js';
export const I18N_HASH='#/dev/lokalizacija';
const LIMIT=300;
const PL={hr:['few','one','other'],en:['one','other']};
// Same text as Croatian is normal for these (codes, names, formats); anything else equal to hr is flagged as possibly untranslated
const SAME_OK=/^([A-Z0-9.:/ ()+–-]+|[^a-zA-ZčćžšđČĆŽŠĐ]*|.*\b(IBAN|SWIFT|BIC|SEPA|HUB-3|OIB|EUR|CAMT|pain|PDF|Excel|CSV|JSON|Instant|Target2|EuroNKS|NKS|HSVP|Partner banka)\b.{0,12})$/;
const lz={hr:null,en:null,err:null,q:'',ns:'',bad:false,view:'table',rows:[]};

const isPl=v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length>0&&Object.keys(v).every(k=>['one','few','other'].includes(k));
export function flatDict(d,p='',o={}){Object.entries(d||{}).forEach(([k,v])=>{if(v&&typeof v==='object'&&!Array.isArray(v)&&!isPl(v))flatDict(v,p+k+'.',o);else o[p+k]=v;});return o;}
const ph=v=>[...new Set(JSON.stringify(v===undefined?'':v).match(/\{\w+\}/g)||[])].sort().join(' ');
const show=v=>v===undefined?'':typeof v==='string'?v:Array.isArray(v)?v.join(' · '):Object.entries(v).map(([k,x])=>`${k}: ${x}`).join(' | ');
// Rows of both dictionaries with their problems: [{key, ns, hr, en, issues:[{t, bad}]}]
export function i18nRows(hr,en){
  const H=flatDict(hr),E=flatDict(en),keys=[...new Set([...Object.keys(H),...Object.keys(E)])].sort();
  return keys.map(k=>{
    const a=H[k],b=E[k],is=[];
    if(a===undefined)is.push({t:'nema u hr',bad:true});
    if(b===undefined)is.push({t:'nema u en',bad:true});
    if(a!==undefined&&b!==undefined){
      if(ph(a)!==ph(b))is.push({t:'različite {oznake}',bad:true});
      if(isPl(a)!==isPl(b))is.push({t:'množina samo u jednom jeziku',bad:true});
      if(isPl(a)&&Object.keys(a).sort().join()!==PL.hr.join())is.push({t:'hr množina: one, few, other',bad:true});
      if(isPl(b)&&Object.keys(b).sort().join()!==PL.en.join())is.push({t:'en množina: one, other',bad:true});
      if(Array.isArray(a)!==Array.isArray(b)||(Array.isArray(a)&&a.length!==b.length))is.push({t:'popisi različite duljine',bad:true});
      if(typeof b==='string'&&!b.trim())is.push({t:'prazan prijevod',bad:true});
      if(show(a)===show(b)&&!SAME_OK.test(show(a)))is.push({t:'isto kao hr',bad:false});
      if(/€/.test(show(a)+show(b)))is.push({t:'znak € (piše se EUR)',bad:true});
    }
    return{key:k,ns:k.split('.')[0],hr:a,en:b,issues:is};
  });
}

function filtered(){
  const q=norm(lz.q);
  return lz.rows.filter(r=>(!lz.ns||r.ns===lz.ns)&&(!lz.bad||r.issues.length)&&(!q||norm(`${r.key} ${show(r.hr)} ${show(r.en)}`).includes(q)));
}
function renderTiles(){
  const n=lz.rows.length,bad=lz.rows.filter(r=>r.issues.some(i=>i.bad)).length,same=lz.rows.filter(r=>r.issues.length&&!r.issues.some(i=>i.bad)).length;
  const tile=(v,l,cls)=>`<div class="card tile"><div class="tv${cls?' '+cls:''}">${v}</div><div class="sub">${l}</div></div>`;
  $('#lzTiles').innerHTML=tile(n,'ključeva')+tile(new Set(lz.rows.map(r=>r.ns)).size,'prostora imena')+tile(bad,'grešaka',bad?'neg':'')+tile(same,'isto kao hr (provjeriti)')+tile(lang==='en'?'English':'Hrvatski','jezik aplikacije');
}
function renderTable(){
  const l=filtered(),shown=l.slice(0,LIMIT);
  $('#lzCount').textContent=l.length>LIMIT?`Prikazano ${LIMIT} od ${l.length} ključeva; suzite pretragu.`:`${l.length} ${l.length===1?'ključ':'ključeva'}`;
  $('#lzBody').innerHTML=shown.length?shown.map(r=>`<tr class="st-row"><td class="lz-key"><code>${esc(r.key)}</code></td><td class="lz-val">${esc(show(r.hr))}</td><td class="lz-val" lang="en">${esc(show(r.en))}</td>
    <td>${r.issues.length?r.issues.map(i=>`<span class="badge ${i.bad?'b-rej':'b-pend'}">${esc(i.t)}</span>`).join(' '):'<span class="badge b-ok">u redu</span>'}</td></tr>`).join('')
    :'<tr><td colspan="4" class="sub">Nijedan ključ ne odgovara filterima.</td></tr>';
}
function renderView(){
  document.querySelectorAll('#lzViewSeg button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===lz.view)));
  $('#lzTableWrap').hidden=lz.view!=='table';$('#lzFilters').hidden=lz.view!=='table';
  const raw=$('#lzRaw');raw.hidden=lz.view==='table';
  if(lz.view!=='table')raw.textContent=JSON.stringify(lz[lz.view],null,1);
}
function render(){
  if(lz.err){$('#lzOut').hidden=true;$('#lzErr').hidden=false;$('#lzErr').textContent=lz.err;return;}
  $('#lzOut').hidden=false;$('#lzErr').hidden=true;
  const sel=$('#lzNs'),cur=lz.ns;
  sel.innerHTML='<option value="">Svi prostori imena</option>'+[...new Set(lz.rows.map(r=>r.ns))].map(n=>`<option value="${esc(n)}"${n===cur?' selected':''}>${esc(n)} (${lz.rows.filter(r=>r.ns===n).length})</option>`).join('');
  renderTiles();renderTable();renderView();
}
async function load(){
  try{
    const [h,e]=await Promise.all(['hr','en'].map(async l=>{const r=await fetchFresh(`locales/${l}.json`);if(!r.ok)throw new Error(`locales/${l}.json: HTTP ${r.status}`);return r.json();}));
    lz.hr=h;lz.en=e;lz.err=null;lz.rows=i18nRows(h,e);
  }catch(err){lz.err=`Rječnici se ne mogu učitati (${err.message}).`;}
}
export async function showDevI18n(){
  await load();if(curView!=='devI18n')return;
  render();
}
$('#lzQ').addEventListener('input',e=>{lz.q=e.target.value;renderTable();});
$('#lzNs').addEventListener('change',e=>{lz.ns=e.target.value;renderTable();});
$('#lzBad').addEventListener('change',e=>{lz.bad=e.target.checked;renderTable();});
document.querySelectorAll('#lzViewSeg button').forEach(b=>b.addEventListener('click',()=>{lz.view=b.dataset.v;renderView();}));
$('#lzReload').addEventListener('click',async()=>{await load();render();$('#lzStatus').textContent='Rječnici su ponovno učitani.';});
document.querySelectorAll('[data-lzdl]').forEach(b=>b.addEventListener('click',()=>{const l=b.dataset.lzdl;if(lz[l])dl(new Blob([JSON.stringify(lz[l],null,1)+'\n'],{type:'application/json'}),`${l}.json`);}));
