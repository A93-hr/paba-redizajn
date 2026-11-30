import {ST,ST_PDF,channelLabel,entryOf} from '../core/seed.js';
import {TX,acc,ibanRaw,state,visible} from '../core/store.js';
import {fmtCcy} from '../core/tecaj.js';
import {TODAY,addDays,fromIso,nf,nowHM,r2} from '../core/util.js';
import {toast} from '../ui/common.js';
export const OWNER_ADDR={street:'UL. HRV. BRANITELJA',no:'1',zip:'42000',city:'VARAŽDIN',county:'Varaždinska',country:'HR'};
export const OWNERS={firma:Object.assign({name:'FIRMA D.O.O.'},OWNER_ADDR),osoba:Object.assign({name:'MARKO HORVAT'},OWNER_ADDR)};
export const ownerOf=a=>OWNERS[(a&&a.owner)||'firma'];
export const COUNTRIES={HR:'Hrvatska',SI:'Slovenija',AT:'Austrija',DE:'Njemačka',IT:'Italija',BA:'Bosna i Hercegovina',RS:'Srbija',HU:'Mađarska'};
export const ctryName=c=>c?(COUNTRIES[c]||c):'';
export const ownerParty=(iban,a)=>{const O=ownerOf(a);return{iban,name:O.name,street:O.street,no:O.no,zip:O.zip,town:O.city,county:O.county,ctry:O.country};};
export const addrOf=p=>p.addr||[p.street,p.no].filter(Boolean).join(' ');
export const townOf=p=>[p.zip,p.town].filter(Boolean).join(' ');
export const BANK={name:'PARTNER BANKA D.D. ZAGREB',bic:'PAZGHR2XXXX',bic8:'PAZGHR2X',iban:'HR94 2408 0021 0000 0287 0',street:'VONČININA',no:'2',zip:'10000',town:'ZAGREB',ctry:'HR'};
export const BANKS={'2408002':['PAZGHR2XXXX','PARTNER BANKA D.D. ZAGREB'],'2340009':['PBZGHR2XXXX','PRIVREDNA BANKA ZAGREB D.D.'],'2360000':['ZABAHR2XXXX','ZAGREBAČKA BANKA D.D.'],'2484008':['RZBHHR2XXXX','RAIFFEISENBANK AUSTRIA D.D.'],'2500009':['HAABHR22XXX','ADDIKO BANK D.D.'],'2402006':['ESBCHR22XXX','ERSTE&STEIERMÄRKISCHE BANK D.D.'],'2330003':['SOGEHR22XXX','OTP BANKA D.D.'],'2390001':['HPBZHR2XXXX','HRVATSKA POŠTANSKA BANKA D.D.'],'1001005':['NBHRHR2XXXX','HRVATSKA NARODNA BANKA']};
export const bankOf=i=>{const b=BANKS[(i||'').replace(/\s/g,'').slice(4,11)];return b?{bic:b[0],name:b[1]}:{bic:'',name:''};};
export const txNo=t=>t.no||String(999000+t.id);
export const dHR=s=>s?s.split('-').reverse().join('.'):'';
export const issued=()=>`${dHR(TODAY)} ${nowHM()}h`;
export const fmtN=n=>(n<0?'-':'')+nf.format(Math.abs(n));

export function parties(t){
  const a=acc(t.acc),own=ownerParty(a.iban,a);
  let o;
  if(t.cp==='Partner banka')o={iban:BANK.iban,name:BANK.name,street:BANK.street,no:BANK.no,zip:BANK.zip,town:BANK.town,ctry:BANK.ctry};
  else if(/vlastiti/.test(t.cp))o=ownerParty(t.iban||'',a);
  else o={iban:t.iban||'',name:(t.cp||'').toUpperCase(),street:t.street?t.street.toUpperCase():'',no:t.bno?t.bno.toUpperCase():'',zip:t.zip||'',town:t.city?t.city.toUpperCase():'',ctry:t.ctry||(t.city?'HR':'')};
  if(t.kind==='Konverzija')return{payer:own,payee:own};
  return t.amt<0?{payer:own,payee:o}:{payer:o,payee:own};
}
export function dl(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);}

/* ---- PDF osnova ---- */
export let fontP=null;
export function loadFonts(){
  if(fontP)return fontP;
  const base='https://cdn.jsdelivr.net/npm/dejavu-fonts-ttf@2.37.3/ttf/';
  const get=f=>fetch(base+f).then(r=>{if(!r.ok)throw new Error();return r.arrayBuffer();}).then(b=>{const u=new Uint8Array(b);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s);});
  fontP=Promise.all([get('DejaVuSans.ttf'),get('DejaVuSans-Bold.ttf')]).catch(()=>null);
  return fontP;
}
// meta: {title, subject, keywords}; every PDF gets a title, language (hr) and author, and viewers show the title instead of the file name
export async function newDoc(meta={}){
  if(!window.jspdf)throw new Error('jsPDF nije učitan (provjerite internetsku vezu).');
  const doc=new window.jspdf.jsPDF({unit:'mm',format:'a4'});
  doc.setProperties({title:meta.title||'Dokument Partner banke',subject:meta.subject||meta.title||'',author:'Partner banka d.d.',keywords:meta.keywords||'',creator:'Partner banka – internetsko bankarstvo (demo)'});
  try{doc.setLanguage('hr');}catch(e){}
  try{doc.viewerPreferences({DisplayDocTitle:true});}catch(e){}
  const f=await loadFonts();
  if(f){doc.addFileToVFS('DV.ttf',f[0]);doc.addFont('DV.ttf','DV','normal');doc.addFileToVFS('DVB.ttf',f[1]);doc.addFont('DVB.ttf','DV','bold');doc.FONT='DV';}
  else doc.FONT='helvetica';
  doc.setFont(doc.FONT,'normal');
  return doc;
}
export const W=(doc,s)=>{s=String(s??'');return doc.FONT==='DV'?s:s.replace(/[čć]/g,'c').replace(/[ČĆ]/g,'C').replace(/đ/g,'d').replace(/Đ/g,'D').replace(/[−–]/g,'-').replace(/→/g,'->').replace(/…/g,'...');};
export function pdfHeader(doc,title){
  doc.setFillColor(181,18,27);doc.rect(0,0,14,22,'F');
  doc.setFillColor(183,180,171);doc.rect(14,0,56,22,'F');
  doc.setTextColor(255);doc.setFont(doc.FONT,'bold');doc.setFontSize(12);doc.text('PARTNER BANKA',24,13.5);
  doc.setTextColor(26);doc.setFontSize(15);doc.text(W(doc,title),195,40,{align:'right'});
}
export function pdfFooter(doc){
  const y=276;
  doc.setFont(doc.FONT,'bold');doc.setFontSize(7);doc.setTextColor(90);
  doc.text('PARTNER BANKA - Hrvatska banka kojoj vjerujete',15,y);doc.text('www.paba.hr',170,y,{align:'right'});
  doc.setFont(doc.FONT,'normal');doc.setFontSize(5.5);doc.setTextColor(120);
  ['Partner banka d.d., Vončinina 2, 10000 Zagreb, SWIFT: PAZGHR2X, OIB: 71221608291, MBS Zagreb: 080003730, MB: 3726177, IBAN: HR94 2408 0021 0000 0287 0','Temeljni kapital Banke 11.583.000,00 eura, uplaćen u cijelosti i podijeljen na 891.000 dionica, svaka nominalne vrijednosti od 13,00 eura po dionici','Uprava Banke: Petar Repušić (predsjednik), Luka Čulo (član), predsjednik Nadzornog odbora: Božo Čulo'].forEach((l,i)=>doc.text(W(doc,l),15,y+4+i*2.6));
  doc.setFillColor(183,180,171);doc.rect(178,268,17,10,'F');doc.setFillColor(181,18,27);doc.rect(178,278,17,6,'F');
}
export function pdfSec(doc,l,r,y){
  doc.setFont(doc.FONT,'normal');doc.setFontSize(12);doc.setTextColor(26);
  doc.text(W(doc,l),15,y);if(r)doc.text(W(doc,r),110,y);
  doc.setDrawColor(181,18,27);doc.setLineWidth(.4);doc.line(15,y+2,195,y+2);
  return y+8;
}
export function pdfKV(doc,label,val,x,y,bold){
  doc.setFont(doc.FONT,'normal');doc.setFontSize(6.5);doc.setTextColor(60);
  doc.text(doc.splitTextToSize(W(doc,label),23),x,y);
  doc.setFont(doc.FONT,bold?'bold':'normal');doc.setFontSize(9);doc.setTextColor(20);
  const lines=doc.splitTextToSize(W(doc,val||''),58);if(lines.length)doc.text(lines,x+25,y);
  const h=Math.max(lines.length,1)*3.8+(label.length>22?1.5:0);
  doc.setDrawColor(225);doc.setLineWidth(.2);doc.line(x,y+h-1.2,x+85,y+h-1.2);
  return h;
}

/* ---- PDF order confirmation ---- */
export function drawConfirmation(doc,t){
  pdfHeader(doc,'Informacija o platnom nalogu');
  const {payer,payee}=parties(t),bk=bankOf(payee.iban),a=acc(t.acc);
  doc.setFont(doc.FONT,'normal');doc.setFontSize(10);doc.setTextColor(40);doc.text('Referencija',15,58);
  doc.setFont(doc.FONT,'bold');doc.setFontSize(12);doc.setTextColor(20);doc.text(txNo(t),40,58);doc.text(W(doc,ST_PDF[t.st]),110,58);
  doc.setDrawColor(200);doc.setLineWidth(.3);doc.line(15,62,195,62);
  let y=pdfSec(doc,'Platitelj','Primatelj',72);
  const pair=(l1,v1,l2,v2,b1,b2)=>{const h=Math.max(pdfKV(doc,l1,v1,15,y,b1),pdfKV(doc,l2,v2,110,y,b2));y+=h+2.7;};
  pair('IBAN/Račun',payer.iban,'IBAN/Račun',payee.iban,1,1);
  pair('Naziv',payer.name,'Naziv',payee.name,1,1);
  pair('Adresa',addrOf(payer),'Adresa',addrOf(payee));
  pair('Grad',townOf(payer),'Grad',townOf(payee));
  pair('Država',ctryName(payer.ctry).toUpperCase(),'Država',ctryName(payee.ctry).toUpperCase());
  pair('Stvarni platitelj','','Stvarni primatelj','');
  y+=3;
  y+=pdfKV(doc,'SWIFT/BIC',bk.bic,110,y)+2.7;
  y+=pdfKV(doc,'Naziv banke',bk.name,110,y)+6;
  pair('Model i PNB zaduženja','','Model i PNB odobrenja',t.ref||'');
  const cv=t.conv,amount=cv?`${fmtCcy(cv.sold,cv.from)} → ${fmtCcy(cv.bought,cv.to)}`:t.orig?t.orig.replace('+',''):`${nf.format(Math.abs(t.amt))} EUR`;
  pair('Opis plaćanja',t.desc||t.t,'Iznos',amount,0,1);
  y=pdfSec(doc,'Dodatni podaci',null,y+8);
  const un=entryOf(t);
  pair('Šifra namjene',t.purpose||'',t.st==='sched'?'Datum izvršenja':'Datum valute',dHR(t.vd||t.d),0,1);
  pair('Kateg. namjene',t.purposeCat||'','Datum knjiženja',t.st==='ok'?dHR(t.d):'');
  pair('Opcija troškova',t.costOpt||'','Datum unosa',un?`${dHR(un.ts.slice(0,10))} ${un.ts.slice(11,16)}h`:t.st==='sched'?'':`${dHR(t.d)} ${t.tm}h`);
  pair('Oznaka posla','','Datum izdavanja',issued());
  y=pdfSec(doc,'Pokriće i naknade',null,y+8);
  const notes=[];
  if(cv){
    notes.push(`Prodano: ${fmtCcy(cv.sold,cv.from)} · kupljeno: ${fmtCcy(cv.bought,cv.to)}`);
    (cv.rates||[]).forEach(r=>notes.push(`Tečaj: ${r}`));
    notes.push(`Protuvrijednost: ${nf.format(cv.eur)} EUR · ${cv.list||''}`);
  }else{
    if(t.kind==='Konverzija')notes.push(`Pokriće: terećeno ${nf.format(Math.abs(t.amt))} EUR s računa ${a.iban}`);
    if(t.fx)notes.push(`Tečaj: ${t.fx}`);
  }
  if(t.fee!=null)notes.push(`Naknada: ${nf.format(t.fee)} EUR${t.st==='ok'?'':' (naplaćuje se pri izvršenju)'}`);
  if(t.st==='rej'&&t.why)notes.push(`Razlog odbijanja: ${t.why}`);
  doc.setFont(doc.FONT,'normal');doc.setFontSize(9);doc.setTextColor(20);
  notes.forEach((n,i)=>doc.text(W(doc,n),15,y+i*5));
  doc.setDrawColor(225);doc.setLineWidth(.2);doc.line(15,y+Math.max(notes.length,1)*5,195,y+Math.max(notes.length,1)*5);
  pdfFooter(doc);
}
export async function makeConfirmations(ids,silent){
  const list=TX.filter(t=>ids.includes(t.id)).sort((a,b)=>(a.d+a.tm).localeCompare(b.d+b.tm));
  if(!list.length)return;
  if(!silent)toast('Pripremam PDF…');
  try{
    const doc=await newDoc({title:list.length===1?`Informacija o platnom nalogu ${txNo(list[0])}`:`Informacije o platnim nalozima (${list.length})`,subject:'Potvrda o nalogu',keywords:'nalog, potvrda'});
    list.forEach((t,i)=>{if(i)doc.addPage();drawConfirmation(doc,t);});
    doc.save(list.length===1?`potvrda_${txNo(list[0])}.pdf`:`potvrde_${list.length}_${TODAY}.pdf`);
    if(!silent)toast(list.length===1?'Potvrda preuzeta':`Preuzeto ${list.length} potvrda u jednom PDF-u`);
  }catch(err){toast('PDF nije generiran: '+err.message);}
}

/* ---- CSV and Excel ---- */
export const EXP_HEAD=['Referencija','Datum knjiženja','Datum valute','Vrijeme','Račun','IBAN računa','Opis','Protustrana','IBAN protustrane','Poziv na broj','Vrsta','Iznos (EUR)','Originalni iznos','Stanje nakon (EUR)','Status','Kanal'];
export const sortAsc=l=>[...l].sort((a,b)=>(a.d+a.tm).localeCompare(b.d+b.tm)||a.id-b.id);
// opts (Prometi, foreign sub-account): ccy, amtOf(t) and balOf(t) in that currency
const expHead=c=>c&&c!=='EUR'?EXP_HEAD.map(h=>h.replace('(EUR)',`(${c})`)):EXP_HEAD;
const amtFn=o=>o.amtOf||(t=>t.amt),balFn=o=>o.balOf||(t=>t.balAfter);
export function makeCsv(list,name,opts={}){
  const rows=[expHead(opts.ccy)],am=amtFn(opts),bl=balFn(opts);
  sortAsc(list).forEach(t=>{const a=acc(t.acc),b=bl(t);rows.push([txNo(t),dHR(t.d),dHR(t.vd||t.d),t.tm,a.name,a.iban,t.desc||t.t,t.cp,t.iban||'',t.ref||'',t.kind,am(t).toFixed(2).replace('.',','),(t.orig||'').replace('+',''),b!=null?b.toFixed(2).replace('.',','):'',ST[t.st][0],channelLabel(t)]);});
  dl(new Blob(['\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),name);
}
// opts as makeCsv; opts.summary replaces the per-account summary rows (Prometi: filtered items or a sub-account)
export function makeXlsx(list,f,t,accs,name,opts={}){
  if(!window.XLSX)throw new Error('Biblioteka za Excel nije učitana (provjerite internetsku vezu).');
  const am=amtFn(opts),bl=balFn(opts);
  const aoa=[['Partner banka · Izvoz prometa'],[`Razdoblje: ${dHR(f)} - ${dHR(t)}`],[`Računi: ${accs.map(a=>`${a.name} (${a.iban})`).join(', ')}${opts.ccy&&opts.ccy!=='EUR'?' · podračun '+opts.ccy:''}`],[`Izrađeno: ${issued()}`],...(opts.filters?[[`Filteri: ${opts.filters}`]]:[]),[],expHead(opts.ccy)];
  const hr=aoa.length;
  sortAsc(list).forEach(x=>{const a=acc(x.acc);aoa.push([txNo(x),fromIso(x.d),fromIso(x.vd||x.d),x.tm,a.name,a.iban,x.desc||x.t,x.cp,x.iban||'',x.ref||'',x.kind,am(x),(x.orig||'').replace('+',''),bl(x)??'',ST[x.st][0],channelLabel(x)]);});
  const ws=XLSX.utils.aoa_to_sheet(aoa,{cellDates:true});
  for(let r=hr+1;r<=aoa.length;r++){['B','C'].forEach(c=>{const cl=ws[c+r];if(cl)cl.z='dd.mm.yyyy';});['L','N'].forEach(c=>{const cl=ws[c+r];if(cl&&cl.t==='n')cl.z='#,##0.00';});}
  ws['!cols']=[10,12,12,7,18,27,42,30,27,18,12,13,15,16,11,22].map(w=>({wch:w}));
  ws['!autofilter']={ref:`A${hr}:P${Math.max(hr,aoa.length)}`};
  const s2=[['Račun','IBAN',`Početno stanje ${dHR(f)}`,'Uplate','Isplate',`Završno stanje ${dHR(t)}`,'Knjiženih stavaka']];
  if(opts.summary)s2.push(...opts.summary);
  else accs.forEach(a=>{const b=booked(a,f,t);s2.push([a.name,a.iban,balAt(a,addDays(f,-1)),r2(b.filter(x=>x.amt>0).reduce((s,x)=>s+x.amt,0)),r2(-b.filter(x=>x.amt<0).reduce((s,x)=>s+x.amt,0)),balAt(a,t),b.length]);});
  const ws2=XLSX.utils.aoa_to_sheet(s2);
  for(let r=2;r<=s2.length;r++)['C','D','E','F'].forEach(c=>{const cl=ws2[c+r];if(cl)cl.z='#,##0.00';});
  ws2['!cols']=[20,28,20,14,14,20,16].map(w=>({wch:w}));
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Promet');XLSX.utils.book_append_sheet(wb,ws2,'Sažetak');
  XLSX.writeFile(wb,name,{cellDates:true});
}

/* ---- Statement: shared ---- */
export const balAt=(a,date)=>r2(a.bal-TX.filter(t=>t.acc===a.id&&t.st==='ok'&&t.d>date).reduce((s,t)=>s+t.amt,0));
export const booked=(a,f,t)=>TX.filter(x=>x.acc===a.id&&x.st==='ok'&&x.d>=f&&x.d<=t).sort((x,y)=>(x.d+x.tm).localeCompare(y.d+y.tm));
export const stmtAccounts=()=>state.acc==='all'?visible():[acc(state.acc)];
export const stmtNo=(a,t)=>`${a.id}-${t.replace(/-/g,'')}`;
// Daily statement: sequence number in the year = number of days with transactions on the account from 1 January to that day
export function stmtSeq(a,day){const y=day.slice(0,4)+'-01-01';return new Set(TX.filter(x=>x.acc===a.id&&x.st==='ok'&&x.d>=y&&x.d<=day).map(x=>x.d)).size;}
export const stmtFile=(pre,accs,f,t,ext)=>`${pre}_${accs.length===1?ibanRaw(accs[0])+'_':''}${f===t?f:f+'_'+t}.${ext}`;

/* ---- PDF izvod ---- */
// Statement parts: [{a, f, t, seq}], each part on a new page; seq is the daily statement's sequence number in the year.
// A part with rows (Prometi export) prints those rows with title, filters, ccy, amtOf, balOf and the given opening (ob) and closing (cb) balance
export const stmtDays=(a,days)=>days.map(d=>({a,f:d,t:d,seq:stmtSeq(a,d)}));
// opts.seq: daily statement sequence number (only for one account and one day)
export async function stmtPdf(accs,f,t,opts={}){return stmtPdfParts(accs.map(a=>({a,f,t,seq:opts.seq})),stmtFile('izvod',accs,f,t,'pdf'));}
export async function stmtPdfParts(parts,file){
  const p0=parts[0]||{},doc=await newDoc({title:p0.title?`${p0.title} ${p0.a.name}, ${dHR(p0.f)} – ${dHR(p0.t)}`:p0.a?`Izvod po računu ${p0.a.name}, ${p0.f===p0.t?dHR(p0.f):dHR(p0.f)+' – '+dHR(p0.t)}${parts.length>1?` i još ${parts.length-1}`:''}`:'Izvod po računu',subject:'Izvod po računu',keywords:'izvod, račun'});
  parts.forEach((part,i)=>{
    const {a,f,t,seq}=part,flt=!!part.rows,cc=part.ccy||'EUR',am=amtFn(part),bl=balFn(part);
    if(i)doc.addPage();
    pdfHeader(doc,part.title||'Izvod po računu');
    const rows=flt?sortAsc(part.rows):booked(a,f,t),ob=part.ob??balAt(a,addDays(f,-1)),cb=part.cb??balAt(a,t);
    const inS=rows.filter(x=>am(x)>0).reduce((s,x)=>s+am(x),0),outS=rows.filter(x=>am(x)<0).reduce((s,x)=>s+am(x),0);
    let y=52;
    const pair=(l1,v1,l2,v2,b1,b2)=>{const h=Math.max(pdfKV(doc,l1,v1,15,y,b1),pdfKV(doc,l2,v2,110,y,b2));y+=h+2.7;};
    const O=ownerOf(a);
    pair('Vlasnik računa',O.name,'Račun',a.name,1,1);
    pair('Adresa',`${O.street} ${O.no}`,'IBAN',a.iban,0,1);
    pair('Grad',`${O.zip} ${O.city}`,'Valuta',cc);
    if(flt)pair('Filteri',part.filters||'bez dodatnih filtera','Razdoblje',`${dHR(f)} - ${dHR(t)}`,0,1);
    else pair('Broj izvoda',seq?`${seq}/${t.slice(0,4)}`:stmtNo(a,t),f===t?'Datum izvoda':'Razdoblje',f===t?dHR(f):`${dHR(f)} - ${dHR(t)}`,0,1);
    pair('Datum izrade',issued(),'Banka',`${BANK.name} · ${BANK.bic8}`);
    y+=4;
    const box=(x,lbl,val)=>{doc.setFillColor(248,247,246);doc.setDrawColor(231,228,225);doc.setLineWidth(.2);doc.roundedRect(x,y,43.5,15,1.5,1.5,'FD');doc.setFont(doc.FONT,'normal');doc.setFontSize(7);doc.setTextColor(100);doc.text(W(doc,lbl),x+3,y+5);doc.setFont(doc.FONT,'bold');doc.setFontSize(10);doc.setTextColor(20);doc.text(W(doc,val),x+3,y+11.5);};
    box(15,`Početno stanje ${dHR(f)}`,fmtN(ob)+' '+cc);box(60.5,'Ukupno uplate',fmtN(inS)+' '+cc);box(106,'Ukupno isplate',fmtN(Math.abs(outS))+' '+cc);box(151.5,`Završno stanje ${dHR(t)}`,fmtN(cb)+' '+cc);
    const body=rows.length?rows.map(x=>{const v=am(x);return[dHR(x.d),dHR(x.vd||x.d),W(doc,`${x.desc||x.t}\n${x.cp}${x.iban?' · '+x.iban:''}\nRef. ${txNo(x)}`),W(doc,x.ref||''),v<0?fmtN(-v):'',v>0?fmtN(v):'',fmtN(bl(x))];}):[['','',W(doc,flt?'Nema prometa za odabrane filtere.':'Nema knjiženih transakcija u razdoblju.'),'','','','']];
    doc.autoTable({startY:y+21,head:[[W(doc,'Datum knj.'),W(doc,'Datum val.'),W(doc,'Opis / protustrana'),W(doc,'Poziv na broj'),'Isplata','Uplata','Stanje']],body,
      styles:{font:doc.FONT,fontSize:7.2,cellPadding:1.6,lineColor:[231,228,225],lineWidth:.1,textColor:[30,30,30],valign:'top'},
      headStyles:{fillColor:[181,18,27],textColor:255,fontStyle:'bold'},
      columnStyles:{0:{cellWidth:17},1:{cellWidth:17},3:{cellWidth:26},4:{cellWidth:20,halign:'right'},5:{cellWidth:20,halign:'right'},6:{cellWidth:22,halign:'right'}},
      margin:{left:15,right:15,top:20,bottom:30}});
    let fy=doc.lastAutoTable.finalY+8;if(fy>262){doc.addPage();fy=30;}
    doc.setFont(doc.FONT,'bold');doc.setFontSize(9);doc.setTextColor(20);
    doc.text(W(doc,`Završno stanje na dan ${dHR(t)}: ${fmtN(cb)} ${cc}`),195,fy,{align:'right'});
    doc.setFont(doc.FONT,'normal');doc.setFontSize(7);doc.setTextColor(100);
    doc.text(W(doc,`Broj stavaka: ${rows.length}. ${flt?'Pregled sadrži proknjižene stavke prema odabranim filterima; stanja su stanja računa.':'Izvod sadrži izvršene transakcije; nalozi u obradi, u najavi, nepotpisani i odbijeni nisu uključeni.'}`),15,fy+6);
  });
  const n=doc.getNumberOfPages();
  for(let i=1;i<=n;i++){doc.setPage(i);pdfFooter(doc);doc.setFont(doc.FONT,'normal');doc.setFontSize(7);doc.setTextColor(100);doc.text(`Stranica ${i} / ${n}`,195,292,{align:'right'});}
  doc.save(file);
}

/* ---- CAMT.053.001.08 ---- */
export const xe=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
export const xa=n=>Math.abs(n).toFixed(2);
export const xi=n=>n<0?'DBIT':'CRDT';
export function xBtc(t){
  const out=t.amt<0;
  const m={Naknada:['ACMT','MDOP','CHRG'],Kamata:['ACMT','MDOP','INTR'],Kartica:['CCRD','POSD','POSD'],Konverzija:['FORX','SPOT','OTHR'],Interni:['PMNT',out?'ICDT':'RCDT','BOOK'],Skupni:['PMNT','ICDT','SALA']}[t.kind]||['PMNT',out?'ICDT':'RCDT','ESCT'];
  return `<BkTxCd><Domn><Cd>${m[0]}</Cd><Fmly><Cd>${m[1]}</Cd><SubFmlyCd>${m[2]}</SubFmlyCd></Fmly></Domn></BkTxCd>`;
}
// o (Prometi, foreign sub-account): amt and ccy of the entry instead of the EUR amount
export function xNtry(t,o={}){
  const v=o.amt??t.amt,cc=o.ccy||'EUR';
  const {payer,payee}=parties(t),no=txNo(t);
  const p=(tag,x)=>{
    const ad=[x.street?`<StrtNm>${xe(x.street)}</StrtNm>`:'',x.no?`<BldgNb>${xe(x.no)}</BldgNb>`:'',x.zip?`<PstCd>${xe(x.zip)}</PstCd>`:'',x.town?`<TwnNm>${xe(x.town)}</TwnNm>`:'',x.ctry?`<Ctry>${xe(x.ctry)}</Ctry>`:''].join('');
    return `<${tag}><Pty><Nm>${xe(x.name)}</Nm>${ad?`<PstlAdr>${ad}</PstlAdr>`:''}</Pty></${tag}>${x.iban?`<${tag}Acct><Id><IBAN>${x.iban.replace(/\s/g,'')}</IBAN></Id></${tag}Acct>`:''}`;
  };
  const orig=t.orig?t.orig.replace(/[+−-]/g,'').trim().split(' '):null;
  const amtDtls=orig?`<AmtDtls><InstdAmt><Amt Ccy="${orig[1]}">${orig[0].replace(/\./g,'').replace(',','.')}</Amt></InstdAmt></AmtDtls>`:'';
  const ref=t.ref?t.ref.replace(/\s/g,''):null;
  const rmt=`<RmtInf><Ustrd>${xe((t.desc||t.t).slice(0,140))}</Ustrd>${ref?`<Strd><CdtrRefInf><Tp><CdOrPrtry><Cd>SCOR</Cd></CdOrPrtry></Tp><Ref>${xe(ref)}</Ref></CdtrRefInf></Strd>`:''}</RmtInf>`;
  return `
      <Ntry>
        <NtryRef>${no}</NtryRef>
        <Amt Ccy="${cc}">${xa(v)}</Amt>
        <CdtDbtInd>${xi(v)}</CdtDbtInd>
        <Sts><Cd>BOOK</Cd></Sts>
        <BookgDt><Dt>${t.d}</Dt></BookgDt>
        <ValDt><Dt>${t.vd||t.d}</Dt></ValDt>
        <AcctSvcrRef>${no}</AcctSvcrRef>
        ${xBtc(t)}
        <NtryDtls><TxDtls><Refs><AcctSvcrRef>${no}</AcctSvcrRef><EndToEndId>${ref?xe(ref):'NOTPROVIDED'}</EndToEndId></Refs><Amt Ccy="${cc}">${xa(v)}</Amt><CdtDbtInd>${xi(v)}</CdtDbtInd>${amtDtls}${xBtc(t)}<RltdPties>${p('Dbtr',payer)}${p('Cdtr',payee)}</RltdPties>${rmt}</TxDtls></NtryDtls>
      </Ntry>`;
}
export function stmtCamt(accs,f,t,opts={}){return stmtCamtParts(accs.map(a=>({a,f,t,seq:opts.seq})),stmtFile('camt053',accs,f,t,'xml'));}
// A part with rows (Prometi export) writes those entries with ccy, amtOf and the given opening (ob) and closing (cb) balance
export function stmtCamtParts(parts,file){
  const now=`${TODAY}T${nowHM()}:00`,msg=`PABA${TODAY.replace(/-/g,'')}${Date.now().toString().slice(-6)}`;
  const bal=(cd,amt,dt,cc)=>`
      <Bal><Tp><CdOrPrtry><Cd>${cd}</Cd></CdOrPrtry></Tp><Amt Ccy="${cc}">${xa(amt)}</Amt><CdtDbtInd>${xi(amt)}</CdtDbtInd><Dt><Dt>${dt}</Dt></Dt></Bal>`;
  const stmts=parts.map((part,i)=>{
    const {a,f,t,seq}=part,cc=part.ccy||'EUR',am=amtFn(part);
    const rows=part.rows?sortAsc(part.rows):booked(a,f,t),ob=part.ob??balAt(a,addDays(f,-1)),cb=part.cb??balAt(a,t);
    const cr=rows.filter(x=>am(x)>0),db=rows.filter(x=>am(x)<0);
    const sum=l=>r2(l.reduce((s,x)=>s+Math.abs(am(x)),0)),net=r2(rows.reduce((s,x)=>s+am(x),0));
    return `
    <Stmt>
      <Id>${stmtNo(a,t)}</Id>
      <ElctrncSeqNb>${seq||i+1}</ElctrncSeqNb>${seq?`
      <LglSeqNb>${seq}</LglSeqNb>`:''}
      <CreDtTm>${now}</CreDtTm>
      <FrToDt><FrDtTm>${f}T00:00:00</FrDtTm><ToDtTm>${t}T23:59:59</ToDtTm></FrToDt>
      <Acct><Id><IBAN>${ibanRaw(a)}</IBAN></Id><Ccy>${cc}</Ccy><Nm>${xe(a.name)}</Nm><Ownr><Nm>${xe(ownerOf(a).name)}</Nm></Ownr><Svcr><FinInstnId><BICFI>${BANK.bic8}</BICFI><Nm>${xe(BANK.name)}</Nm></FinInstnId></Svcr></Acct>${bal('OPBD',ob,f,cc)}${bal('CLBD',cb,t,cc)}
      <TxsSummry><TtlNtries><NbOfNtries>${rows.length}</NbOfNtries><Sum>${sum(rows).toFixed(2)}</Sum><TtlNetNtry><Amt>${xa(net)}</Amt><CdtDbtInd>${xi(net)}</CdtDbtInd></TtlNetNtry></TtlNtries><TtlCdtNtries><NbOfNtries>${cr.length}</NbOfNtries><Sum>${sum(cr).toFixed(2)}</Sum></TtlCdtNtries><TtlDbtNtries><NbOfNtries>${db.length}</NbOfNtries><Sum>${sum(db).toFixed(2)}</Sum></TtlDbtNtries></TxsSummry>${rows.map(x=>xNtry(x,{amt:am(x),ccy:cc})).join('')}
    </Stmt>`;
  }).join('');
  const xml=`<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.08" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <BkToCstmrStmt>
    <GrpHdr><MsgId>${msg}</MsgId><CreDtTm>${now}</CreDtTm></GrpHdr>${stmts}
  </BkToCstmrStmt>
</Document>
`;
  dl(new Blob([xml],{type:'application/xml;charset=utf-8'}),file);
}
