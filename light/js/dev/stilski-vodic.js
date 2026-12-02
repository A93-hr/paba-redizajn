/* Light copy of ../js/dev/stilski-vodic.js in the advanced version: Light components only (styleguide.js), light and dark theme. */
/* Dev → Stilski vodič (route #/dev/stil, #/dev/stil/<sekcija>): live examples from the registry in dev/styleguide.js.
   Examples use the real app classes, so they always show the current styles. Demos never touch the store. */
import {$} from '../core/util.js';
import {highlightIn} from './dokumentacija.js';
import {SG_ITEMS,SG_SECTIONS} from './styleguide.js';
import {curView} from '../router.js';
import {bindResp,checkResp,closeModal,copyWithFeedback,esc,makeChallenge,norm,openModal,registerModal,setSeg,showChallenge} from '../ui/common.js';
import {moneyInput} from '../ui/iznos.js';
import {enhanceTerms} from '../screens/veze.js';
import {applyTheme} from '../ui/shell.js';
import {mountThemeEditor} from './tema-editor.js';
export const STYLE_HASH='#/dev/stil';
const sg={sec:SG_SECTIONS[0][0],q:'',focusItem:null};
const secOf=id=>SG_SECTIONS.find(s=>s[0]===id);

/* ---- Tokens read from the loaded stylesheets ---- */
function readTokens(){
  const light={},dark={};
  for(const sh of Array.from(document.styleSheets||[])){
    let rules;try{rules=sh.cssRules;}catch(e){continue;}
    for(const r of rules){
      if(!r.style||!r.selectorText)continue;
      const sel=r.selectorText.replace(/\s/g,''),tgt=sel===':root'?light:/^\[data-theme=["']?dark["']?\]$/.test(sel)?dark:null;
      if(!tgt)continue;
      for(let i=0;i<r.style.length;i++){const p=r.style[i];if(p.startsWith('--'))tgt[p]=r.style.getPropertyValue(p).trim();}
    }
  }
  return{light,dark};
}
const TOKEN_GROUPS=[['Boje',n=>/^--(bg|surface|brand|pick)/.test(n)],['Tekst',n=>/^--text/.test(n)],['Rubovi',n=>/^--border/.test(n)],['Stanja',n=>/^--(ok|warn|danger|focus)/.test(n)],['Radius',n=>/radius/.test(n)],['Ostalo',()=>true]];
const isColor=v=>/^(#|rgb|hsl)/i.test(v||'');
function renderTokens(el){
  const {light,dark}=readTokens(),names=[...new Set(Object.keys(light).concat(Object.keys(dark)))],seen=new Set();
  if(!names.length){el.innerHTML='<div class="dev-err">Stilovi nisu dostupni za čitanje (styles.css se mora posluživati s istog poslužitelja).</div>';return;}
  const sw=v=>isColor(v)?`<span class="sg-sw" style="background:${esc(v)}"></span>`:'';
  el.innerHTML=TOKEN_GROUPS.map(([g,test])=>{
    const l=names.filter(n=>!seen.has(n)&&test(n));l.forEach(n=>seen.add(n));
    if(!l.length)return '';
    return `<h4 class="sg-tok-h">${g}</h4><table class="sg-tok" aria-label="Tokeni: ${g}"><thead><tr><th scope="col">Varijabla</th><th scope="col">Svijetla</th><th scope="col">Tamna</th></tr></thead><tbody>${l.map(n=>{
      const lv=light[n]||'',dv=dark[n]||lv;
      return `<tr><th scope="row"><button type="button" class="linkbtn mono" data-copy="var(${n})" aria-label="Kopiraj var(${n})">${n}</button></th><td>${sw(lv)}<span class="mono">${esc(lv)}</span></td><td>${sw(dv)}<span class="mono">${esc(dv)}${dark[n]?'':' <span class="muted">(ista)</span>'}</span></td></tr>`;}).join('')}</tbody></table>`;
  }).join('');
}

/* ---- Demo behaviours (mount) ---- */
function demoChallenge(root){
  let ch=makeChallenge();
  const q=s=>root.querySelector(s),inp=q('[data-sg-resp]'),err=q('[data-sg-err]');
  const show=()=>showChallenge(q('[data-sg-chal]'),ch,c=>{ch=c;});show();bindResp(inp,err);
  q('[data-sg-mock]').addEventListener('click',()=>{inp.value=ch.resp;inp.focus();});
  q('[data-sg-sign]').addEventListener('click',()=>{
    if(!checkResp(inp,err,ch))return;
    err.textContent='Demo: potpis prihvaćen, ništa nije spremljeno.';err.classList.add('sg-ok');
    ch=makeChallenge();show();inp.value='';
  });
}
const MOUNTS={
  seg:el=>el.querySelectorAll('.seg').forEach(s=>s.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;s.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));})),
  chal:el=>demoChallenge(el),
  terms:el=>enhanceTerms(el),
  modal:el=>el.querySelector('[data-sg-modal]').addEventListener('click',()=>{$('#sgDlgBody').innerHTML=$('#sgChalTpl').innerHTML;demoChallenge($('#sgDlgBody'));openModal('sgDlg','#sgDlgBody input');}),
  copy:el=>el.querySelector('[data-sg-copydemo]').addEventListener('click',e=>copyWithFeedback(e.currentTarget,'HR7224080021100122301')),
  themeEditor:el=>mountThemeEditor(el.querySelector('.te-mount'))};
registerModal('sgDlg');
$('#sgDlgClose').addEventListener('click',()=>closeModal('sgDlg'));
// Measured font size and weight for typography examples
function measure(el){
  el.querySelectorAll('[data-sg-measure]').forEach(n=>{const cs=getComputedStyle(n);n.insertAdjacentHTML('afterend',`<div class="sg-measure">${n.tagName.toLowerCase()}${n.className?'.'+n.className.split(' ').join('.'):''} · ${cs.fontSize} / ${cs.fontWeight} · line-height ${cs.lineHeight}</div>`);});
}

/* ---- Navigation and content ---- */
function itemMatches(it,q){return !q||norm(`${it.name} ${it.desc} ${(it.classes||[]).join(' ')}`).includes(q);}
function renderNav(){
  const q=norm(sg.q);
  // Editor teme is not in the section list: it has its own tab in the page header
  const html=SG_SECTIONS.filter(([id])=>id!=='tema').map(([id,label])=>{
    const items=SG_ITEMS.filter(it=>it.section===id&&itemMatches(it,q)),secHit=!q||norm(label).includes(q);
    if(!secHit&&!items.length)return '';
    return `<li><a href="${STYLE_HASH}/${id}"${id===sg.sec?' aria-current="page"':''}><b>${esc(label)}</b></a>${q&&items.length?`<ul>${items.map(it=>`<li><a href="${STYLE_HASH}/${id}" data-item="${it.id}">${esc(it.name)}</a></li>`).join('')}</ul>`:''}</li>`;
  }).join('');
  $('#sgNav').innerHTML=html||'<li class="sub">Ništa ne odgovara pretrazi.</li>';
}
function itemHTML(it){
  // A tool (Editor teme) is shown without the example frame and the copyable snippet
  if(it.tool)return `<section class="card sg-item sg-tool-item" id="sg-${it.id}" aria-labelledby="sgh-${it.id}"><h3 id="sgh-${it.id}" tabindex="-1">${esc(it.name)}</h3><p class="sg-desc">${esc(it.desc)}</p><div class="sg-tool" data-ex="${it.id}">${it.html}</div>${it.a11y?`<p class="sg-a11y"><i class="ti ti-accessible" aria-hidden="true"></i><span><b>Pristupačnost:</b> ${esc(it.a11y)}</span></p>`:''}</section>`;
  return `<section class="card sg-item" id="sg-${it.id}" aria-labelledby="sgh-${it.id}">
    <h3 id="sgh-${it.id}" tabindex="-1">${esc(it.name)}</h3>
    <p class="sg-desc">${esc(it.desc)}</p>
    ${(it.classes||[]).length?`<div class="sg-classes" aria-label="Klase i varijante">${it.classes.map(c=>`<code>${esc(c)}</code>`).join('')}</div>`:''}
    <div class="sg-ex" data-ex="${it.id}">${it.html}</div>
    <div class="sg-code"><div class="sg-code-h"><span>HTML</span><button type="button" class="btn sg-copy" data-copy-item="${it.id}" data-kind="html">${'<i class="ti ti-copy" aria-hidden="true"></i>'}Kopiraj</button></div><pre><code class="language-html">${esc(it.html)}</code></pre></div>
    ${it.js?`<div class="sg-code"><div class="sg-code-h"><span>JS</span><button type="button" class="btn sg-copy" data-copy-item="${it.id}" data-kind="js"><i class="ti ti-copy" aria-hidden="true"></i>Kopiraj</button></div><pre><code class="language-javascript">${esc(it.js)}</code></pre></div>`:''}
    ${it.a11y?`<p class="sg-a11y"><i class="ti ti-accessible" aria-hidden="true"></i><span><b>Pristupačnost:</b> ${esc(it.a11y)}</span></p>`:''}
  </section>`;
}
function renderBody(){
  const s=secOf(sg.sec)||SG_SECTIONS[0],items=SG_ITEMS.filter(it=>it.section===s[0]);
  const body=$('#sgBody');
  body.innerHTML=`<div class="sg-sec-h"><h2>${esc(s[1])}</h2><p class="sub">${esc(s[2])}</p></div>${items.map(itemHTML).join('')}`;
  items.forEach(it=>{
    const ex=body.querySelector(`[data-ex="${it.id}"]`);
    if(it.render==='tokens')renderTokens(ex.querySelector('.sg-tokens'));
    if(it.mount&&MOUNTS[it.mount])MOUNTS[it.mount](ex);
    // Amount fields in the examples behave as in the app (typed right to left)
    ex.querySelectorAll('input.amtin').forEach(i=>{const v=i.getAttribute('value');moneyInput(i);if(v!=null)i.value=v;});
    measure(ex);
  });
  highlightIn(body);
  if(sg.focusItem){const h=$('#sgh-'+sg.focusItem);sg.focusItem=null;if(h){h.scrollIntoView({block:'start'});h.focus({preventScroll:true});}}
}
function syncTheme(){setSeg('#sgTheme',document.documentElement.dataset.theme==='dark'?'dark':'light');}
new MutationObserver(()=>{syncTheme();if(curView==='devStyle'&&sg.sec==='tokeni')renderBody();}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
// The theme switch is the same app setting as Tema in the profile menu
document.querySelectorAll('#sgTheme button').forEach(b=>b.addEventListener('click',()=>applyTheme(b.dataset.v)));
$('#sgQ').addEventListener('input',()=>{sg.q=$('#sgQ').value;renderNav();});
$('#sgNav').addEventListener('click',e=>{const a=e.target.closest('a[data-item]');if(a)sg.focusItem=a.dataset.item;if(a&&a.getAttribute('href')===location.hash){e.preventDefault();showStyleGuide();}});
$('#sgBody').addEventListener('click',e=>{
  const c=e.target.closest('[data-copy]');if(c){copyWithFeedback(c,c.dataset.copy);return;}
  const b=e.target.closest('[data-copy-item]');if(!b)return;
  const it=SG_ITEMS.find(x=>x.id===b.dataset.copyItem);if(it)copyWithFeedback(b,b.dataset.kind==='js'?it.js:it.html);
});

// Route #/dev/stil[/<sekcija>] (called by router.js)
export function showStyleGuide(){
  const id=location.hash.slice(STYLE_HASH.length).replace(/^\//,'');
  sg.sec=secOf(id)?id:SG_SECTIONS[0][0];
  // Editor teme: own tab, full width without the section list
  const ed=sg.sec==='tema';
  $('#sgMain').classList.toggle('sg-editor',ed);
  [['#sgTabGuide',!ed],['#sgTabTheme',ed]].forEach(([s,on])=>{if(on)$(s).setAttribute('aria-current','page');else $(s).removeAttribute('aria-current');});
  syncTheme();renderNav();renderBody();
}
