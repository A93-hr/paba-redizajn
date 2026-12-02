/* Light copy of ../js/dev/testovi.js: Light screens, light and dark theme. */
/* Dev → Testovi (route #/dev/testovi): runs the unit tests in the browser, in the running app.
   Groups: Logika (rules in js/core and js/lib), Ekrani (every route and screen interactions that change no data) and
   Vizual (style conventions on every screen, optionally in both themes). While screen and visual tests run the app moves
   from route to route; a bar at the top shows progress and Zaustavi. Results can be downloaded as JSON. */
import {$} from '../core/util.js';
import {curView} from '../router.js';
import {announce,esc} from '../ui/common.js';
import {runSuites,wait} from './test-lib.js';
import {LOGIC_SUITES} from './testovi-logika.js';
import {SCREEN_ROUTES,TEST_HASH,screenSuites} from './testovi-ekrani.js';
import {visualSuites} from './testovi-vizual.js';
const GROUPS=[['logika','Logika'],['ekrani','Ekrani'],['vizual','Vizual']];
const tv={running:false,stop:false,res:null};
const status=m=>{$('#tsStatus').textContent=m;};
function chosen(){
  const g=GROUPS.map(([k])=>k).filter(k=>$(`#tsG-${k}`).checked),route=$('#tsRoute').value||null;
  const themes=$('#tsThemes').checked?['light','dark']:[];
  return[...(g.includes('logika')&&!route?LOGIC_SUITES:[]),...(g.includes('ekrani')?screenSuites(route):[]),...(g.includes('vizual')?visualSuites(route,themes):[])];
}
function runBar(on,text){
  let b=$('#tsRunBar');
  if(on&&!b){document.body.insertAdjacentHTML('beforeend','<div class="ts-runbar" id="tsRunBar" role="status"><span id="tsRunTxt"></span><button type="button" class="btn" id="tsStopBtn">Zaustavi</button></div>');b=$('#tsRunBar');$('#tsStopBtn').addEventListener('click',()=>{tv.stop=true;});}
  if(!on){if(b)b.remove();return;}
  $('#tsRunTxt').textContent=text;
}
async function run(){
  if(tv.running)return;
  const suites=chosen();if(!suites.length){status('Odaberite barem jednu skupinu testova.');return;}
  tv.running=true;tv.stop=false;$('#tsRun').disabled=true;
  const theme=document.documentElement.dataset.theme,t0=performance.now();
  status('Testovi se izvode…');
  try{
    const r=await runSuites(suites,{onStep:(txt,done,total)=>runBar(true,`Testovi ${done+1}/${total} · ${txt}`),stop:()=>tv.stop});
    r.ms=Math.round(performance.now()-t0);tv.res=r;
  }finally{
    document.documentElement.dataset.theme=theme;runBar(false);
    if(location.hash!==TEST_HASH){location.hash=TEST_HASH;await wait(300);}
    tv.running=false;$('#tsRun').disabled=false;
  }
  render();
  const s=summary(tv.res);
  status(`${tv.res.stopped?'Zaustavljeno. ':''}Prošlo ${s.ok}, palo ${s.bad}, preskočeno ${s.skip} od ${s.n} testova (${(tv.res.ms/1000).toFixed(1)} s).`);
  announce(`Testovi završeni: prošlo ${s.ok}, palo ${s.bad}.`,s.bad>0);
  const f=$('#tsOut details[open] summary')||$('#tsOut h2');if(f)f.focus();
}
function summary(r){
  const all=r.results.flatMap(s=>s.tests);
  return{n:all.length,ok:all.filter(x=>x.ok&&!x.skip).length,bad:all.filter(x=>!x.ok).length,skip:all.filter(x=>x.ok&&x.skip).length};
}
function render(){
  const r=tv.res;$('#tsDl').disabled=!r;
  if(!r){$('#tsOut').innerHTML='<p class="sub">Još nema rezultata. Odaberite skupine i pokrenite testove.</p>';return;}
  const s=summary(r);
  $('#tsOut').innerHTML=`<section class="card panel" aria-labelledby="tsSumH"><h2 id="tsSumH" tabindex="-1">Rezultati</h2>
    <div class="tr-tiles ts-tiles"><div class="tr-tile"><b class="${s.bad?'neg':'in'}">${s.bad}</b><span>palo</span></div><div class="tr-tile"><b class="in">${s.ok}</b><span>prošlo</span></div><div class="tr-tile"><b>${s.skip}</b><span>preskočeno</span></div><div class="tr-tile"><b>${(r.ms/1000).toFixed(1)} s</b><span>trajanje</span></div></div>
    ${GROUPS.map(([g,l])=>{const ss=r.results.filter(x=>x.group===g);if(!ss.length)return '';
      return `<h3 class="ts-gh">${l}</h3>${ss.map(x=>{const bad=x.tests.filter(y=>!y.ok).length;
        return `<details class="dsec ts-suite"${bad?' open':''}><summary><span><span class="badge ${bad?'b-rej':'b-ok'}">${bad?`${bad} palo`:'OK'}</span> ${esc(x.name)}</span><span class="hint">${x.tests.length-bad}/${x.tests.length}</span><i class="ti ti-chevron-down" aria-hidden="true"></i></summary>
          <div class="dsec-body"><ul class="ts-list">${x.tests.map(y=>`<li class="${y.ok?(y.skip?'skip':'ok'):'bad'}"><i class="ti ti-${y.ok?(y.skip?'player-skip-forward':'check'):'x'}" aria-hidden="true"></i><span><span class="vh">${y.ok?(y.skip?'Preskočeno':'Prošlo'):'Palo'}: </span>${esc(y.name)} <span class="sub">${y.ms} ms</span>${y.skip?`<span class="sub ts-why">${esc(y.skip)}</span>`:''}${y.fails.length?`<ul class="ts-fails">${y.fails.map(f=>`<li>${esc(f)}</li>`).join('')}</ul>`:''}</span></li>`).join('')}</ul></div></details>`;}).join('')}`;}).join('')}
  </section>`;
}
$('#tsRoute').innerHTML='<option value="">Svi ekrani</option>'+SCREEN_ROUTES.map(([h,l])=>`<option value="${h}">${esc(l)}</option>`).join('');
$('#tsRun').addEventListener('click',run);
$('#tsDl').addEventListener('click',()=>{
  if(!tv.res)return;
  const blob=new Blob([JSON.stringify(Object.assign({summary:summary(tv.res)},tv.res),null,2)],{type:'application/json'});
  const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=`testovi-${tv.res.ts.slice(0,10)}.json`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);
  status('Rezultati su preuzeti kao JSON.');
});
// Route #/dev/testovi (called by router.js)
export function showTests(){if(curView==='devTests'&&!tv.running)render();}
