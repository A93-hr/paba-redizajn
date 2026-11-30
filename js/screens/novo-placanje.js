/* Novo plaćanje: route #/novo-placanje on index.html (all order fields).
   The same form in template mode (pf.mode='tpl', routes #/predlosci/...) creates and edits templates; see predlozak-forma.js.
   Same page as Računi i promet, so orders go straight into promet and signing uses the shared modal (startSign).
   Routes and leaving the screen are in router.js. */
import {CATEGORY_CODES,HR_COUNTIES,KNOWN,MODELS,PAY_COUNTRIES,PURPOSE_CODES,SEPA_CC,TPL_MAX,bicOk,fmtIban,ibanOk,oibOk,parseAmt,refOk,tplAll,tplSave} from '../core/nalog.js';
import {CP,CP_CITY,feeForKind,viaOf} from '../core/seed.js';
import {TX,acc,addOrder,getSetting,ibanRaw,isVisible,nextOrderNo,nextTxId,payAccounts,state,updateTx,useTemplate} from '../core/store.js';
import {hasRate,payEur,rateTxt} from '../core/tecaj.js';
import {$,TODAY,USER,addDays,fromIso,money,nf,nowHM,nowTs,plural,r2} from '../core/util.js';
import {bankOf,ctryName,dHR,ownerOf,txNo} from '../lib/docs.js';
import {curView,goToPromet} from '../router.js';
import {vopCls,vopFor} from './brzo-placanje.js';
import {startSign} from './potpis.js';
import {tplCardRefresh} from './predlozak-forma.js';
import {renderAccounts} from './promet-racuni.js';
import {renderAsideDefault,renderList} from './promet.js';
import {esc,focusables,openModal} from '../ui/common.js';
import {enhanceTerms} from '../ui/pojmovi.js';
import {isLegalIban,jrrLookup} from '../core/jrr.js';
import {searchSelect} from '../ui/searchselect.js';
export const PAY_HASH='#/novo-placanje';
export const EXTRA_TYPES=['Kućni broj platitelja','Poštanski broj platitelja','Županija platitelja','Poštanski broj primatelja','Županija primatelja','OIB primatelja'];
export const NP_ORDER=['dmodel','dref','iban','name','street','bno','city','ctry','bic','bank','cmodel','cref','amt','cur','desc','date','upid','upname','ueid','uename','purp','cat'];
export const NP_SEC={upid:'npdUltPayer',upname:'npdUltPayer',ueid:'npdUltPayee',uename:'npdUltPayee',purp:'npdPurp',cat:'npdPurp'};
export const pf={mode:'order',fromTpl:false,reg:null,vopSim:null,regMode:null,tplId:null,acc:null,extra:[],snap:'',savedId:null,tried:false,pending:null,autoBank:false,pendingTpl:null};

/* ---- Mode: order or template ---- */
// A template has no execution date or Instant; the Predložak card replaces the order summary
export function npSetMode(mode){
  pf.mode=mode;const tpl=mode==='tpl';
  $('#payView').classList.toggle('tpl-mode',tpl);
  $('#paySide').setAttribute('aria-labelledby',tpl?'tplCardH':'paySumH');
  npEl('amt').closest('.fld').querySelector('.flab').textContent=tpl?'Zadani iznos (nije obavezan)':'Iznos';
  if(tpl){npEl('instant').checked=false;npEl('date').value=TODAY;}
  else $('#payTitle').textContent='Novo plaćanje';
}

/* ---- Helper checks ---- */
export const isWeekend=d=>{const w=fromIso(d).getDay();return w===0||w===6;};
export const nextWorkday=d=>{let x=d;while(isWeekend(x))x=addDays(x,1);return x;};
export const npEl=k=>$('#np_'+k);

/* ---- Initial filling of the select lists ---- */
$('#np_dmodel').innerHTML=$('#np_cmodel').innerHTML=MODELS.map(m=>`<option>${m}</option>`).join('');
// Payer and payee model: searchable select (100 models); the native select keeps the value for the form code
searchSelect($('#np_dmodel'),{placeholder:'npr. HR00'});searchSelect($('#np_cmodel'),{placeholder:'npr. HR00'});
$('#np_ctry').innerHTML=Object.entries(PAY_COUNTRIES).map(([c,n])=>`<option value="${c}">${n} (${c})</option>`).join('');
$('#purpList').innerHTML=Object.entries(PURPOSE_CODES).map(([c,n])=>`<option value="${c}">${c} · ${n}</option>`).join('');
$('#catList').innerHTML=Object.entries(CATEGORY_CODES).map(([c,n])=>`<option value="${c}">${c} · ${n}</option>`).join('');
$('#np_date').min=TODAY;

/* ---- Podaci forme ---- */
export function npData(){
  const g=k=>npEl(k).value.trim();
  const c=document.querySelector('input[name=np_cost]:checked');
  return{dmodel:npEl('dmodel').value,dref:g('dref'),iban:fmtIban(g('iban')),name:g('name'),street:g('street'),bno:g('bno'),city:g('city'),ctry:npEl('ctry').value,bic:g('bic').toUpperCase(),bank:g('bank'),
    cmodel:npEl('cmodel').value,cref:g('cref'),amt:g('amt'),cur:npEl('cur').value,desc:g('desc'),date:npEl('date').value,instant:npEl('instant').checked,
    upid:g('upid'),upname:g('upname'),ueid:g('ueid'),uename:g('uename'),cost:c?c.value:'SHA',purp:g('purp').toUpperCase(),cat:g('cat').toUpperCase(),
    extra:pf.extra.map(x=>({type:x.type,value:x.value.trim()}))};
}
export const npSnap=()=>JSON.stringify([npData(),pf.mode==='tpl'?$('#np_tName').value.trim():'']);
export const payDirty=()=>(curView==='pay'||curView==='tpl')&&npSnap()!==pf.snap;
export function ownerExtra(a){
  const O=ownerOf(a);
  return[['Kućni broj platitelja',O.no],['Poštanski broj platitelja',O.zip],['Županija platitelja',O.county]].filter(x=>x[1]).map(([type,value])=>({type,value:String(value)}));
}
// Payment type from IBAN, currency and execution mode
export function payKind(d){
  const cc=ibanCc(d),hr=cc==='HR',fx=d.cur!=='EUR',sepa=SEPA_CC.has(cc);
  if(fx||!sepa)return{kind:'Devizni',label:'Devizno (non SEPA)',sepa:false,exec:'Standardno',fee:feeForKind('Devizni')};
  if(d.instant)return{kind:'SEPA Inst',label:hr?'SEPA instant':'SEPA instant (prekogranično)',sepa:true,exec:'Instant',fee:feeForKind('SEPA Inst')};
  if(hr)return{kind:'Nacionalni',label:'SEPA nacionalno',sepa:true,exec:'Standardno',fee:feeForKind('Nacionalni')};
  return{kind:'SEPA',label:'SEPA prekogranično',sepa:true,exec:'Standardno',fee:feeForKind('SEPA')};
}
// Instant: SEPA order in euro (domestic or cross-border), also with a future date (U najavi)
export const ibanCc=d=>{const raw=d.iban.replace(/\s/g,'');return /^[A-Z]{2}/.test(raw)?raw.slice(0,2):d.ctry;};
export const instantAllowed=d=>d.cur==='EUR'&&SEPA_CC.has(ibanCc(d));
export function npAmounts(d){const n=parseAmt(d.amt);const ok=n>0;return{n:ok?n:0,eur:ok?payEur(n,d.cur):0,fx:d.cur!=='EUR'};}

/* ---- Validacija ---- */
export function npValidate(d,forSign){
  const e={},a=acc(pf.acc),raw=d.iban.replace(/\s/g,''),k=payKind(d),am=npAmounts(d);
  if(d.dmodel!=='HR99'){if(!d.dref)e.dref='Upišite poziv na broj zaduženja ili odaberite model HR99.';else if(!refOk(d.dref))e.dref='Poziv na broj su znamenke u grupama odvojenim crticom, najviše 22 znaka.';}
  if(!raw)e.iban='Upišite IBAN primatelja.';
  else if(!ibanOk(raw))e.iban='IBAN nije ispravan. Provjerite znamenke.';
  else if(a&&raw===ibanRaw(a))e.iban='IBAN primatelja jednak je računu platitelja. Za prijenos između vlastitih računa koristite „Prijenos”.';
  if(!d.name)e.name='Upišite naziv primatelja.';
  // Payee street and house number are mandatory on orders (optional on templates)
  if(!d.street&&pf.mode!=='tpl')e.street='Upišite ulicu primatelja.';
  if(!d.bno&&pf.mode!=='tpl')e.bno='Upišite kućni broj primatelja.';
  const foreign=raw&&!raw.startsWith('HR');
  if(d.bic&&!bicOk(d.bic))e.bic='SWIFT/BIC ima 8 ili 11 znakova (npr. PAZGHR2X).';
  else if(foreign&&!d.bic)e.bic='Za strani IBAN SWIFT/BIC je obavezan.';
  if(d.cmodel!=='HR99'){if(!d.cref)e.cref='Upišite poziv na broj odobrenja ili odaberite model HR99.';else if(!refOk(d.cref))e.cref='Poziv na broj su znamenke u grupama odvojenim crticom, najviše 22 znaka.';}
  // Template: amount (default) and description are optional, no execution date
  const tpl=pf.mode==='tpl',n=parseAmt(d.amt);
  if(!d.amt){if(!tpl)e.amt='Upišite iznos.';}else if(isNaN(n))e.amt='Iznos nije ispravan broj.';else if(n<=0)e.amt='Iznos mora biti veći od nule.';else if(n>999999999.99)e.amt='Iznos je prevelik.';
  else if(forSign&&a&&r2(am.eur+k.fee)>a.avail)e.amt=`Nedovoljno raspoloživih sredstava za iznos i naknadu (${money(k.fee)}). Raspoloživo: ${money(a.avail)}.`;
  if(!d.desc&&!tpl)e.desc='Upišite opis plaćanja.';
  if(!tpl){if(!d.date)e.date='Odaberite datum izvršenja.';else if(d.date<TODAY)e.date='Datum izvršenja ne smije biti u prošlosti.';}
  ['upid','ueid'].forEach(f=>{if(/^\d{11}$/.test(d[f])&&!oibOk(d[f]))e[f]='OIB nije ispravan (kontrolna znamenka).';});
  if(d.purp&&!PURPOSE_CODES[d.purp])e.purp='Odaberite šifru namjene s popisa.';
  if(d.cat&&!CATEGORY_CODES[d.cat])e.cat='Odaberite kategoriju namjene s popisa.';
  d.extra.forEach((x,i)=>{const m=extraErr(x);if(m)e['x'+i]=m;});
  if(tpl){const m=tplNameErr($('#np_tName').value.trim(),pf.tplId);if(m)e.tName=m;}
  else if(npEl('tplOn').checked){const m=tplNameErr(npEl('tplName').value.trim(),null,true);if(m)e.tplName=m;}
  return e;
}
// Template name: required and unique; replace: the same name replaces the existing one (Spremi kao predložak)
export function tplNameErr(name,selfId,replace){
  if(!name)return 'Upišite naziv predloška.';
  const all=tplAll(),same=all.find(t=>t.name.toLowerCase()===name.toLowerCase());
  if(same&&!replace&&String(same.id)!==String(selfId))return 'Predložak s tim nazivom već postoji.';
  if(!same&&!all.some(t=>String(t.id)===String(selfId))&&all.length>=TPL_MAX)return `Dosegnut je najveći broj predložaka (${TPL_MAX}). Obrišite neki od postojećih.`;
  return '';
}
export const npKeys=d=>NP_ORDER.concat(d.extra.map((_,i)=>'x'+i),[pf.mode==='tpl'?'tName':'tplName']);
export function npShowErrors(e,d){
  npKeys(d).forEach(k=>{
    const inp=npEl(k),err=$('#np_'+k+'_e');if(!inp||!err)return;
    const m=e[k]||'';err.textContent=m;
    if(m)inp.setAttribute('aria-invalid','true');else inp.removeAttribute('aria-invalid');
  });
}

/* ---- Refreshing the view (after every change) ---- */
export function npRefresh(){
  // Extra data fields depend on the payee's country and the payer account's owner
  if(pf.xKey!==npEl('ctry').value+'|'+pf.acc)npDrawExtra();
  const a=acc(pf.acc),d0=npData();
  // Model HR99: payment reference is empty and disabled
  [['dmodel','dref'],['cmodel','cref']].forEach(([m,r])=>{const off=npEl(m).value==='HR99';npEl(r).disabled=off;if(off)npEl(r).value='';});
  // Instant only for SEPA orders in euro
  const ia=instantAllowed(d0);
  npEl('instant').disabled=!ia;if(!ia)npEl('instant').checked=false;
  const d=npData(),k=payKind(d);
  const hint=[];
  if(!ia)hint.push('Instant je moguć samo za SEPA nalog u eurima.');
  if(d.date&&d.date>=TODAY&&isWeekend(d.date))hint.push(`Odabrani datum je neradni dan; nalog će se izvršiti prvi radni dan (${dHR(nextWorkday(d.date))}.).`);
  else if(d.date>TODAY)hint.push('Nalog s budućim datumom bit će u najavi do datuma izvršenja.');
  $('#np_exec_hint').textContent=hint.join(' ');
  $('#np_exec_hint').classList.toggle('warn',!!(d.date&&isWeekend(d.date)));
  // Charges option: fixed SHA for SEPA
  document.querySelectorAll('input[name=np_cost]').forEach(r=>{r.disabled=k.sepa;if(k.sepa)r.checked=r.value==='SHA';});
  const cost=k.sepa?'SHA':d.cost;
  $('#np_cost_desc').textContent={SHA:'Dijeljeni troškovi: svaka strana plaća naknade svoje banke.',OUR:'Sve troškove plaća platitelj.',BEN:'Sve troškove plaća primatelj.'}[cost];
  $('#np_cost_hint').textContent=k.sepa?'Za SEPA plaćanja troškovna opcija je uvijek SHA.':'Za non SEPA plaćanja odaberite tko plaća troškove.';
  // Payer (read-only)
  if(a){const O=ownerOf(a);$('#npPayer').innerHTML=`<dt>IBAN/račun</dt><dd>${a.iban}</dd><dt>Naziv</dt><dd>${esc(O.name)}</dd><dt>Adresa</dt><dd>${esc([O.street,O.no].filter(Boolean).join(' '))}</dd><dt>Grad i država</dt><dd>${esc(`${O.zip} ${O.city}`)}, ${esc(ctryName(O.country))}</dd><dt>Raspoloživo</dt><dd><b>${money(a.avail)}</b></dd>`;}
  $('#payPick b').textContent=a?a.name:'—';
  // Description counter
  const dl=npEl('desc').value.length;$('#np_desc_c').textContent=`${dl}/140`;$('#np_desc_c').classList.toggle('over',dl>140);
  // Payee verification (VoP)
  const vop=npVop(d),el=$('#npVop');
  el.className='vop'+(vop?' '+vop.cls:'');
  npRegVop(vop);
  // Icons follow the result: ✓ full match, ! partial match, X no match, i check not available
  el.innerHTML=vop?`<i class="ti ti-${vop.cls==='ok'?'circle-check':vop.cls==='bad'?'circle-x':vop.tag==='Djelomično podudaranje'?'alert-circle':'info-circle'}" aria-hidden="true" style="font-size:16px"></i><span>${vop.more?`<b>${esc(vop.tag)}</b><br>`:''}${esc(vop.txt)}${(vop.more||[]).map(l=>`<br>${esc(l)}`).join('')}${vop.sugg?` <button type="button" class="linkbtn" data-sugg="${esc(vop.sugg)}">Koristi točan naziv</button>`:''}</span>`:'';
  // Summaries in the headers of collapsible sections
  const pt=p=>[p.name,p.id].filter(Boolean).join(' · ');
  $('#npdUltPayerH').textContent=pt({name:d.upname,id:d.upid});
  $('#npdUltPayeeH').textContent=pt({name:d.uename,id:d.ueid});
  $('#npdCostH').textContent=k.sepa?'SHA':d.cost;
  $('#npdPurpH').textContent=[d.purp,d.cat].filter(Boolean).join(' · ');
  $('#npdExtraH').textContent=d.extra.length?`${d.extra.length} ${plural(d.extra.length,'podatak','podatka','podataka')}`:'';
  if(pf.mode==='tpl')tplCardRefresh(d);else npSummary(d,k,vop);
  if(pf.tried)npShowErrors(npValidate(d,false),d);
  $('#payDraftCnt').textContent=`(${TX.filter(t=>t.st==='draft'&&isVisible(t.acc)).length})`;
}
export function npVop(d){
  if(pf.vopSim&&pf.reg&&pf.reg.data)return VOP_SIM[pf.vopSim](pf.reg.data.name);
  const raw=d.iban.replace(/\s/g,'');return raw&&ibanOk(raw)&&d.name?vopFor(raw,d.name):null;
}
// Dev simulation of the payee check result on the registry card (Simulacija); more: extra lines of the detail message
export const VOP_SIM={
  ok:n=>({cls:'ok',tag:'Potpuno podudaranje',txt:'Provjera primatelja: naziv se podudara.'}),
  partial:n=>({cls:'warn',tag:'Djelomično podudaranje',txt:'Naziv primatelja djelomično se podudara s nazivom vlasnika računa.',
    more:[`Naziv na računu: ${n.split(' ')[0]} ${n.split(' ').length>1?'…':''}`.trim(),'Provjerite naziv prije potpisa. Ako je primatelj ispravan, možete nastaviti.']}),
  bad:n=>({cls:'bad',tag:'Ne podudara se',txt:'Naziv primatelja ne podudara se s nazivom vlasnika računa.',
    more:['Ako nastavite, plaćanje može završiti na pogrešnom računu, a banka ga možda neće moći vratiti.','Prije potpisa morat ćete izričito potvrditi da želite nastaviti.']})};
export function npSummary(d,k,vop){
  const a=acc(pf.acc),am=npAmounts(d),fut=d.date>TODAY;
  const amtTxt=am.n?(am.fx?`${nf.format(am.n)} ${d.cur}`:money(am.n)):'—';
  const over=a&&am.n&&r2(am.eur+k.fee)>a.avail;
  const dateTxt=!d.date?'—':d.date===TODAY?'Danas':`${dHR(d.date)}.`;
  $('#paySumBody').innerHTML=`<div class="ps-amt">${amtTxt}</div>${am.fx&&am.n?`<div class="sub">≈ ${money(am.eur)} · ${rateTxt(d.cur)}</div>`:''}
    <dl class="kv kv-sec ps-kv">
      <dt>Primatelj</dt><dd>${d.name?esc(d.name):'<span class="muted">nije upisan</span>'}${d.iban?`<br><span class="sub">${esc(d.iban)}</span>`:''}</dd>
      <dt>Vrsta plaćanja</dt><dd><span class="badge b-neu">${k.label}</span></dd>
      <dt>Datum izvršenja</dt><dd>${dateTxt}${fut?' <span class="badge b-sched">U najavi</span>':''}${d.date&&isWeekend(d.date)?`<br><span class="sub">izvršenje ${dHR(nextWorkday(d.date))}.</span>`:''}</dd>
      <dt>Naknada</dt><dd>${money(k.fee)} <span class="sub">(procjena)</span></dd>
      <dt>Ukupno terećenje</dt><dd>${am.n?`${am.fx?'≈ ':''}${money(r2(am.eur+k.fee))}`:'—'}</dd>
      <dt>Raspoloživo</dt><dd>${a?money(a.avail):'—'}</dd>
      <dt>Provjera primatelja</dt><dd><span class="badge ${vopCls(vop&&vop.tag)} ps-vop"${vop&&vop.txt?` title="${esc(vop.txt)}"`:''}>${esc((vop&&vop.tag)||'nije provedena')}</span></dd>
    </dl>${over?`<div class="warnline">Iznos i naknada premašuju raspoloživo na računu ${esc(a.name)}.</div>`:''}`;
  $('#pbAmt').textContent=amtTxt;
  $('#pbTo').textContent=d.name?`→ ${d.name}`:'Primatelj nije upisan';
}

/* ---- Extra order data (Dodatni podaci naloga) ---- */
// Country of the address the field refers to: the payer is the account owner, the payee from the Država field
const xPayer=type=>/platitelja$/.test(type);
export function extraCtry(type){return xPayer(type)?((pf.acc&&ownerOf(acc(pf.acc)).country)||'HR'):npEl('ctry').value;}
// Field by type: county in Croatia is a list, Croatian postcode and OIB are numeric
function xControl(x,i){
  const hr=extraCtry(x.type)==='HR',base=`id="np_x${i}" data-x="${i}" aria-label="${x.type}" aria-describedby="np_x${i}_e"`;
  if(/^Županija/.test(x.type)&&hr)return `<select ${base}><option value="">Odaberite županiju</option>${HR_COUNTIES.map(z=>`<option${z===x.value?' selected':''}>${z}</option>`).join('')}</select>`;
  const attrs=/^OIB/.test(x.type)?' inputmode="numeric" maxlength="11"':/^Poštanski/.test(x.type)?(hr?' inputmode="numeric" maxlength="5"':' maxlength="16"'):/^Kućni/.test(x.type)?' maxlength="16"':' maxlength="35"';
  return `<input ${base} value="${esc(x.value)}" autocomplete="off"${attrs}>`;
}
const freeTypes=()=>EXTRA_TYPES.filter(t=>!pf.extra.some(x=>x.type===t));
export function npDrawExtra(){
  pf.xKey=npEl('ctry').value+'|'+pf.acc;
  $('#npExtraRows').innerHTML=pf.extra.length?pf.extra.map((x,i)=>`<tr><th scope="row">${x.type}</th><td>${xControl(x,i)}<span class="ferr" id="np_x${i}_e"></span></td><td><button type="button" class="ghost" data-xdel="${i}" aria-label="Ukloni ${x.type}"><i class="ti ti-trash" aria-hidden="true"></i></button></td></tr>`).join('')
    :'<tr><td colspan="3" class="sub">Nema dodatnih podataka.</td></tr>';
  $('#npExtraAdd').disabled=!freeTypes().length;
}
// Checks of extra order data (messages next to the field)
export function extraErr(x){
  const hr=extraCtry(x.type)==='HR',v=x.value,county=/^Županija/.test(x.type);
  if(!v)return county&&hr?'Odaberite županiju ili uklonite red.':'Upišite podatak ili uklonite red.';
  if(/^OIB/.test(x.type))return oibOk(v)?'':'OIB ima 11 znamenki s ispravnom kontrolnom znamenkom.';
  if(/^Poštanski/.test(x.type))return hr?(/^\d{5}$/.test(v)?'':'Poštanski broj u Hrvatskoj ima 5 znamenki.'):(v.length>16?'Najviše 16 znakova.':'');
  if(county)return hr?(HR_COUNTIES.includes(v)?'':'Odaberite županiju s popisa.'):(v.length>35?'Najviše 35 znakova.':'');
  return v.length>16?'Najviše 16 znakova.':'';
}
// "Dodaj podatak" menu: only types not added yet, grouped by payer and payee
function xMenuOpen(){
  const free=freeTypes();if(!free.length)return;
  const grp=(label,list)=>list.length?`<div role="group" aria-label="${label}"><div class="xm-h" aria-hidden="true">${label}</div>${list.map(t=>`<button type="button" role="menuitem" data-xadd="${t}">${t.replace(/ (platitelja|primatelja)$/,'')}</button>`).join('')}</div>`:'';
  $('#npExtraMenu').innerHTML=grp('Platitelj',free.filter(xPayer))+grp('Primatelj',free.filter(t=>!xPayer(t)));
  $('#npExtraMenu').classList.add('open');$('#npExtraAdd').setAttribute('aria-expanded','true');
  $('#npExtraMenu button').focus();
}
function xMenuClose(){$('#npExtraMenu').classList.remove('open');$('#npExtraAdd').setAttribute('aria-expanded','false');}
$('#npExtraRows').addEventListener('input',e=>{const i=e.target.dataset.x;if(i===undefined)return;pf.extra[+i].value=e.target.value;npRefresh();});
$('#npExtraRows').addEventListener('click',e=>{const b=e.target.closest('[data-xdel]');if(!b)return;pf.extra.splice(+b.dataset.xdel,1);npDrawExtra();npRefresh();$('#npExtraAdd').focus();});
$('#npExtraAdd').addEventListener('click',()=>$('#npExtraMenu').classList.contains('open')?xMenuClose():xMenuOpen());
$('#npExtraMenu').addEventListener('click',e=>{
  const b=e.target.closest('[data-xadd]');if(!b)return;
  xMenuClose();pf.extra.push({type:b.dataset.xadd,value:''});npDrawExtra();npRefresh();
  $('#np_x'+(pf.extra.length-1)).focus();
});
$('#npExtraMenu').addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.stopPropagation();xMenuClose();$('#npExtraAdd').focus();return;}
  if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;e.preventDefault();
  const bs=[...$('#npExtraMenu').querySelectorAll('button')],i=bs.indexOf(document.activeElement);
  bs[e.key==='Home'?0:e.key==='End'?bs.length-1:(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();
});
document.addEventListener('click',e=>{if(!e.target.closest('.np-addwrap'))xMenuClose();});

/* ---- Filling and clearing the form ---- */
export function npSetCost(v){document.querySelectorAll('input[name=np_cost]').forEach(r=>r.checked=r.value===(v||'SHA'));}
export function npOpenSections(d,defExtra){
  $('#npdUltPayer').open=!!(d.upid||d.upname);
  $('#npdUltPayee').open=!!(d.ueid||d.uename);
  $('#npdCost').open=!!(d.cost&&d.cost!=='SHA');
  $('#npdPurp').open=!!(d.purp||d.cat);
  $('#npdExtra').open=JSON.stringify(d.extra)!==JSON.stringify(defExtra);
}
export function npReset(keepAcc){
  const accs=payAccounts();
  if(!keepAcc||!accs.some(a=>a.id===pf.acc))pf.acc=accs.some(a=>a.id===state.acc)?state.acc:(accs[0]||{}).id;
  pf.fromTpl=false;
  ['dref','iban','name','street','bno','city','bic','bank','cref','amt','desc','upid','upname','ueid','uename','purp','cat','tplName','tName'].forEach(k=>npEl(k).value='');
  npEl('dmodel').value=npEl('cmodel').value='HR99';npEl('ctry').value='HR';npEl('cur').value='EUR';npEl('date').value=TODAY;
  npEl('instant').checked=npEl('tplOn').checked=false;
  pf.reg=null;pf.vopSim=null;npShowReg(null);$('#np_tplName').closest('.fld').hidden=true;
  npSetCost('SHA');pf.autoBank=false;pf.savedId=null;pf.tried=false;
  pf.extra=pf.acc?ownerExtra(acc(pf.acc)):[];npDrawExtra();
  npShowErrors({},npData());
  ['npdUltPayer','npdUltPayee','npdCost','npdPurp','npdExtra'].forEach(id=>$('#'+id).open=false);
  npRefresh();pf.snap=npSnap();
}
export const splitRef=r=>{const m=/^(HR\d{2})\s*(.*)$/.exec(r||'');return m?[m[1],m[2]]:['HR99',''];};
// src: order (Novi iz postojećeg) or template (all fields except date; amount is the default amount)
export function npFill(src,fromTpl){
  npReset(false);
  pf.fromTpl=!!fromTpl;
  const f=fromTpl?src.f:null;
  if(f){
    if(payAccounts().some(a=>a.id===src.acc))pf.acc=src.acc;
    ['dmodel','dref','iban','name','street','bno','city','ctry','bic','bank','cmodel','cref','amt','cur','desc','upid','upname','ueid','uename','purp','cat'].forEach(k=>{if(f[k]!==undefined)npEl(k).value=f[k];});
    npSetCost(f.cost);pf.extra=(f.extra||[]).map(x=>Object.assign({},x));
    // Older templates: one address field and the payee house number as extra data
    if(f.street===undefined&&f.addr)npEl('street').value=f.addr;
    const xb=pf.extra.findIndex(x=>x.type==='Kućni broj primatelja');
    if(xb>=0){if(!npEl('bno').value)npEl('bno').value=pf.extra[xb].value;pf.extra.splice(xb,1);}
  }else{
    const t=src,o=t.orig?t.orig.replace('+','').trim().split(' '):null,[cm,cr]=splitRef(t.ref),[dm,dr]=splitRef(t.debtRef);
    if(payAccounts().some(a=>a.id===t.acc))pf.acc=t.acc;
    npEl('iban').value=t.iban||'';npEl('name').value=t.cp||'';npEl('street').value=t.street||'';npEl('bno').value=t.bno||'';
    npEl('city').value=[t.zip,t.city].filter(Boolean).join(' ');
    const cc=(t.iban||'').replace(/\s/g,'').slice(0,2);npEl('ctry').value=PAY_COUNTRIES[t.ctry]?t.ctry:PAY_COUNTRIES[cc]?cc:'HR';
    npEl('bic').value=t.bic||'';npEl('bank').value=t.bank||'';
    npEl('cmodel').value=MODELS.includes(cm)?cm:'HR99';npEl('cref').value=cr;npEl('dmodel').value=MODELS.includes(dm)?dm:'HR99';npEl('dref').value=dr;
    npEl('cur').value=o&&hasRate(o[1])?o[1]:'EUR';npEl('amt').value=o&&hasRate(o[1])?o[0]:nf.format(-t.amt);
    npEl('desc').value=t.desc||t.t||'';
    npEl('instant').checked=t.kind==='SEPA Inst';
    npEl('purp').value=t.purpose&&PURPOSE_CODES[t.purpose]?t.purpose:'';npEl('cat').value=t.purposeCat&&CATEGORY_CODES[t.purposeCat]?t.purposeCat:'';
    if(t.ultPayer){npEl('upid').value=t.ultPayer.id||'';npEl('upname').value=t.ultPayer.name||'';}
    if(t.ultPayee){npEl('ueid').value=t.ultPayee.id||'';npEl('uename').value=t.ultPayee.name||'';}
    npSetCost(t.costOpt);
    if(t.extra)pf.extra=t.extra.map(x=>Object.assign({},x));
  }
  npBankFromIban();npDrawExtra();
  const d=npData();npOpenSections(d,pf.acc?ownerExtra(acc(pf.acc)):[]);
  npRefresh();
  // A filled form is a new change: leaving asks for confirmation
  pf.snap='';
  // A registry IBAN shows its payee data read-only; a complete manual payee collapses as well
  npRegistry();npCollapseManual();
}
// Editing a draft (Pregled naloga → Uredi): saving and signing change the same order
export function npEditLoaded(t){
  pf.savedId=t.id;
  npEl('date').value=t.reqDate&&t.reqDate>=TODAY?t.reqDate:TODAY;
  $('#payTitle').textContent=`Uredi nalog ${txNo(t)}`;
  npRefresh();pf.snap=npSnap();
}
// Croatian IBAN: SWIFT/BIC and bank from the bank table; foreign IBAN: country from the IBAN
export function npBankFromIban(){
  const raw=npEl('iban').value.replace(/\s/g,'').toUpperCase();
  if(raw.length>=2&&/^[A-Z]{2}/.test(raw)&&PAY_COUNTRIES[raw.slice(0,2)])npEl('ctry').value=raw.slice(0,2);
  if(raw.startsWith('HR')&&raw.length===21){const b=bankOf(raw);if(b.bic){npEl('bic').value=b.bic;npEl('bank').value=b.name;pf.autoBank=true;}}
  else if(pf.autoBank){npEl('bic').value='';npEl('bank').value='';pf.autoBank=false;}
}

/* ---- Payee from the (mock) Jedinstveni registar računa ----
   A valid business IBAN fills the payee's IBAN, name, address, city and country automatically (overwriting them). They are shown
   read-only in the card "Primatelj" above the order card (like the payer data); their input fields are hidden, the order card is
   titled "Podaci naloga" and the payee name check (VoP) moves into the registry card. "Uredi" turns the card into fields:
   only IBAN is editable, "Ažuriraj" looks the new IBAN up, "Odustani" goes back. Leaving the registry IBAN clears those fields. */
const regRows=()=>[npEl('iban').closest('label'),npEl('name').closest('.fld'),npEl('street').closest('.np-row'),npEl('city').closest('.np-row'),npEl('bic').closest('.np-row')];
// The payee's model and reference row moves into the registry card (editable, as on the payer card) and back
const refRow=()=>npEl('cmodel').closest('.np-row');
let refHome=null;
// VoP next to the payee name in the registry card; the details box below the card data only when it is not a full match
export function npRegVop(vop){
  const b=$('#npRegVop');if(b)b.innerHTML=vop?`<span class="badge ${vopCls(vop.tag)} reg-vop" title="${esc(vop.txt)}">${esc(vop.tag)}</span>`:'';
  if(pf.regMode==='view')$('#npVop').hidden=!vop||vop.cls==='ok';
}
// mode: null (no registry data), 'loading', 'view' or 'edit'
export function npShowReg(mode){
  const on=!!mode,r=pf.reg&&pf.reg.data,card=$('#npReg');pf.regMode=mode;
  regRows().forEach(el=>{el.hidden=on;});
  card.hidden=!on;$('#npRegEdit').hidden=mode!=='view';$('.np-sim').hidden=mode!=='view'||getSetting('devNav')==='0';simClose();$('.pay-cards').classList.toggle('has-reg',on);$('.pay-cards').classList.toggle('reg-edit',mode==='edit');
  $('#npPayeeH').textContent=on?'Podaci naloga':'Primatelj';
  const vop=$('#npVop'),row=refRow();
  if(!refHome){refHome=document.createComment('cmodel row');row.before(refHome);}
  if(on){card.appendChild(vop);card.appendChild(row);}else{npEl('iban').closest('label').after(vop);refHome.after(row);vop.hidden=false;}
  const body=$('#npRegBody');
  const ibanTxt=()=>{const bk=bankOf(pf.reg.iban);return `${esc(fmtIban(pf.reg.iban))}${bk.bic?` <span class="reg-bank">- ${esc(bk.bic)}${bk.name?` (${esc(bk.name)})`:''}</span>`:''}`;};
  if(mode==='loading')body.innerHTML=`<dl class="kv kv-sec np-ro"><dt>IBAN/račun</dt><dd>${ibanTxt()}</dd><dt>Naziv</dt><dd class="reg-loading">Učitavam…</dd></dl>`;
  else if(mode==='view')body.innerHTML=`<dl class="kv kv-sec np-ro"><dt>IBAN/račun</dt><dd>${ibanTxt()}</dd><dt>Naziv</dt><dd><span class="reg-name">${esc(r.name)}</span> <span id="npRegVop"></span></dd><dt>Adresa</dt><dd>${esc(r.street)} ${esc(r.bno)}</dd><dt>Grad</dt><dd>${esc(r.zip)} ${esc(r.city)}</dd><dt>Država</dt><dd>${esc(ctryName(r.ctry))}</dd></dl>`;
  else if(mode==='edit'){
    const dis=(id,l,v)=>`<label class="fld"><span class="flab">${l}</span><input id="${id}" value="${esc(v)}" disabled></label>`;
    body.innerHTML=`<div class="np-reg-form">
      <label class="fld"><span class="flab"><span><span data-term="IBAN">IBAN</span>/račun</span></span><input id="npRegIban" value="${esc(fmtIban(pf.reg.iban))}" list="cpList" autocomplete="off" spellcheck="false" aria-describedby="npRegIban_e"><span class="ferr" id="npRegIban_e"></span></label>
      ${dis('npRegName','Naziv',r.name)}
      <div class="np-row np-row-street">${dis('npRegStreet','Ulica',r.street)}${dis('npRegBno','Kućni broj',r.bno)}</div>
      <div class="np-row np-row-2">${dis('npRegCity','Grad',`${r.zip} ${r.city}`)}${dis('npRegCtry','Država',ctryName(r.ctry))}</div>
      <div class="dlg-actions"><button type="button" class="btn" id="npRegCancel">Odustani</button><button type="button" class="btn primary" id="npRegSave">Ažuriraj</button></div>
    </div>`;
    enhanceTerms(body);
  }else body.innerHTML='';
  if(on){const d=npData(),v=npVop(d);npRegVop(v);vop.hidden=mode==='edit'||mode==='loading'||!v||v.cls==='ok';}
}
export function npRegistry(){
  const iban=npEl('iban').value.replace(/\s/g,'').toUpperCase();
  if(!isLegalIban(iban)||!ibanOk(iban)){
    // Leaving registry data clears it; manually entered data (pf.reg.manual) stays in the fields
    if(pf.reg&&!pf.reg.manual){pf.reg=null;['name','street','bno','city'].forEach(k=>{npEl(k).value='';});}
    else pf.reg=null;
    npShowReg(null);return;
  }
  if(pf.reg&&pf.reg.iban===iban&&pf.reg.data){npShowReg('view');return;}
  const fromField=document.activeElement===npEl('iban');
  pf.reg={iban,data:null};pf.vopSim=null;npShowReg('loading');
  if(fromField){const h=$('#npRegH');h.tabIndex=-1;h.focus();}
  jrrLookup(iban).then(r=>{
    if(!pf.reg||pf.reg.iban!==iban)return;
    if(!r){pf.reg=null;npShowReg(null);return;}
    pf.reg.data=r;
    npEl('name').value=r.name;npEl('street').value=r.street;npEl('bno').value=r.bno;npEl('city').value=`${r.zip} ${r.city}`;npEl('ctry').value=r.ctry;
    npShowReg('view');npRefresh();
  });
}
/* Payee entered by hand (IBAN outside the registry, e.g. a natural person): once IBAN, name, street and house number are filled
   and focus leaves the payee fields, the data collapses into the same read-only card (pf.reg.manual); Uredi opens the fields again */
const payeeKeys=['iban','name','street','bno','city','ctry','bic','bank'];
export function npCollapseManual(){
  if(pf.reg)return;
  const iban=npEl('iban').value.replace(/\s/g,'').toUpperCase(),name=npEl('name').value.trim(),street=npEl('street').value.trim(),bno=npEl('bno').value.trim();
  if(!iban||!ibanOk(iban)||isLegalIban(iban)||!name||!street||!bno)return;
  const m=/^(\d{5})\s+(.+)$/.exec(npEl('city').value.trim());
  pf.reg={iban,manual:true,data:{name,street,bno,zip:m?m[1]:'',city:m?m[2]:npEl('city').value.trim(),ctry:npEl('ctry').value}};
  npShowReg('view');npRefresh();
}
$('#payFormAdv').addEventListener('focusout',e=>{
  if(!payeeKeys.some(k=>e.target===npEl(k)))return;
  const next=e.relatedTarget;
  setTimeout(()=>{
    const a=document.activeElement;if(payeeKeys.some(k=>a===npEl(k)))return;
    const was=!!pf.reg;npCollapseManual();
    // Collapsing moves the model row into the card: keep focus on the element the user went to, or on Uredi
    if(!was&&pf.reg){if(next&&next.isConnected&&next.offsetParent!==null)next.focus();else $('#npRegEdit').focus();}
  },0);
});
// Live preview while editing the registry card: the disabled fields follow the IBAN being typed
let regPrevSeq=0,regPrevMode='reg';
function regPreview(){
  const raw=$('#npRegIban').value.replace(/\s/g,'').toUpperCase(),set=(v)=>{const r=v||{};$('#npRegName').value=r.name||'';$('#npRegStreet').value=r.street||'';$('#npRegBno').value=r.bno||'';$('#npRegCity').value=r.city?`${r.zip} ${r.city}`:'';$('#npRegCtry').value=r.ctry?ctryName(r.ctry):'';};
  const seq=++regPrevSeq,manual=ibanOk(raw)&&!isLegalIban(raw);
  ['#npRegName','#npRegStreet','#npRegBno','#npRegCity'].forEach(id=>{$(id).disabled=!manual;});
  // Typed manual data stays while the IBAN remains outside the registry; switching between states clears the fields
  const mode=manual?'manual':ibanOk(raw)?'reg':'none',changed=mode!==regPrevMode;regPrevMode=mode;
  if(mode!=='reg'){
    if(changed||mode==='none')set(null);
    if(manual)$('#npRegCtry').value=ctryName(raw.slice(0,2));
    return;
  }
  $('#npRegName').value='Učitavam…';
  jrrLookup(raw).then(r=>{if(seq===regPrevSeq&&$('#npRegIban'))set(r);});
}
// Uredi → fields (only IBAN editable, the rest follows the registry live); Ažuriraj takes the new IBAN, Odustani returns to the read-only card
function regSave(){
  const inp=$('#npRegIban'),raw=inp.value.replace(/\s/g,'').toUpperCase(),err=m=>{inp.setAttribute('aria-invalid','true');$('#npRegIban_e').textContent=m;inp.focus();};
  if(!raw)return err('Upišite IBAN primatelja.');
  if(!ibanOk(raw))return err('IBAN nije ispravan. Provjerite znamenke.');
  if(pf.reg&&raw===pf.reg.iban){npShowReg('view');$('#npRegEdit').focus();return;}
  if(!isLegalIban(raw)){
    // IBAN outside the registry: the data typed in the card is taken; complete data collapses again, otherwise the plain fields open
    const v=id=>$(id).value.trim(),cc=raw.slice(0,2);
    npEl('iban').value=fmtIban(raw);npBankFromIban();
    npEl('name').value=v('#npRegName');npEl('street').value=v('#npRegStreet');npEl('bno').value=v('#npRegBno');npEl('city').value=v('#npRegCity');
    if(PAY_COUNTRIES[cc])npEl('ctry').value=cc;
    pf.reg=null;pf.vopSim=null;npShowReg(null);npCollapseManual();npRefresh();
    setTimeout(()=>{(pf.reg?$('#npRegEdit'):['name','street','bno'].map(npEl).find(e=>!e.value.trim())||npEl('city')).focus();},0);
    return;
  }
  npEl('iban').value=fmtIban(raw);npBankFromIban();
  npRegistry();npRefresh();
  setTimeout(()=>{$('#npRegEdit').focus();},0);
}
/* Simulacija (Dev): forces the payee check result shown on the registry card and used for the order */
function simClose(){const m=$('#npSimMenu');if(m){m.classList.remove('open');$('#npSimBtn').setAttribute('aria-expanded','false');}}
function simOpen(){
  document.querySelectorAll('#npSimMenu [data-sim]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.sim===pf.vopSim)));
  $('#npSimMenu').classList.add('open');$('#npSimBtn').setAttribute('aria-expanded','true');
  ($('#npSimMenu [aria-checked="true"]')||$('#npSimMenu [data-sim]')).focus();
}
$('#npSimBtn').addEventListener('click',e=>{e.stopPropagation();$('#npSimMenu').classList.contains('open')?simClose():simOpen();});
$('#npSimMenu').addEventListener('click',e=>{
  const b=e.target.closest('[data-sim]');if(!b)return;
  pf.vopSim=b.dataset.sim;simClose();npRefresh();npShowReg('view');$('#npSimBtn').focus();
});
$('#npSimMenu').addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();simClose();$('#npSimBtn').focus();return;}
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;e.preventDefault();
  const bs=[...$('#npSimMenu').querySelectorAll('[data-sim]')],i=bs.indexOf(document.activeElement);bs[(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();
});
document.addEventListener('click',e=>{if(!e.target.closest('.np-sim'))simClose();});
$('#npRegEdit').addEventListener('click',()=>{
  if(pf.reg&&pf.reg.manual){pf.reg=null;pf.vopSim=null;npShowReg(null);npEl('iban').focus();return;}
  npShowReg('edit');regPrevMode='reg';const i=$('#npRegIban');i.focus();i.select();
});
$('#npReg').addEventListener('click',e=>{
  if(e.target.closest('#npRegSave'))regSave();
  else if(e.target.closest('#npRegCancel')){npShowReg('view');$('#npRegEdit').focus();}
});
$('#npReg').addEventListener('keydown',e=>{
  if(!e.target.closest('#npRegIban'))return;
  if(e.key==='Enter'){e.preventDefault();regSave();}
  else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();npShowReg('view');$('#npRegEdit').focus();}
});
$('#npReg').addEventListener('input',e=>{if(e.target.id==='npRegIban'){e.target.removeAttribute('aria-invalid');$('#npRegIban_e').textContent='';regPreview();}});

/* ---- Form events ---- */
export const npForm=$('#payFormAdv');
npForm.addEventListener('submit',e=>e.preventDefault());
npForm.addEventListener('input',e=>{
  const k=e.target.dataset.k;
  if(k==='iban'){npBankFromIban();const raw=npEl('iban').value.replace(/\s/g,'').toUpperCase();if(ibanOk(raw)&&isLegalIban(raw))npRegistry();}
  if(k==='bic'||k==='bank')pf.autoBank=false;
  npRefresh();
});
npForm.addEventListener('change',e=>{
  const id=e.target.id;
  if(id==='np_iban'){
    const v=npEl('iban').value;if(v)npEl('iban').value=fmtIban(v);
    const kn=KNOWN.find(([,i])=>i.replace(/\s/g,'')===v.replace(/\s/g,'').toUpperCase());
    if(kn&&!npEl('name').value){npEl('name').value=kn[0];if(CP_CITY[kn[0]]&&!npEl('city').value)npEl('city').value=CP_CITY[kn[0]];}
    npBankFromIban();
    npRegistry();
  }
  if(id==='np_name'){
    const n=npEl('name').value.trim();
    if(CP[n]&&!npEl('iban').value){npEl('iban').value=CP[n];npBankFromIban();}
    if(CP_CITY[n]&&!npEl('city').value)npEl('city').value=CP_CITY[n];
  }
  if(id==='np_purp'||id==='np_cat'){const el=e.target;el.value=el.value.trim().toUpperCase().slice(0,4);}
  npRefresh();
});
$('#npVop').addEventListener('click',e=>{const b=e.target.closest('[data-sugg]');if(b){npEl('name').value=b.dataset.sugg;npRefresh();npEl('name').focus();}});
npEl('tplOn').addEventListener('change',()=>{const on=npEl('tplOn').checked;$('#np_tplName').closest('.fld').hidden=!on;if(on)npEl('tplName').focus();npRefresh();});
npEl('tplName').addEventListener('input',npRefresh);

/* ---- Payer account picker (as "Račun:" in promet; no blocked or savings accounts) ---- */
export let ppIdx=0,ppItems=[];
export function ppDraw(){
  const q=$('#payPickIn').value.trim().toLowerCase().replace(/\s/g,'');
  ppItems=payAccounts().filter(a=>!q||(a.name+ibanRaw(a)+a.type).toLowerCase().replace(/\s/g,'').includes(q));
  ppIdx=Math.min(ppIdx,Math.max(ppItems.length-1,0));
  $('#payPickList').innerHTML=ppItems.length?ppItems.map((a,k)=>`<li role="option" aria-selected="${a.id===pf.acc}" class="${k===ppIdx?'act':''}" data-i="${k}"><span style="min-width:0"><span style="display:block">${esc(a.name)}</span><span class="sub">${a.iban}</span></span><span class="r">${money(a.avail)}</span></li>`).join(''):'<li class="sub">Nema rezultata</li>';
}
export function ppOpen(){tplClose();$('#payPickPop').classList.add('open');$('#payPick').setAttribute('aria-expanded','true');$('#payPickIn').value='';ppIdx=Math.max(0,payAccounts().findIndex(a=>a.id===pf.acc));ppDraw();$('#payPickIn').focus();}
export function ppClose(){$('#payPickPop').classList.remove('open');$('#payPick').setAttribute('aria-expanded','false');}
export function ppSet(id){pf.acc=id;ppClose();$('#payPick').focus();npRefresh();}
$('#payPick').addEventListener('click',()=>$('#payPickPop').classList.contains('open')?ppClose():ppOpen());
$('#payPickIn').addEventListener('input',()=>{ppIdx=0;ppDraw();});
$('#payPickIn').addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){e.preventDefault();ppIdx=Math.min(ppIdx+1,ppItems.length-1);ppDraw();}
  else if(e.key==='ArrowUp'){e.preventDefault();ppIdx=Math.max(ppIdx-1,0);ppDraw();}
  else if(e.key==='Enter'){e.preventDefault();if(ppItems[ppIdx])ppSet(ppItems[ppIdx].id);}
  else if(e.key==='Escape'){e.stopPropagation();ppClose();$('#payPick').focus();}
});
$('#payPickList').addEventListener('click',e=>{const li=e.target.closest('li[data-i]');if(li)ppSet(ppItems[+li.dataset.i].id);});

/* ---- Templates (store.js; nalog.js: tplAll, tplSave) ---- */
export function tplDraw(){
  const l=tplAll();
  $('#tplMenu').innerHTML=(l.length?l.map(t=>`<button type="button" role="menuitem" data-tpl="${t.id}"><i class="ti ti-template" aria-hidden="true"></i><span><b>${esc(t.name)}</b><span class="sub">${esc(t.f.name||'')}${t.f.iban?' · '+esc(t.f.iban):''}</span></span></button>`).join('')
    :'<div class="sub tpl-empty">Nema spremljenih predložaka. Uključite „Spremi kao predložak” u sažetku naloga.</div>')
    +'<a role="menuitem" class="tpl-manage" href="predlosci.html"><i class="ti ti-pencil" aria-hidden="true"></i><span><b>Uredi predloške</b></span></a>';
}
export function tplOpen(){ppClose();tplDraw();$('#tplMenu').classList.add('open');$('#tplBtn').setAttribute('aria-expanded','true');const b=$('#tplMenu button,#tplMenu a');if(b)b.focus();}
export function tplClose(){$('#tplMenu').classList.remove('open');$('#tplBtn').setAttribute('aria-expanded','false');}
$('#tplBtn').addEventListener('click',()=>$('#tplMenu').classList.contains('open')?tplClose():tplOpen());
$('#tplMenu').addEventListener('click',e=>{
  const b=e.target.closest('[data-tpl]');if(!b)return;
  const t=tplAll().find(x=>String(x.id)===b.dataset.tpl);tplClose();if(!t)return;
  useTemplate(t.id);npFill(t,true);$('#payMsg').textContent='';npEl('amt').focus();
});
$('#tplMenu').addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.stopPropagation();tplClose();$('#tplBtn').focus();return;}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();
  const bs=[...$('#tplMenu').querySelectorAll('button,a')],i=bs.indexOf(document.activeElement);
  if(bs.length)bs[(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();
});
document.addEventListener('click',e=>{
  if(!e.target.closest('#payView .pickwrap'))ppClose();
  if(!e.target.closest('#tplWrap'))tplClose();
});

/* ---- Saving and signing ---- */
// keep: existing draft being updated (keeps number and history)
export function npBuild(d,k,st,signedAudit,keep){
  const a=acc(pf.acc),am=npAmounts(d),raw=d.iban.replace(/\s/g,''),town=/^(\d{5})\s+(.+)$/.exec(d.city),vop=npVop(d),fut=st==='sched';
  const t={id:keep?keep.id:nextTxId(),no:keep?keep.no:nextOrderNo(),d:fut?d.date:TODAY,tm:fut?'08:00':nowHM(),t:d.desc,cp:d.name,iban:fmtIban(raw),street:d.street||undefined,bno:d.bno||undefined,zip:town?town[1]:undefined,city:(town?town[2]:d.city)||undefined,ctry:d.ctry,
    ref:d.cmodel+(d.cmodel!=='HR99'&&d.cref?' '+d.cref:''),debtRef:d.dmodel+(d.dmodel!=='HR99'&&d.dref?' '+d.dref:''),
    kind:k.kind,amt:-am.eur,fee:k.fee,st,acc:a.id,ic:'send',exec:k.exec,costOpt:k.sepa?'SHA':d.cost,purpose:d.purp||null,purposeCat:d.cat||null,
    ultPayer:d.upid||d.upname?{id:d.upid,name:d.upname}:null,ultPayee:d.ueid||d.uename?{id:d.ueid,name:d.uename}:null,
    extra:d.extra.filter(x=>x.value),bic:d.bic||undefined,bank:d.bank||undefined,vop:vop?vop.tag:null,
    audit:keep?keep.audit:[{u:USER,a:'UNOS',ts:nowTs()}].concat(signedAudit?[signedAudit]:[]),balAfter:null,reqDate:d.date,adv:true,noAuto:!k.sepa,via:keep?viaOf(keep):pf.fromTpl?'tpl':'adv'};
  if(am.fx){t.orig=`${nf.format(am.n)} ${d.cur}`;t.fx=rateTxt(d.cur);}
  return t;
}
// Focus the first invalid field (a collapsed section opens)
export function npFocusFirst(e,d){
  const k=npKeys(d).find(x=>e[x]);if(!k)return;
  // IBAN errors while the registry card is shown appear in its edit mode (the plain IBAN field is hidden)
  if(k==='iban'&&pf.reg&&pf.reg.data){npShowReg('edit');const i=$('#npRegIban');i.setAttribute('aria-invalid','true');$('#npRegIban_e').textContent=e.iban;i.focus();return;}
  if(NP_SEC[k])$('#'+NP_SEC[k]).open=true;
  if(/^x\d+$/.test(k))$('#npdExtra').open=true;
  npEl(k).focus();
}
export function npCheck(forSign){
  const d=npData(),e=npValidate(d,forSign);pf.tried=true;npShowErrors(e,d);
  const a=acc(pf.acc),msg=$(pf.mode==='tpl'?'#tplMsg':'#payMsg');
  if(!a||a.blocked){msg.className='pay-msg bad';msg.textContent='Odaberite račun platitelja.';$('#payPick').focus();return null;}
  const n=Object.keys(e).length;
  if(n){msg.className='pay-msg bad';msg.textContent=`Ispravite ${n} ${plural(n,'polje','polja','polja')} označen${n===1?'o':'a'} crveno.`;npFocusFirst(e,d);return null;}
  return d;
}
export function npTpl(d){if(npEl('tplOn').checked){tplSave(npEl('tplName').value.trim(),d,pf.acc);return true;}return false;}
// Spremi: Nepotpisan; saving the same order again updates the same draft
export function npSave(andNew){
  const d=npCheck(false);if(!d)return;
  const k=payKind(d),old=pf.savedId&&TX.find(t=>t.id===pf.savedId&&t.st==='draft');
  let t;
  if(old)t=updateTx(old.id,npBuild(d,k,'draft',null,old),{remove:d.cur==='EUR'?['orig','fx']:[]});
  else t=addOrder(npBuild(d,k,'draft'));
  const tpl=npTpl(d);
  renderAccounts();renderList();if(!state.sel)renderAsideDefault();
  const msg=`Nalog ${txNo(t)} spremljen kao Nepotpisan.${tpl?' Predložak je spremljen.':''}${andNew?' Forma je spremna za novi nalog.':''}`;
  if(andNew){npReset(true);npEl('iban').focus();}
  else{pf.savedId=t.id;npEl('tplOn').checked=false;$('#np_tplName').closest('.fld').hidden=true;npEl('tplName').value='';npRefresh();pf.snap=npSnap();}
  $('#payMsg').className='pay-msg ok';
  $('#payMsg').innerHTML=`${esc(msg)} <button type="button" class="linkbtn" data-show="${t.id}">Prikaži u prometu</button>`;
}
export function npSign(){
  const d=npCheck(true);if(!d)return;
  const k=payKind(d),am=npAmounts(d),vop=npVop(d),fut=d.date>TODAY;
  const old=pf.savedId&&TX.find(t=>t.id===pf.savedId&&t.st==='draft');
  if(old)updateTx(old.id,npBuild(d,k,'draft',null,old),{remove:am.fx?[]:['orig','fx']});
  pf.pendingTpl=npEl('tplOn').checked?{name:npEl('tplName').value.trim(),d,acc:pf.acc}:null;
  const note=fut?`Nalog će biti u najavi i izvršit će se ${dHR(isWeekend(d.date)?nextWorkday(d.date):d.date)}.`:!k.sepa?'Non SEPA nalog ostaje u obradi i izvršava se u standardnom roku.':null;
  const o={tx:old||null,acc:pf.acc,cp:d.name,iban:fmtIban(d.iban),desc:d.desc,cur:d.cur,amt:am.n,eur:am.eur,kind:k.kind,fee:k.fee,vop,note,entered:nowTs()};
  if(!old)o.build=signed=>npBuild(d,k,fut?'sched':'pend',signed);
  $('#payMsg').textContent='';
  startSign([o],'adv');
  openModal('payDlg','#sResp');
}
// Called by completeSign when an order from this screen is signed
export function payAfterSign(txs){
  if(pf.pendingTpl){tplSave(pf.pendingTpl.name,pf.pendingTpl.d,pf.pendingTpl.acc);pf.pendingTpl=null;}
  npReset(true);
  const t=txs[0];
  $('#payMsg').className='pay-msg ok';
  $('#payMsg').innerHTML=`Nalog ${txNo(t)} je potpisan. <button type="button" class="linkbtn" data-show="${t.id}">Prikaži u prometu</button>`;
}
// After closing the result screen: first form field (the form is already cleared, the payer account stays)
export function payFocusStart(){if(curView!=='pay')return;const f=focusables($('#payFormAdv'))[0];if(f)f.focus();}
document.querySelectorAll('[data-pact]').forEach(b=>b.addEventListener('click',()=>{const a=b.dataset.pact;a==='sign'?npSign():a==='save'?npSave(false):npSave(true);}));
$('#payMsg').addEventListener('click',e=>{const b=e.target.closest('[data-show]');if(b)goToPromet({ids:[+b.dataset.show]});});
