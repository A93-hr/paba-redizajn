/* Light copy of ../js/dev/axe-provjera.js: Light routes, light and dark theme. */
/* Dev → Pristupačnost (route #/dev/a11y): automatic accessibility check with axe-core (WCAG 2.0–2.2, A and AA).
   "Provjeri" runs on one chosen route, "Provjeri sve ekrane" opens every route in turn (optionally in both themes)
   and collects the violations; results are grouped by impact and can be downloaded as JSON (docs/axe-prije.json, docs/axe-poslije.json). */
import {$} from '../core/util.js';
import {curView} from '../router.js';
import {esc} from '../ui/common.js';
export const A11Y_HASH='#/dev/a11y';
const AXE={src:'https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.2/axe.min.js',version:'4.10.2'};
const TAGS=['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'];
export const A11Y_ROUTES=[['#/','Računi'],['#/prometi','Prometi'],['#/izvodi','Izvodi'],['#/novo-placanje','Novo plaćanje'],['#/nalozi-za-potpis','Nalozi za potpis'],['#/pregled-naloga','Pregled naloga'],['#/nalozi-iz-datoteke','Nalozi iz datoteke'],
  ['#/predlosci','Predlošci'],['#/predlosci/novi','Novi predložak'],['#/zahtjevi','Zahtjevi'],['#/mjenjacnica','Mjenjačnica'],['#/stednja','Štednja'],['#/stednja/nova','Nova štednja'],['#/kartice','Kartice'],['#/krediti','Krediti'],
  ['#/pristupacnost','Izjava o pristupačnosti'],['#/dev/zahtjevi','Administracija zahtjeva'],['#/dev/pain001','Generator pain.001'],['#/dev/hub3','Generator HUB-3 barkoda'],['#/dev/docs','Dokumentacija'],['#/dev/stil','Stilski vodič'],['#/dev/testovi','Testovi'],['#/dev/lokalizacija','Lokalizacija'],[A11Y_HASH,'Ova stranica (Pristupačnost)']];
const IMPACTS=[['critical','Kritično'],['serious','Ozbiljno'],['moderate','Umjereno'],['minor','Manje']];
const ax={running:false,results:null,ts:null};
let axeP=null;
function loadAxe(){
  if(window.axe)return Promise.resolve();
  if(!axeP)axeP=new Promise((res,rej)=>{const s=document.createElement('script');s.src=AXE.src;s.async=true;s.onload=()=>window.axe?res():rej(new Error('axe-core nije učitan.'));s.onerror=()=>{axeP=null;s.remove();rej(new Error('axe-core nije učitan (provjerite internetsku vezu).'));};document.head.appendChild(s);});
  return axeP;
}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const status=m=>{$('#axStatus').textContent=m;};
async function checkRoute(hash,label,theme){
  if(location.hash!==hash){location.hash=hash;await wait(700);}
  const html=document.documentElement,old=html.dataset.theme;
  if(theme)html.dataset.theme=theme;
  await wait(150);
  // The axe panel of this page is excluded only while it is hidden; on its own route it is checked too
  const r=await window.axe.run(document,{runOnly:{type:'tag',values:TAGS},resultTypes:['violations']});
  html.dataset.theme=old;
  return r.violations.map(v=>({route:hash,label,theme:theme||old,id:v.id,impact:v.impact||'minor',help:v.help,helpUrl:v.helpUrl,tags:v.tags.filter(t=>/^wcag/.test(t)),
    nodes:v.nodes.map(n=>({target:n.target.join(' '),html:n.html.slice(0,300),summary:n.failureSummary}))}));
}
async function run(routes){
  if(ax.running)return;
  ax.running=true;$('#axRun').disabled=$('#axAll').disabled=true;
  try{
    status('Učitavam axe-core…');await loadAxe();
    const themes=$('#axThemes').checked?['light','dark']:[null],out=[];
    for(const [hash,label] of routes)for(const th of themes){
      status(`Provjeravam: ${label}${th?` (${th==='dark'?'tamna':'svijetla'} tema)`:''}…`);
      try{out.push(...await checkRoute(hash,label,th));}catch(e){out.push({route:hash,label,theme:th,id:'greska-provjere',impact:'minor',help:e.message,nodes:[]});}
    }
    ax.results=out;ax.ts=new Date().toISOString();
    if(location.hash!==A11Y_HASH){location.hash=A11Y_HASH;await wait(500);}
    render();
    const n=k=>out.filter(v=>v.impact===k).length;
    status(`Gotovo: ${out.length} nalaza (kritično ${n('critical')}, ozbiljno ${n('serious')}, umjereno ${n('moderate')}, manje ${n('minor')}).`);
  }catch(e){status(e.message);}
  finally{ax.running=false;$('#axRun').disabled=$('#axAll').disabled=false;}
}
function render(){
  const l=ax.results;$('#axDl').disabled=!l;
  if(!l){$('#axOut').innerHTML='<p class="sub">Još nema rezultata. Odaberite ekran i pokrenite provjeru.</p>';return;}
  if(!l.length){$('#axOut').innerHTML='<div class="stinfo">axe-core nije našao povrede pravila na provjerenim ekranima. Ručna provjera je i dalje potrebna (docs/accessibility.md).</div>';return;}
  $('#axOut').innerHTML=IMPACTS.map(([k,lab])=>{
    const g=l.filter(v=>v.impact===k);if(!g.length)return '';
    const byRule={};g.forEach(v=>(byRule[v.id]=byRule[v.id]||[]).push(v));
    return `<section class="card panel ax-grp" aria-labelledby="axH-${k}"><h2 id="axH-${k}"><span class="badge ax-${k}">${lab}</span> ${Object.keys(byRule).length} ${Object.keys(byRule).length===1?'pravilo':'pravila'}, ${g.reduce((s,v)=>s+v.nodes.length,0)} elemenata</h2>
      ${Object.entries(byRule).map(([id,vs])=>`<details class="dsec ax-rule"><summary><span><b>${esc(vs[0].help)}</b> <code>${esc(id)}</code></span><span class="hint">${vs.reduce((s,v)=>s+v.nodes.length,0)}</span><i class="ti ti-chevron-down" aria-hidden="true"></i></summary>
        <div class="dsec-body"><p class="sub" style="white-space:normal">${esc(vs[0].tags?vs[0].tags.join(', '):'')}${vs[0].helpUrl?` · <a href="${esc(vs[0].helpUrl)}" target="_blank" rel="noopener">opis pravila</a>`:''}</p>
        <ul class="ax-nodes">${vs.flatMap(v=>v.nodes.map(n=>`<li><span class="sub">${esc(v.label)}${v.theme?` · ${v.theme==='dark'?'tamna':'svijetla'}`:''}</span><code>${esc(n.target)}</code><pre>${esc(n.html)}</pre>${n.summary?`<p>${esc(n.summary)}</p>`:''}</li>`)).join('')}</ul></div></details>`).join('')}
    </section>`;}).join('');
}
$('#axRoute').innerHTML=A11Y_ROUTES.map(([h,l])=>`<option value="${h}">${esc(l)}</option>`).join('');
$('#axRun').addEventListener('click',()=>{const h=$('#axRoute').value;run(A11Y_ROUTES.filter(r=>r[0]===h));});
// "Provjeri sve ekrane" checks the app's screens; Dev screens can still be checked one by one
$('#axAll').addEventListener('click',()=>run(A11Y_ROUTES.filter(([h])=>!h.startsWith('#/dev/'))));
$('#axDl').addEventListener('click',()=>{
  if(!ax.results)return;
  const blob=new Blob([JSON.stringify({date:ax.ts,axe:AXE.version,tags:TAGS,url:location.href.split('#')[0],violations:ax.results},null,2)],{type:'application/json'});
  const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=`axe-${(ax.ts||'').slice(0,10)}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);
  status('Nalazi su preuzeti kao JSON.');
});
// Route #/dev/a11y (called by router.js)
export function showAxe(){if(curView==='devA11y')render();}
