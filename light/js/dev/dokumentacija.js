/* Light copy of ../js/dev/dokumentacija.js in the advanced version (reads light/docs/index.json). */
/* Dev → Dokumentacija (route #/dev/docs, #/dev/docs/<path>): Markdown files listed in the manifest docs/index.json
   (a static server cannot list files). The file is fetched from the same server, rendered with marked, sanitised
   with DOMPurify and highlighted with highlight.js; libraries load on first use (devLib). */
import {$,fetchFresh} from '../core/util.js';
import {curView} from '../router.js';
import {copyWithFeedback,esc,norm} from '../ui/common.js';
export const DOCS_HASH='#/dev/docs';
const LIBS={
  marked:{src:'https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js',n:'marked',ok:()=>!!window.marked},
  purify:{src:'https://cdnjs.cloudflare.com/ajax/libs/dompurify/3.1.6/purify.min.js',n:'DOMPurify',ok:()=>!!window.DOMPurify},
  hljs:{src:'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.10.0/highlight.min.js',n:'highlight.js',ok:()=>!!window.hljs,css:true}};
const HLJS_CSS={light:'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.10.0/styles/github.min.css',dark:'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.10.0/styles/github-dark.min.css'};
const libP={};
// Loads a CDN library once (global script); rejects with a Croatian message
export function devLib(k){
  const L=LIBS[k];if(L.ok())return Promise.resolve();
  if(!libP[k])libP[k]=new Promise((res,rej)=>{
    const s=document.createElement('script');s.src=L.src;s.async=true;
    s.onload=()=>{if(!L.ok()){delete libP[k];return rej(new Error(`${L.n} nije učitan.`));}if(L.css)hljsTheme();res();};
    s.onerror=()=>{delete libP[k];s.remove();rej(new Error(`${L.n} nije učitan (provjerite internetsku vezu).`));};
    document.head.appendChild(s);
  });
  return libP[k];
}
// Code highlighting theme follows the app theme. Both stylesheets stay loaded and the inactive one gets media="not all"
// (the disabled property is unreliable on a <link> whose sheet has not loaded yet, and then the dark colours land on the light theme)
function hljsTheme(){
  Object.entries(HLJS_CSS).forEach(([k,href])=>{if(!document.getElementById('hljs-'+k)){const l=document.createElement('link');l.rel='stylesheet';l.href=href;l.id='hljs-'+k;document.head.appendChild(l);}});
  const dark=document.documentElement.dataset.theme==='dark';
  $('#hljs-light').media=dark?'not all':'all';$('#hljs-dark').media=dark?'all':'not all';
}
new MutationObserver(()=>{if(document.getElementById('hljs-light'))hljsTheme();}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
// Highlights code blocks inside el when highlight.js is available (failures leave plain monospace code)
export function highlightIn(el){devLib('hljs').then(()=>el.querySelectorAll('pre code').forEach(c=>window.hljs.highlightElement(c)),()=>{});}

const dd={list:null,err:null,path:null,raw:'',q:''};
// Read again every time the screen opens, so a changed manifest shows without reloading the app
async function loadManifest(){
  try{
    const r=await fetchFresh('docs/index.json');
    if(!r.ok)throw new Error(`HTTP ${r.status}`);
    const l=await r.json();if(!Array.isArray(l))throw new Error('manifest nije popis');
    dd.list=l;dd.err=null;
  }catch(e){dd.err=`Manifest docs/index.json nije moguće učitati (${e.message}).`;dd.list=[];}
  return dd.list;
}
function renderList(){
  const q=norm(dd.q),l=dd.list.filter(d=>!q||norm(`${d.path} ${d.title} ${d.desc||''}`).includes(q));
  $('#ddList').innerHTML=dd.err?`<li class="dev-err">${esc(dd.err)}</li>`:l.length?l.map(d=>`<li><a href="${DOCS_HASH}/${encodeURI(d.path)}"${d.path===dd.path?' aria-current="page"':''}><b>${esc(d.title||d.path)}</b><span class="mono">${esc(d.path)}</span>${d.desc?`<span class="sub">${esc(d.desc)}</span>`:''}</a></li>`).join(''):'<li class="sub">Nijedna datoteka ne odgovara pretrazi.</li>';
}
const slug=s=>norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'sekcija';
const dirOf=p=>p.includes('/')?p.slice(0,p.lastIndexOf('/')+1):'';
function resolvePath(base,rel){const parts=(dirOf(base)+rel).split('/'),out=[];parts.forEach(p=>{if(p==='..')out.pop();else if(p&&p!=='.')out.push(p);});return out.join('/');}
// Raw HTML in the Markdown is shown as text, not rendered: the docs quote tags (<script type="module">, <details>, placeholders
// such as <id>) and DOMPurify would drop them, an unclosed <script> together with the rest of the file. Comments stay hidden.
let rawHtmlSet=false;
function rawHtmlAsText(){
  if(rawHtmlSet)return;rawHtmlSet=true;
  window.marked.use({renderer:{html(h,block){
    const t=typeof h==='object'?h.text:h,b=typeof h==='object'?h.block:block;
    if(/^\s*<!--[\s\S]*-->\s*$/.test(t))return '';
    return b?`<p>${esc(t)}</p>`:esc(t);
  }}});
}
async function openDoc(path){
  dd.path=path;renderList();
  const doc=$('#ddDoc'),meta=dd.list.find(d=>d.path===path);
  doc.innerHTML=`<p class="sub">Učitavam ${esc(path)}…</p>`;
  let raw;
  try{const r=await fetchFresh(path);if(!r.ok)throw new Error(`HTTP ${r.status}`);raw=await r.text();}
  catch(e){if(dd.path===path)doc.innerHTML=`<div class="dev-err" role="alert"><b>Datoteku nije moguće učitati:</b> <span class="mono">${esc(path)}</span> (${esc(e.message)}).<br>Provjerite postoji li datoteka na poslužitelju i je li putanja u docs/index.json ispravna.</div>`;return;}
  try{await Promise.all([devLib('marked'),devLib('purify')]);}
  catch(e){if(dd.path===path)doc.innerHTML=`<div class="dev-err" role="alert">${esc(e.message)} Markdown se prikazuje kao običan tekst.</div><pre class="md-raw">${esc(raw)}</pre>`;return;}
  if(dd.path!==path)return;
  dd.raw=raw;
  rawHtmlAsText();
  const html=window.DOMPurify.sanitize(window.marked.parse(raw,{gfm:true}));
  doc.innerHTML=`<div class="dev-doc-head"><div style="min-width:0"><h2>${esc(meta?meta.title:path)}</h2><div class="sub mono">${esc(path)}</div></div>
    <div class="dev-doc-acts"><button type="button" class="btn" id="ddCopy"><i class="ti ti-copy" aria-hidden="true"></i>Kopiraj Markdown</button><a class="btn" href="${encodeURI(path)}?v=${Date.now()}" target="_blank" rel="noopener"><i class="ti ti-external-link" aria-hidden="true"></i>Otvori izvornu datoteku</a></div></div>
    <div class="dev-doc-grid"><nav class="dev-toc" id="ddToc" aria-label="Sadržaj datoteke"></nav><div class="md-body" id="ddBody">${html}</div></div>`;
  const body=$('#ddBody'),used={};
  // One h1 per screen: Markdown headings are shifted down one level (# → h2, ## → h3 …)
  [...body.querySelectorAll('h6,h5,h4,h3,h2,h1')].forEach(h=>{const n=Math.min(6,+h.tagName[1]+1),x=document.createElement('h'+n);x.innerHTML=h.innerHTML;h.replaceWith(x);});
  // Heading ids for the table of contents; in-page links scroll instead of changing the route
  body.querySelectorAll('h2,h3,h4,h5').forEach(h=>{let id='md-'+slug(h.textContent);if(used[id])id+='-'+(++used[id]);else used[id]=1;h.id=id;h.tabIndex=-1;});
  body.querySelectorAll('a[href]').forEach(a=>{
    const href=a.getAttribute('href');
    if(href.startsWith('#'))a.dataset.slug='md-'+slug(decodeURIComponent(href.slice(1)));
    else if(/^[a-z]+:/i.test(href)){a.target='_blank';a.rel='noopener noreferrer';}
    else if(/\.md(#.*)?$/i.test(href))a.setAttribute('href',`${DOCS_HASH}/${encodeURI(resolvePath(path,href.replace(/#.*$/,'')))}`);
    else a.setAttribute('href',encodeURI(resolvePath(path,href)));
  });
  const hs=[...body.querySelectorAll('h3,h4')];
  $('#ddToc').innerHTML=hs.length?`<div class="dev-toc-h">Sadržaj</div><ul>${hs.map(h=>`<li class="${h.tagName==='H4'?'l3':''}"><button type="button" class="linkbtn" data-slug="${h.id}">${esc(h.textContent)}</button></li>`).join('')}</ul>`:'';
  $('#ddToc').hidden=!hs.length;
  highlightIn(body);
}
function goSlug(id){const h=document.getElementById(id);if(h){h.scrollIntoView({block:'start'});h.focus({preventScroll:true});}}
$('#ddDoc').addEventListener('click',e=>{
  const s=e.target.closest('[data-slug]');if(s){e.preventDefault();goSlug(s.dataset.slug);return;}
  const c=e.target.closest('#ddCopy');if(c)copyWithFeedback(c,dd.raw);
});
$('#ddQ').addEventListener('input',()=>{dd.q=$('#ddQ').value;renderList();});

// Route #/dev/docs[/<path>] (called by router.js)
export async function showDevDocs(){
  await loadManifest();
  if(curView!=='devDocs')return;
  const rest=location.hash.slice(DOCS_HASH.length).replace(/^\//,''),path=rest?decodeURI(rest):'';
  renderList();
  // The file is fetched again on every visit (the rendered view stays in the hidden screen otherwise)
  if(path)openDoc(path);
  else if(dd.list.length)openDoc(dd.list[0].path);
  else $('#ddDoc').innerHTML=`<div class="dev-err" role="alert">${esc(dd.err||'Manifest docs/index.json je prazan.')}</div>`;
}
