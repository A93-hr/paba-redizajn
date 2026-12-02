/* Light copy of ../js/core/kredit.js in the advanced version (same rules; Light has no Krediti screen, it uses loanPayAmt and
   applyLoanPayment for Uplata on a loan account). Changes are made in both versions. */
/* Loan rules (Krediti, Uplata on a loan account, execution of a loan payment). A loan is an account of type Kredit: bal is the
   remaining principal (negative) and a.loan holds the contract: rate (monthly instalment), next (due date of the next instalment),
   no (partija), contract, amount, irate, rateType, eks, total, paid (instalments paid), first (first due date), day (15 or 'last'),
   payAcc, due ({amt, since, nos, interest}: overdue instalments with late interest), overpay ({amt, mode: reduce|refund, refund}),
   people (guarantors and co-debtors). Guarantees (GUARANTEES in seed.js) have the same contract fields. */
import {TODAY,lastDay,r2} from './util.js';
const fromIso=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12);};
// Due date of instalment k (1-based): monthly from the first due date, on day 15 or the last day of the month
export function loanDueDate(l,k){
  const f=fromIso(l.first),m0=f.getMonth()+(k-1),y=f.getFullYear()+Math.floor(m0/12),m=((m0%12)+12)%12;
  if(l.day==='last')return lastDay(y,m);
  const d=Math.min(l.day||f.getDate(),new Date(y,m+1,0).getDate());
  return `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}
export const loanOverdueNos=l=>l.due?l.due.nos:[];
// Number of the next instalment that is not yet due (overdue ones come before it)
export const loanNextNo=l=>l.paid+loanOverdueNos(l).length+1;
export const loanLateDays=l=>l.due?Math.round((fromIso(TODAY)-fromIso(l.due.since))/864e5):0;
// Overpayment that lowers the next instalment (mode reduce, refund not requested)
export const loanCredit=l=>l.overpay&&l.overpay.mode==='reduce'&&!l.overpay.refund?l.overpay.amt:0;
export const loanNextAmt=l=>r2(Math.max(0,l.rate-loanCredit(l)));
// Amount offered by Uplata: the overdue debt, otherwise the next instalment
export const loanPayAmt=l=>l.due?l.due.amt:loanNextAmt(l);
export const loanStatus=l=>l.due?'late':'ok';

/* Repayment schedule: rows {no, date, principal, interest, amount, st} from the remaining principal at the first unpaid
   instalment (annuity; earlier rows are computed backwards, the last row closes the principal) */
export function loanSchedule(l,principal){
  const r=l.irate/100/12,first=l.paid+1,P=[];
  P[first]=principal;
  for(let k=first-1;k>=1;k--)P[k]=(P[k+1]+l.rate)/(1+r);
  for(let k=first+1;k<=l.total+1;k++)P[k]=P[k-1]*(1+r)-l.rate;
  const late=loanOverdueNos(l),next=loanNextNo(l),rows=[];
  for(let k=1;k<=l.total;k++){
    const int=r2(P[k]*r),last=k===l.total,prin=last?r2(P[k]):r2(l.rate-int);
    rows.push({no:k,date:loanDueDate(l,k),principal:prin,interest:int,amount:last?r2(prin+int):l.rate,
      st:late.includes(k)?'late':k<=l.paid?'paid':k===next?'next':'future'});
  }
  return rows;
}

/* A payment to the loan: first the overdue debt (its instalments become paid), then the next instalment together with the
   overpayment it may use; what is left stays as an overpayment that lowers the next instalment */
export function applyLoanPayment(l,amt){
  const n=JSON.parse(JSON.stringify(l));let rest=r2(amt);
  if(n.due){
    if(rest>=n.due.amt){rest=r2(rest-n.due.amt);n.paid=Math.max(n.paid,...n.due.nos);n.due=null;}
    else{n.due.amt=r2(n.due.amt-rest);rest=0;}
  }
  if(rest>0&&n.paid<n.total){
    const op=n.overpay&&!n.overpay.refund?n.overpay:null,credit=op&&op.mode==='reduce'?op.amt:0,keep=op&&op.mode==='refund'?op.amt:0,tot=r2(rest+credit);
    if(tot>=n.rate){n.paid+=1;const left=r2(tot-n.rate+keep);n.overpay=left>0?{amt:left,mode:op?op.mode:'reduce'}:null;}
    else n.overpay={amt:r2(tot+keep),mode:op?op.mode:'reduce'};
  }
  n.next=loanDueDate(n,loanNextNo(n));
  return n;
}
