/* ---------- Nalozi iz datoteke (pain.001), route #/nalozi-iz-datoteke ----------
   Upload on top (drag and drop or pick), below it the review and check, signing and result steps; at the bottom the list of imported files (store: imports).
   Clicking an imported file shows its orders in the right column (drawer below 1280 px). */
import {fmtIban,ibanOk} from '../core/nalog.js';
import {ST,feeForKind} from '../core/seed.js';
import {acc,addImport,addOrder,getCounter,getImports,getTx,nextOrderNo,nextTxId,payAccounts,setCounter,state,subscribe,updateAccount} from '../core/store.js';
import {payEur,payRates,rateTxt} from '../core/tecaj.js';
import {$,TODAY,USER,addDays,money,nf,nowHM,nowTs,plural,r2} from '../core/util.js';
import {dHR,dl,txNo} from '../lib/docs.js';
import {CHRG_MAP,painGen,painIsDate,painParse} from '../lib/pain.js';
import {curView,goToPromet} from '../router.js';
import {vopBadge,vopFor} from './brzo-placanje.js';
import {dash} from './detalji.js';
import {scheduleExec} from './potpis.js';
import {announce,bindResp,checkResp,esc,makeChallenge,setSeg,showChallenge} from '../ui/common.js';
export let imp=null; // {file,res,sel:Set,noCover:Set,grpNoCover:Set,ch,done}
export const impTxs=()=>imp.res.groups.flatMap(g=>g.txs);
export const impGroupOk=g=>!imp.res.msgErr.length&&!g.err.length&&!imp.grpNoCover.has(g.i);
export const IMP_STEPS=['','Odabir datoteke','Pregled i provjera','Potpis','Rezultat'];
// The upload zone (step 1) is always visible; steps 2–4 appear below it
export function impStep(n){
  [2,3,4].forEach(i=>$('#impStep'+i).hidden=i!==n);
  $('#impStepLbl').textContent=`· korak ${n} od 4: ${IMP_STEPS[n]}`;
}
export function impReset(){imp=null;$('#impFile').value='';$('#impErr1').textContent='';impStep(1);}
// A file that was loaded but not imported is recorded as discarded
function impDiscardOpen(){
  if(!imp||imp.done)return;
  addImport({id:Date.now(),file:imp.file,ts:nowTs(),total:impTxs().length,count:0,sum:0,txIds:[],discarded:true});
}
// Novo plaćanje → Uvoz datoteke naloga and Ctrl K: go to the screen (on the screen: new file)
export function openImport(){
  if(curView!=='imp'){location.hash='#/nalozi-iz-datoteke';return;}
  impDiscardOpen();impReset();$('#impDrop').focus();
}
export async function impLoadFile(f){
  if(!f)return;
  if(!/\.xml$/i.test(f.name)&&!/xml/.test(f.type)){$('#impErr1').textContent='Odaberite XML datoteku (.xml).';return;}
  if(f.size>5e6){$('#impErr1').textContent='Datoteka je prevelika (najviše 5 MB).';return;}
  try{impLoadText(await f.text(),f.name);}catch(e){$('#impErr1').textContent='Datoteku nije moguće pročitati.';}
}
// Order kind from the file: SEPA (domestic or cross-border), foreign-currency or other EUR (domestic)
export const impKind=p=>p.sepa?(p.nat?'Nacionalni':'SEPA'):(p.ccy&&p.ccy!=='EUR'?'Devizni':'Nacionalni');
export function impLoadText(xml,name){
  impDiscardOpen();
  const res=painParse(xml,name,{today:TODAY,accounts:payAccounts(),ibanOk,rates:payRates()});
  imp={file:name,res,sel:new Set(),noCover:new Set(),grpNoCover:new Set(),ch:null,done:null};
  res.groups.forEach(g=>g.txs.forEach(t=>{
    t.kind=impKind(t);t.fee=feeForKind(t.kind);
    t.eur=payEur(t.amt,t.ccy);
    if(t.ok)imp.sel.add(t.key);
  }));
  impCoverage(true);
  $('#impErr2').textContent='';
  drawImp();impStep(2);
  {const all=res.groups.flatMap(g=>g.txs),bad=all.filter(t=>!t.ok).length;announce(res.msgErr&&res.msgErr.length?`Datoteka ${name} je odbijena: poruka ima greške.`:`Datoteka ${name} je učitana: ${all.length} naloga${bad?`, od toga ${bad} s greškom`:''}.`);}
  if(curView!=='imp')location.hash='#/nalozi-iz-datoteke';
  setTimeout(()=>{$('#impHdr').focus();},0);
}
// Cover: batch booking without cover rejects the group (on load), otherwise single orders are flagged
export function impCoverage(initial){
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
export const sumByCcy=list=>{const m={};list.forEach(t=>m[t.ccy]=r2((m[t.ccy]||0)+t.amt));return Object.entries(m).map(([c,v])=>`${nf.format(v)} ${c}`).join(' · ')||'0,00 EUR';};
export const fmtDT=s=>s&&s.length>=19?`${dHR(s.slice(0,10))}. ${s.slice(11,19)}`:(s||'—');
export function drawImp(){
  const R=imp.res,all=impTxs(),bad=all.filter(t=>!t.ok).length,rej=R.msgErr.length>0;
  const msgState=rej?'<span class="badge b-rej">Poruka odbijena</span>':bad?`<span class="badge b-pend">Neispravno ${bad} od ${all.length}</span>`:'<span class="badge b-ok">Sve ispravno</span>';
  const H=R.hdr;
  $('#impHdr').setAttribute('tabindex','-1');
  $('#impHdr').innerHTML=`<div class="imp-file"><i class="ti ti-file-code" aria-hidden="true"></i><b>${esc(imp.file)}</b>${msgState}</div>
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
      <div class="ptbl-wrap"><table class="ptbl" aria-label="Nalozi u grupi"><thead><tr><th class="c-sel"><input type="checkbox" data-pgall="${g.i}" ${valid.length&&gok?'':'disabled'} ${selN&&selN===valid.length?'checked':''} aria-label="Označi sve ispravne naloge u grupi ${esc(g.id||'')}"></th><th>Primatelj</th><th>IBAN</th><th class="num">Iznos</th><th class="num">Naknada</th><th>Poziv na broj</th><th>Opis</th><th>Provjera</th></tr></thead><tbody>
      ${g.txs.map(t=>{
        const id=`ptx-${g.i}-${t.j}`,nc=imp.noCover.has(t.key),can=t.ok&&gok;
        const st=!t.ok?`<span class="badge b-rej">${t.err.length?'Greška':'Odbijen'}</span>${t.err.length?`<ul class="perrs">${t.err.map(e=>`<li><span class="fno">${e.f}</span> ${esc(e.m)}</li>`).join('')}</ul>`:`<div class="sub">${rej?'odbijena poruka':'odbijena grupa'}</div>`}`
          :nc?`<span class="badge b-pend">Nema pokrića</span><div class="sub" style="white-space:normal">Raspoloživo na računu nije dovoljno za iznos i naknadu.</div>`
          :`<span class="badge b-ok">Ispravan</span>${t.notes.map(n=>`<div class="sub" style="white-space:normal">${esc(n)}</div>`).join('')}`;
        return `<tr class="${can?'':'bad'}${imp.sel.has(t.key)?' picked':''}"><td class="c-sel"><input type="checkbox" data-ptx="${t.key}" ${can?'':'disabled'} ${imp.sel.has(t.key)?'checked':''} aria-label="Označi nalog: ${esc(t.name||'bez naziva')}" aria-describedby="${id}"></td>
          <td><div class="ttl">${esc(t.name)||dash}</div>${t.town?`<div class="sub">${esc(t.town)}${t.ctry?', '+esc(t.ctry):''}</div>`:''}</td>
          <td class="mono">${t.iban?fmtIban(t.iban):esc(t.othr)||dash}</td>
          <td class="num"><span class="amt">${esc(t.amtRaw)&&isFinite(t.amt)&&t.amtRaw?nf.format(t.amt):esc(t.amtRaw)||'—'} ${esc(t.ccy)||''}</span>${t.ccy&&t.ccy!=='EUR'&&t.eur?`<div class="sub">≈ ${money(t.eur)}</div>`:''}</td>
          <td class="num">${t.ok?money(t.fee):dash}</td>
          <td class="mono">${esc(t.refDisp)||dash}</td>
          <td>${esc(t.desc)||dash}</td>
          <td id="${id}">${st}</td></tr>`;
      }).join('')}</tbody></table></div></section>`;
  }).join('');
  drawImpTot();
}
export function impSelected(){return impTxs().filter(t=>imp.sel.has(t.key));}
export function drawImpTot(){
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
export const impDrop=$('#impDrop');
impDrop.addEventListener('click',()=>$('#impFile').click());
impDrop.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#impFile').click();}});
['dragenter','dragover'].forEach(ev=>impDrop.addEventListener(ev,e=>{e.preventDefault();impDrop.classList.add('over');}));
['dragleave','drop'].forEach(ev=>impDrop.addEventListener(ev,()=>impDrop.classList.remove('over')));
impDrop.addEventListener('drop',e=>{e.preventDefault();impLoadFile(e.dataTransfer.files[0]);});
$('#impFile').addEventListener('change',e=>impLoadFile(e.target.files[0]));
$('#impSample').onclick=()=>openSettings();
$('#impCancel2').onclick=()=>{impDiscardOpen();impReset();renderImpFiles();$('#impDrop').focus();};
$('#impSave').onclick=()=>{if(!impSelected().length){$('#impErr2').textContent='Označite barem jedan ispravan nalog.';return;}impCommit(false);};
$('#impSign').onclick=()=>{
  const sel=impSelected();if(!sel.length){$('#impErr2').textContent='Označite barem jedan ispravan nalog.';return;}
  const fees=r2(sel.reduce((s,t)=>s+t.fee,0)),gs=imp.res.groups.filter(g=>g.txs.some(t=>imp.sel.has(t.key)));
  const accs=[...new Set(gs.map(g=>g.acc.name))];
  const nToday=sel.filter(t=>t.sepa&&imp.res.groups[t.g].reqDate<=TODAY).length,nFut=sel.filter(t=>imp.res.groups[t.g].reqDate>TODAY).length,nNon=sel.filter(t=>!t.sepa&&imp.res.groups[t.g].reqDate<=TODAY).length;
  $('#impSignSum').innerHTML=`Potpisujete <b>${sel.length}</b> ${plural(sel.length,'nalog','naloga','naloga')} iz datoteke <b>${esc(imp.file)}</b><br>Iznos: <b>${sumByCcy(sel)}</b> · naknade <b>${money(fees)}</b><br>S ${accs.length===1?'računa':'računa:'} ${accs.join(', ')}<br>${[nToday?`${nToday} SEPA s današnjim datumom izvršava se odmah`:'',nFut?`${nFut} s budućim datumom ide u najavu`:'',nNon?`${nNon} non SEPA ostaje u obradi`:''].filter(Boolean).join(' · ')}`;
  imp.ch=makeChallenge();
  showChallenge($('#impChal'),imp.ch,c=>{imp.ch=c;});$('#impResp').value='';$('#impResp').removeAttribute('aria-invalid');$('#impErr3').textContent='';
  impStep(3);$('#impResp').focus();
};
bindResp($('#impResp'),$('#impErr3'));
$('#impMock').onclick=()=>{if(imp&&imp.ch){$('#impResp').value=imp.ch.resp;$('#impResp').focus();}};
$('#impBack3').onclick=()=>{impStep(2);$('#impSign').focus();};
$('#impStep3').addEventListener('submit',e=>{e.preventDefault();if(checkResp($('#impResp'),$('#impErr3'),imp.ch))impCommit(true);});
export function impCommit(signed){
  const ts=nowTs(),out=[],impId=Date.now();
  imp.res.groups.forEach(g=>g.txs.forEach(p=>{
    if(!imp.sel.has(p.key))return;
    const a=g.acc,fx=p.ccy!=='EUR',future=g.reqDate>TODAY;
    const kind=p.kind;
    const st=!signed?'draft':future?'sched':'pend';
    const audit=[{u:USER,a:'UVOZ DATOTEKE',ts,file:imp.file}];
    if(signed)audit.push({u:USER,a:'POTPIS',ts:nowTs()});
    const t={via:'file',id:nextTxId(),no:nextOrderNo(),d:st==='sched'?g.reqDate:TODAY,tm:st==='sched'?'08:00':nowHM(),t:p.desc||'Nalog iz datoteke',cp:p.name,
      iban:p.iban?fmtIban(p.iban):p.othr,city:p.town||undefined,ctry:p.ctry||undefined,ref:p.refDisp||undefined,kind,amt:-p.eur,fee:p.fee,st,acc:a.id,ic:'file-import',
      exec:'Standardno',costOpt:p.costOpt,purpose:p.purp||null,purposeCat:p.ctgy||null,audit,balAfter:null,src:imp.file,impId,reqDate:g.reqDate,sepa:p.sepa};
    if(fx){t.orig=`${nf.format(p.amt)} ${p.ccy}`;t.fx=rateTxt(p.ccy);}
    const v=p.iban&&vopFor(p.iban,p.name);if(v)t.vop=v.tag;
    addOrder(t);
    if(st==='pend')updateAccount(a.id,{avail:r2(a.avail-p.eur-p.fee),res:r2((a.res||0)+p.eur+p.fee)});
    out.push(t);
  }));
  addImport({id:impId,file:imp.file,ts,total:impTxs().length,count:out.length,sum:r2(out.reduce((s,t)=>s-t.amt,0)),txIds:out.map(t=>t.id),discarded:false});
  imp.done=out;impStep(4);renderImpDone();$('#impClose').focus();
  out.filter(t=>t.st==='pend'&&t.sepa).forEach((t,i)=>scheduleExec(t,2500+i*500));
}
export function renderImpDone(){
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
$('#impAgain').onclick=()=>{impReset();$('#impDrop').focus();};
// Prikaži u prometu: all imported orders highlighted, details of the first
$('#impClose').onclick=()=>goToPromet({ids:(imp&&imp.done||[]).map(t=>t.id)});

/* ---------- Imported files ---------- */
// File state from the statuses of its imported orders
export function impState(e){
  if(e.discarded)return['Odbačeno','b-rej'];
  const ts=e.txIds.map(id=>getTx(id)).filter(Boolean),dr=ts.filter(t=>t.st==='draft').length;
  if(ts.length&&dr===ts.length)return['Spremljeno bez potpisa','b-draft'];
  if(dr||e.count<e.total)return['Djelomično potpisano','b-pend'];
  return['Potpisano','b-ok'];
}
const impTs=ts=>`${dHR(ts.slice(0,10))}. ${ts.slice(11,16)}`;
let impSel=null;
export function renderImpFiles(){
  const l=getImports();
  $('#impFilesSum').textContent=l.length?`${l.length} ${plural(l.length,'datoteka','datoteke','datoteka')}`:'';
  if(!l.length){$('#impFiles').innerHTML='<div class="stmt-empty">Još nema učitanih datoteka. Učitajte datoteku pain.001 iznad.</div>';renderImpAside();return;}
  $('#impFiles').innerHTML=`<table class="stmt-table imp-ftable" aria-label="Učitane datoteke"><thead><tr><th scope="col">Datoteka</th><th scope="col">Učitano</th><th scope="col" class="r">Naloga</th><th scope="col" class="r">Ukupan iznos</th><th scope="col">Stanje</th></tr></thead><tbody>${l.map(e=>{
    const [st,cls]=impState(e),on=impSel===e.id;
    return `<tr class="st-row${on?' selected':''}" data-imp="${e.id}" tabindex="0" aria-label="Datoteka ${esc(e.file)}, ${st}"${on?' aria-current="true"':''}>
      <td><i class="ti ti-file-code" aria-hidden="true"></i> ${esc(e.file)}</td><td>${impTs(e.ts)}</td>
      <td class="r">${e.discarded?`<span class="muted">${e.total}</span>`:e.count<e.total?`${e.count} od ${e.total}`:e.count}</td>
      <td class="r">${e.discarded?'':money(e.sum)}</td><td><span class="badge ${cls}">${st}</span></td></tr>`;}).join('')}</tbody></table>`;
  renderImpAside();
}
const impDrawerMq=matchMedia('(max-width:1280px)');
function impSyncDrawer(){const on=impDrawerMq.matches&&$('#impAside').classList.contains('open');document.documentElement.classList.toggle('drawer-lock',on);$('#impAsideBack').hidden=!on;}
impDrawerMq.addEventListener('change',()=>{if(!impDrawerMq.matches)$('#impAside').classList.remove('open');impSyncDrawer();});
function renderImpAside(){
  const as=$('#impAside'),e=impSel?getImports().find(x=>x.id===impSel):null;
  if(!e){impSel=null;as.classList.remove('detail','open');as.innerHTML='<div class="card panel"><h3>Nalozi iz datoteke</h3><div class="sub" style="white-space:normal">Odaberite učitanu datoteku za prikaz njenih naloga.</div></div>';impSyncDrawer();return;}
  const ts=e.txIds.map(id=>getTx(id)).filter(Boolean),[st,cls]=impState(e);
  as.classList.add('detail');
  as.innerHTML=`<div class="card panel">
    <h3 class="dhead"><span>${esc(e.file)}</span><button type="button" class="ghost" id="impCloseD" aria-label="Zatvori naloge datoteke"><i class="ti ti-x" aria-hidden="true"></i></button></h3>
    <div class="dbadges"><span class="badge ${cls}">${st}</span></div>
    <dl class="kv kv-tight"><dt>Učitano</dt><dd>${impTs(e.ts)}</dd><dt>Naloga</dt><dd>${e.discarded?`${e.total} u datoteci, nije uvezeno`:`${e.count} od ${e.total}`}</dd>${e.discarded?'':`<dt>Ukupno</dt><dd>${money(e.sum)}</dd>`}</dl>
    ${e.discarded?'<div class="sub" style="white-space:normal;margin-top:10px">Datoteka je odbačena; nalozi nisu uvezeni.</div>':`<div class="pv-items">${ts.map(t=>`<div class="li"><span class="ico"><i class="ti ti-${t.ic||'send'}" aria-hidden="true"></i></span><span class="li-m"><span>${esc(t.cp)}</span><span class="sub">${esc(t.t)}</span><span class="badge ${ST[t.st][1]}">${ST[t.st][0]}</span></span><span class="r">${t.orig?'−'+t.orig:money(t.amt)}</span></div>`).join('')}</div>
    <div class="dactions pv-acts" style="margin-top:12px"><a class="btn" href="#/pregled-naloga?datoteka=${e.id}"><i class="ti ti-list-check" aria-hidden="true"></i>Prikaži u pregledu naloga</a></div>`}
  </div>`;
  impSyncDrawer();
}
function impOpen(id,focusPanel){
  impSel=id;renderImpFiles();
  if(impDrawerMq.matches){$('#impAside').classList.add('open');impSyncDrawer();if(focusPanel)$('#impCloseD').focus();}
}
function impCloseAside(){const id=impSel;impSel=null;$('#impAside').classList.remove('open');renderImpFiles();const r=document.querySelector(`[data-imp="${id}"]`);if(r)r.focus({preventScroll:true});}
$('#impFiles').addEventListener('click',e=>{const r=e.target.closest('[data-imp]');if(r)impOpen(+r.dataset.imp,true);});
$('#impFiles').addEventListener('keydown',e=>{
  const r=e.target.closest('[data-imp]');if(!r||e.target!==r)return;
  if(e.key==='Enter'){e.preventDefault();impOpen(+r.dataset.imp,true);}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const rs=[...document.querySelectorAll('[data-imp]')],n=rs[rs.indexOf(r)+(e.key==='ArrowDown'?1:-1)];if(n){n.focus();if(impSel)impOpen(+n.dataset.imp,false);}}
});
$('#impAside').addEventListener('click',e=>{if(e.target.closest('#impCloseD'))impCloseAside();});
$('#impAsideBack').addEventListener('click',impCloseAside);
document.addEventListener('keydown',e=>{if(curView==='imp'&&e.key==='Escape'&&impSel)impCloseAside();});
subscribe(ev=>{if(curView==='imp'&&['imports','tx','executed','external','reset'].includes(ev.type))renderImpFiles();});
// Route #/nalozi-iz-datoteke (called by router.js); an import in progress is kept
export function showImportView(){if(!imp)impReset();renderImpFiles();}

/* ---------- Test pain.001 file generator (profile menu) ---------- */
export const painSeq=()=>getCounter('painSeq');
export function genOpts(){
  const n=Math.round(+$('#gN').value);
  const lvl=$('#gErrLvl button[aria-pressed="true"]');
  return{acc:acc($('#gAcc').value),n,date:$('#gWhen').value==='future'?$('#gDate').value:TODAY,fx:$('#gFx').checked,sal:$('#gSal').checked,err:$('#gErr').checked?(lvl?lvl.dataset.v:'tx'):'none',seq:painSeq()+1};
}
export function genCheck(o){
  if(!o.acc)return 'Odaberite račun platitelja.';
  if(!(o.n>=1&&o.n<=50))return 'Broj naloga mora biti između 1 i 50.';
  if(!painIsDate(o.date)||o.date<=TODAY&&$('#gWhen').value==='future')return 'Odaberite budući datum izvršenja.';
  return null;
}
export function drawGenInfo(msg){
  const s=String(painSeq()+1).padStart(4,'0'),ymd=TODAY.replace(/-/g,'');
  $('#gInfo').innerHTML=msg||`Datoteka: <b>UN.${ymd}.${s}.xml</b> · MsgId UN${ymd}${s}<br>Nakon preuzimanja uvezite je preko <b>Novo plaćanje → Uvoz datoteke naloga</b>, ili odmah kliknite „Otvori u uvozu”.`;
}
// Dev → Generator pain.001 is a route (#/dev/pain001); openSettings navigates there (from Nalozi iz datoteke and Ctrl K)
export const PAIN_GEN_HASH='#/dev/pain001';
export function openSettings(){if(location.hash!==PAIN_GEN_HASH)location.hash=PAIN_GEN_HASH;else showPainGen();}
// Route #/dev/pain001 (called by router.js)
export function showPainGen(){
  $('#gAcc').innerHTML=payAccounts().map(a=>`<option value="${a.id}">${a.name} · ${a.iban} · raspoloživo ${money(a.avail)}</option>`).join('');
  if(payAccounts().some(a=>a.id===state.acc))$('#gAcc').value=state.acc;
  $('#gDate').min=addDays(TODAY,1);if(!$('#gDate').value)$('#gDate').value=addDays(TODAY,5);
  $('#gOpen').hidden=false;
  drawGenInfo();
}
export function genBuild(){
  const o=genOpts(),e=genCheck(o);
  if(e){drawGenInfo(`<span style="color:var(--danger)">${e}</span>`);return null;}
  const g=painGen(o);
  setCounter('painSeq',o.seq);
  return g;
}
$('#gWhen').addEventListener('change',()=>{$('#gDateWrap').hidden=$('#gWhen').value!=='future';});
$('#gErr').addEventListener('change',()=>{$('#gErrLvl').hidden=!$('#gErr').checked;});
$('#gErrLvl').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b)setSeg('#gErrLvl',b.dataset.v);});
$('#gGo').onclick=()=>{const g=genBuild();if(!g)return;dl(new Blob([g.xml],{type:'application/xml;charset=utf-8'}),g.file);drawGenInfo(`Preuzeto: <b>${g.file}</b> (${g.count} ${plural(g.count,'nalog','naloga','naloga')}).<br>Uvezite je preko <b>Novo plaćanje → Uvoz datoteke naloga</b>.`);};
$('#gOpen').onclick=()=>{const g=genBuild();if(!g)return;impLoadText(g.xml,g.file);};
