/* Light copy of ../js/lib/stednja-pdf.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
/* Savings documents as PDF (jsPDF, same style as the bank's other PDFs), every page marked "DEMO – nije pravni dokument":
   contract draft, depositor information sheet and an excerpt of general terms and rates. savDocs(d) returns the three
   documents with build() → jsPDF doc; d holds the contract data (from the form or a stored saving). */
import {dHR,newDoc,pdfFooter,pdfHeader,pdfKV,pdfSec,W} from './docs.js';
import {t as tr} from '../core/i18n.js';
import {rateTypeLabel,rentFreqLabel,savTypeLabel} from '../core/stednja.js';
import {ccyAmt,pctTxt} from '../core/util.js';
function demo(doc){
  doc.setFont(doc.FONT,'bold');doc.setFontSize(9);doc.setTextColor(181,18,27);
  doc.text(W(doc,tr('docs.sav.demo')),15,30);
  doc.setFontSize(46);doc.setTextColor(238,232,232);doc.text('DEMO',105,170,{align:'center',angle:30});
}
function para(doc,y,text,size){
  doc.setFont(doc.FONT,'normal');doc.setFontSize(size||8.5);doc.setTextColor(30);
  const l=doc.splitTextToSize(W(doc,text),180);doc.text(l,15,y);return y+l.length*(size?size*0.45:3.9)+2.5;
}
function start(doc,title,d){
  pdfHeader(doc,title);demo(doc);
  doc.setFont(doc.FONT,'normal');doc.setFontSize(9);doc.setTextColor(60);
  doc.text(W(doc,d.no?tr('docs.sav.contractNo',{no:d.no}):tr('docs.sav.draft')),15,46);
  doc.text(W(doc,d.signedAt?tr('docs.sav.signed',{ts:`${dHR(d.signedAt.slice(0,10))} ${d.signedAt.slice(11,16)}`}):tr('docs.sav.made',{d:dHR(d.open)})),195,46,{align:'right'});
}
function pairs(doc,y,rows){
  for(let i=0;i<rows.length;i+=2){
    const [l1,v1]=rows[i],[l2,v2]=rows[i+1]||['',''];
    const h=Math.max(pdfKV(doc,l1,v1,15,y),l2?pdfKV(doc,l2,v2,110,y):0);y+=h+2.7;
  }
  return y;
}
const contract=d=>async()=>{
  const doc=await newDoc({title:tr('docs.sav.contractTitle',{no:d.no?' '+d.no:''}),subject:tr('docs.sav.contract'),keywords:tr('docs.sav.contractKw')});
  start(doc,tr('docs.sav.contract'),d);
  let y=pdfSec(doc,tr('docs.sav.parties'),null,58);
  y=pairs(doc,y,[[tr('docs.bank'),'PARTNER BANKA D.D. ZAGREB'],[tr('docs.sav.depositor'),d.ownerName],[tr('docs.sav.bankAddr'),'Vončinina 2, 10000 Zagreb'],[tr('docs.sav.depAddr'),d.ownerAddr]]);
  y=pdfSec(doc,tr('docs.sav.deposit'),null,y+6);
  const rows=[[tr('docs.sav.product'),d.productName],[tr('docs.sav.kind'),d.kindLabel],[tr('docs.sav.type'),savTypeLabel(d.type)],[tr('docs.amount'),ccyAmt(d.amount,d.ccy)],[tr('docs.sav.term'),tr('docs.sav.months',{n:d.term})],[tr('docs.sav.openDate'),dHR(d.open)],
    [tr('docs.sav.matDate'),dHR(d.maturity)],[tr('docs.sav.rate'),tr('docs.sav.rateVal',{rate:pctTxt(d.rate),type:rateTypeLabel(d.rateType)})],[tr('docs.sav.eks'),pctTxt(d.eks)],[tr('docs.sav.interest'),tr('docs.sav.interestVal',{amt:ccyAmt(d.interest,d.ccy)})],
    [tr('docs.sav.onMat'),d.onMaturityLabel],[tr('docs.sav.debitAcc'),d.debitIban],[tr('docs.sav.payoutAcc'),d.payoutIban]];
  if(d.kind==='renta')rows.push([tr('docs.sav.rentPay'),tr('docs.sav.rentPayVal',{freq:rentFreqLabel(d.rentFreq),amt:ccyAmt(d.rentPay,d.ccy)})]);
  y=pairs(doc,y,rows);
  y=pdfSec(doc,tr('docs.sav.terms'),null,y+6);
  tr('docs.sav.termsText').forEach(p=>{y=para(doc,y,p);});
  pdfFooter(doc);return doc;
};
const infoSheet=d=>async()=>{
  const doc=await newDoc({title:tr('docs.sav.infoTitle'),subject:tr('docs.sav.infoSubject'),keywords:tr('docs.sav.infoKw')});
  start(doc,tr('docs.sav.info'),d);
  let y=pdfSec(doc,tr('docs.sav.infoBasic'),null,58);
  y=pairs(doc,y,[[tr('docs.sav.infoDeposits'),tr('docs.sav.infoDepositsVal')],[tr('docs.sav.infoLimit'),tr('docs.sav.infoLimitVal')],
    [tr('docs.sav.infoPayTerm'),tr('docs.sav.infoPayTermVal')],[tr('docs.sav.infoPayCcy'),'EUR'],[tr('docs.sav.depositor'),d.ownerName],[tr('docs.sav.deposit'),`${d.productName}, ${ccyAmt(d.amount,d.ccy)}`]]);
  y=pdfSec(doc,tr('docs.sav.infoMore'),null,y+6);
  tr('docs.sav.infoText').forEach(p=>{y=para(doc,y,p);});
  pdfFooter(doc);return doc;
};
const terms=d=>async()=>{
  const doc=await newDoc({title:tr('docs.sav.gtcTitle'),subject:tr('docs.sav.gtcSubject'),keywords:tr('docs.sav.gtcKw')});
  start(doc,tr('docs.sav.gtc'),d);
  let y=pdfSec(doc,tr('docs.sav.gtcExcerpt'),null,58);
  tr('docs.sav.gtcText').forEach(p=>{y=para(doc,y,p);});
  y=pdfSec(doc,tr('docs.sav.gtcRates'),null,y+6);
  y=pairs(doc,y,(d.rateTable||[]).map(([t,r])=>[tr('docs.sav.months',{n:t}),tr('docs.sav.perYear',{rate:pctTxt(r)})]));
  pdfFooter(doc);return doc;
};
export function savDocs(d){
  return[
    {id:'ugovor',title:tr('docs.sav.contract'),desc:tr('docs.sav.contractDesc'),file:`${tr('docs.sav.contractFile')}_${(d.no||tr('docs.sav.draftFile')).replace(/Š/g,'S').replace(/[^\w-]/g,'')}.pdf`,build:contract(d)},
    {id:'info',title:tr('docs.sav.info'),desc:tr('docs.sav.infoDesc'),file:tr('docs.sav.infoFile'),build:infoSheet(d)},
    {id:'uvjeti',title:tr('docs.sav.gtc'),desc:tr('docs.sav.gtcDesc'),file:tr('docs.sav.gtcFile'),build:terms(d)}];
}
