/* Light copy of ../js/core/stednja.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
/* Savings (štednja) rules: maturity date, rates, effective annual rate (EKS), interest estimates and labels.
   Product catalogue SAVINGS_PRODUCTS and initial savings are in seed.js; the store keeps savings (getSavings, bookSaving). */
import {t} from './i18n.js';
import {MATURITY_OPTS,SAVINGS_PRODUCTS} from './seed.js';
import {TODAY,fromIso,r2,toIso} from './util.js';
export const SAV_KIND={orocenje:t('stednjaRules.kind.orocenje'),renta:t('stednjaRules.kind.renta')};
export const SAV_STATUS={active:[t('stednjaRules.status.active'),'b-ok'],matured:[t('stednjaRules.status.matured'),'b-pend'],closed:[t('stednjaRules.status.closed'),'b-neu']};
// Display labels for stored values (savings type, interest type, rent frequency); unknown values are shown as they are
const lbl=(map,ns)=>v=>map[v]?t(`stednjaRules.${ns}.${map[v]}`):(v||'');
export const savTypeLabel=lbl({Standardna:'standardna',Namjenska:'namjenska'},'type');
export const rateTypeLabel=lbl({fiksna:'fiksna',promjenjiva:'promjenjiva'},'rateType');
export const rentFreqLabel=lbl({'mjesečno':'mjesecno','tromjesečno':'tromjesecno','polugodišnje':'polugodisnje','godišnje':'godisnje'},'rentFreq');
export const RENT_N={'mjesečno':12,'tromjesečno':4,'polugodišnje':2,'godišnje':1};
export const productOf=id=>SAVINGS_PRODUCTS.find(p=>p.id===id);
export const onMaturityLabel=v=>(MATURITY_OPTS.find(o=>o[0]===v)||[,''])[1];
export function addMonths(iso,m){const d=fromIso(iso),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+m);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return toIso(d);}
export const maturityOf=s=>addMonths(s.open,s.term);
// Nominal annual rate (%) for product, currency and term; variable interest is 0.2 points lower
export function rateFor(p,ccy,term,rateType){const r=((p.rates[ccy]||{})[term]);return r==null?null:r2(r-(rateType==='promjenjiva'?0.2:0));}
// EKS (effective annual rate, %): term deposit with interest at maturity, or rent with n payouts a year
export function eksOf(rate,term,kind,rentFreq){
  const r=rate/100;
  const e=kind==='renta'?Math.pow(1+r/(RENT_N[rentFreq]||12),RENT_N[rentFreq]||12)-1:Math.pow(1+r*term/12,12/term)-1;
  return Math.round(e*10000)/100;
}
// Simple interest until maturity, before tax (informative)
export const interestTo=(amount,rate,term)=>r2(amount*rate/100*term/12);
// Interest accrued until today (informative), Actual/365
export function accruedToday(s){
  const end=s.status==='active'?TODAY:maturityOf(s),days=Math.max(0,(fromIso(end)-fromIso(s.open))/864e5);
  return r2(s.amount*s.rate/100*Math.min(days,s.term*30.4375)/365);
}
// Rent payout per period (informative)
export const rentPayout=(amount,rate,freq)=>r2(amount*rate/100/(RENT_N[freq]||12));
