/* Light copy of ../js/dev/tema-editor.js in the advanced version: same light and dark themes and switch; the draft is Light-only (lightThemeDraft) and the files are light/styles.css and light/styles_default.css. */
/* Dev → Stilski vodič → Editor teme: the colour tokens (light and dark) and three radius tokens (frames and navigation,
   buttons, input fields) are edited with a live demo screen and a draft for the whole app (js/ui/tema-nacrt.js).
   Izvoz teme writes JSON (paba-theme/1); Uvoz teme reads it back, shows the differences and gives a prompt for Claude.
   The prompt for the current draft is also built live. Export, import and the prompt are blocked while a contrast pair fails.
   The demo's navigation (order, labels, icons) is edited in js/dev/tema-nav-editor.js and is part of the same draft.
   Izvezi styles.css gives styles.css with the draft's tokens (ready to replace the file); styles_default.css is the backup of the
   default theme, from which styles.css can be rebuilt with the default tokens. */
import {RADIUS_TOKENS,THEMES,THEME_GROUPS,THEME_LABEL,changedOf,checkContrast,contrastRatio,cssTokens,cssWithTokens,draftPrompt,fixContrast,fixPair,mergeTheme,relatedFor,shadesFor,normColor,normRadius,themeJson,themePrompt,validateTheme} from '../core/tema.js';
import {TODAY,fetchFresh,nowHMS} from '../core/util.js';
import {dl} from '../lib/docs.js';
import {announce,confirmAction,copyWithFeedback,esc,scrollBehavior} from '../ui/common.js';
import {SHELL_NAV,applyTheme} from '../ui/shell.js';
import {navFrom} from '../core/tema-nav.js';
import {bindNav,navChanges,navPanelHTML,renderNav,selectDemoNav} from './tema-nav-editor.js';
import {baseTheme,getDraft,setDraft} from '../ui/tema-nacrt.js';
const te={root:null,base:null,imp:null,file:'',active:null};
const cur=()=>document.documentElement.dataset.theme==='dark'?'dark':'light';
const vals=()=>mergeTheme(te.base,getDraft());
const ratioTxt=r=>`${String(r).replace('.',',')}:1`;
const ico=i=>`<i class="ti ti-${i}" aria-hidden="true"></i>`;
const $e=sel=>te.root.querySelector(sel);
const id=k=>'te'+k.replace(/-/g,'_');

function save(v){const d=getDraft()||{};setDraft(Object.assign(changedOf(te.base,v),{name:d.name||'',notes:d.notes||''}));}
function setToken(th,k,c){const v=vals();v[th][k]=c;save(v);}

/* ---- Demo screen: real app classes; the navigation is rendered from the draft (renderNav) ---- */
const DEMO=`<div class="te-demo-app">
  <div class="te-demo-rail"><div class="te-demo-logo">${ico('building-bank')}<span>Partner banka</span></div><div class="nav" id="teDemoNav"></div>
    <div class="te-demo-foot"><a>${ico('accessible')}<span>Pristupačnost</span></a></div></div>
  <div class="te-demo-main">
    <div class="te-demo-top"><span class="search">${ico('search')}<span class="t">Pretraži ili upiši naredbu</span><kbd>Ctrl K</kbd></span><span class="demo-tag">${ico('flask')}Demo</span><span class="ghost">${ico('bell')}</span><span class="avatar">MH</span></div>
    <div class="te-demo-h">Računi</div>
    <div class="te-demo-cards">
      <div class="card acc"><div class="nm"><span class="acc-sel" aria-pressed="true">Tekući 1223</span></div><div class="ibanrow"><span class="iban">HR72 2408 0021 1001 2230 1</span></div><div class="big">28.996,35 EUR</div><div class="cap">raspoloživo</div><div class="bar"><span class="te-bar-a"></span><span class="te-bar-b"></span><span class="te-bar-c"></span></div></div>
      <div class="card acc"><div class="nm"><span class="acc-sel" aria-pressed="false">Pričuva</span><span class="badge b-rej">U minusu</span></div><div class="ibanrow"><span class="iban">HR68 2408 0021 1000 0888 3</span></div><div class="big neg">−850,20 EUR</div><div class="cap">raspoloživo</div><div class="bar"><span class="te-bar-d"></span></div></div>
    </div>
    <div class="te-demo-row"><button type="button" class="btn primary">${ico('send')}Novo plaćanje</button><button type="button" class="btn">${ico('arrows-right-left')}Prijenos</button><button type="button" class="btn">${ico('scan')}Plati uplatnicu</button><button type="button" class="linkbtn">Prikaži u prometu</button></div>
    <div class="banner">${ico('signature')}<span><b>3 naloga</b> čekaju vaš potpis · ukupno 3.254,67 EUR</span><button type="button" class="btn">Pregledaj</button></div>
    <div class="card te-demo-list"><div class="te-demo-tools"><b>Promet</b><div class="seg"><button type="button" aria-pressed="false">7 dana</button><button type="button" aria-pressed="true">Ovaj mjesec</button><button type="button" aria-pressed="false">Prošli mjesec</button></div><span class="filter">${ico('filter')}<span class="sub">Opis, protustrana, IBAN</span></span></div>
      <table class="tbl"><colgroup><col class="te-c-no"><col><col class="te-c-amt"></colgroup><thead><tr><th>Referencija</th><th>Opis</th><th class="num">Iznos</th></tr></thead><tbody>
        <tr class="trow"><td class="mono c-no">999001</td><td><div class="dwrap"><span class="ico in">${ico('arrow-down')}</span><div class="dtxt"><div class="dtop"><span class="ttl">Uplata kupca · račun 114-1-1</span><span class="badge b-inst">${ico('bolt')}Instant</span></div><div class="sub">Kovač obrt</div></div></div></td><td class="num"><div class="amt in">+88,17 EUR</div></td></tr>
        <tr class="trow selected"><td class="mono c-no">999032</td><td><div class="dwrap"><span class="ico out">${ico('arrow-up')}</span><div class="dtxt"><div class="dtop"><span class="ttl">Informatička oprema</span><span class="badge b-pend">U obradi</span></div><div class="sub">Links d.o.o.</div></div></div></td><td class="num"><div class="amt">−480,00 EUR</div></td></tr>
        <tr class="trow"><td class="mono c-no">999040</td><td><div class="dwrap"><span class="ico out">${ico('arrow-up')}</span><div class="dtxt"><div class="dtop"><span class="ttl">Najam ureda</span><span class="badge b-sched">U najavi</span></div><div class="sub">Nekretnine Zagreb d.o.o.</div></div></div></td><td class="num"><div class="amt soft">−1.200,00 EUR</div></td></tr>
      </tbody></table></div>
    <div class="te-demo-two">
      <div class="card panel te-demo-form"><b>Novo plaćanje</b>
        <label class="fld"><span class="flab">Naziv primatelja</span><input value="Metalis d.o.o."></label>
        <label class="fld"><span class="flab">IBAN</span><input value="HR12 3456" aria-invalid="true"><span class="ferr">IBAN nije ispravan.</span></label>
        <div class="np-row np-row-amt"><label class="fld"><span class="flab">Iznos</span><input class="amtin" inputmode="numeric" value="1.250,00"></label><label class="fld"><span class="flab">Valuta</span><select class="amt-cur"><option>EUR</option></select></label></div>
        <label class="switch"><input type="checkbox" checked><span class="sw"></span>Instant</label>
        <div class="te-demo-row"><button type="button" class="btn primary">${ico('signature')}Potpiši</button><button type="button" class="btn">Spremi</button></div></div>
      <div class="card panel"><b>Čeka potpis <span class="badge b-pend">2</span></b>
        <div class="li"><span class="ico st-draft">${ico('signature')}</span><span class="li-m li-row"><span class="li-cp">Metalis d.o.o.</span><span class="li-vop warn">${ico('alert-circle')}</span></span><span class="r">2.890,00 EUR</span></div>
        <div class="li"><span class="ico st-ok">${ico('check')}</span><span class="li-m li-row"><span class="li-cp">Links d.o.o.</span></span><span class="r">480,00 EUR</span></div>
        <dl class="kv kv-sec"><dt>Status</dt><dd><span class="badge b-ok">Izvršen</span> <span class="badge b-rej">Odbijen</span></dd><dt>Datum valute</dt><dd>27.11.2026.</dd></dl>
        <div class="vop warn">${ico('alert-circle')}<span>Djelomično podudaranje naziva primatelja.</span></div></div>
    </div>
  </div>
</div>`;

// Demo controls are out of the tab order: the demo is a pointer preview, hidden from assistive technology
const DEMO_HTML=DEMO.replace(/<(button|input|select)\b/g,'<$1 tabindex="-1"');

/* ---- Rendering ---- */
function rowHTML(th,k,v){
  const changed=v[th][k]!==te.base[th][k];
  return `<div class="te-row" data-tok="${k}"><label class="te-name" for="${id(k)}"><code>${k}</code></label>
    <input type="color" id="${id(k)}" value="${v[th][k]}" data-color="${k}">
    <input class="te-hex" value="${v[th][k]}" data-hex="${k}" maxlength="7" spellcheck="false" autocomplete="off" aria-label="${k}, heksadekadski zapis" aria-describedby="${id(k)}_e">
    <button type="button" class="ghost ia te-reset" data-reset="${k}" aria-label="Vrati zadanu vrijednost ${k}" title="Vrati zadanu vrijednost (${te.base[th][k]})"${changed?'':' disabled'}>${ico('arrow-back-up')}</button>
    <span class="ferr" id="${id(k)}_e"></span></div>`;
}
function radiusHTML(v){
  return RADIUS_TOKENS.map(([k,l])=>{const n=parseInt(v.shared[k],10),ch=v.shared[k]!==te.base.shared[k];
    return `<div class="te-rrow" data-rtok="${k}"><label class="te-rlab" for="${id(k)}"><span>${l}</span><code>${k}</code></label><input type="range" id="${id(k)}" min="0" max="24" step="1" value="${n}" data-radius="${k}" aria-valuetext="${n} piksela"><output class="te-rval" for="${id(k)}" id="${id(k)}_o">${n} px</output><button type="button" class="ghost ia te-reset" data-rreset="${k}" aria-label="Vrati zadano zaobljenje ${l}" title="Vrati zadanu vrijednost (${te.base.shared[k]})"${ch?'':' disabled'}>${ico('arrow-back-up')}</button></div>`;}).join('');
}
function render(){
  const th=cur(),v=vals(),d=getDraft()||{};
  te.root.innerHTML=`<div class="te">
    <div class="te-bar">
      <div class="seg" role="group" aria-label="Tema koja se uređuje"><button type="button" data-tth="light" aria-pressed="${th==='light'}">Svijetla</button><button type="button" data-tth="dark" aria-pressed="${th==='dark'}">Tamna</button></div>
      <span class="te-status" id="teStatus" aria-live="polite"></span>
      <a class="btn" href="#/" id="teOpenApp">${ico('external-link')}Otvori aplikaciju s nacrtom</a>
      <button type="button" class="btn" id="teDiscard">${ico('restore')}Vrati zadanu temu</button>
    </div>
    <p class="te-hint">Promjene se odmah vide na demo ekranu i u cijeloj aplikaciji (nacrt) i pamte se dok ih ne odbacite. Uređuje se ${THEME_LABEL[th]} tema; prekidač mijenja i temu aplikacije. Zaobljenja vrijede za obje teme.</p>
    <div class="te-grid">
      <div class="te-ctrl">
        <section class="te-suggest" id="teSuggest" aria-label="Prijedlozi nijansi" aria-live="polite"></section>
        ${THEME_GROUPS.map(([g,ks])=>`<fieldset class="te-grp"><legend>${g}</legend>${ks.map(k=>rowHTML(th,k,v)).join('')}</fieldset>`).join('')}
        <fieldset class="te-grp"><legend>Zaobljenja (obje teme)</legend><div id="teRadii">${radiusHTML(v)}</div></fieldset>
        ${navPanelHTML()}
        <section class="te-grp te-consec" aria-labelledby="teConH"><div class="te-con-h"><h3 id="teConH">Kontrast · ${THEME_LABEL[th]} tema</h3><button type="button" class="btn" id="teFixAll">${ico('wand')}Popravi automatski</button></div><div id="teContrast"></div><div class="te-fixmsg" id="teFixMsg" aria-live="polite"></div></section>
      </div>
      <div class="te-demo-wrap">
        <p class="te-demo-cap" id="teDemoCap">${ico('eye')}Demo ekran: prijeđite mišem i kliknite (retci, kartice računa, segmenti, navigacija) za hover i odabir. Stavke navigacije mogu se povući na novo mjesto, a dvoklik uređuje naziv i ikonu.</p>
        <p class="te-hl-cap" id="teHlCap" aria-live="polite"></p>
        <div class="te-demo-scroll" tabindex="0" role="region" aria-labelledby="teDemoCap"><div class="te-demo" aria-hidden="true">${DEMO_HTML}</div></div>
      </div>
    </div>
    <div class="te-io">
      <section class="card panel" aria-labelledby="teExpH"><h3 id="teExpH">Izvoz teme</h3>
        <label class="fld"><span class="flab">Naziv teme</span><input id="teName" maxlength="80" value="${esc(d.name||'')}" autocomplete="off"></label>
        <label class="fld"><span class="flab">Napomena</span><textarea id="teNotes" rows="3" maxlength="1000">${esc(d.notes||'')}</textarea></label>
        <div class="err" id="teExpErr" role="alert"></div>
        <div class="te-demo-row"><button type="button" class="btn primary" id="teExport" aria-describedby="teExpErr">${ico('download')}Izvezi JSON</button><button type="button" class="btn" id="teExportCss" aria-describedby="teExpErr teCssHint">${ico('file-type-css')}Izvezi styles.css</button></div>
        <p class="sub" id="teCssHint">styles.css s tokenima iz nacrta; ostala pravila ostaju ista, pa se datoteka u korijenu repozitorija samo zamijeni. Navigacija nije u CSS-u (JSON i prompt).</p>
        <div id="teCssMsg" aria-live="polite"></div>
        <div class="te-backup"><h4>Zadana tema (rezerva)</h4>
          <p class="sub" id="teBkStatus">Provjera styles_default.css…</p>
          <button type="button" class="btn" id="teRestoreCss">${ico('restore')}Preuzmi styles.css sa zadanom temom</button>
          <div id="teBkMsg" aria-live="polite"></div></div>
      </section>
      <section class="card panel" aria-labelledby="teImpH"><h3 id="teImpH">Uvoz teme</h3>
        <div class="drop te-drop" id="teDrop" tabindex="0" role="button" aria-describedby="teDropHint">${ico('file-upload')}<b>Povucite JSON teme ovdje</b><span class="sub">ili</span><span class="btn" aria-hidden="true">${ico('folder-open')}Odaberi datoteku</span><span class="sub" id="teDropHint">${te.file?`Odabrano: ${esc(te.file)}`:'Datoteka .json iz Editora teme (paba-theme/1). Enter ili razmak otvara odabir datoteke.'}</span></div>
        <input type="file" id="teFile" accept="application/json,.json" hidden>
        <details class="dsec te-paste"><summary><span>Zalijepi JSON</span><i class="ti ti-chevron-down" aria-hidden="true"></i></summary><div class="dsec-body">
          <label class="fld"><span class="flab">Sadržaj JSON-a</span><textarea id="tePaste" rows="4" spellcheck="false"></textarea></label>
          <button type="button" class="btn" id="teCheck">${ico('file-check')}Provjeri</button></div></details>
        <div id="teImp" aria-live="polite"></div>
      </section>
      <section class="card panel te-prompt-card" aria-labelledby="tePromptH"><div class="te-prompt-h"><h3 id="tePromptH">Prompt za Claude (trenutačni nacrt)</h3><button type="button" class="btn primary" id="teDraftCopy">${ico('copy')}Kopiraj prompt</button></div>
        <p class="te-hint">Nastaje iz trenutačnog nacrta i mijenja se uživo: točne promjene tokena za styles.css, pravila kontrasta i provjere nakon izmjene. Naziv i napomena iz izvoza ulaze u prompt.</p>
        <div id="teDraftPrompt" aria-live="polite"></div>
      </section>
    </div>
  </div>`;
  renderNav();refresh();renderImport();backupStatus();
  setActive(te.active);
}
// Contrast table, status and export state after every change (the inputs stay, so focus is kept)
function refresh(){
  const v=vals(),con=checkContrast(v),th=cur(),bad=con.filter(c=>!c.ok),other=THEMES.find(x=>x!==th),badO=bad.filter(c=>c.theme===other).length;
  $e('#teContrast').innerHTML=`<table class="te-con" aria-label="Kontrast, ${THEME_LABEL[th]} tema"><thead><tr><th scope="col">Par (najmanje)</th><th scope="col" class="r">Omjer</th><th scope="col"><span class="vh">Stanje</span></th></tr></thead><tbody>${con.filter(c=>c.theme===th).map(c=>c.ok
      ?`<tr><td><code>${c.fg}</code> na <code>${c.bg}</code><div class="sub">najmanje ${ratioTxt(c.min)}</div></td><td class="r"><b>${ratioTxt(c.ratio)}</b></td><td><span class="te-ok" role="img" aria-label="prolazi">${ico('circle-check')}</span></td></tr>`
      :`<tr class="bad"><td>${goto(c.theme,c.fg)} na ${goto(c.theme,c.bg)}<div class="sub">najmanje ${ratioTxt(c.min)}</div><button type="button" class="linkbtn te-fix1" data-fix="${c.theme}|${c.fg}|${c.bg}|${c.min}" aria-label="Automatski popravi ${c.fg} na ${c.bg}">${ico('wand')}Automatski</button></td><td class="r"><b>${ratioTxt(c.ratio)}</b></td><td><span class="te-bad" role="img" aria-label="ne prolazi">${ico('circle-x')}</span></td></tr>`).join('')}</tbody></table>
    <p class="te-other">${THEME_LABEL[other][0].toUpperCase()+THEME_LABEL[other].slice(1)} tema: ${badO?`<b class="neg">${badO} ${badO===1?'par ne prolazi':'para ne prolaze'}</b> (${bad.filter(c=>c.theme===other).map(c=>goto(other,c.fg)).join(', ')})`:'svi parovi prolaze'}.</p>`;
  $e('#teFixAll').disabled=!bad.length;
  const ch=changedOf(te.base,v),n=THEMES.reduce((s,x)=>s+Object.keys(ch[x]).length,0)+Object.keys(ch.shared).length+navChanges();
  $e('#teStatus').textContent=n?`Nacrt: ${n} ${n===1?'promjena':n<5?'promjene':'promjena'}`:'Nema promjena (zadana tema)';
  $e('#teDiscard').disabled=!n;
  renderDraftPrompt(v,bad.length);
  $e('#teExport').disabled=!!bad.length;$e('#teExportCss').disabled=!!bad.length;
  $e('#teExpErr').innerHTML=bad.length?`Izvoz nije moguć: ${bad.length} ${bad.length===1?'par ne prolazi':'para ne prolaze'} provjeru kontrasta. Kliknite token za prijelaz na polje ili koristite Popravi automatski.<ul class="te-golist">${bad.map(c=>`<li>${THEME_LABEL[c.theme]}: ${goto(c.theme,c.fg)} na ${goto(c.theme,c.bg)} (${ratioTxt(c.ratio)}, treba ${ratioTxt(c.min)})</li>`).join('')}</ul>`:'';
}
// A token in an error or in the contrast table is a link to its field (switching the edited theme if needed)
const goto=(th,k)=>`<button type="button" class="linkbtn te-goto" data-goto="${th}|${k}" title="Prijeđi na polje ${k} (${THEME_LABEL[th]} tema)"><code>${k}</code></button>`;
function goTo(th,k){
  if(th!==cur()){applyTheme(th);render();}
  const el=$e(`#${id(k)}`);if(!el)return;
  el.scrollIntoView({block:'center',behavior:scrollBehavior()});el.focus({preventScroll:true});
  // The field flashes, so it is clear which one is being changed
  const row=el.closest('.te-row,.te-rrow');if(row){row.classList.remove('te-flash');void row.offsetWidth;row.classList.add('te-flash');}
  setActive(k);
}

/* ---- Where a token is used: highlighted on the demo screen ---- */
// Measured, not listed: the token gets a probe value on the demo only, and the elements whose computed colour (or radius)
// changes are the ones that use it; nested hits are dropped so only the outermost element of each use is marked
function demoUses(k){
  const demo=$e('.te-demo');if(!demo)return[];
  const els=[demo,...demo.querySelectorAll('*')],rad=k.startsWith('--radius');
  const props=rad?['borderTopLeftRadius','borderBottomRightRadius']:['color','backgroundColor','borderTopColor','borderBottomColor','borderLeftColor','borderRightColor','outlineColor','boxShadow'];
  const snap=()=>els.map(e=>{const cs=getComputedStyle(e);return props.map(p=>cs[p]).join('|');});
  const before=snap(),now=rad?vals().shared[k]:vals()[cur()][k];
  demo.style.setProperty(k,rad?(now==='23px'?'21px':'23px'):(now==='#00ff7f'?'#ff00aa':'#00ff7f'));
  const after=snap();demo.style.removeProperty(k);
  const hit=els.filter((e,i)=>before[i]!==after[i]),set=new Set(hit);
  return hit.filter(e=>!set.has(e.parentElement));
}
function highlight(k){
  const demo=$e('.te-demo');if(!demo)return;
  demo.querySelectorAll('.te-hl').forEach(e=>e.classList.remove('te-hl'));
  const cap=$e('#teHlCap');
  if(!k){if(cap)cap.textContent='';return;}
  const hits=demoUses(k);hits.forEach(e=>e.classList.add('te-hl'));
  if(cap)cap.innerHTML=`<code>${k}</code> ${hits.length?`koristi se na ${hits.length} ${hits.length%10===1&&hits.length%100!==11?'mjestu':'mjesta'} u demu (istaknuto)`:'se ne koristi na demo ekranu'}`;
}
// The active token (focused or last clicked row): highlighted in the demo, with suggestions above the fields
function setActive(k){
  te.active=k;
  te.root.querySelectorAll('.te-row.on,.te-rrow.on').forEach(r=>r.classList.remove('on'));
  const row=k&&$e(`[data-tok="${k}"],[data-rtok="${k}"]`);if(row)row.classList.add('on');
  highlight(k);renderSuggest();
}

/* ---- Suggestions: shades of the same hue that pass contrast, related shades, radius presets ---- */
function renderSuggest(){
  const box=$e('#teSuggest');if(!box)return;
  const k=te.active,th=cur(),v=vals();
  if(!k){box.innerHTML=`<p class="sub te-sg-empty">Odaberite token (klik ili fokus na polje) za prijedloge nijansi i isticanje u demu.</p>`;return;}
  if(k.startsWith('--radius')){
    box.innerHTML=`<div class="te-sg-h"><b>Prijedlozi · <code>${k}</code></b></div><div class="te-sg-row">${[0,4,8,10,12,16,20,24].map(n=>`<button type="button" class="btn te-rpreset" data-rpreset="${k}|${n}" aria-pressed="${parseInt(v.shared[k],10)===n}">${n} px</button>`).join('')}</div>`;return;
  }
  const sh=shadesFor(v,th,k),rel=relatedFor(v,th,k);
  box.innerHTML=`<div class="te-sg-h"><b>Prijedlozi · <code>${k}</code></b><span class="sub">${THEME_LABEL[th]} tema · ✓ svi parovi kontrasta s ovim tokenom prolaze</span></div>
    <div class="te-sg-row" role="group" aria-label="Nijanse za ${k}">${sh.map(x=>`<button type="button" class="te-shade${x.current?' cur':''}${x.ok?'':' no'}" data-shade="${k}|${x.c}" style="background:${x.c}" aria-label="${x.c}, ${x.ok?'kontrast prolazi':'kontrast ne prolazi'}${x.current?', trenutačna':''}" title="${x.c}${x.ok?'':' (kontrast ne prolazi)'}"><span class="te-shade-m${contrastRatio('#000000',x.c)>contrastRatio('#ffffff',x.c)?' dk':''}" aria-hidden="true">${x.ok?'✓':'✗'}</span></button>`).join('')}</div>
    ${rel?`<div class="te-sg-rel"><span class="sub">Povezane nijanse iz <code>${k}</code>:</span>${rel.changes.length?rel.changes.map(c=>`<span class="te-sg-chip"><span class="te-sw" style="background:${c.to}" aria-hidden="true"></span><code>${c.token}</code> ${c.to}</span>`).join(''):'<span class="sub">već usklađene</span>'}<button type="button" class="btn" id="teRelApply"${rel.changes.length&&rel.ok?'':' disabled'}>${ico('color-swatch')}Uskladi povezane nijanse</button>${rel.changes.length&&!rel.ok?'<span class="sub">Usklađivanje bi narušilo kontrast; prvo popravite osnovnu boju.</span>':''}</div>`:''}`;
}
// After a change: the highlight follows the token, the suggestions follow the new value
let hlFrame=0;
function afterChange(k){cancelAnimationFrame(hlFrame);hlFrame=requestAnimationFrame(()=>{if(te.active!==k)setActive(k);else{highlight(k);renderSuggest();}});}
function fixMsg(html){const m=$e('#teFixMsg');if(m)m.innerHTML=html;}
// Automatic contrast for all failing pairs (both themes); applied only when every pair passes afterwards
function fixAll(){
  const r=fixContrast(vals());
  if(!r.ok){
    const left=checkContrast(r.vals).filter(c=>!c.ok);
    fixMsg(`<div class="err">Automatski popravak nije moguć bez promjene pozadine: ${left.map(c=>`${THEME_LABEL[c.theme]}: ${goto(c.theme,c.fg)} na ${goto(c.theme,c.bg)}`).join('; ')}. Promijenite pozadinu ili boju ručno.</div>`);
    announce('Automatski popravak kontrasta nije moguć bez promjene pozadine.',true);return;
  }
  save(r.vals);render();
  fixMsg(`<div class="stinfo">Popravljeno automatski: ${r.changes.map(c=>`${THEME_LABEL[c.theme]} ${goto(c.theme,c.token)} ${c.from} → ${c.to}`).join('; ')}.</div>`);
  announce(`Kontrast je popravljen: ${r.changes.length} ${r.changes.length===1?'promjena':'promjene'}.`);
  $e('#teFixAll').focus();
}
// Live prompt for the current draft (same text as for an imported theme)
function renderDraftPrompt(v,bad){
  const d=getDraft()||{},p=draftPrompt(te.base,v,{name:d.name||'',notes:d.notes||'',created:`${TODAY}T${nowHMS()}`});
  const box=$e('#teDraftPrompt'),btn=$e('#teDraftCopy');
  btn.disabled=!p;
  box.innerHTML=p?`<pre class="hubtxt te-prompt" tabindex="0" role="region" aria-label="Prompt za Claude, trenutačni nacrt">${esc(p)}</pre>`
    :`<p class="sub te-noprompt">${bad?'Prompt nije dostupan dok svi parovi kontrasta ne prolaze.':'Nema promjena u odnosu na zadanu temu.'}</p>`;
}
function updateRow(k){
  const th=cur(),v=vals(),row=$e(`.te-row[data-tok="${k}"]`);if(!row)return;
  row.querySelector('[data-color]').value=v[th][k];
  const hex=row.querySelector('[data-hex]');if(document.activeElement!==hex)hex.value=v[th][k];
  row.querySelector('[data-reset]').disabled=v[th][k]===te.base[th][k];
}
function updateRadius(k){
  const v=vals(),n=parseInt(v.shared[k],10),inp=$e(`#${id(k)}`);
  inp.value=n;inp.setAttribute('aria-valuetext',`${n} piksela`);$e(`#${id(k)}_o`).textContent=`${n} px`;
  $e(`[data-rreset="${k}"]`).disabled=v.shared[k]===te.base.shared[k];
}

/* ---- styles.css export and the default theme backup (styles_default.css) ---- */
async function fetchText(path){const r=await fetchFresh(path);if(!r.ok)throw new Error(`${path}: HTTP ${r.status}`);return r.text();}
const nTok=n=>`${n} ${n%10===1&&n%100!==11?'token':'tokena'}`;
function cssMsg(sel,html){const m=$e(sel);if(m)m.innerHTML=html;}
// Reads the backup and checks it: all tokens present and every contrast pair passing
async function readBackup(){
  const [css,bk]=await Promise.all([fetchText('styles.css'),fetchText('styles_default.css')]),d=cssTokens(bk);
  if(d.errors.length)throw new Error(`styles_default.css nije ispravan: ${d.errors.join(' ')}`);
  const bad=checkContrast(d.vals).filter(c=>!c.ok);
  if(bad.length)throw new Error(`zadana tema u styles_default.css ne prolazi kontrast (${bad.map(c=>`${THEME_LABEL[c.theme]}: ${c.fg} na ${c.bg}`).join('; ')})`);
  return{css,def:d.vals,diff:cssWithTokens(css,d.vals)};
}
async function backupStatus(){
  const el=$e('#teBkStatus');if(!el)return;
  try{const b=await readBackup(),n=b.diff.changed.length;
    el.textContent=n?`styles.css se od zadane teme (styles_default.css) razlikuje u ${nTok(n)}.`:'styles.css koristi zadanu temu iz styles_default.css.';
    $e('#teRestoreCss').disabled=!n;
  }catch(err){el.innerHTML=`<span class="neg">Rezerva nije dostupna: ${esc(err.message)}.</span>`;$e('#teRestoreCss').disabled=true;}
}
async function exportCss(){
  const v=vals();if(checkContrast(v).some(c=>!c.ok))return refresh();
  try{
    const r=cssWithTokens(await fetchText('styles.css'),v);
    if(r.errors.length){cssMsg('#teCssMsg',`<div class="err">styles.css nema očekivana pravila tokena: ${esc(r.errors.join(' '))}</div>`);return;}
    dl(new Blob([r.css],{type:'text/css'}),'styles.css');
    cssMsg('#teCssMsg',`<div class="stinfo">Preuzet je styles.css (${r.changed.length?`promijenjeno: ${nTok(r.changed.length)}`:'bez promjena tokena'}). Zamijenite njime styles.css u korijenu repozitorija, a nacrt zatim vratite na zadanu temu.${navChanges()?' Promjene navigacije nisu u CSS-u: za njih kopirajte prompt.':''}</div>`);
    announce('styles.css s tokenima iz nacrta je preuzet.');
  }catch(err){cssMsg('#teCssMsg',`<div class="err">styles.css se ne može učitati (${esc(err.message)}).</div>`);}
}
async function restoreCss(){
  try{
    const b=await readBackup();
    if(!b.diff.changed.length){cssMsg('#teBkMsg','<div class="stinfo">styles.css već koristi zadanu temu.</div>');return;}
    dl(new Blob([b.diff.css],{type:'text/css'}),'styles.css');
    cssMsg('#teBkMsg',`<div class="stinfo">Preuzet je styles.css sa zadanom temom (vraćeno: ${nTok(b.diff.changed.length)}; ostala pravila iz trenutačnog styles.css ostaju). Zamijenite njime styles.css u korijenu repozitorija.</div>`);
    announce('styles.css sa zadanom temom je preuzet.');
  }catch(err){cssMsg('#teBkMsg',`<div class="err">${esc(err.message)}.</div>`);}
}

/* ---- Import ---- */
function renderImport(){
  const box=$e('#teImp'),r=te.imp;if(!r){box.innerHTML='';return;}
  const list=(l,cls)=>l.length?`<ul class="te-msgs ${cls}">${l.map(m=>`<li>${esc(m)}</li>`).join('')}</ul>`:'';
  if(!r.ok){box.innerHTML=`<div class="err te-block" role="alert"><b>Uvoz je blokiran.</b> Tema se ne može primijeniti ni pretvoriti u prompt dok se ne isprave greške.</div>${list(r.errors,'bad')}${list(r.warnings,'warn')}${r.contrastOnly?`<button type="button" class="btn" id="teImpFix">${ico('wand')}Popravi kontrast automatski</button>`:''}`;return;}
  const fixed=r.fixed&&r.fixed.length?`<div class="stinfo">Kontrast popravljen automatski: ${r.fixed.map(c=>`${THEME_LABEL[c.theme]} <code>${c.token}</code> ${c.from} → ${c.to}`).join('; ')}.</div>`:'';
  const nd=r.navDiff||[],nc=r.diff.length+nd.length;
  box.innerHTML=fixed+`<div class="stinfo"><b>${esc(r.theme.name||'Tema bez naziva')}</b>${r.theme.notes?`<br>${esc(r.theme.notes)}`:''}<br>${nc} ${nc===1?'promjena':nc<5?'promjene':'promjena'} · svi parovi kontrasta prolaze</div>${list(r.warnings,'warn')}
    ${r.diff.length?`<table class="stmt-table te-diff" aria-label="Promjene u temi"><thead><tr><th scope="col">Tema</th><th scope="col">Token</th><th scope="col">Sada</th><th scope="col">Novo</th></tr></thead><tbody>${r.diff.map(d=>`<tr><td>${d.theme==='shared'?'obje':THEME_LABEL[d.theme]}</td><td><code>${d.token}</code></td><td>${sw(d.from)}${d.from}</td><td>${sw(d.to)}${d.to}</td></tr>`).join('')}</tbody></table>`:''}
    ${nd.length?`<ul class="te-msgs">${nd.map(d=>`<li>Navigacija: ${esc(d.type==='order'?`redoslijed ${d.scope?'u grupi':'glavnih stavki'}: ${d.to.join(', ')}`:d.type==='label'?`naziv „${d.from}” → „${d.to}”`:`ikona ${d.label}: ${d.from} → ${d.to}`)}</li>`).join('')}</ul>`:''}
    ${nc?'':'<p class="sub">Tema je jednaka trenutačnoj.</p>'}
    <div class="te-demo-row"><button type="button" class="btn" id="teApply">${ico('eye')}Primijeni kao nacrt</button><button type="button" class="btn primary" id="teCopy">${ico('copy')}Kopiraj prompt za Claude</button></div>
    <pre class="hubtxt te-prompt" id="tePrompt" tabindex="0" role="region" aria-label="Prompt za Claude">${esc(themePrompt(r))}</pre>`;
}
// Colour swatch: the value is validated (#rrggbb) before it is put into the style attribute
const sw=c=>/^#[0-9a-f]{6}$/.test(c)?`<span class="te-sw" style="background:${c}" aria-hidden="true"></span>`:'';
function runImport(text,name){
  te.file=name||'';const hint=$e('#teDropHint');if(hint&&name)hint.textContent=`Odabrano: ${name}`;
  let obj=null;
  try{obj=JSON.parse(text);}catch(e){te.imp={ok:false,errors:['Sadržaj nije ispravan JSON.'],warnings:[]};renderImport();announce('Uvoz teme nije uspio: sadržaj nije ispravan JSON.',true);return;}
  te.imp=validateTheme(obj,te.base);renderImport();
  announce(te.imp.ok?`Tema je provjerena: ${te.imp.diff.length} promjena.`:`Uvoz teme je blokiran: ${te.imp.errors.length} grešaka.`,!te.imp.ok);
}
const readFile=f=>{if(f)f.text().then(t=>runImport(t,f.name));};

/* ---- Events ---- */
function bind(){
  te.root.addEventListener('input',e=>{
    const t=e.target;
    if(t.dataset.color){setToken(cur(),t.dataset.color,t.value);updateRow(t.dataset.color);refresh();afterChange(t.dataset.color);}
    else if(t.dataset.hex){
      const k=t.dataset.hex,c=normColor(t.value),err=$e(`#${id(k)}_e`);
      if(c){t.removeAttribute('aria-invalid');err.textContent='';setToken(cur(),k,c);updateRow(k);refresh();afterChange(k);}
      else{t.setAttribute('aria-invalid','true');err.textContent='Upišite boju u obliku #rrggbb.';}
    }else if(t.dataset.radius){const k=t.dataset.radius,r=normRadius(`${t.value}px`);if(r){const v=vals();v.shared[k]=r;save(v);updateRadius(k);refresh();afterChange(k);}}
    else if(t.id==='teName'||t.id==='teNotes'){const d=getDraft();if(d){d[t.id==='teName'?'name':'notes']=t.value;setDraft(d);renderDraftPrompt(vals(),checkContrast(vals()).some(c=>!c.ok));}}
  });
  // Focus or pointer on a token row: that token is highlighted in the demo (pointer only while it is over the row)
  te.root.addEventListener('focusin',e=>{const r=e.target.closest('[data-tok],[data-rtok]');if(r)setActive(r.dataset.tok||r.dataset.rtok);});
  te.root.addEventListener('mouseover',e=>{const r=e.target.closest('[data-tok],[data-rtok]');if(r&&!r.contains(e.relatedTarget))highlight(r.dataset.tok||r.dataset.rtok);});
  te.root.addEventListener('mouseout',e=>{const r=e.target.closest('[data-tok],[data-rtok]');if(r&&!r.contains(e.relatedTarget))highlight(te.active);});
  te.root.addEventListener('change',e=>{if(e.target.id==='teFile'){readFile(e.target.files[0]);e.target.value='';}});
  te.root.addEventListener('focusout',e=>{const t=e.target;if(t.dataset&&t.dataset.hex&&normColor(t.value))t.value=normColor(t.value);});
  te.root.addEventListener('keydown',e=>{if(e.target.id==='teDrop'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();$e('#teFile').click();}});
  te.root.addEventListener('dragover',e=>{const d=e.target.closest('#teDrop');if(d){e.preventDefault();d.classList.add('over');}});
  te.root.addEventListener('dragleave',e=>{const d=e.target.closest('#teDrop');if(d)d.classList.remove('over');});
  te.root.addEventListener('drop',e=>{const d=e.target.closest('#teDrop');if(!d)return;e.preventDefault();d.classList.remove('over');readFile(e.dataTransfer.files[0]);});
  te.root.addEventListener('click',e=>{
    // Demo: hover is CSS; a click selects a row, an account card, a segment or a navigation item. The click stays in the
    // demo, so the app's document handlers (promet rows, account cards) never see it
    const demo=e.target.closest('.te-demo');
    if(demo){
      e.stopPropagation();e.preventDefault();
      const row=e.target.closest('.trow');if(row){demo.querySelectorAll('.trow').forEach(r=>r.classList.toggle('selected',r===row));return;}
      const card=e.target.closest('.acc');if(card){demo.querySelectorAll('.acc-sel').forEach(x=>x.setAttribute('aria-pressed',String(card.contains(x))));return;}
      const sg=e.target.closest('.seg button');if(sg){sg.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===sg)));return;}
      const nav=e.target.closest('.nav a[data-nk]');if(nav){selectDemoNav(nav.dataset.nk);return;}
      const sw=e.target.closest('.switch');if(sw){const c=sw.querySelector('input');c.checked=!c.checked;}
      return;
    }
    const shd=e.target.closest('[data-shade]');if(shd){const [k,c]=shd.dataset.shade.split('|');setToken(cur(),k,c);updateRow(k);refresh();afterChange(k);announce(`${k} je ${c}.`);const f=$e(`[data-shade="${k}|${c}"]`);if(f)f.focus();return;}
    const rp=e.target.closest('[data-rpreset]');if(rp){const [k,n]=rp.dataset.rpreset.split('|'),v=vals();v.shared[k]=`${n}px`;save(v);updateRadius(k);refresh();afterChange(k);const f=$e(`[data-rpreset="${k}|${n}"]`);if(f)f.focus();return;}
    if(e.target.closest('#teRelApply')&&te.active){const r=relatedFor(vals(),cur(),te.active);if(r&&r.ok&&r.changes.length){save(r.vals);render();fixMsg('');announce(`Usklađeno: ${r.changes.map(c=>c.token).join(', ')}.`);const b=$e('#teRelApply');if(b)b.focus();}return;}
    const g=e.target.closest('[data-goto]');if(g){const [th,k]=g.dataset.goto.split('|');goTo(th,k);return;}
    const f1=e.target.closest('[data-fix]');if(f1){
      const [th,fg,bg,min]=f1.dataset.fix.split('|'),v=vals(),c=fixPair(v[th][fg],v[th][bg],+min);
      if(!c){fixMsg(`<div class="err">${goto(th,fg)} se ne može popraviti samo svjetlinom; promijenite ${goto(th,bg)}.</div>`);return;}
      setToken(th,fg,c);refresh();updateRow(fg);
      fixMsg(`<div class="stinfo">${goto(th,fg)} ${v[th][fg]} → ${c} (${THEME_LABEL[th]} tema).</div>`);announce(`${fg} je promijenjen u ${c}.`);
      goTo(th,fg);return;
    }
    if(e.target.closest('#teFixAll')){fixAll();return;}
    if(e.target.closest('#teImpFix')&&te.imp){
      const t=te.imp.theme,r=fixContrast(t.vals);
      te.imp=validateTheme({schema:'paba-theme/1',name:t.name,notes:t.notes,created:t.created,tokens:{light:r.vals.light,dark:r.vals.dark,shared:r.vals.shared}},te.base);
      te.imp.fixed=r.changes;renderImport();announce(te.imp.ok?'Kontrast uvezene teme je popravljen automatski.':'Automatski popravak uvezene teme nije moguć bez promjene pozadine.',!te.imp.ok);return;
    }
    const tb=e.target.closest('[data-tth]');if(tb){applyTheme(tb.dataset.tth);render();$e(`[data-tth="${tb.dataset.tth}"]`).focus();return;}
    const rs=e.target.closest('[data-reset]');if(rs){const k=rs.dataset.reset;setToken(cur(),k,te.base[cur()][k]);updateRow(k);refresh();$e(`#${id(k)}`).focus();return;}
    const rr=e.target.closest('[data-rreset]');if(rr){const k=rr.dataset.rreset,v=vals();v.shared[k]=te.base.shared[k];save(v);updateRadius(k);refresh();$e(`#${id(k)}`).focus();return;}
    if(e.target.closest('#teDrop')){$e('#teFile').click();return;}
    if(e.target.closest('#teDiscard')){
      confirmAction('Vratiti zadanu temu?','Sve promjene boja, zaobljenja i navigacije u nacrtu bit će odbačene; Light se vraća na teme iz light/styles.css.','Vrati zadanu temu',()=>{setDraft(null);te.imp=null;te.file='';render();announce('Vraćena je zadana tema.');$e('[data-tth]').focus();});
      return;
    }
    const dc=e.target.closest('#teDraftCopy');if(dc){const v=vals(),d=getDraft()||{},p=draftPrompt(te.base,v,{name:d.name||'',notes:d.notes||'',created:`${TODAY}T${nowHMS()}`});if(p)copyWithFeedback(dc,p);return;}
    if(e.target.closest('#teExport')){
      const v=vals();if(checkContrast(v).some(c=>!c.ok))return refresh();
      const name=$e('#teName').value.trim(),created=`${TODAY}T${nowHMS()}`;
      const json=themeJson({base:te.base,vals:v,name,notes:$e('#teNotes').value.trim(),created});
      const slug=(name||'tema').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'tema';
      dl(new Blob([JSON.stringify(json,null,2)],{type:'application/json'}),`tema-${slug}-${TODAY}.json`);
      announce('Tema je izvezena kao JSON.');return;
    }
    if(e.target.closest('#teExportCss')){exportCss();return;}
    if(e.target.closest('#teRestoreCss')){restoreCss();return;}
    if(e.target.closest('#teCheck')){const t=$e('#tePaste').value.trim();if(t)runImport(t);else{te.imp={ok:false,errors:['Zalijepite JSON teme.'],warnings:[]};renderImport();}return;}
    if(e.target.closest('#teApply')&&te.imp&&te.imp.ok){const v=te.imp.theme.vals;setDraft(Object.assign(changedOf(te.base,v),{name:te.imp.theme.name,notes:te.imp.theme.notes}));render();announce('Uvezena tema je primijenjena kao nacrt.');return;}
    const cp=e.target.closest('#teCopy');if(cp&&te.imp&&te.imp.ok)copyWithFeedback(cp,themePrompt(te.imp));
  });
}
// Mounted by the style guide (section Editor teme); base values are read once from the loaded styles
export function mountThemeEditor(el){
  te.root=el;if(!te.base){te.base=baseTheme();te.base.nav=navFrom(SHELL_NAV);}
  bind();bindNav({root:el,base:te.base,vals,save,changed:refresh});render();
}
