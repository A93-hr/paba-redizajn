/* Savings documents as PDF (jsPDF, same style as the bank's other PDFs), every page marked "DEMO – nije pravni dokument":
   contract draft, depositor information sheet and an excerpt of general terms and rates. savDocs(d) returns the three
   documents with build() → jsPDF doc; d holds the contract data (from the form or a stored saving). */
import {dHR,newDoc,pdfFooter,pdfHeader,pdfKV,pdfSec,W} from './docs.js';
import {nf} from '../core/util.js';
const money=(n,c)=>`${nf.format(n)} ${c}`;
const pct=n=>`${String(n.toFixed(2)).replace('.',',')} %`;
function demo(doc){
  doc.setFont(doc.FONT,'bold');doc.setFontSize(9);doc.setTextColor(181,18,27);
  doc.text(W(doc,'DEMO – nije pravni dokument'),15,30);
  doc.setFontSize(46);doc.setTextColor(238,232,232);doc.text('DEMO',105,170,{align:'center',angle:30});
}
function para(doc,y,text,size){
  doc.setFont(doc.FONT,'normal');doc.setFontSize(size||8.5);doc.setTextColor(30);
  const l=doc.splitTextToSize(W(doc,text),180);doc.text(l,15,y);return y+l.length*(size?size*0.45:3.9)+2.5;
}
function start(doc,title,d){
  pdfHeader(doc,title);demo(doc);
  doc.setFont(doc.FONT,'normal');doc.setFontSize(9);doc.setTextColor(60);
  doc.text(W(doc,d.no?`Broj ugovora: ${d.no}`:'Nacrt ugovora (broj se dodjeljuje potpisom)'),15,46);
  doc.text(W(doc,d.signedAt?`Potpisano: ${dHR(d.signedAt.slice(0,10))} ${d.signedAt.slice(11,16)}`:`Datum izrade: ${dHR(d.open)}`),195,46,{align:'right'});
}
function pairs(doc,y,rows){
  for(let i=0;i<rows.length;i+=2){
    const [l1,v1]=rows[i],[l2,v2]=rows[i+1]||['',''];
    const h=Math.max(pdfKV(doc,l1,v1,15,y),l2?pdfKV(doc,l2,v2,110,y):0);y+=h+2.7;
  }
  return y;
}
const contract=d=>async()=>{
  const doc=await newDoc({title:`Ugovor o oročenom depozitu${d.no?' '+d.no:''} (DEMO)`,subject:'Ugovor o oročenom depozitu',keywords:'štednja, oročenje, demo'});
  start(doc,'Ugovor o oročenom depozitu',d);
  let y=pdfSec(doc,'Ugovaratelji',null,58);
  y=pairs(doc,y,[['Banka','PARTNER BANKA D.D. ZAGREB'],['Deponent',d.ownerName],['Adresa banke','Vončinina 2, 10000 Zagreb'],['Adresa deponenta',d.ownerAddr]]);
  y=pdfSec(doc,'Depozit',null,y+6);
  const rows=[['Proizvod',d.productName],['Vrsta',d.kindLabel],['Tip štednje',d.type],['Iznos',money(d.amount,d.ccy)],['Ročnost',`${d.term} mj.`],['Datum otvaranja',dHR(d.open)],
    ['Datum dospijeća',dHR(d.maturity)],['Kamatna stopa',`${pct(d.rate)} godišnje, ${d.rateType}`],['EKS',pct(d.eks)],['Kamata do dospijeća',`${money(d.interest,d.ccy)} (informativno, prije poreza)`],
    ['Na dospijeću',d.onMaturityLabel],['Račun terećenja',d.debitIban],['Račun za prijenos',d.payoutIban]];
  if(d.kind==='renta')rows.push(['Isplata kamate',`${d.rentFreq}, ${money(d.rentPay,d.ccy)} po isplati`]);
  y=pairs(doc,y,rows);
  y=pdfSec(doc,'Odredbe (izvadak)',null,y+6);
  y=para(doc,y,'1. Banka prima depozit na rok i uz kamatnu stopu navedene u ovom ugovoru. Kamata se obračunava od dana uplate do dana dospijeća po proporcionalnoj metodi.');
  y=para(doc,y,'2. Prijevremeno raskidanje ugovora moguće je na zahtjev deponenta; u tom se slučaju kamata obračunava po stopi za depozite po viđenju.');
  y=para(doc,y,'3. Depozit je osiguran u skladu sa Zakonom o osiguranju depozita, do iznosa i pod uvjetima iz Informacijskog obrasca za deponente.');
  pdfFooter(doc);return doc;
};
const infoSheet=d=>async()=>{
  const doc=await newDoc({title:'Informacijski obrazac za deponente (DEMO)',subject:'Osiguranje depozita',keywords:'osiguranje depozita, demo'});
  start(doc,'Informacijski obrazac za deponente',d);
  let y=pdfSec(doc,'Osnovne informacije o zaštiti depozita',null,58);
  y=pairs(doc,y,[['Depoziti u banci','Partner banka d.d. zaštićeni su sustavom osiguranja depozita'],['Ograničenje zaštite','100.000,00 EUR po deponentu u istoj kreditnoj instituciji'],
    ['Rok isplate','7 radnih dana od nastupa osiguranog slučaja'],['Valuta isplate','EUR'],['Deponent',d.ownerName],['Depozit',`${d.productName}, ${money(d.amount,d.ccy)}`]]);
  y=pdfSec(doc,'Dodatne informacije (mock tekst)',null,y+6);
  y=para(doc,y,'Ako je depozit nedostupan jer kreditna institucija nije u mogućnosti ispuniti svoje financijske obveze, deponentima isplatu vrši sustav osiguranja depozita. Isplata obuhvaća najviše 100.000,00 EUR po kreditnoj instituciji.');
  y=para(doc,y,'Svi depoziti u istoj kreditnoj instituciji zbrajaju se kako bi se utvrdila razina pokrića. Ovaj je obrazac pokazni primjer i ne zamjenjuje službeni obrazac.');
  pdfFooter(doc);return doc;
};
const terms=d=>async()=>{
  const doc=await newDoc({title:'Opći uvjeti i kamatne stope za depozite (DEMO)',subject:'Opći uvjeti, izvadak',keywords:'opći uvjeti, kamatne stope, demo'});
  start(doc,'Opći uvjeti i kamatne stope za depozite',d);
  let y=pdfSec(doc,'Izvadak iz općih uvjeta (mock)',null,58);
  y=para(doc,y,'Opći uvjeti uređuju prava i obveze banke i deponenta kod oročenih depozita i rente. Kamatne stope objavljuju se u Odluci o kamatnim stopama i primjenjuju se na dan sklapanja ugovora.');
  y=para(doc,y,'Kod automatskog produljenja depozit se na dan dospijeća oročava na isti rok uz kamatnu stopu važeću na taj dan. Kod isplate na račun glavnica i kamata prenose se na račun za prijenos.');
  y=pdfSec(doc,'Kamatne stope za odabrani proizvod',null,y+6);
  y=pairs(doc,y,(d.rateTable||[]).map(([t,r])=>[`${t} mj.`,`${pct(r)} godišnje`]));
  pdfFooter(doc);return doc;
};
export function savDocs(d){
  return[
    {id:'ugovor',title:'Ugovor o oročenom depozitu',desc:'Nacrt ugovora s podacima o deponentu, proizvodu, iznosu, ročnosti, kamati, EKS-u i ponašanju na dospijeću.',file:`ugovor_${(d.no||'nacrt').replace(/Š/g,'S').replace(/[^\w-]/g,'')}.pdf`,build:contract(d)},
    {id:'info',title:'Informacijski obrazac za deponente',desc:'Osnovne informacije o osiguranju depozita.',file:'informacijski_obrazac_deponenti.pdf',build:infoSheet(d)},
    {id:'uvjeti',title:'Opći uvjeti i kamatne stope za depozite',desc:'Izvadak iz općih uvjeta i kamatne stope za odabrani proizvod.',file:'opci_uvjeti_depoziti.pdf',build:terms(d)}];
}
