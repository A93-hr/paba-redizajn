/* Light copy of ../js/lib/kredit-pdf.js in the advanced version (same document). */
/* Repayment plan of a loan as PDF (Krediti → Cijeli plan): contract data and all instalments with their status, in the same
   layout as the statements (jsPDF and autotable through lib/docs.js) */
import {t as tr} from '../core/i18n.js';
import {loanSchedule} from '../core/kredit.js';
import {rateTypeLabel} from '../core/stednja.js';
import {pctTxt} from '../core/util.js';
import {dHR,newDoc,pdfFooter,pdfHeader,pdfKV,pdfSec,W} from './docs.js';
const fmtN=n=>new Intl.NumberFormat('hr-HR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
// d: {name, no, holder, l (contract), principal}
export async function loanPlanPdf(d){
  const doc=await newDoc({title:tr('docs.loan.title',{no:d.no}),subject:tr('docs.loan.title',{no:d.no}),keywords:tr('docs.loan.kw')});
  pdfHeader(doc,tr('docs.loan.head'));
  let y=pdfSec(doc,d.name,null,58);
  const rows=[[tr('docs.loan.no'),d.no],[tr('docs.loan.holder'),d.holder],[tr('docs.loan.amount'),`${fmtN(d.l.amount)} EUR`],[tr('docs.loan.principal'),`${fmtN(d.principal)} EUR`],
    [tr('docs.loan.rate'),`${pctTxt(d.l.irate)} ${rateTypeLabel(d.l.rateType)}`],[tr('docs.loan.inst'),`${fmtN(d.l.rate)} EUR`],[tr('docs.loan.count'),String(d.l.total)],[tr('docs.loan.issued'),dHR(d.l.contract||d.l.since)]];
  for(let i=0;i<rows.length;i+=2){
    const [l1,v1]=rows[i],[l2,v2]=rows[i+1]||['',''];
    y+=Math.max(pdfKV(doc,l1,v1,15,y),l2?pdfKV(doc,l2,v2,110,y):0)+2.7;
  }
  const ST={paid:tr('loans.st.paid'),late:tr('loans.st.lateShort'),next:tr('loans.st.next'),future:tr('loans.st.future')};
  doc.autoTable({startY:y+4,head:[[W(doc,tr('loans.colNo')),W(doc,tr('loans.colDue')),W(doc,tr('loans.colPrin')),W(doc,tr('loans.colInt')),W(doc,tr('loans.colAmt')),W(doc,tr('loans.colSt'))]],
    body:loanSchedule(d.l,d.principal).map(r=>[String(r.no),dHR(r.date),fmtN(r.principal),fmtN(r.interest),fmtN(r.amount),W(doc,ST[r.st])]),
    styles:{font:doc.FONT,fontSize:7.6,cellPadding:1.4,lineColor:[231,228,225],lineWidth:.1,textColor:[30,30,30]},
    headStyles:{fillColor:[181,18,27],textColor:255,fontStyle:'bold'},
    columnStyles:{0:{cellWidth:14},2:{halign:'right'},3:{halign:'right'},4:{halign:'right'}},
    margin:{left:15,right:15,top:20,bottom:30}});
  const n=doc.getNumberOfPages();
  for(let i=1;i<=n;i++){doc.setPage(i);pdfFooter(doc);doc.setFont(doc.FONT,'normal');doc.setFontSize(7);doc.setTextColor(100);doc.text(W(doc,tr('docs.pageOf',{i,n})),195,292,{align:'right'});}
  doc.save(`${tr('docs.loan.file')}_${d.no}.pdf`);
}
