/* pain.001.001.09 (HR shema, uputa v1.9): parser, validator i generator mock datoteke.
   XSD sheme nema, pa se pravila provjeravaju u kodu. Oznake polja (1.1, 2.75…) prate HR uputu. */
import {CP,CP_CITY,EMPLOYEES} from '../core/seed.js';
import {ibanRaw} from '../core/store.js';
import {TODAY,fromIso,nowHMS} from '../core/util.js';
import {BANK,bankOf,ownerOf,xe} from './docs.js';
export const PAIN_NS='urn:iso:std:iso:20022:tech:xsd:scthr:pain.001.001.09';
export const PAIN_NS_STD='urn:iso:std:iso:20022:tech:xsd:pain.001.001.09';
export const PAIN_UNSTRUCT_FROM='2026-11-15'; // od tog datuma izvršenja nestrukturirana adresa nije dopuštena
export const CHRG_MAP={SLEV:'SHA',SHAR:'SHA',DEBT:'OUR',CRED:'BEN'};
export const BAD_CTGY=['FCOL','INTE','FCIN'];

/* ---- XML pomoćnici: traže po localName, neovisno o namespaceu ---- */
export const xKids=(el,n)=>el?[...el.children].filter(c=>c.localName===n):[];
export const xKid=(el,n)=>xKids(el,n)[0]||null;
export const xAt=(el,path)=>path.split('/').reduce((e,n)=>e&&xKid(e,n),el);
export const xTxt=(el,path)=>{const e=path?xAt(el,path):el;return e?e.textContent.trim():null;};

/* ---- Pravila za tekst, iznose i datume ---- */
export const CH_BASE=/^[A-Za-z0-9 \/\-?:().,'+;]*$/;
export const CH_NAT=/^[A-Za-z0-9 \/\-?:().,'+;ČĆŠŽĐčćšžđ]*$/;
export function painTextErr(v,nat,isId){
  if(v==null||v==='')return null;
  const re=nat?CH_NAT:CH_BASE;
  if(!re.test(v)){
    const bad=[...v].find(c=>!re.test(c));
    return /[ČĆŠŽĐčćšžđ]/.test(bad)?`dijakritik „${bad}” dopušten je samo u nacionalnim EUR nalozima`:`nedopušten znak „${bad}”`;
  }
  if(/^[ -]/.test(v))return 'ne smije počinjati razmakom ili znakom „-”';
  if(isId&&(/^\/|\/$/.test(v)||v.includes('//')))return '„/” ne smije biti na početku ili kraju niti dva puta zaredom';
  return null;
}
export function painAmtErr(s){
  if(s==null||s==='')return 'obavezan';
  if(/^-/.test(s))return 'ne smije biti negativan';
  if(/,/.test(s))return 'decimalni separator mora biti točka';
  if(/\.\d{3,}$/.test(s))return 'najviše 2 decimale';
  if(!/^\d+(\.\d{1,2})?$/.test(s))return 'neispravan format iznosa';
  if(+s>999999999.99)return 'prelazi tehnički limit 999.999.999,99';
  if(+s===0)return 'mora biti veći od nule';
  return null;
}
export const painIsDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')&&!isNaN(new Date(s+'T12:00:00'))&&new Date(s+'T12:00:00').toISOString().slice(0,10)===s;
export const painIsDateTime=s=>/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/.test(s||'')&&painIsDate(s.slice(0,10));
export const BIC_RE=/^[A-Z0-9]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/;
export const cents=n=>Math.round(n*100);
export function painAddrErr(pa,exDate,nat){
  if(!pa)return null;
  const lines=xKids(pa,'AdrLine').map(e=>e.textContent.trim()),town=xTxt(pa,'TwnNm'),ctry=xTxt(pa,'Ctry');
  for(const v of [xTxt(pa,'StrtNm'),xTxt(pa,'BldgNb'),xTxt(pa,'PstCd'),town,...lines]){const e=painTextErr(v,nat);if(e)return e;}
  if(lines.length&&!town){
    if(!exDate||exDate>=PAIN_UNSTRUCT_FROM)return 'nestrukturirana adresa (samo AdrLine) nije dopuštena za naloge s datumom izvršenja od 15. 11. 2026.';
    return null;
  }
  if(!town||!ctry)return 'strukturirana ili hibridna adresa mora imati TwnNm i Ctry';
  if(!/^[A-Z]{2}$/.test(ctry))return 'Ctry mora biti dvoslovni kod države (npr. HR)';
  if(lines.length>2)return 'hibridna adresa smije imati najviše 2 AdrLine';
  if(lines.some(l=>l.length>70))return 'AdrLine smije imati najviše 70 znakova';
  return null;
}
export const painRefDisp=s=>s&&/^HR\d{2}/.test(s)?(s.length>4?s.slice(0,4)+' '+s.slice(4):s):s;

/* ---- Parser i validator ----
   ctx: {today, accounts (računi dopušteni za plaćanje), ibanOk, rates}
   Rezultat: msgErr (odbija se poruka), group.err (odbija se grupa), tx.err (odbija se nalog). */
export function painParse(xml,file,ctx){
  const R={file,msgErr:[],warn:[],hdr:{},groups:[]};
  const me=(f,l,m)=>R.msgErr.push({f,m:l?`${l}: ${m}`:m});
  let doc=null;
  try{doc=new DOMParser().parseFromString(xml,'application/xml');}catch(e){}
  if(!doc||doc.getElementsByTagName('parsererror').length){me('','','Datoteka nije ispravan XML.');return R;}
  const root=doc.documentElement,ci=xKid(root,'CstmrCdtTrfInitn');
  if(root.localName!=='Document'||!ci){me('','','Korijen poruke mora biti Document/CstmrCdtTrfInitn (pain.001).');return R;}
  if(root.namespaceURI===PAIN_NS_STD)R.warn.push('Datoteka koristi standardni ISO namespace (pain.001.001.09), a ne HR shemu (scthr). Prihvaćeno, ali provjerite je li izrađena prema HR uputi.');
  else if(root.namespaceURI!==PAIN_NS){me('','',`Nepodržan namespace „${root.namespaceURI||'—'}”. Očekuje se ${PAIN_NS}.`);return R;}

  const gh=xKid(ci,'GrpHdr');
  if(!gh){me('1.0','GrpHdr','zaglavlje poruke je obavezno');return R;}
  const H=R.hdr={msgId:xTxt(gh,'MsgId'),creDtTm:xTxt(gh,'CreDtTm'),nb:xTxt(gh,'NbOfTxs'),sum:xTxt(gh,'CtrlSum'),
    initiator:xTxt(gh,'InitgPty/Nm')||xTxt(gh,'InitgPty/Id/OrgId/Othr/Id')||xTxt(gh,'InitgPty/Id/PrvtId/Othr/Id')};

  const ids=new Set();let total=0,count=0;
  const pis=xKids(ci,'PmtInf');
  if(!pis.length)me('2.0','Grupa naloga','poruka mora imati barem jednu grupu (PmtInf)');
  pis.forEach((p,gi)=>{
    const G={i:gi,id:xTxt(p,'PmtInfId'),mtd:xTxt(p,'PmtMtd'),batch:false,nbRaw:xTxt(p,'NbOfTxs'),sumRaw:xTxt(p,'CtrlSum'),
      reqDate:xTxt(p,'ReqdExctnDt/Dt'),dbtrNm:xTxt(p,'Dbtr/Nm'),dbtrIban:xTxt(p,'DbtrAcct/Id/IBAN'),chrg:xTxt(p,'ChrgBr'),
      acc:null,err:[],notes:[],txs:[]};
    const ge=(f,l,m)=>{const t=`${l}: ${m}`;if(!G.err.some(x=>x.m===t))G.err.push({f,m:t});};
    const pti=xKid(p,'PmtTpInf'),gPrty=xTxt(pti,'InstrPrty'),gSvc=xTxt(pti,'SvcLvl/Cd'),gCtgy=xTxt(pti,'CtgyPurp/Cd');
    G.prty=gPrty;G.svc=gSvc;G.ctgy=gCtgy;

    if(!G.id)ge('2.1','PmtInfId','obavezan');
    else{if(G.id.length>35)ge('2.1','PmtInfId','najviše 35 znakova');if(ids.has(G.id))ge('2.1','PmtInfId',`„${G.id}” se ponavlja u poruci`);ids.add(G.id);}
    if(G.mtd!=='TRF'&&G.mtd!=='CHK')ge('2.2','Način plaćanja (PmtMtd)','mora biti TRF');
    if(G.mtd==='CHK'&&gSvc==='SEPA')ge('2.2','Način plaćanja (PmtMtd)','CHK je dopušten samo za non SEPA naloge');
    const bb=xTxt(p,'BtchBookg');
    if(bb!=null&&bb!=='true'&&bb!=='false')ge('2.3','Skupno terećenje (BtchBookg)','dopušteno je true ili false');
    G.batch=bb==='true';
    if(gPrty&&gPrty!=='NORM'&&gPrty!=='HIGH')ge('2.7','Prioritet (InstrPrty)','dopušteno je NORM ili HIGH');
    if(gSvc==='SEPA'&&gPrty&&gPrty!=='NORM')ge('2.7','Prioritet (InstrPrty)','za SEPA samo NORM');
    if(gCtgy&&BAD_CTGY.includes(gCtgy))ge('2.14','Kategorija namjene (CtgyPurp)',`kod ${gCtgy} nije dopušten`);
    if(!G.reqDate)ge('2.17','Datum izvršenja (ReqdExctnDt/Dt)','obavezan');
    else if(!painIsDate(G.reqDate))ge('2.18','Datum izvršenja','mora biti u obliku GGGG-MM-DD');
    else if(G.reqDate<ctx.today)ge('2.18','Datum izvršenja','ne smije biti prije današnjeg datuma');
    if(!G.dbtrNm)ge('2.22','Naziv platitelja','obavezan');else if(G.dbtrNm.length>70)ge('2.22','Naziv platitelja','najviše 70 znakova');
    if(xAt(p,'DbtrAcct/Id/Othr'))ge('2.47','Račun platitelja','dopušten je samo IBAN');
    if(!G.dbtrIban)ge('2.47','IBAN platitelja','obavezan');
    else{
      const raw=G.dbtrIban.replace(/\s/g,'').toUpperCase();
      G.acc=ctx.accounts.find(a=>a.iban.replace(/\s/g,'')===raw)||null;
      if(!G.acc)ge('2.47','IBAN platitelja',ctx.ibanOk(raw)?'nije među vašim računima ili račun nije dostupan za plaćanje (blokiran ili štedni)':'neispravan IBAN');
    }
    const dccy=xTxt(p,'DbtrAcct/Ccy');if(dccy&&!/^[A-Z]{3}$/.test(dccy))ge('2.50','Valuta računa platitelja','mora biti troslovni kod');
    const dbic=xTxt(p,'DbtrAgt/FinInstnId/BICFI'),doth=xTxt(p,'DbtrAgt/FinInstnId/Othr/Id');
    if(dbic){if(!BIC_RE.test(dbic))ge('2.53','BIC banke platitelja','neispravan format');}
    else if(doth!=='NOTPROVIDED')ge('2.53','Banka platitelja (DbtrAgt)','obavezan BICFI ili Othr/Id s tekstom NOTPROVIDED');
    if(gSvc==='SEPA'&&G.chrg&&G.chrg!=='SLEV')ge('2.75','Troškovna opcija','za SEPA mora biti SLEV');
    if(G.chrg&&!CHRG_MAP[G.chrg])ge('2.75','Troškovna opcija','dopušteno je SLEV, SHAR, DEBT ili CRED');

    xKids(p,'CdtTrfTxInf').forEach((c,j)=>{
      const amtEl=xAt(c,'Amt/InstdAmt');
      const T={g:gi,j,key:`${gi}:${j}`,instrId:xTxt(c,'PmtId/InstrId'),e2e:xTxt(c,'PmtId/EndToEndId'),amtRaw:amtEl?amtEl.textContent.trim():null,
        ccy:amtEl?amtEl.getAttribute('Ccy'):null,bic:xTxt(c,'CdtrAgt/FinInstnId/BICFI'),name:xTxt(c,'Cdtr/Nm'),iban:xTxt(c,'CdtrAcct/Id/IBAN'),
        othr:xTxt(c,'CdtrAcct/Id/Othr/Id'),town:xTxt(c,'Cdtr/PstlAdr/TwnNm'),ctry:xTxt(c,'Cdtr/PstlAdr/Ctry'),purp:xTxt(c,'Purp/Cd'),
        ustrd:xTxt(c,'RmtInf/Ustrd'),ref:xTxt(c,'RmtInf/Strd/CdtrRefInf/Ref'),addtl:xTxt(c,'RmtInf/Strd/AddtlRmtInf'),err:[],notes:[]};
      const te=(f,l,m)=>T.err.push({f,m:`${l}: ${m}`});
      T.amt=parseFloat(T.amtRaw);if(!isFinite(T.amt))T.amt=0;
      total+=T.amt;count++;
      if(T.iban)T.iban=T.iban.replace(/\s/g,'').toUpperCase();
      const tpti=xKid(c,'PmtTpInf'),tPrty=xTxt(tpti,'InstrPrty'),tChrg=xTxt(c,'ChrgBr');
      const prty=tPrty||gPrty,svc=xTxt(tpti,'SvcLvl/Cd')||gSvc,ctgy=xTxt(tpti,'CtgyPurp/Cd')||gCtgy,chrg=tChrg||G.chrg;
      T.ctgy=ctgy;T.chrg=chrg;
      // Pravila razine grupe koja se otkrivaju na nalogu
      if(pti&&tpti)ge('2.6','Vrsta plaćanja (PmtTpInf)','popunjava se na razini grupe ili naloga, ne na obje');
      if(tpti&&G.batch)ge('2.6','Vrsta plaćanja (PmtTpInf)','uz BtchBookg=true mora biti na razini grupe');
      if(tPrty)ge('2.6','Vrsta plaćanja (PmtTpInf)','uz InstrPrty mora biti na razini grupe');
      const tCtgy=xTxt(tpti,'CtgyPurp/Cd');if(tCtgy&&BAD_CTGY.includes(tCtgy))ge('2.91','Kategorija namjene (CtgyPurp)',`kod ${tCtgy} nije dopušten`);
      if(G.chrg&&tChrg)ge('2.75','Troškovna opcija (ChrgBr)','navodi se na razini grupe ili naloga, ne na obje');
      if(xKid(p,'UltmtDbtr')&&xKid(c,'UltmtDbtr'))ge('2.67','Stvarni platitelj (UltmtDbtr)','navodi se na razini grupe ili naloga, ne na obje');

      // SEPA kriteriji
      T.nat=T.ccy==='EUR'&&!!T.iban&&T.iban.startsWith('HR');
      const declared=svc==='SEPA',fails=[];
      if(T.ccy!=='EUR')fails.push(`valuta ${T.ccy||'—'}`);
      if(!T.iban)fails.push('primatelj nema IBAN');
      if(chrg&&chrg!=='SLEV')fails.push(`troškovna opcija ${chrg}`);
      if(prty==='HIGH')fails.push('hitni nalog (HIGH)');
      if(svc&&svc!=='SEPA')fails.push(`razina usluge ${svc}`);
      if(G.mtd==='CHK')fails.push('PmtMtd CHK');
      if(declared){
        T.sepa=true;
        if(T.ccy&&T.ccy!=='EUR')te('2.95','Valuta','SEPA nalog mora biti u EUR');
        if(!T.iban)te('2.142','Račun primatelja','za SEPA je obavezan IBAN');
        if(tChrg&&tChrg!=='SLEV')te('2.98','Troškovna opcija','za SEPA mora biti SLEV');
      }else{
        T.sepa=!fails.length;
        if(!T.sepa)T.notes.push(`Ne zadovoljava SEPA kriterije (${fails.join(', ')}), tretira se kao non SEPA.`);
      }
      if(!T.sepa){
        if(!chrg)te('2.98','Troškovna opcija','obavezna za non SEPA naloge');
        else if(T.ccy==='EUR'&&chrg!=='SHAR')te(tChrg?'2.98':'2.75','Troškovna opcija','za nacionalne i prekogranične non SEPA naloge mora biti SHAR');
        else if(T.ccy!=='EUR'&&!['DEBT','SHAR','CRED'].includes(chrg))te(tChrg?'2.98':'2.75','Troškovna opcija','za međunarodne naloge DEBT, SHAR ili CRED');
      }
      T.costOpt=T.sepa?null:(CHRG_MAP[chrg]||null);

      // Polja naloga
      if(T.instrId){if(T.instrId.length>35)te('2.80','InstrId','najviše 35 znakova');const e=painTextErr(T.instrId,false,true);if(e)te('2.80','InstrId',e);}
      if(!T.e2e)te('2.81','EndToEndId','obavezan');
      else{
        if(T.e2e.length>35)te('2.81','EndToEndId','najviše 35 znakova');
        const e=painTextErr(T.e2e,T.nat);if(e)te('2.81','EndToEndId',e);
        if(T.nat&&!(/^HR\d{2}[0-9-]{0,22}$/.test(T.e2e)&&(!T.e2e.startsWith('HR99')||T.e2e==='HR99')))
          te('2.81','EndToEndId','za nacionalni EUR nalog mora biti model i poziv na broj bez razmaka (npr. HR0012345) ili HR99');
      }
      const ae=painAmtErr(T.amtRaw);if(ae)te('2.95','Iznos',ae);
      if(!T.ccy)te('2.95','Valuta','atribut Ccy je obavezan');
      else if(!/^[A-Z]{3}$/.test(T.ccy))te('2.95','Valuta','mora biti troslovni kod');
      else if(!ctx.rates[T.ccy])te('2.95','Valuta',`${T.ccy} nije podržana za uvoz`);
      if(T.bic&&!BIC_RE.test(T.bic))te('2.114','BIC banke primatelja','neispravan format (8 ili 11 znakova)');
      const ae2=painAddrErr(xAt(c,'CdtrAgt/FinInstnId/PstlAdr'),G.reqDate,T.nat);if(ae2)te('2.114','Adresa banke primatelja',ae2);
      if(!T.name)te('2.117','Naziv primatelja','obavezan');
      else{if(T.name.length>70)te('2.117','Naziv primatelja','najviše 70 znakova');const e=painTextErr(T.name,T.nat);if(e)te('2.117','Naziv primatelja',e);}
      const ad=painAddrErr(xAt(c,'Cdtr/PstlAdr'),G.reqDate,T.nat);if(ad)te('2.118','Adresa primatelja',ad);
      if(T.iban){if(!ctx.ibanOk(T.iban))te('2.142','IBAN primatelja','neispravan IBAN (kontrolni broj ili duljina)');}
      else if(T.othr){if(T.sepa)te('2.142','Račun primatelja','za SEPA je obavezan IBAN');else if(T.othr.length>34)te('2.142','Račun primatelja','najviše 34 znaka');}
      else te('2.142','Račun primatelja','obavezan');
      if(T.purp&&!/^[A-Z0-9]{4}$/.test(T.purp))te('2.158','Šifra namjene','mora imati 4 znaka');
      const strd=xAt(c,'RmtInf/Strd');
      if(T.ustrd&&strd)te('2.164','Opis plaćanja (RmtInf)','navodi se Ustrd ili Strd, ne oba');
      if(T.ustrd){if(T.ustrd.length>140)te('2.164','Opis plaćanja (Ustrd)','najviše 140 znakova');const e=painTextErr(T.ustrd,T.nat);if(e)te('2.164','Opis plaćanja',e);}
      if(strd){
        if(xTxt(strd,'CdtrRefInf/Tp/CdOrPrtry/Cd')!=='SCOR')te('2.164','Referenca (Strd)','CdtrRefInf/Tp/CdOrPrtry/Cd mora biti SCOR');
        if(T.ref){if(T.ref.length>35)te('2.164','Referenca (Ref)','najviše 35 znakova');const e=painTextErr(T.ref,T.nat);if(e)te('2.164','Referenca',e);}
        if(T.addtl){if(T.addtl.length>140)te('2.164','Opis (AddtlRmtInf)','najviše 140 znakova');const e=painTextErr(T.addtl,T.nat);if(e)te('2.164','Opis plaćanja',e);}
      }
      T.desc=T.ustrd||T.addtl||'';
      T.refDisp=painRefDisp(T.ref||(T.nat&&/^HR\d{2}/.test(T.e2e||'')?T.e2e:null));
      G.txs.push(T);
    });

    if(!G.txs.length)ge('2.0','Grupa naloga','grupa nema nijedan nalog');
    if(G.nbRaw!=null&&+G.nbRaw!==G.txs.length)ge('2.4','Broj naloga u grupi (NbOfTxs)',`navedeno ${G.nbRaw}, u grupi je ${G.txs.length}`);
    const gsum=G.txs.reduce((s,t)=>s+t.amt,0);
    if(G.sumRaw!=null&&cents(parseFloat(G.sumRaw))!==cents(gsum))ge('2.5','Kontrolni zbroj grupe (CtrlSum)',`navedeno ${G.sumRaw}, zbroj naloga je ${gsum.toFixed(2)}`);
    if(G.batch&&(new Set(G.txs.map(t=>t.ccy)).size>1||G.txs.some(t=>t.err.length)))ge('2.3','Skupno terećenje (BtchBookg=true)','svi nalozi u grupi moraju biti iste valute i ispravni');
    // Dijakritici u podacima grupe dopušteni su samo ako su svi nalozi nacionalni EUR
    G.nat=G.txs.length>0&&G.txs.every(t=>t.nat);
    if(G.id){const e=painTextErr(G.id,false,true);if(e)ge('2.1','PmtInfId',e);}
    if(G.dbtrNm){const e=painTextErr(G.dbtrNm,G.nat);if(e)ge('2.22','Naziv platitelja',e);}
    const da=painAddrErr(xAt(p,'Dbtr/PstlAdr'),G.reqDate,G.nat);if(da)ge('2.23','Adresa platitelja',da);
    const sp=G.txs.filter(t=>t.sepa).length;
    G.label=sp===G.txs.length?'SEPA':sp?'SEPA i ostali':'Ostali (non SEPA)';
    // Ista napomena na svim nalozima prikazuje se jednom, na grupi
    const n0=G.txs[0]&&G.txs[0].notes[0];
    if(n0&&G.txs.every(t=>t.notes.length===1&&t.notes[0]===n0)){G.notes.push(n0);G.txs.forEach(t=>t.notes=[]);}
    R.groups.push(G);
  });

  const nat=R.groups.length>0&&R.groups.every(g=>g.nat);
  if(!H.msgId)me('1.1','MsgId','obavezan');
  else{if(H.msgId.length>35)me('1.1','MsgId','najviše 35 znakova');const e=painTextErr(H.msgId,false,true);if(e)me('1.1','MsgId',e);}
  if(!H.creDtTm)me('1.2','Datum kreiranja (CreDtTm)','obavezan');else if(!painIsDateTime(H.creDtTm))me('1.2','Datum kreiranja (CreDtTm)','mora biti ISODateTime (GGGG-MM-DDThh:mm:ss)');
  if(H.nb==null||+H.nb!==count)me('1.4','Broj naloga (NbOfTxs)',H.nb==null?'obavezan':`navedeno ${H.nb}, u poruci je ${count}`);
  if(H.sum==null)me('1.5','Kontrolni zbroj (CtrlSum)','obavezan');
  else if(cents(parseFloat(H.sum))!==cents(total))me('1.5','Kontrolni zbroj (CtrlSum)',`navedeno ${H.sum}, zbroj svih iznosa je ${total.toFixed(2)}`);
  if(!xKid(gh,'InitgPty'))me('1.6','Inicijator (InitgPty)','obavezan');
  else{const n=xTxt(gh,'InitgPty/Nm');if(n){if(n.length>70)me('1.6','Naziv inicijatora','najviše 70 znakova');const e=painTextErr(n,nat);if(e)me('1.6','Naziv inicijatora',e);}}
  H.count=count;H.total=total;

  const rejected=R.msgErr.length>0;
  R.groups.forEach(g=>g.txs.forEach(t=>{t.ok=!rejected&&!g.err.length&&!t.err.length;}));
  return R;
}

/* ---- Generator mock datoteke ----
   o: {acc, n, date, fx, sal, err:'none'|'tx'|'msg', seq}. Koristi globalne mock podatke (CP, CP_CITY, OWNERS, EMPLOYEES). */
export const painTr=s=>String(s).replace(/[ČĆŠŽĐčćšžđ]/g,c=>({Č:'C',Ć:'C',Š:'S',Ž:'Z',Đ:'D',č:'c',ć:'c',š:'s',ž:'z',đ:'d'}[c]));
export function painGen(o){
  let seed=o.seq*7919+o.n*31+1;
  const R=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  const rf=(a,b)=>Math.round((a+R()*(b-a))*100)/100;
  const ymd=TODAY.replace(/-/g,''),sq=String(o.seq).padStart(4,'0'),msgId=`UN${ymd}${sq}`,file=`UN.${ymd}.${sq}.xml`;
  const Y=TODAY.slice(0,4),yy=TODAY.slice(2,4),ym=TODAY.slice(0,7);
  const mon=new Intl.DateTimeFormat('hr-HR',{month:'long'}).format(fromIso(TODAY));
  let inv=4400+o.seq*37,k=0;
  const POOL=[
    {cp:'Metalis d.o.o.',purp:'SUPP',a:[300,2800],d:n=>`Materijal, račun ${n}`},
    {cp:'Links d.o.o.',purp:'SUPP',a:[150,1500],d:n=>`Informatička oprema, račun ${n}`},
    {cp:'Elipso d.o.o.',purp:'SUPP',a:[40,300],d:n=>`Uredski materijal, račun ${n}`},
    {cp:'Studio Dizajn j.d.o.o.',purp:'SUPP',a:[200,900],d:n=>`Usluge dizajna, račun ${n}`},
    {cp:'Bauhaus Zagreb',purp:'SUPP',a:[150,2200],d:n=>`Građevinski materijal, račun ${n}`},
    {cp:'Pevex d.d.',purp:'SUPP',a:[150,1800],d:n=>`Građevinski materijal, račun ${n}`},
    {cp:'HEP-Opskrba d.o.o.',purp:'ELEC',a:[110,190],d:()=>`HEP Elektra, ${mon} ${Y}`,ref:()=>'HR010012345678'},
    {cp:'A1 Hrvatska d.o.o.',purp:'PHON',a:[190,240],d:()=>`A1 Hrvatska, ${mon} ${Y}`,ref:()=>'HR015566778'},
    {cp:'Zagrebački holding d.o.o.',purp:'WTER',a:[70,95],d:()=>'Voda i odvoz otpada',ref:()=>'HR014433221'},
    {cp:'Nekretnine Zagreb d.o.o.',purp:'RENT',a:[1200,1200],d:()=>`Najam ureda, ${mon} ${Y}`,ref:()=>`HR01${ym}`},
    {cp:'Leasing d.d.',a:[389.4,389.4],d:()=>'Leasing vozila',ref:()=>'HR017781'},
    {cp:'Porezna uprava',purp:'TAXS',a:[500,2500],d:()=>`Porez na dobit, predujam za ${mon}`,ref:()=>`HR688001-${ym}`}];
  const byCp=cp=>POOL.find(p=>p.cp===cp)||{cp,purp:'SUPP',a:[100,500],d:n=>`Usluge, račun ${n}`};
  const adr=a=>`<PstlAdr>${a.street?`<StrtNm>${xe(a.street)}</StrtNm>`:''}${a.no?`<BldgNb>${xe(a.no)}</BldgNb>`:''}${a.zip?`<PstCd>${xe(a.zip)}</PstCd>`:''}${a.town?`<TwnNm>${xe(a.town)}</TwnNm>`:''}${a.ctry?`<Ctry>${a.ctry}</Ctry>`:''}${(a.lines||[]).map(l=>`<AdrLine>${xe(l)}</AdrLine>`).join('')}</PstlAdr>`;
  const mk=(p,x={})=>{
    const n=++inv,T=x.nat===false?painTr:(s=>s),iban=(x.iban||CP[p.cp]).replace(/\s/g,''),ref=x.ref!==undefined?x.ref:(p.ref?p.ref(n):`HR01${n}-${yy}`);
    return Object.assign({instr:`${msgId}-${String(++k).padStart(3,'0')}`,e2e:x.e2e!==undefined?x.e2e:ref,ccy:'EUR',amt:rf(p.a[0],p.a[1]).toFixed(2),bic:bankOf(iban).bic,
      name:T(x.name||p.cp),adr:adr({town:T(x.town||CP_CITY[p.cp]||''),ctry:'HR'}),iban,purp:p.purp,ref,desc:T(p.d(n))},x.over||{});
  };
  const txXml=t=>`
      <CdtTrfTxInf>
        <PmtId><InstrId>${t.instr}</InstrId><EndToEndId>${xe(t.e2e)}</EndToEndId></PmtId>
        <Amt><InstdAmt Ccy="${t.ccy}">${t.amt}</InstdAmt></Amt>${t.bic?`
        <CdtrAgt><FinInstnId><BICFI>${t.bic}</BICFI></FinInstnId></CdtrAgt>`:''}
        <Cdtr><Nm>${xe(t.name)}</Nm>${t.adr}</Cdtr>
        <CdtrAcct><Id><IBAN>${t.iban}</IBAN></Id></CdtrAcct>${t.purp?`
        <Purp><Cd>${t.purp}</Cd></Purp>`:''}
        <RmtInf>${t.ref?`<Strd><CdtrRefInf><Tp><CdOrPrtry><Cd>SCOR</Cd></CdOrPrtry></Tp><Ref>${xe(t.ref)}</Ref></CdtrRefInf>${t.desc?`<AddtlRmtInf>${xe(t.desc)}</AddtlRmtInf>`:''}</Strd>`:`<Ustrd>${xe(t.desc)}</Ustrd>`}</RmtInf>
      </CdtTrfTxInf>`;

  const groups=[];
  const sepa=Array.from({length:o.n},()=>mk(POOL[Math.floor(R()*POOL.length)]));
  if(o.err==='tx')sepa.push(
    mk(byCp('Elipso d.o.o.'),{over:{adr:adr({ctry:'HR',lines:['NEPOZNATA ULICA 1','10000 ZAGREB']})}}),
    mk(byCp('Kovač obrt'),{iban:'HR1223400091100123456',town:'Samobor'}),
    mk(byCp('Metalis d.o.o.'),{e2e:''}),
    mk(byCp('Links d.o.o.'),{over:{amt:'-150.00'}}),
    mk(byCp('Pevex d.d.'),{name:'Pevex d.d. #2'}));
  groups.push({id:`${msgId}-SEPA`,batch:false,pti:{prty:'NORM',svc:'SEPA'},chrg:'SLEV',nat:true,txs:sepa});
  if(o.sal){
    const p={cp:'',purp:'SALA',a:[1200,2200],d:()=>`Plaća za ${mon} ${Y}.`};
    groups.push({id:`${msgId}-PLACE`,batch:true,pti:{prty:'NORM',svc:'SEPA',ctgy:'SALA'},chrg:'SLEV',nat:true,
      txs:EMPLOYEES.map(e=>mk(p,{name:e.name,town:e.city,iban:e.iban,ref:`HR691101-${ym.replace('-','')}`}))});
  }
  if(o.fx){
    const f=(cp,d)=>mk({cp,purp:'SUPP',a:[500,4000],d},{nat:false,ref:null,e2e:`INV-${inv+1}`,over:{ccy:'USD'}});
    groups.push({id:`${msgId}-DEV`,batch:false,pti:{prty:'NORM'},chrg:'SHAR',nat:false,
      txs:[f('Links d.o.o.',n=>`Licence softvera, račun ${n}`),f('Studio Dizajn j.d.o.o.',n=>`Dizajn ambalaže, račun ${n}`)]});
  }
  if(o.err==='tx'){
    groups.push({id:`${msgId}-ERR1`,batch:false,pti:{prty:'NORM',svc:'SEPA'},chrg:'SHAR',nat:true,txs:[mk(byCp('Elipso d.o.o.')),mk(byCp('A1 Hrvatska d.o.o.'))]});
    groups.push({id:`${msgId}-ERR2`,batch:false,pti:{prty:'NORM',svc:'SEPA',ctgy:'INTE'},chrg:'SLEV',nat:true,txs:[mk(byCp('Leasing d.d.'))]});
  }
  const T=g=>g.nat?(s=>s):painTr,OWNER=ownerOf(o.acc);
  const grpXml=g=>`
    <PmtInf>
      <PmtInfId>${g.id}</PmtInfId>
      <PmtMtd>TRF</PmtMtd>
      <BtchBookg>${g.batch}</BtchBookg>
      <NbOfTxs>${g.txs.length}</NbOfTxs>
      <CtrlSum>${g.txs.reduce((s,t)=>s+ +t.amt,0).toFixed(2)}</CtrlSum>
      <PmtTpInf>${g.pti.prty?`<InstrPrty>${g.pti.prty}</InstrPrty>`:''}${g.pti.svc?`<SvcLvl><Cd>${g.pti.svc}</Cd></SvcLvl>`:''}${g.pti.ctgy?`<CtgyPurp><Cd>${g.pti.ctgy}</Cd></CtgyPurp>`:''}</PmtTpInf>
      <ReqdExctnDt><Dt>${o.date}</Dt></ReqdExctnDt>
      <Dbtr><Nm>${xe(T(g)(OWNER.name))}</Nm>${adr({street:T(g)(OWNER.street),no:OWNER.no,zip:OWNER.zip,town:T(g)(OWNER.city),ctry:OWNER.country})}</Dbtr>
      <DbtrAcct><Id><IBAN>${ibanRaw(o.acc)}</IBAN></Id><Ccy>EUR</Ccy></DbtrAcct>
      <DbtrAgt><FinInstnId><BICFI>${BANK.bic8}</BICFI></FinInstnId></DbtrAgt>
      <ChrgBr>${g.chrg}</ChrgBr>${g.txs.map(txXml).join('')}
    </PmtInf>`;
  const all=groups.flatMap(g=>g.txs);
  const sum=all.reduce((s,t)=>s+ +t.amt,0)+(o.err==='msg'?100:0);
  const xml=`<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="${PAIN_NS}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <CstmrCdtTrfInitn>
    <GrpHdr>
      <MsgId>${msgId}</MsgId>
      <CreDtTm>${TODAY}T${nowHMS()}</CreDtTm>
      <NbOfTxs>${all.length}</NbOfTxs>
      <CtrlSum>${sum.toFixed(2)}</CtrlSum>
      <InitgPty><Nm>${xe(painTr(OWNER.name))}</Nm></InitgPty>
    </GrpHdr>${groups.map(grpXml).join('')}
  </CstmrCdtTrfInitn>
</Document>
`;
  return{xml,file,msgId,count:all.length};
}
