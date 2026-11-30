/* ---------- Pay a payment slip (Plati uplatnicu: HUB-3 2D barcode, PDF417) ---------- */
import {fmtIban,parseAmt} from '../core/nalog.js';
import {CP,CP_CITY,ST,feeForKind} from '../core/seed.js';
import {acc,addOrder,nextOrderNo,nextTxId,payAccounts,state,updateAccount} from '../core/store.js';
import {$,TODAY,USER,fromIso,money,nf,nowHM,nowTs,plural,r2} from '../core/util.js';
import {OWNERS,dl,makeConfirmations,ownerOf,txNo} from '../lib/docs.js';
import {HUB3_FIELDS,HUB3_HDR,HUB3_MAX,hub3BadChars,hub3Build,hub3Cents,hub3Check,hub3Cut,hub3DecodeCanvas,hub3Draw,hub3Eur,hub3FromImage,hub3FromPdf,hub3Len,hub3Lib,hub3Parse,hub3Show,hub3SlipPdf} from '../lib/hub3.js';
import {curView,goToPromet,openNewPayment} from '../router.js';
import {vopBadge,vopFor} from './brzo-placanje.js';
import {select} from './detalji.js';
import {scheduleExec} from './potpis.js';
import {renderAccounts,revealAcc} from './promet-racuni.js';
import {updateRangeLbl} from './promet-razdoblje.js';
import {focusTx} from './promet.js';
import {announce,bindResp,checkResp,closeModal,esc,makeChallenge,norm,onModalClose,openModal,setSeg,showChallenge} from '../ui/common.js';
export let slip=null; // {step,src,f,eur,over,vop,amtRaw,ch,done}
export const SLIP_KEYS=HUB3_FIELDS.slice(1).map(d=>d.k);
export const camOk=()=>!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);
export let camGen=0,camTimer=null;
export function slipStep(n){
  if(n!==1)camStop();
  [1,2,3,4].forEach(i=>$('#slipStep'+i).hidden=i!==n);
  $('#slipStepLbl').textContent=`· korak ${n} od 4`;
  slip.step=n;
}
export function openSlip(text){
  camStop();
  slip={step:1};
  ['#slipErr1','#slipFileMsg','#slipCamMsg','#slipErr2','#slipErr3'].forEach(s=>$(s).textContent='');$('#slipFile').value='';
  const wasOpen=$('#slipDlg').classList.contains('open'),cam=camOk()&&matchMedia('(pointer:coarse)').matches;
  slipStep(1);
  if(!wasOpen)openModal('slipDlg',cam?'#slipTabCam':'#slipTabFile');
  if(text!=null)return slipLoad(text,'Generator HUB-3 barkoda');
  slipTab(cam?'cam':'file',wasOpen);
}
export function slipTab(t,focus){
  const cam=t==='cam';
  $('#slipTabCam').setAttribute('aria-selected',cam);$('#slipTabFile').setAttribute('aria-selected',!cam);
  $('#slipTabCam').tabIndex=cam?0:-1;$('#slipTabFile').tabIndex=cam?-1:0;
  $('#slipPanCam').hidden=!cam;$('#slipPanFile').hidden=cam;
  $('#slipErr1').textContent='';
  if(focus)$(cam?'#slipTabCam':'#slipTabFile').focus();
  if(cam)camStart();else camStop();
}
$('#slipTabCam').onclick=()=>slipTab('cam');
$('#slipTabFile').onclick=()=>slipTab('file');
$('#slipTabCam').parentElement.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();
  const cam=e.key==='Home'?true:e.key==='End'?false:$('#slipTabCam').getAttribute('aria-selected')!=='true';
  slipTab(cam?'cam':'file',true);
});

/* Camera: continuous scanning until a HUB-3 code is recognised */
export function camStop(){
  camGen++;clearTimeout(camTimer);
  const v=$('#slipVideo'),s=v.srcObject;
  if(s){s.getTracks().forEach(t=>t.stop());v.srcObject=null;}
}
export async function camStart(){
  camStop();
  const gen=camGen,msg=$('#slipCamMsg'),retry=$('#slipCamRetry'),toFile=$('#slipCamToFile');
  retry.hidden=toFile.hidden=true;
  const fail=m=>{if(gen!==camGen)return;msg.textContent=m;retry.hidden=toFile.hidden=false;};
  if(!window.isSecureContext)return fail('Kamera radi samo na sigurnoj vezi (HTTPS ili localhost). Učitajte uplatnicu iz datoteke.');
  if(!camOk())return fail('Preglednik ne podržava kameru. Učitajte uplatnicu iz datoteke.');
  msg.textContent='Uključujem kameru…';
  try{
    await hub3Lib('zxing');
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});
    if(gen!==camGen){stream.getTracks().forEach(t=>t.stop());return;}
    const v=$('#slipVideo');v.srcObject=stream;await v.play().catch(()=>{});
    msg.textContent='Usmjerite kameru na 2D barkod uplatnice tako da bude unutar okvira.';
    camLoop(gen);
  }catch(e){
    const n=e&&e.name;
    fail(n==='NotAllowedError'||n==='SecurityError'?'Pristup kameri je odbijen. Dopustite kameru u postavkama preglednika ili učitajte uplatnicu iz datoteke.'
      :n==='NotFoundError'||n==='OverconstrainedError'?'Kamera nije pronađena. Učitajte uplatnicu iz datoteke.'
      :n==='NotReadableError'?'Kamera je zauzeta u drugoj aplikaciji. Zatvorite tu aplikaciju ili učitajte uplatnicu iz datoteke.'
      :(e&&e.message)||'Kamera nije dostupna. Učitajte uplatnicu iz datoteke.');
  }
}
export function camLoop(gen){
  const v=$('#slipVideo'),c=document.createElement('canvas');let n=0;
  const tick=()=>{
    if(gen!==camGen)return;
    if(v.readyState>=2&&v.videoWidth){
      // Alternates between a crop around the aiming frame and the whole image
      const W=v.videoWidth,H=v.videoHeight,crop=n++%2===0;
      const fw=.84*Math.min(W,H*4/3),sw=crop?Math.min(W,fw*1.15):W,sh=crop?Math.min(H,fw*26/58*1.7):H;
      c.width=Math.round(sw);c.height=Math.round(sh);
      c.getContext('2d',{willReadFrequently:true}).drawImage(v,(W-sw)/2,(H-sh)/2,sw,sh,0,0,c.width,c.height);
      const txt=hub3DecodeCanvas(c,false);
      if(txt!=null){
        if(hub3Parse(txt).ok){camStop();slipLoad(txt,'Kamera');return;}
        $('#slipCamMsg').textContent='Prepoznat je PDF417 kod koji nije uplatnica HUB 3A (zaglavlje nije HRVHUB30). Usmjerite kameru na uplatnicu.';
      }
    }
    camTimer=setTimeout(tick,250);
  };
  tick();
}
$('#slipCamRetry').onclick=()=>camStart();
$('#slipCamToFile').onclick=()=>slipTab('file',true);

/* File: PNG, JPG or PDF */
export async function slipFromFile(file){
  if(!file)return;
  const msg=$('#slipFileMsg'),err=$('#slipErr1'),my=slip;err.textContent='';
  const isPdf=file.type==='application/pdf'||/\.pdf$/i.test(file.name),isImg=/^image\/(png|jpeg)$/.test(file.type)||/\.(png|jpe?g)$/i.test(file.name);
  if(!isPdf&&!isImg){err.textContent='Odaberite PNG, JPG ili PDF datoteku.';return;}
  msg.textContent=`Tražim barkod u datoteci ${file.name}…`;
  try{
    const txt=isPdf?await hub3FromPdf(file,(p,n)=>{if(n>1&&slip===my)msg.textContent=`Tražim barkod u datoteci ${file.name}… stranica ${p} od ${n}`;}):await hub3FromImage(file);
    if(slip!==my||!$('#slipDlg').classList.contains('open'))return;
    msg.textContent='';
    if(txt==null){err.textContent='Na datoteci nije pronađen HUB-3 barkod. Provjerite je li 2D barkod oštar i cijeli vidljiv.';return;}
    if(!hub3Parse(txt).ok){err.textContent='Pronađen je PDF417 kod, ali nije uplatnica HUB 3A (zaglavlje mora biti HRVHUB30).';return;}
    slipLoad(txt,file.name);
  }catch(e){if(slip!==my)return;msg.textContent='';err.textContent=(isPdf?'PDF se ne može pročitati: ':'Datoteka se ne može pročitati: ')+(e&&e.message||e);}
}
export const slipDrop=$('#slipDrop');
slipDrop.addEventListener('click',()=>$('#slipFile').click());
slipDrop.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('#slipFile').click();}});
['dragenter','dragover'].forEach(ev=>slipDrop.addEventListener(ev,e=>{e.preventDefault();slipDrop.classList.add('over');}));
['dragleave','drop'].forEach(ev=>slipDrop.addEventListener(ev,()=>slipDrop.classList.remove('over')));
slipDrop.addEventListener('drop',e=>{e.preventDefault();slipFromFile(e.dataTransfer.files[0]);});
$('#slipFile').addEventListener('change',e=>slipFromFile(e.target.files[0]));

/* Pregled uplatnice */
export function slipLoad(text,src){
  const p=hub3Parse(text);
  if(!p.ok){slipStep(1);$('#slipErr1').textContent='Kod nije uplatnica HUB 3A (zaglavlje mora biti HRVHUB30).';return;}
  Object.assign(slip,{src,vop:null,ch:null});
  SLIP_KEYS.forEach(k=>$('#sl_'+k).value=p.f[k]);
  const eur=hub3Eur(p.f.amt);
  slip.amtRaw=isNaN(eur)?p.f.amt:null; // an amount that is not 15 digits stays visible as it is in the barcode
  $('#sl_amt').value=isNaN(eur)?p.f.amt:nf.format(eur);
  const accs=payAccounts();
  $('#slipAcc').innerHTML=accs.map(a=>`<option value="${a.id}">${esc(a.name)} · ${a.iban} · raspoloživo ${money(a.avail)}</option>`).join('');
  if(accs.some(a=>a.id===state.acc))$('#slipAcc').value=state.acc;
  $('#slipMsgErr').textContent=p.msgErr;$('#slipErr2').textContent='';
  slipStep(2);
  const e=slipValidate(),bad=SLIP_KEYS.find(k=>e[k]);
  setTimeout(()=>(bad?$('#sl_'+bad):$('#slipAcc')).focus(),0);
}
export function slipFields(){
  const f={hdr:HUB3_HDR},v=k=>$('#sl_'+k).value.trim();
  SLIP_KEYS.forEach(k=>f[k]=v(k));
  f.iban=f.iban.replace(/\s/g,'').toUpperCase();
  const n=parseAmt(f.amt);
  f.amt=slip.amtRaw!=null?slip.amtRaw:n>0?hub3Cents(n):'';
  return f;
}
export function slipValidate(){
  const f=slipFields(),e=hub3Check(f),a=acc($('#slipAcc').value),av=$('#sl_amt').value.trim(),n=parseAmt(av);
  if(slip.amtRaw!=null)e.amt=`Iznos u barkodu („${slip.amtRaw}”) nema točno 15 znamenki (polje 3). Upišite iznos.`;
  else if(!av)e.amt='Upišite iznos (polje 3).';
  else if(isNaN(n))e.amt='Iznos nije ispravan broj.';
  else if(n<=0)e.amt='Iznos mora biti veći od nule.';
  if(!f.iban&&!e.iban)e.iban='Upišite IBAN primatelja (polje 10).';
  if(!f.payeeName&&!e.payeeName)e.payeeName='Upišite naziv primatelja (polje 7).';
  SLIP_KEYS.forEach(k=>{const m=e[k]||'',inp=$('#sl_'+k);$('#sl_'+k+'_e').textContent=m;if(m)inp.setAttribute('aria-invalid','true');else inp.removeAttribute('aria-invalid');});
  // Payer on the slip who is not the account owner: a note only
  const own=a?ownerOf(a).name:'',note=$('#slipOwner');
  note.hidden=!(a&&f.payerName&&norm(f.payerName)!==norm(own));
  if(!note.hidden)note.innerHTML=`<i class="ti ti-info-circle" aria-hidden="true"></i><span>Platitelj na uplatnici (${esc(f.payerName)}) nije vlasnik odabranog računa (${esc(own)}). Nalog tereti odabrani račun.</span>`;
  // Payee verification (VoP), mock as in quick payment
  const r=!e.iban&&!e.payeeName&&f.iban&&f.payeeName?vopFor(f.iban,f.payeeName):null,el=$('#slipVop');
  slip.vop=r;el.className='vop'+(r?' '+r.cls:'');
  el.innerHTML=r?`<i class="ti ti-${r.cls==='ok'?'circle-check':r.cls==='bad'?'alert-triangle':'info-circle'}" aria-hidden="true" style="font-size:16px"></i><span>${esc(r.txt)}${r.sugg?` <button type="button" class="linkbtn" data-sugg="${esc(r.sugg)}">Koristi točan naziv</button>`:''}</span>`:'';
  // Fee and cover
  const fee=feeForKind('Nacionalni'),eur=e.amt?0:n,fl=$('#slipFee');
  slip.over=!!(a&&r2(eur+fee)>a.avail);
  fl.className='feeline'+(slip.over&&eur?' bad':'');
  fl.innerHTML=!a?'Nema računa s kojeg je moguće plaćanje.':eur?`Iznos <b>${money(eur)}</b> · Naknada <b>${money(fee)}</b> · Ukupno terećenje <b>${money(r2(eur+fee))}</b>${slip.over?` · premašuje raspoloživo ${money(a.avail)}`:` · raspoloživo ${money(a.avail)}`}`:`Naknada <b>${money(fee)}</b> po nalogu · raspoloživo ${money(a.avail)}`;
  slip.f=f;slip.eur=eur;slip.errs=e;
  return e;
}
$('#slipStep2').addEventListener('input',e=>{
  const k=e.target.dataset.k;if(!k&&e.target.id!=='slipAcc')return;
  if(k==='amt')slip.amtRaw=null;
  $('#slipErr2').textContent='';slipValidate();
});
$('#slipAcc').addEventListener('change',()=>{$('#slipErr2').textContent='';slipValidate();});
$('#slipVop').addEventListener('click',e=>{const b=e.target.closest('[data-sugg]');if(b){$('#sl_payeeName').value=hub3Cut(b.dataset.sugg,25);slipValidate();$('#sl_payeeName').focus();}});
export function slipReady(sign){
  const e=slipValidate(),bad=SLIP_KEYS.filter(k=>e[k]),a=acc($('#slipAcc').value);
  if(bad.length){$('#slipErr2').textContent=`Ispravite ${bad.length} ${plural(bad.length,'polje','polja','polja')} označen${bad.length===1?'o':'a'} crveno.`;$('#sl_'+bad[0]).focus();return false;}
  if(!a){$('#slipErr2').textContent='Nema računa s kojeg je moguće plaćanje.';return false;}
  if(sign&&slip.over){$('#slipErr2').textContent=`Nedovoljno raspoloživih sredstava za iznos i naknadu (${money(feeForKind('Nacionalni'))}). Raspoloživo: ${money(a.avail)}.`;$('#sl_amt').focus();return false;}
  return true;
}
$('#slipStep2').addEventListener('submit',e=>{
  e.preventDefault();if(!slipReady(true))return;
  const a=acc($('#slipAcc').value),f=slip.f,fee=feeForKind('Nacionalni'),bad=slip.vop&&slip.vop.cls==='bad';
  slip.ch=makeChallenge();showChallenge($('#slipChal'),slip.ch,c=>{slip.ch=c;});
  $('#slipResp').value='';$('#slipResp').removeAttribute('aria-invalid');$('#slipErr3').textContent='';
  $('#slipSignSum').innerHTML=`S računa <b>${esc(a.name)}</b> · ${a.iban}<br><b>${esc(f.payeeName)}</b> · ${fmtIban(f.iban)}${f.model||f.ref?` · ${esc([f.model,f.ref].filter(Boolean).join(' '))}`:''}<br>${esc(f.desc)}<br>
    Iznos <b>${money(slip.eur)}</b> · naknada <b>${money(fee)}</b> · ukupno terećenje <b>${money(r2(slip.eur+fee))}</b><br>
    <span style="display:inline-block;margin:4px 0">${vopBadge(slip.vop&&slip.vop.tag,slip.vop&&slip.vop.txt)}</span><br>Nalog se izvršava odmah nakon potpisa, u nekoliko sekundi. Naknada se naplaćuje pri izvršenju naloga.`;
  $('#slipAckWrap').hidden=!bad;$('#slipAck').checked=false;
  slipStep(3);(bad?$('#slipAck'):$('#slipResp')).focus();
});
$('#slipSave').onclick=()=>{if(slipReady(false))slipCommit(false);};
$('#slipAgain').onclick=()=>openSlip();
$('#slipCancel1').onclick=$('#slipCancel2').onclick=()=>closeModal('slipDlg');
$('#slipBack3').onclick=()=>{slipStep(2);$('#sl_amt').focus();};
$('#slipMock').onclick=()=>{if(slip&&slip.ch){$('#slipResp').value=slip.ch.resp;$('#slipResp').focus();}};
$('#slipAck').addEventListener('change',()=>$('#slipErr3').textContent='');
bindResp($('#slipResp'),$('#slipErr3'));
$('#slipStep3').addEventListener('submit',e=>{
  e.preventDefault();
  if(slip.vop&&slip.vop.cls==='bad'&&!$('#slipAck').checked){$('#slipErr3').textContent='Potvrdite da želite potpisati nalog unatoč neusklađenom nazivu primatelja.';$('#slipAck').focus();return;}
  if(!checkResp($('#slipResp'),$('#slipErr3'),slip.ch))return;
  slipCommit(true);
});
export function slipCommit(signed){
  const f=slip.f,a=acc($('#slipAcc').value),eur=slip.eur,fee=feeForKind('Nacionalni'),ts=nowTs();
  const audit=[{u:USER,a:'UNOS S UPLATNICE (PDF417)',ts,file:slip.src}];
  if(signed)audit.push({u:USER,a:'POTPIS',ts:nowTs()});
  const town=/^(\d{5})\s+(.+)$/.exec(f.payeeTown);
  const t={via:'slip',id:nextTxId(),no:nextOrderNo(),d:TODAY,tm:nowHM(),t:f.desc||'Plaćanje uplatnicom',cp:f.payeeName,iban:fmtIban(f.iban),
    street:f.payeeStreet||undefined,zip:town?town[1]:undefined,city:(town?town[2]:f.payeeTown)||undefined,ctry:'HR',
    ref:[f.model,f.ref].filter(Boolean).join(' ')||undefined,kind:'Nacionalni',amt:-eur,fee,st:signed?'pend':'draft',acc:a.id,ic:'scan',
    exec:'Standardno',costOpt:null,purpose:f.purp||null,purposeCat:null,audit,balAfter:null,vop:slip.vop?slip.vop.tag:null};
  addOrder(t);
  if(signed)updateAccount(a.id,{avail:r2(a.avail-eur-fee),res:r2((a.res||0)+eur+fee)});
  state.acc=a.id;state.period='month';state.type='all';state.q='';state.sort=null;$('#q').value='';
  setSeg('#periodSeg','month');setSeg('#typeSeg','all');updateRangeLbl();
  renderAccounts();revealAcc(a.id);select(t.id);
  slip.done=t;slipStep(4);renderSlipDone();$('#slipClose').focus();
  announce(signed?'Nalog s uplatnice je potpisan i u obradi.':'Nalog s uplatnice je spremljen bez potpisa.');
  // Presentation mock: a signed order executes after a few seconds
  if(signed)scheduleExec(t,2500);
}
export function renderSlipDone(){
  const t=slip&&slip.done;if(!t)return;
  const signed=t.st!=='draft',ok=t.st==='ok',fee=t.fee||0;
  $('#slipDoneIc').innerHTML=`<i class="ti ti-${signed?'circle-check':'device-floppy'}" aria-hidden="true"></i>`;
  $('#slipDoneTitle').textContent=!signed?'Nalog spremljen bez potpisa':ok?'Plaćanje izvršeno':'Nalog potpisan';
  $('#slipDoneRef').innerHTML=`Referencija ${txNo(t)} · <span class="badge ${ST[t.st][1]}">${ST[t.st][0]}</span>`;
  $('#slipDoneSteps').hidden=!signed;
  $('#slipDoneSteps').innerHTML=`<li class="done"><i class="ti ti-check" aria-hidden="true"></i>Potpisan</li><li class="${ok?'done':'active'}">${ok?'<i class="ti ti-check" aria-hidden="true"></i>':''}U obradi</li><li class="${ok?'done':''}">${ok?'<i class="ti ti-check" aria-hidden="true"></i>':''}Izvršen</li>`;
  const status=!signed?'Nalog čeka potpis u panelu Čeka potpis.':ok?'Sredstva su na računu primatelja.':'Izvršenje za nekoliko sekundi…';
  $('#slipDoneSum').innerHTML=`<b>${money(-t.amt)}</b> → <b>${esc(t.cp)}</b><br>${esc(t.iban)}${t.ref?' · '+esc(t.ref):''} · ${esc(t.t)}<br><span style="display:inline-block;margin:4px 0">${vopBadge(t.vop)}</span><br>Iznos ${money(-t.amt)} · naknada ${money(fee)} · ukupno terećenje <b>${money(r2(-t.amt+fee))}</b><br>${status}`;
}
$('#slipNext').onclick=()=>openSlip();
// Manual entry: Novo plaćanje with all order fields (alternative to camera and file)
$('#slipManual').addEventListener('click',()=>{closeModal('slipDlg');openNewPayment();});
$('#slipPdf').onclick=()=>{if(slip&&slip.done)makeConfirmations([slip.done.id],true);};
$('#slipClose').onclick=()=>goToPromet({ids:slip&&slip.done?[slip.done.id]:[]});
$('#actSlip').onclick=()=>openSlip();

/* ---------- HUB-3 barcode generator (profile menu) ---------- */
export const HUB3_SPEC={ccy:'EUR',amt:'123,55',payerName:'ŽELJKO SENEKOVIĆ',payerStreet:'IVANEČKA ULICA 125',payerTown:'42000 VARAŽDIN',payeeName:'2DBK d.d.',payeeStreet:'ALKARSKI PROLAZ 13B',payeeTown:'21230 SINJ',
  iban:'HR1210010051863000160',model:'HR01',ref:'7269-68499637766-00019',purp:'COST',desc:'Troškovi za 1. mjesec'};
// One error for each kind of check: IBAN, length, model, disallowed characters
export const HUB3_ERR=Object.assign({},HUB3_SPEC,{payeeName:'2DBK d.d. Društvo za trgovinu',iban:'HR1210010051863000161',model:'HR1A',desc:'Troškovi za 1. mjesec @ 50%'});
export const ZIP={Zagreb:'10000',Split:'21000',Rijeka:'51000',Osijek:'31000',Varaždin:'42000',Samobor:'10430',Pula:'52100','Zaprešić':'10290',Sinj:'21230','Čakovec':'40000',Zadar:'23000','Kaštel Sućurac':'21212'};
export function hgRandom(){
  const own=OWNERS[state.subj],R=(a,b)=>Math.floor(a+Math.random()*(b-a+1));
  const pool=Object.keys(CP).filter(n=>!/vlastiti/.test(n)&&hub3Len(n)<=25&&!hub3BadChars(n).length);
  const cp=pool[R(0,pool.length-1)],city=CP_CITY[cp]||'';
  const mon=new Intl.DateTimeFormat('hr-HR',{month:'long'}).format(fromIso(TODAY)),Y=TODAY.slice(0,4),inv=R(100,9999);
  const U={'HEP-Opskrba d.o.o.':['ELEC',40,190,'Električna energija'],'A1 Hrvatska d.o.o.':['PHON',20,90,'Telefon i internet'],'Zagrebački holding d.o.o.':['WTER',25,95,'Voda i odvoz otpada'],
    'Porezna uprava':['TAXS',100,2500,'Porez'],'Nekretnine Zagreb d.o.o.':['RENT',400,1200,'Najam']}[cp];
  const amt=U?R(U[1]*100,U[2]*100)/100:R(3000,90000)/100;
  return{ccy:'EUR',amt:nf.format(amt),payerName:hub3Cut(own.name,30),payerStreet:`${own.street} ${own.no}`,payerTown:`${own.zip} ${own.city}`,
    payeeName:cp,payeeStreet:'',payeeTown:[ZIP[city],city.toUpperCase()].filter(Boolean).join(' '),iban:CP[cp].replace(/\s/g,''),
    model:'HR01',ref:U?`${R(1000,9999)}-${R(10000000,99999999)}-${Y.slice(2)}`:`${inv}-1-1`,purp:U?U[0]:'GDSV',desc:U?`${U[3]}, ${mon} ${Y}`:`Račun ${inv}-1-1`};
}
export let hgTimer=null,hgSeq=0,hgLast=null,hgInit=false;
export const hgFill=(v,raw)=>{SLIP_KEYS.forEach(k=>$('#hg_'+k).value=v[k]??'');$('#hgRaw').checked=raw;hgRender();};
// Dev → Generator HUB-3 barkoda is a route (#/dev/hub3); openHubGen navigates there (Ctrl K)
export const HUB_GEN_HASH='#/dev/hub3';
export function openHubGen(){if(location.hash!==HUB_GEN_HASH)location.hash=HUB_GEN_HASH;else showHubGen();}
// Route #/dev/hub3 (called by router.js)
export function showHubGen(){if(!hgInit){hgInit=true;hgFill(HUB3_SPEC,false);}else hgRender();}
export function hgFields(raw){
  const f={hdr:HUB3_HDR};
  SLIP_KEYS.forEach(k=>f[k]=$('#hg_'+k).value.trim());
  f.iban=f.iban.replace(/\s/g,'');
  const n=parseAmt(f.amt);
  f.amt=n>=0?hub3Cents(n):raw?f.amt:'';
  return f;
}
export async function hgRender(){
  clearTimeout(hgTimer);
  const seq=++hgSeq,raw=$('#hgRaw').checked,f=hgFields(raw),b=hub3Build(f,raw),e=hub3Check(b.f),av=$('#hg_amt').value.trim(),n=parseAmt(av);
  if(!raw||!av||isNaN(n)){if(!av)e.amt='Upišite iznos.';else if(isNaN(n)||n<0)e.amt='Iznos nije ispravan broj.';}
  SLIP_KEYS.forEach(k=>{
    const inp=$('#hg_'+k),cnt=$('#hg_'+k+'_c'),len=hub3Len(k==='iban'?f.iban:inp.value.trim()),max=HUB3_MAX[k];
    cnt.textContent=k==='amt'?'':`${len}/${max}`;cnt.classList.toggle('over',k!=='amt'&&len>max);
    const m=e[k]||'';$('#hg_'+k+'_e').textContent=m;if(m)inp.setAttribute('aria-invalid','true');else inp.removeAttribute('aria-invalid');
  });
  const errs=Object.values(e),blocked=!raw&&errs.length>0;
  $('#hgTxt').textContent=hub3Show(b.text);
  ['#hgPng','#hgPdf','#hgPay'].forEach(s=>$(s).disabled=blocked);
  const msgs=[],li=a=>`<ul>${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
  if(b.warns.length)msgs.push(`<div class="hubmsg warn">Preduga polja su skraćena:${li(b.warns)}</div>`);
  if(errs.length)msgs.push(raw?`<div class="hubmsg warn">Barkod sadrži greške koje će se prikazati pri učitavanju:${li(errs)}</div>`:`<div class="hubmsg bad">Ispravite greške ili uključite „Kodiraj bez ispravaka”:${li(errs)}</div>`);
  try{
    const bc=await hub3Draw(b.text,3,2);
    if(seq!==hgSeq)return;
    const h=bc.mmH*58/bc.mmW,bytes=new TextEncoder().encode(b.text).length;
    $('#hgPrev').replaceChildren(bc.canvas);bc.canvas.setAttribute('role','img');bc.canvas.setAttribute('aria-label','PDF417 barkod uplatnice');
    $('#hgSize').textContent=`PDF417 · ${bc.rows} redaka × 9 stupaca · ${bytes} bajtova · 58 × ${nf.format(h)} mm sa zonom tišine`;
    if(h>26)msgs.unshift(`<div class="hubmsg warn">Visina simbola (${nf.format(h)} mm) premašuje najviših 26 mm. Skratite tekst.</div>`);
    msgs.unshift(bc.verified===true?'<div class="hubmsg ok">Provjera čitanjem: barkod se ispravno dekodira.</div>'
      :bc.verified===false?'<div class="hubmsg bad">Provjera čitanjem nije uspjela: dekodirani tekst razlikuje se od upisanog.</div>'
      :'<div class="hubmsg warn">Provjera čitanjem nije provedena (čitač barkoda nije učitan).</div>');
    hgLast={text:b.text,f:b.f};
  }catch(err){
    if(seq!==hgSeq)return;
    $('#hgPrev').innerHTML=`<span class="sub" style="color:var(--danger);white-space:normal">${esc(err.message||err)}</span>`;$('#hgSize').textContent='';
    hgLast=null;['#hgPng','#hgPdf','#hgPay'].forEach(s=>$(s).disabled=true);
  }
  $('#hgMsgs').innerHTML=msgs.join('');
}
export const hgStamp=()=>`${TODAY.replace(/-/g,'')}_${nowHM().replace(':','')}`;
$('#hubForm').addEventListener('input',()=>{clearTimeout(hgTimer);hgTimer=setTimeout(hgRender,200);});
$('#hgRaw').addEventListener('change',hgRender);
document.querySelectorAll('#devHubView [data-tpl]').forEach(b=>b.onclick=()=>{const t=b.dataset.tpl;hgFill(t==='spec'?HUB3_SPEC:t==='rand'?hgRandom():HUB3_ERR,t==='err');});
$('#hgPng').onclick=async()=>{
  if(!hgLast)return;
  const bc=await hub3Draw(hgLast.text,8,8);
  bc.canvas.toBlob(b=>dl(b,`hub3_${hgStamp()}.png`),'image/png');
};
$('#hgPdf').onclick=async()=>{
  if(!hgLast)return;
  const btn=$('#hgPdf');btn.disabled=true;
  try{await hub3SlipPdf(hgLast.f,`uplatnica_HUB3_${hgStamp()}.pdf`);}
  catch(err){$('#hgMsgs').insertAdjacentHTML('afterbegin',`<div class="hubmsg bad">PDF nije generiran: ${esc(err.message||err)}</div>`);}
  btn.disabled=false;
};
$('#hgPay').onclick=()=>{if(!hgLast)return;openSlip(hgLast.text);};
onModalClose('slipDlg',()=>{camStop();const t=slip&&slip.done;slip=null;if(t&&curView==='promet'){focusTx(t.id);return true;}});
